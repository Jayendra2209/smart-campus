import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { jsonError, parseBody } from "@/lib/api-utils";
import { attendanceSessionSchema } from "@/lib/validations";

function generateCheckInCode(courseCode: string): string {
  const prefix = courseCode.replace(/[^A-Z0-9]/gi, "").slice(0, 4).toUpperCase();
  const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `${prefix}${suffix}`;
}

export async function POST(req: Request) {
  const auth = await requireApiAuth(["ADMIN", "FACULTY"]);
  if (auth.error) return auth.error;

  const parsed = await parseBody(req, attendanceSessionSchema);
  if (parsed.error) return parsed.error;

  const { courseId, topic, durationMinutes } = parsed.data;
  const course = await prisma.course.findUnique({ where: { id: courseId } });

  if (!course) {
    return jsonError("Course not found", 404);
  }

  if (auth.user.role === "FACULTY" && course.facultyId !== auth.user.id) {
    return jsonError("You can only open attendance sessions for your own courses", 403);
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + durationMinutes * 60 * 1000);
  const checkInCode = generateCheckInCode(course.code);

  const session = await prisma.attendanceSession.create({
    data: {
      courseId,
      createdById: auth.user.id,
      sessionDate: now,
      checkInCode,
      expiresAt,
      topic,
    },
  });

  return NextResponse.json({ session }, { status: 201 });
}
