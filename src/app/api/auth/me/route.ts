import { connection, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/server/admin-auth";
import { jsonError } from "@/lib/server/request";

export async function GET(request: Request) {
  await connection();
  const session = getAdminSession(request);
  if (!session) return jsonError("Unauthorized", 401);
  return NextResponse.json({
    ok: true,
    user: { id: session.sub, email: session.email, role: session.role },
  });
}
