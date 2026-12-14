import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const { user } = auth;
  const now = new Date();

  const [
    buildingCount,
    roomCount,
    upcomingBookings,
    openTicketsCount,
    unackedAlerts,
    occupancyDevices,
    energyDevices,
    recentTickets,
  ] = await Promise.all([
    prisma.building.count(),
    prisma.room.count(),
    prisma.roomBooking.findMany({
      where: {
        status: "CONFIRMED",
        endTime: { gte: now },
        ...(user.role === "STUDENT" ? { userId: user.id } : {}),
      },
      orderBy: { startTime: "asc" },
      take: 5,
      include: {
        room: { include: { building: true } },
        user: { select: { name: true, role: true } },
      },
    }),
    prisma.maintenanceTicket.count({
      where: { status: { in: ["OPEN", "IN_PROGRESS"] } },
    }),
    prisma.alert.findMany({
      where: { acknowledged: false },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: {
        room: { select: { code: true, name: true } },
        device: { select: { name: true, deviceCode: true } },
      },
    }),
    prisma.ioTDevice.findMany({
      where: { type: "OCCUPANCY_SENSOR" },
      include: { room: { select: { capacity: true, code: true, name: true } } },
    }),
    prisma.ioTDevice.findMany({
      where: { type: "ENERGY_METER" },
    }),
    prisma.maintenanceTicket.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      include: {
        room: { select: { code: true, name: true } },
        reportedBy: { select: { name: true } },
      },
    }),
  ]);

  const totalOccupancy = occupancyDevices.reduce((sum, d) => sum + d.lastValue, 0);
  const monitoredCapacity = occupancyDevices.reduce((sum, d) => sum + d.room.capacity, 0);
  const occupancyPercent =
    monitoredCapacity > 0 ? Math.round((totalOccupancy / monitoredCapacity) * 100) : 0;

  const currentEnergyKwh = Number(
    energyDevices.reduce((sum, d) => sum + d.lastValue, 0).toFixed(1)
  );

  // Role-specific attendance snapshot
  let attendanceSnapshot: {
    label: string;
    ratePercent: number;
    courseCount: number;
    activeSessionCount: number;
  } = {
    label: "Campus Attendance Rate",
    ratePercent: 0,
    courseCount: 0,
    activeSessionCount: 0,
  };

  if (user.role === "STUDENT") {
    const [enrollments, logs, activeSessions] = await Promise.all([
      prisma.enrollment.count({ where: { studentId: user.id } }),
      prisma.attendanceLog.findMany({ where: { studentId: user.id } }),
      prisma.attendanceSession.count({
        where: {
          expiresAt: { gt: now },
          course: { enrollments: { some: { studentId: user.id } } },
        },
      }),
    ]);
    const attended = logs.filter((l) => l.status === "PRESENT" || l.status === "LATE").length;
    const rate = logs.length > 0 ? Math.round((attended / logs.length) * 100) : 100;
    attendanceSnapshot = {
      label: "My Attendance Rate",
      ratePercent: rate,
      courseCount: enrollments,
      activeSessionCount: activeSessions,
    };
  } else if (user.role === "FACULTY") {
    const [courses, logs, activeSessions] = await Promise.all([
      prisma.course.count({ where: { facultyId: user.id } }),
      prisma.attendanceLog.findMany({
        where: { course: { facultyId: user.id } },
      }),
      prisma.attendanceSession.count({
        where: { expiresAt: { gt: now }, course: { facultyId: user.id } },
      }),
    ]);
    const attended = logs.filter((l) => l.status === "PRESENT" || l.status === "LATE").length;
    const rate = logs.length > 0 ? Math.round((attended / logs.length) * 100) : 100;
    attendanceSnapshot = {
      label: "Taught Courses Attendance",
      ratePercent: rate,
      courseCount: courses,
      activeSessionCount: activeSessions,
    };
  } else {
    const [courses, logs, activeSessions] = await Promise.all([
      prisma.course.count(),
      prisma.attendanceLog.findMany(),
      prisma.attendanceSession.count({ where: { expiresAt: { gt: now } } }),
    ]);
    const attended = logs.filter((l) => l.status === "PRESENT" || l.status === "LATE").length;
    const rate = logs.length > 0 ? Math.round((attended / logs.length) * 100) : 100;
    attendanceSnapshot = {
      label: "Campus Attendance Rate",
      ratePercent: rate,
      courseCount: courses,
      activeSessionCount: activeSessions,
    };
  }

  return NextResponse.json({
    user,
    kpis: {
      buildingCount,
      roomCount,
      totalOccupancy: Math.round(totalOccupancy),
      monitoredCapacity,
      occupancyPercent,
      currentEnergyKwh,
      openTicketsCount,
      unackedAlertsCount: unackedAlerts.length,
      attendanceSnapshot,
    },
    upcomingBookings,
    unackedAlerts,
    recentTickets,
    occupancyHighlights: occupancyDevices.slice(0, 6).map((d) => ({
      roomCode: d.room.code,
      roomName: d.room.name,
      occupancy: Math.round(d.lastValue),
      capacity: d.room.capacity,
      status: d.status,
    })),
  });
}
