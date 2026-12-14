import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { jsonError, parseBody } from "@/lib/api-utils";
import { facultyMarkAttendanceSchema } from "@/lib/validations";

export async function POST(req: Request) {
  const auth = await requireApiAuth(["ADMIN", "FACULTY"]);
  if (auth.error) return auth.error;

  const parsed = await parseBody(req, facultyMarkAttendanceSchema);
  if (parsed.error) return parsed.error;

  const { sessionId, studentId, status } = parsed.data;

  const session = await prisma.attendanceSession.findUnique({
    where: { id: sessionId },
    include: { course: true },
  });

  if (!session) {
    return jsonError("Attendance session not found", 404);
  }

  if (auth.user.role === "FACULTY" && session.course.facultyId !== auth.user.id) {
    return jsonError("You can only mark attendance for your own courses", 403);
  }

  const enrollment = await prisma.enrollment.findUnique({
    where: {
      courseId_studentId: {
        courseId: session.courseId,
        studentId,
      },
    },
  });

  if (!enrollment) {
    return jsonError("Student is not enrolled in this course", 400);
  }

  const log = await prisma.attendanceLog.upsert({
    where: {
      sessionId_studentId: {
        sessionId,
        studentId,
      },
    },
    update: {
      status,
      method: "FACULTY",
      recordedAt: new Date(),
    },
    create: {
      sessionId,
      courseId: session.courseId,
      studentId,
      status,
      method: "FACULTY",
      recordedAt: new Date(),
    },
  });

  return NextResponse.json({ log });
}
