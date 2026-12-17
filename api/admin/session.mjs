import { isAdminConfigured, json, makeAdminCookie, clearAdminCookie, matchesAdminCredentials, verifyAdmin } from "../_lib/admin-auth.mjs";

export async function GET(request) {
  const user = verifyAdmin(request);
  return user ? json({ user }) : json({ user: null }, 401);
}

export async function POST(request) {
  if (!isAdminConfigured()) return json({ error: "Admin sign-in is not configured yet." }, 503);
  let body;
  try {
    const raw = await request.text();
    if (Buffer.byteLength(raw, "utf8") > 2048) return json({ error: "Request is too large." }, 413);
    body = JSON.parse(raw);
  } catch {
    return json({ error: "Send valid JSON." }, 400);
  }
  const username = String(body?.username || "");
  const password = String(body?.password || "");
  if (!matchesAdminCredentials(username, password)) {
    return json({ error: "The username or password is incorrect." }, 401);
  }
  const user = { id: `admin:${username}`, name: username, role: "admin", authProvider: "vercel-admin" };
  return json({ user }, 200, { "Set-Cookie": makeAdminCookie(username) });
}

export async function DELETE() {
  return json({ ok: true }, 200, { "Set-Cookie": clearAdminCookie() });
}
