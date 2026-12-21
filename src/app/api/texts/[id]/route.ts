import { connection, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { sharedTexts } from "@/db/schema";
import { getClientIp, isUuid, jsonError } from "@/lib/server/request";
import { serializeTextRow, textVisibilityWhere } from "@/lib/server/queries";
import { patchItemSchema } from "@/lib/server/validators";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: RouteContext) {
  await connection();

  try {
    const { id } = await context.params;
    if (!isUuid(id)) return jsonError("Invalid text ID", 400);

    const clientIp = getClientIp(request);
    const db = getDb();

    const [row] = await db
      .select()
      .from(sharedTexts)
      .where(and(eq(sharedTexts.id, id), textVisibilityWhere(clientIp, "all")))
      .limit(1);

    if (!row) return jsonError("Text not found", 404);

    return NextResponse.json({ ok: true, item: serializeTextRow(row) });
  } catch (error) {
    console.error("[GET /api/texts/[id]]", error);
    return jsonError("Failed to fetch text", 500);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!isUuid(id)) return jsonError("Invalid text ID", 400);

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError("Invalid JSON body", 400);
    }

    const parsed = patchItemSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("Invalid request body", 400, parsed.error.flatten());
    }

    const clientIp = getClientIp(request);
    const db = getDb();

    const updates: Partial<typeof sharedTexts.$inferInsert> = {};
    if (parsed.data.pinned !== undefined) updates.pinned = parsed.data.pinned;
    if (parsed.data.sameIpOnly !== undefined) updates.sameIpOnly = parsed.data.sameIpOnly;

    const [updated] = await db
      .update(sharedTexts)
      .set(updates)
      .where(and(eq(sharedTexts.id, id), textVisibilityWhere(clientIp, "all")))
      .returning();

    if (!updated) return jsonError("Text not found", 404);

    return NextResponse.json({ ok: true, item: serializeTextRow(updated) });
  } catch (error) {
    console.error("[PATCH /api/texts/[id]]", error);
    return jsonError("Failed to update text", 500);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!isUuid(id)) return jsonError("Invalid text ID", 400);

    const clientIp = getClientIp(request);
    const db = getDb();

    const [deleted] = await db
      .delete(sharedTexts)
      .where(and(eq(sharedTexts.id, id), textVisibilityWhere(clientIp, "all")))
      .returning({ id: sharedTexts.id });

    if (!deleted) return jsonError("Text not found", 404);

    return NextResponse.json({ ok: true, id: deleted.id });
  } catch (error) {
    console.error("[DELETE /api/texts/[id]]", error);
    return jsonError("Failed to delete text", 500);
  }
}
