import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const alerts = await prisma.alert.findMany({
    orderBy: [{ acknowledged: "asc" }, { createdAt: "desc" }],
    take: 40,
    include: {
      device: { select: { name: true, deviceCode: true, type: true, unit: true, thresholdMax: true, lastValue: true } },
      room: { select: { code: true, name: true, building: { select: { name: true } } } },
      ticket: { select: { id: true, status: true, title: true } },
    },
  });

  return NextResponse.json({ alerts });
}
