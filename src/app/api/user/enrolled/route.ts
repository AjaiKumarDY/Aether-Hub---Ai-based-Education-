import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const enrollments = await prisma.enrolledTopic.findMany({
      where: { userId: session.user.id },
      include: {
        topic: true,
      },
      orderBy: { createdAt: "desc" },
    });

    const topics = enrollments.map((e) => e.topic);

    return NextResponse.json({ topics });
  } catch (error: any) {
    console.error("[Enrolled-Topics] Error:", error);
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 });
  }
}
