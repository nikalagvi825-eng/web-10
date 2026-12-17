import { randomUUID } from "node:crypto";
import { ContentStore } from "./_lib/content-store.mjs";
import { json, verifyAdmin } from "./_lib/admin-auth.mjs";

export async function GET(request) {
  const recipeId = new URL(request.url).searchParams.get("recipeId");
  if (!recipeId) return json({ error: "Recipe id is required." }, 400);
  try {
    return json({ comments: await ContentStore.comments(recipeId) });
  } catch (error) {
    console.error("Could not read comments:", error.message);
    return json({ error: "Comment storage is unavailable." }, 503);
  }
}

export async function POST(request) {
  let body;
  try {
    const raw = await request.text();
    if (Buffer.byteLength(raw, "utf8") > 8_192) return json({ error: "Comment is too large." }, 413);
    body = JSON.parse(raw);
  } catch {
    return json({ error: "Send valid JSON." }, 400);
  }
  const recipeId = String(body?.recipeId || "").slice(0, 240);
  const text = String(body?.text || "").trim();
  if (!recipeId || !text || text.length > 2000) return json({ error: "Add a comment of up to 2,000 characters." }, 400);
  const comment = {
    id: randomUUID(),
    recipeId,
    userId: String(body?.userId || "").slice(0, 120),
    author: String(body?.author || "Foodie cook").trim().slice(0, 100) || "Foodie cook",
    avatar: String(body?.avatar || "").slice(0, 2000),
    text,
    createdAt: new Date().toISOString()
  };
  try {
    await ContentStore.saveComment(comment);
    return json({ comment }, 201);
  } catch (error) {
    console.error("Could not save comment:", error.message);
    return json({ error: "Comment storage is unavailable." }, 503);
  }
}

export async function DELETE(request) {
  if (!verifyAdmin(request)) return json({ error: "Admin sign-in required." }, 401);
  let body;
  try { body = await request.json(); }
  catch { return json({ error: "Send valid JSON." }, 400); }
  if (typeof body?.recipeId !== "string" || !body.recipeId || typeof body?.id !== "string" || !body.id) {
    return json({ error: "Recipe id and comment id are required." }, 400);
  }
  try {
    const deleted = await ContentStore.deleteComment(body.recipeId, body.id);
    return deleted ? json({ deleted: true }) : json({ error: "Comment not found." }, 404);
  } catch (error) {
    console.error("Could not delete comment:", error.message);
    return json({ error: "Comment storage is unavailable." }, 503);
  }
}
