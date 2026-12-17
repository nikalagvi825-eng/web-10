import { createHmac, timingSafeEqual } from "node:crypto";

const COOKIE_NAME = "__Host-foodie-admin";
const SESSION_SECONDS = 60 * 60 * 12;

export function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers }
  });
}

function safeEqual(left, right) {
  const a = Buffer.from(String(left));
  const b = Buffer.from(String(right));
  return a.length === b.length && timingSafeEqual(a, b);
}

function sign(value) {
  return createHmac("sha256", process.env.ADMIN_SESSION_SECRET).update(value).digest("base64url");
}

export function makeAdminCookie(username) {
  const payload = Buffer.from(JSON.stringify({ username, expiresAt: Date.now() + SESSION_SECONDS * 1000 })).toString("base64url");
  const token = `${payload}.${sign(payload)}`;
  return `${COOKIE_NAME}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_SECONDS}`;
}

export function clearAdminCookie() {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
}

export function verifyAdmin(request) {
  if (!process.env.ADMIN_SESSION_SECRET || !process.env.FOODIE_ADMIN_USERNAME) return null;
  const cookieHeader = request.headers.get("cookie") || "";
  const token = cookieHeader.split(";").map(part => part.trim()).find(part => part.startsWith(`${COOKIE_NAME}=`))?.slice(COOKIE_NAME.length + 1);
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  try {
    if (!safeEqual(signature, sign(payload))) return null;
    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (session.username !== process.env.FOODIE_ADMIN_USERNAME || session.expiresAt <= Date.now()) return null;
    return { id: `admin:${session.username}`, name: session.username, role: "admin" };
  } catch {
    return null;
  }
}

export function isAdminConfigured() {
  return Boolean(process.env.FOODIE_ADMIN_USERNAME && process.env.FOODIE_ADMIN_PASSWORD && process.env.ADMIN_SESSION_SECRET);
}

export function matchesAdminCredentials(username, password) {
  return safeEqual(username, process.env.FOODIE_ADMIN_USERNAME || "") &&
    safeEqual(password, process.env.FOODIE_ADMIN_PASSWORD || "");
}
