import { randomUUID } from "node:crypto";
import { ContentStore } from "./_lib/content-store.mjs";
import { json, verifyAdmin } from "./_lib/admin-auth.mjs";

export async function GET(request) {
  try {
    const id = new URL(request.url).searchParams.get("id");
    const recipe = id ? await ContentStore.recipe(id) : null;
    if (id) return recipe ? json({ recipe }) : json({ error: "Recipe not found." }, 404);
    return json({ recipes: await ContentStore.recipes() });
  } catch (error) {
    console.error("Could not read recipes:", error.message);
    return json({ error: "Recipe storage is unavailable." }, 503);
  }
}

export async function POST(request) {
  let body;
  try {
    const raw = await request.text();
    if (Buffer.byteLength(raw, "utf8") > 65_536) return json({ error: "Recipe is too large." }, 413);
    body = JSON.parse(raw);
  } catch {
    return json({ error: "Send valid JSON." }, 400);
  }
  if (!body || typeof body.title !== "string" || !body.title.trim()) return json({ error: "Recipe title is required." }, 400);
  const recipe = {
    ...body,
    id: String(body.id || randomUUID()),
    title: body.title.trim().slice(0, 160),
    updatedAt: new Date().toISOString()
  };
  try {
    await ContentStore.saveRecipe(recipe);
    return json({ recipe });
  } catch (error) {
    console.error("Could not save recipe:", error.message);
    return json({ error: "Recipe storage is unavailable." }, 503);
  }
}

export async function DELETE(request) {
  if (!verifyAdmin(request)) return json({ error: "Admin sign-in required." }, 401);
  let body;
  try { body = await request.json(); }
  catch { return json({ error: "Send valid JSON." }, 400); }
  if (typeof body?.id !== "string" || !body.id) return json({ error: "Recipe id is required." }, 400);
  try {
    const deleted = await ContentStore.deleteRecipe(body.id);
    return deleted ? json({ deleted: true }) : json({ error: "Recipe not found." }, 404);
  } catch (error) {
    console.error("Could not delete recipe:", error.message);
    return json({ error: "Recipe storage is unavailable." }, 503);
  }
}
