import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { COOKIE_NAME, signSessionToken } from "@/lib/auth";
import { jsonError, parseBody } from "@/lib/api-utils";
import { loginSchema, type UserRole } from "@/lib/validations";

export async function POST(req: Request) {
  const parsed = await parseBody(req, loginSchema);
  if (parsed.error) return parsed.error;

  const { email, password } = parsed.data;
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
  });

  if (!user) {
    return jsonError("Invalid email or password", 401);
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    return jsonError("Invalid email or password", 401);
  }

  const sessionUser = {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role as UserRole,
    department: user.department,
  };

  const token = await signSessionToken(sessionUser);
  const res = NextResponse.json({ user: sessionUser });
  res.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  return res;
}
