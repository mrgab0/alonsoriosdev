import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import BlogPost from "@/models/BlogPost";

import { crossPostToDevTo, crossPostToMedium, crossPostToHashnode, crossPostToSteem } from "@/lib/crosspost";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    await connectToDatabase();

    if (id) {
      const post = await BlogPost.findById(id);
      return NextResponse.json({ success: true, data: post });
    }

    const posts = await BlogPost.find().sort({ createdAt: -1 });
    return NextResponse.json({ success: true, data: posts });
  } catch (error) {
    console.error("Blog API GET Error:", error);
    return NextResponse.json({ error: "Failed to fetch posts" }, { status: 500 });
  }
}

async function handleCrossPosting(postBody: any, existingPost: any = null) {
  const { title, content, coverImage, slug, crosspostDevTo, crosspostMedium, crosspostHashnode, crosspostSteem } = postBody;
  
  // Solamente crosspostear si est marcado
  if (!crosspostDevTo && !crosspostMedium && !crosspostHashnode && !crosspostSteem) {
    return { updates: {}, errors: [] as string[] };
  }

  const canonicalUrl = `https://alonsorios.dev/blog/${slug}`;
  const updates: any = {};
  const errors: string[] = [];

  if (crosspostDevTo && (!existingPost || !existingPost.devtoUrl)) {
    try {
      const devtoToken = process.env.DEVTO_TOKEN;
      if (!devtoToken) {
        errors.push("Dev.to: falta variable DEVTO_TOKEN en Vercel.");
      } else {
        const url = await crossPostToDevTo(title, content, coverImage, canonicalUrl, devtoToken);
        updates.devtoUrl = url;
      }
    } catch (err: any) {
      console.error("DevTo Crosspost error:", err.message);
      errors.push(`Dev.to: ${err.message}`);
    }
  }

  if (crosspostMedium && (!existingPost || !existingPost.mediumUrl)) {
    try {
      const mediumToken = process.env.MEDIUM_TOKEN;
      if (!mediumToken) {
        errors.push("Medium: falta variable MEDIUM_TOKEN en Vercel.");
      } else {
        const url = await crossPostToMedium(title, content, canonicalUrl, mediumToken);
        updates.mediumUrl = url;
      }
    } catch (err: any) {
      console.error("Medium Crosspost error:", err.message);
      errors.push(`Medium: ${err.message}`);
    }
  }

  if (crosspostHashnode && (!existingPost || !existingPost.hashnodeUrl)) {
    try {
      const hashnodeToken = process.env.HASHNODE_TOKEN;
      const hashnodePubId = process.env.HASHNODE_PUBLICATION_ID;
      if (!hashnodeToken || !hashnodePubId) {
        errors.push("Hashnode: falta HASHNODE_TOKEN o HASHNODE_PUBLICATION_ID en Vercel.");
      } else {
        const url = await crossPostToHashnode(title, content, coverImage, canonicalUrl, hashnodeToken, hashnodePubId);
        updates.hashnodeUrl = url;
      }
    } catch (err: any) {
      console.error("Hashnode Crosspost error:", err.message);
      errors.push(`Hashnode: ${err.message}`);
    }
  }

  if (crosspostSteem && (!existingPost || !existingPost.steemUrl)) {
    try {
      const steemToken = process.env.STEEM_TOKEN;
      const steemUser = process.env.STEEM_USERNAME;
      if (!steemToken || !steemUser) {
        errors.push("Steem: falta STEEM_TOKEN o STEEM_USERNAME en Vercel.");
      } else {
        const url = await crossPostToSteem(title, content, canonicalUrl, steemUser, steemToken);
        updates.steemUrl = url;
      }
    } catch (err: any) {
      console.error("Steem Crosspost error:", err.message);
      errors.push(`Steem: ${err.message}`);
    }
  }

  return { updates, errors };
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    await connectToDatabase();
    
    // Auto-generate slug if empty
    if (!body.slug) {
      body.slug = body.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
    }

    if (body.featured) {
      await BlogPost.updateMany({}, { $set: { featured: false } });
    }

    const { updates: crossPostUrls, errors: crosspostErrors } = await handleCrossPosting(body);
    const postData = { ...body, ...crossPostUrls };

    const newPost = await BlogPost.create(postData);
    return NextResponse.json({ success: true, data: newPost, crosspostErrors });
  } catch (error: any) {
    console.error("Blog API POST Error:", error);
    return NextResponse.json({ error: error.message || "Failed to create post" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { _id, ...updateData } = body;
    
    if (!_id) {
      return NextResponse.json({ error: "Post ID is required" }, { status: 400 });
    }

    await connectToDatabase();
    
    const existingPost = await BlogPost.findById(_id);
    if (!existingPost) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    updateData.updatedAt = new Date();
    
    if (updateData.featured) {
      await BlogPost.updateMany({ _id: { $ne: _id } }, { $set: { featured: false } });
    }

    const { updates: crossPostUrls, errors: crosspostErrors } = await handleCrossPosting(body, existingPost);
    const finalUpdateData = { ...updateData, ...crossPostUrls };
    
    const updatedPost = await BlogPost.findByIdAndUpdate(_id, finalUpdateData, { new: true });
    return NextResponse.json({ success: true, data: updatedPost, crosspostErrors });
  } catch (error: any) {
    console.error("Blog API PUT Error:", error);
    return NextResponse.json({ error: error.message || "Failed to update post" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "Post ID is required" }, { status: 400 });
    }

    await connectToDatabase();
    await BlogPost.findByIdAndDelete(id);
    return NextResponse.json({ success: true, message: "Post deleted successfully" });
  } catch (error) {
    console.error("Blog API DELETE Error:", error);
    return NextResponse.json({ error: "Failed to delete post" }, { status: 500 });
  }
}
