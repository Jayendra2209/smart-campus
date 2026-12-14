import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { jsonError, parseBody } from "@/lib/api-utils";
import { buildingSchema } from "@/lib/validations";

export async function GET() {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const buildings = await prisma.building.findMany({
    orderBy: { name: "asc" },
    include: {
      _count: { select: { rooms: true } },
    },
  });

  return NextResponse.json({ buildings });
}

export async function POST(req: Request) {
  const auth = await requireApiAuth(["ADMIN"]);
  if (auth.error) return auth.error;

  const parsed = await parseBody(req, buildingSchema);
  if (parsed.error) return parsed.error;

  const existing = await prisma.building.findUnique({
    where: { code: parsed.data.code },
  });
  if (existing) {
    return jsonError(`Building code ${parsed.data.code} already exists`, 409);
  }

  const building = await prisma.building.create({
    data: parsed.data,
    include: { _count: { select: { rooms: true } } },
  });

  return NextResponse.json({ building }, { status: 201 });
}
