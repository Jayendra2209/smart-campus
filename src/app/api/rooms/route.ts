import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { jsonError, parseBody } from "@/lib/api-utils";
import { roomSchema } from "@/lib/validations";

export async function GET(req: Request) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(req.url);
  const buildingId = searchParams.get("buildingId") || undefined;
  const type = searchParams.get("type") || undefined;
  const minCapacity = Number(searchParams.get("minCapacity") || "0");
  const search = searchParams.get("search")?.trim() || undefined;

  const rooms = await prisma.room.findMany({
    where: {
      ...(buildingId ? { buildingId } : {}),
      ...(type ? { type } : {}),
      ...(minCapacity > 0 ? { capacity: { gte: minCapacity } } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search } },
              { code: { contains: search } },
              { amenities: { contains: search } },
            ],
          }
        : {}),
    },
    orderBy: [{ code: "asc" }],
    include: {
      building: true,
      devices: {
        select: {
          id: true,
          type: true,
          status: true,
          lastValue: true,
          unit: true,
          thresholdMax: true,
        },
      },
      _count: {
        select: {
          bookings: {
            where: {
              status: "CONFIRMED",
              endTime: { gte: new Date() },
            },
          },
        },
      },
    },
  });

  return NextResponse.json({ rooms });
}

export async function POST(req: Request) {
  const auth = await requireApiAuth(["ADMIN"]);
  if (auth.error) return auth.error;

  const parsed = await parseBody(req, roomSchema);
  if (parsed.error) return parsed.error;

  const building = await prisma.building.findUnique({
    where: { id: parsed.data.buildingId },
  });
  if (!building) {
    return jsonError("Selected building does not exist", 404);
  }

  const duplicate = await prisma.room.findUnique({
    where: { code: parsed.data.code },
  });
  if (duplicate) {
    return jsonError(`Room code ${parsed.data.code} already exists`, 409);
  }

  const room = await prisma.room.create({
    data: parsed.data,
    include: {
      building: true,
      devices: true,
      _count: { select: { bookings: true } },
    },
  });

  return NextResponse.json({ room }, { status: 201 });
}
