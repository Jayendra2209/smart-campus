import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const { user } = auth;
  const now = new Date();

  const where =
    user.role === "FACULTY"
      ? { facultyId: user.id }
      : user.role === "STUDENT"
        ? { enrollments: { some: { studentId: user.id } } }
        : {};

  const courses = await prisma.course.findMany({
    where,
    orderBy: { code: "asc" },
    include: {
      faculty: { select: { id: true, name: true, email: true, department: true } },
      room: { include: { building: true } },
      enrollments: {
        include: {
          student: { select: { id: true, name: true, email: true, department: true } },
        },
        orderBy: { student: { name: "asc" } },
      },
      sessions: {
        orderBy: { sessionDate: "desc" },
        include: {
          logs: true,
        },
      },
    },
  });

  const enrichedCourses = courses.map((course) => {
    const enrolledStudents = course.enrollments.map((e) => e.student);
    const activeSessions = course.sessions.filter((s) => new Date(s.expiresAt) > now);

    const studentStats = enrolledStudents
      .filter((s) => user.role !== "STUDENT" || s.id === user.id)
      .map((student) => {
        let present = 0;
        let late = 0;
        let absent = 0;
        let excused = 0;
        let countedSessions = 0;

        for (const session of course.sessions) {
          const log = session.logs.find((l) => l.studentId === student.id);
          const isExpired = new Date(session.expiresAt) <= now;
          if (!log && !isExpired) {
            // Live session still open for check-in; don't penalize before expiry
            continue;
          }
          countedSessions++;
          if (!log) {
            absent++;
          } else if (log.status === "PRESENT") {
            present++;
          } else if (log.status === "LATE") {
            late++;
          } else if (log.status === "EXCUSED") {
            excused++;
          } else {
            absent++;
          }
        }

        const effectiveTotal = Math.max(0, countedSessions - excused);
        const attendancePercent =
          effectiveTotal > 0 ? Math.round(((present + late) / effectiveTotal) * 100) : 100;

        return {
          student,
          present,
          late,
          absent,
          excused,
          countedSessions,
          attendancePercent,
        };
      });

    const avgAttendancePercent =
      studentStats.length > 0
        ? Math.round(
            studentStats.reduce((sum, st) => sum + st.attendancePercent, 0) /
              studentStats.length
          )
        : 100;

    return {
      id: course.id,
      code: course.code,
      title: course.title,
      schedule: course.schedule,
      semester: course.semester,
      faculty: course.faculty,
      room: course.room,
      enrolledCount: enrolledStudents.length,
      activeSessions: activeSessions.map((s) => ({
        id: s.id,
        topic: s.topic,
        checkInCode: user.role === "STUDENT" ? undefined : s.checkInCode,
        expiresAt: s.expiresAt,
        sessionDate: s.sessionDate,
        checkedInByMe:
          user.role === "STUDENT"
            ? s.logs.some((l) => l.studentId === user.id)
            : undefined,
      })),
      recentSessions: course.sessions.slice(0, 6).map((s) => ({
        id: s.id,
        topic: s.topic,
        sessionDate: s.sessionDate,
        expiresAt: s.expiresAt,
        checkInCode: user.role === "STUDENT" ? undefined : s.checkInCode,
        presentCount: s.logs.filter((l) => l.status === "PRESENT" || l.status === "LATE")
          .length,
        totalLogged: s.logs.length,
        logs:
          user.role === "STUDENT"
            ? s.logs.filter((l) => l.studentId === user.id)
            : s.logs,
      })),
      studentStats,
      avgAttendancePercent,
    };
  });

  return NextResponse.json({ courses: enrichedCourses });
}
