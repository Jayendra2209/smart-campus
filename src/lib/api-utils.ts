import { NextResponse } from "next/server";
import type { ZodSchema } from "zod";

export function jsonError(message: string, status = 400, details?: unknown) {
  return NextResponse.json(
    details !== undefined ? { error: message, details } : { error: message },
    { status }
  );
}

export async function parseBody<T>(
  req: Request,
  schema: ZodSchema<T>
): Promise<{ data: T; error?: never } | { data?: never; error: NextResponse }> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return { error: jsonError("Invalid JSON request body", 400) };
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      error: jsonError(
        firstIssue?.message || "Validation failed",
        400,
        parsed.error.flatten().fieldErrors
      ),
    };
  }

  return { data: parsed.data };
}
