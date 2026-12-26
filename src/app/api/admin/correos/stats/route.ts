import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import EmailMessage from "@/models/EmailMessage";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await connectToDatabase();
    const unreadInbox = await EmailMessage.countDocuments({
      direction: "inbound",
      isRead: false,
      isDeleted: { $ne: true },
      status: { $ne: "draft" },
    });
    return NextResponse.json({ success: true, unreadInbox });
  } catch {
    return NextResponse.json({ success: true, unreadInbox: 0 });
  }
}
