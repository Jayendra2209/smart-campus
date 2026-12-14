import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { jsonError } from "@/lib/api-utils";

export async function PATCH(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const booking = await prisma.roomBooking.findUnique({ where: { id } });

  if (!booking) {
    return jsonError("Booking not found", 404);
  }

  if (booking.userId !== auth.user.id && auth.user.role !== "ADMIN") {
    return jsonError("You can only cancel your own bookings", 403);
  }

  const updated = await prisma.roomBooking.update({
    where: { id },
    data: { status: "CANCELLED" },
    include: {
      room: { include: { building: true } },
      user: { select: { id: true, name: true, email: true, role: true } },
    },
  });

  return NextResponse.json({ booking: updated });
}
