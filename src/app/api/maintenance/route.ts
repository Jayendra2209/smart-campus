import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { jsonError, parseBody } from "@/lib/api-utils";
import { maintenanceCreateSchema } from "@/lib/validations";

export async function GET(req: Request) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") || undefined;
  const priority = searchParams.get("priority") || undefined;

  const [tickets, staff, rooms] = await Promise.all([
    prisma.maintenanceTicket.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(priority ? { priority } : {}),
      },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      include: {
        room: { include: { building: true } },
        reportedBy: { select: { id: true, name: true, email: true, role: true } },
        assignedTo: { select: { id: true, name: true, email: true, role: true } },
      },
    }),
    prisma.user.findMany({
      where: { role: { in: ["ADMIN", "FACULTY"] } },
      select: { id: true, name: true, role: true },
      orderBy: { name: "asc" },
    }),
    prisma.room.findMany({
      orderBy: { code: "asc" },
      select: { id: true, code: true, name: true, building: { select: { name: true } } },
    }),
  ]);

  return NextResponse.json({ tickets, staff, rooms });
}

export async function POST(req: Request) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const parsed = await parseBody(req, maintenanceCreateSchema);
  if (parsed.error) return parsed.error;

  const room = await prisma.room.findUnique({ where: { id: parsed.data.roomId } });
  if (!room) {
    return jsonError("Selected room does not exist", 404);
  }

  const ticket = await prisma.maintenanceTicket.create({
    data: {
      roomId: parsed.data.roomId,
      reportedById: auth.user.id,
      title: parsed.data.title,
      description: parsed.data.description,
      priority: parsed.data.priority,
      status: "OPEN",
      source: "MANUAL",
    },
    include: {
      room: { include: { building: true } },
      reportedBy: { select: { id: true, name: true, email: true, role: true } },
      assignedTo: { select: { id: true, name: true, email: true, role: true } },
    },
  });

  return NextResponse.json({ ticket }, { status: 201 });
}
