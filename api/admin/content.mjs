import { ContentStore } from "../_lib/content-store.mjs";
import { json, verifyAdmin } from "../_lib/admin-auth.mjs";

export const maxDuration = 60;

export async function GET(request) {
  if (!verifyAdmin(request)) return json({ error: "Admin sign-in required." }, 401);
  try {
    const [recipes, comments] = await Promise.all([ContentStore.recipes(), ContentStore.comments()]);
    return json({ recipes, comments });
  } catch (error) {
    console.error("Could not read admin content:", error.message);
    return json({ error: "Could not load site content." }, 503);
  }
}

export async function DELETE(request) {
  if (!verifyAdmin(request)) return json({ error: "Admin sign-in required." }, 401);
  let body;
  try { body = await request.json(); }
  catch { return json({ error: "Send valid JSON." }, 400); }
  if (!["recipes", "comments"].includes(body?.kind)) return json({ error: "Choose recipes or comments." }, 400);
  try {
    const deleted = await ContentStore.deleteAll(body.kind);
    return json({ deleted });
  } catch (error) {
    console.error("Could not delete admin content:", error.message);
    return json({ error: "Could not delete site content." }, 503);
  }
}
