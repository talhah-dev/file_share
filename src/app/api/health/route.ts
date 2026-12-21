import { connection, NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";

export async function GET() {
  await connection();

  try {
    const db = getDb();
    const result = await db.execute(
      sql`SELECT current_database() AS database, current_schema() AS schema, now() AS server_time`,
    );
    const row = result.rows[0] as
      | { database?: string; schema?: string; server_time?: string }
      | undefined;

    return NextResponse.json({
      ok: true,
      database: row?.database ?? "unknown",
      schema: row?.schema ?? "public",
      serverTime: row?.server_time ?? null,
    });
  } catch (error) {
    console.error("[api/health] Database check failed:", error);
    return NextResponse.json(
      { ok: false, error: "Database connection failed" },
      { status: 500 },
    );
  }
}
