import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { jsonError } from "@/lib/api-utils";

export async function PATCH(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth(["ADMIN", "FACULTY"]);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const existing = await prisma.alert.findUnique({ where: { id } });
  if (!existing) {
    return jsonError("Alert not found", 404);
  }

  const alert = await prisma.alert.update({
    where: { id },
    data: { acknowledged: true },
  });

  return NextResponse.json({ alert });
}
