import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { jsonError, parseBody } from "@/lib/api-utils";
import { maintenanceUpdateSchema } from "@/lib/validations";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth(["ADMIN"]);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const parsed = await parseBody(req, maintenanceUpdateSchema);
  if (parsed.error) return parsed.error;

  const existing = await prisma.maintenanceTicket.findUnique({ where: { id } });
  if (!existing) {
    return jsonError("Maintenance ticket not found", 404);
  }

  if (parsed.data.assignedToId) {
    const assignee = await prisma.user.findUnique({
      where: { id: parsed.data.assignedToId },
    });
    if (!assignee) {
      return jsonError("Assigned staff member not found", 404);
    }
  }

  const ticket = await prisma.maintenanceTicket.update({
    where: { id },
    data: {
      ...(parsed.data.status !== undefined ? { status: parsed.data.status } : {}),
      ...(parsed.data.priority !== undefined ? { priority: parsed.data.priority } : {}),
      ...(parsed.data.assignedToId !== undefined
        ? { assignedToId: parsed.data.assignedToId }
        : {}),
    },
    include: {
      room: { include: { building: true } },
      reportedBy: { select: { id: true, name: true, email: true, role: true } },
      assignedTo: { select: { id: true, name: true, email: true, role: true } },
    },
  });

  return NextResponse.json({ ticket });
}
