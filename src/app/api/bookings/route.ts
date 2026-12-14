import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { jsonError, parseBody } from "@/lib/api-utils";
import { bookingCreateSchema } from "@/lib/validations";

export async function GET(req: Request) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(req.url);
  const roomId = searchParams.get("roomId") || undefined;
  const mine = searchParams.get("mine") === "true";
  const status = searchParams.get("status") || undefined;

  const bookings = await prisma.roomBooking.findMany({
    where: {
      ...(roomId ? { roomId } : {}),
      ...(mine ? { userId: auth.user.id } : {}),
      ...(status ? { status } : {}),
    },
    orderBy: { startTime: "asc" },
    include: {
      room: {
        include: { building: true },
      },
      user: {
        select: { id: true, name: true, email: true, role: true },
      },
    },
  });

  return NextResponse.json({ bookings });
}

export async function POST(req: Request) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const parsed = await parseBody(req, bookingCreateSchema);
  if (parsed.error) return parsed.error;

  const { roomId, title, purpose, startTime, endTime } = parsed.data;
  const start = new Date(startTime);
  const end = new Date(endTime);

  const room = await prisma.room.findUnique({ where: { id: roomId } });
  if (!room) {
    return jsonError("Selected room does not exist", 404);
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      // Strict overlap prevention: existing.startTime < requestedEnd && existing.endTime > requestedStart
      const conflict = await tx.roomBooking.findFirst({
        where: {
          roomId,
          status: "CONFIRMED",
          startTime: { lt: end },
          endTime: { gt: start },
        },
        include: {
          user: { select: { name: true } },
        },
      });

      if (conflict) {
        return { conflict };
      }

      const booking = await tx.roomBooking.create({
        data: {
          roomId,
          userId: auth.user.id,
          title,
          purpose,
          startTime: start,
          endTime: end,
          status: "CONFIRMED",
        },
        include: {
          room: { include: { building: true } },
          user: { select: { id: true, name: true, email: true, role: true } },
        },
      });

      return { booking };
    });

    if ("conflict" in result && result.conflict) {
      const c = result.conflict;
      return NextResponse.json(
        {
          error: `Time slot overlaps with "${c.title}" (${new Date(c.startTime).toLocaleString()} - ${new Date(c.endTime).toLocaleTimeString()})`,
          conflict: {
            id: c.id,
            title: c.title,
            startTime: c.startTime,
            endTime: c.endTime,
            bookedBy: c.user.name,
          },
        },
        { status: 409 }
      );
    }

    return NextResponse.json({ booking: result.booking }, { status: 201 });
  } catch (err) {
    console.error("Create booking error:", err);
    return jsonError("Failed to create booking", 500);
  }
}
