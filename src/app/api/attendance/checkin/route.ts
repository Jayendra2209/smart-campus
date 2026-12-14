import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { jsonError, parseBody } from "@/lib/api-utils";
import { attendanceCheckInSchema } from "@/lib/validations";

export async function POST(req: Request) {
  const auth = await requireApiAuth(["STUDENT"]);
  if (auth.error) return auth.error;

  const parsed = await parseBody(req, attendanceCheckInSchema);
  if (parsed.error) return parsed.error;

  const { checkInCode } = parsed.data;

  const session = await prisma.attendanceSession.findUnique({
    where: { checkInCode },
    include: { course: true },
  });

  if (!session) {
    return jsonError("Invalid check-in code. Please verify and try again.", 404);
  }

  if (new Date(session.expiresAt) < new Date()) {
    return jsonError("This check-in session has expired.", 400);
  }

  const enrollment = await prisma.enrollment.findUnique({
    where: {
      courseId_studentId: {
        courseId: session.courseId,
        studentId: auth.user.id,
      },
    },
  });

  if (!enrollment) {
    return jsonError(
      `You are not enrolled in ${session.course.code} (${session.course.title}).`,
      403
    );
  }

  const existing = await prisma.attendanceLog.findUnique({
    where: {
      sessionId_studentId: {
        sessionId: session.id,
        studentId: auth.user.id,
      },
    },
  });

  if (existing) {
    return jsonError("You have already checked into this session.", 409);
  }

  const log = await prisma.attendanceLog.create({
    data: {
      sessionId: session.id,
      courseId: session.courseId,
      studentId: auth.user.id,
      status: "PRESENT",
      method: "QR_CODE",
      recordedAt: new Date(),
    },
  });

  return NextResponse.json(
    {
      log,
      course: { code: session.course.code, title: session.course.title },
      topic: session.topic,
    },
    { status: 201 }
  );
}
