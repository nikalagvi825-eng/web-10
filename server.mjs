import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL(".", import.meta.url)));
let port = 3000;
let model = "gpt-6-luna";
const allowedDiets = new Set(["none", "vegetarian", "vegan", "gluten-free"]);
const allowedTimes = new Set([15, 30, 45, 60]);
const aiRequestsByIp = new Map();
const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf"
};

async function loadLocalEnv() {
  try {
    const text = await readFile(join(root, ".env"), "utf8");
    for (const line of text.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
      if (!match || match[1] in process.env) continue;
      const value = match[2].replace(/^(["'])(.*)\1$/, "$2");
      process.env[match[1]] = value;
    }
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

function sendJson(response, status, body, extraHeaders = {}) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    ...extraHeaders
  });
  response.end(JSON.stringify(body));
}

function allowAiRequest(ip) {
  const now = Date.now();
  const recent = (aiRequestsByIp.get(ip) || []).filter(time => now - time < 60_000);
  if (recent.length >= 8) {
    aiRequestsByIp.set(ip, recent);
    return false;
  }
  recent.push(now);
  aiRequestsByIp.set(ip, recent);
  if (aiRequestsByIp.size > 1000) {
    for (const [address, timestamps] of aiRequestsByIp) {
      if (!timestamps.some(time => now - time < 60_000)) aiRequestsByIp.delete(address);
    }
  }
  return true;
}

async function readJson(request, maxBytes = 16_384) {
  let size = 0;
  const chunks = [];
  for await (const chunk of request) {
    size += chunk.length;
    if (size > maxBytes) throw Object.assign(new Error("Request body is too large."), { status: 413 });
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw Object.assign(new Error("Send a valid JSON request."), { status: 400 });
  }
}

function validateRequest(body) {
  const ingredients = body?.ingredients;
  const diet = body?.dietary_preference;
  const timeLimit = Number(body?.time_limit);
  if (!Array.isArray(ingredients) || ingredients.length < 1 || ingredients.length > 30 ||
      ingredients.some(item => typeof item !== "string" || !item.trim() || item.trim().length > 60)) {
    throw Object.assign(new Error("Add between 1 and 30 ingredients, each up to 60 characters."), { status: 400 });
  }
  if (!allowedDiets.has(diet)) {
    throw Object.assign(new Error("Choose a supported dietary preference."), { status: 400 });
  }
  if (!allowedTimes.has(timeLimit)) {
    throw Object.assign(new Error("Choose a supported cooking time."), { status: 400 });
  }
  const variation = Number.isInteger(Number(body?.variation)) ? Number(body.variation) : 0;
  return { ingredients: ingredients.map(item => item.trim()), diet, timeLimit, variation };
}

const recipeSchema = {
  type: "object",
  properties: {
    title: { type: "string" },
    description: { type: "string" },
    category: { type: "string" },
    cooking_time: { type: "integer" },
    prep_time: { type: "integer" },
    difficulty: { type: "string", enum: ["Easy", "Medium", "Hard"] },
    servings: { type: "integer" },
    ingredients: {
      type: "array",
      items: {
        type: "object",
        properties: { amount: { type: "string" }, name: { type: "string" } },
        required: ["amount", "name"],
        additionalProperties: false
      }
    },
    instructions: { type: "array", items: { type: "string" } }
  },
  required: ["title", "description", "category", "cooking_time", "prep_time", "difficulty", "servings", "ingredients", "instructions"],
  additionalProperties: false
};

async function generateRecipe(request, response, corsHeaders = {}) {
  if (!process.env.OPENAI_API_KEY) {
    sendJson(response, 503, { error: "AI is not configured yet. Add OPENAI_API_KEY to the local .env file and restart the server." }, corsHeaders);
    return;
  }

  let input;
  try {
    input = validateRequest(await readJson(request));
  } catch (error) {
    sendJson(response, error.status || 400, { error: error.message }, corsHeaders);
    return;
  }

  const instructions = [
    "You are Foodie's practical recipe assistant.",
    "Create one safe, realistic recipe using the user's available ingredients as the main ingredients.",
    "Respect the dietary preference and the maximum cooking time. Do not claim medical or nutrition benefits.",
    "Use clear, concise cooking steps. Mention food safety when relevant.",
    "For vegetarian, vegan, or gluten-free requests, ensure every ingredient in the recipe follows that preference."
  ].join(" ");
  const userInput = JSON.stringify({
    ingredients: input.ingredients,
    dietary_preference: input.diet,
    maximum_cooking_time_minutes: input.timeLimit,
    variation: input.variation
  });
  const upstreamController = new AbortController();
  const timeout = setTimeout(() => upstreamController.abort(), 45_000);
  response.on("close", () => {
    if (!response.writableEnded) upstreamController.abort();
  });

  try {
    const upstream = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        instructions,
        input: userInput,
        store: false,
        max_output_tokens: 1100,
        text: { format: { type: "json_schema", name: "recipe", strict: true, schema: recipeSchema } }
      }),
      signal: upstreamController.signal
    });
    const result = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      console.error("OpenAI API request failed:", upstream.status, result?.error?.code || "unknown_error");
      sendJson(response, upstream.status === 429 ? 429 : 502, {
        error: upstream.status === 429
          ? "The AI service is busy or its usage limit has been reached. Please try again later."
          : "The AI service could not generate a recipe. Please try again."
      }, corsHeaders);
      return;
    }
    const outputText = (result.output || [])
      .flatMap(item => item.content || [])
      .find(item => item.type === "output_text")?.text;
    if (!outputText) throw new Error("The AI service returned no recipe.");
    const recipe = JSON.parse(outputText);
    if (!Number.isInteger(recipe.cooking_time) || recipe.cooking_time < 1 || recipe.cooking_time > input.timeLimit) {
      throw new Error("The AI service returned a recipe outside the selected time limit.");
    }
    if (!Number.isInteger(recipe.prep_time) || recipe.prep_time < 0 || recipe.prep_time > recipe.cooking_time) {
      throw new Error("The AI service returned an invalid prep time.");
    }
    sendJson(response, 200, { recipe }, corsHeaders);
  } catch (error) {
    if (upstreamController.signal.aborted && !response.writableEnded && !response.destroyed) {
      sendJson(response, 504, { error: "Recipe generation took too long. Please try again." }, corsHeaders);
    } else if (!response.writableEnded && !response.destroyed) {
      console.error("Could not process AI recipe response:", error.message);
      sendJson(response, 502, { error: "The AI service returned an invalid recipe. Please try again." }, corsHeaders);
    }
  } finally {
    clearTimeout(timeout);
  }
}

async function serveStatic(request, response, pathname) {
  let decoded;
  try { decoded = decodeURIComponent(pathname); }
  catch { response.writeHead(400).end("Bad request"); return; }
  const relativePath = decoded === "/" ? "index.html" : decoded.replace(/^\/+/, "");
  const filePath = resolve(root, relativePath);
  if (filePath !== root && !filePath.startsWith(`${root}${sep}`)) {
    response.writeHead(403).end("Forbidden");
    return;
  }
  if (relativePath.split(/[\\/]/).some(part => part.startsWith("."))) {
    response.writeHead(404).end("Not found");
    return;
  }
  try {
    const info = await stat(filePath);
    if (!info.isFile()) throw new Error("Not a file");
    const content = await readFile(filePath);
    response.writeHead(200, {
      "Content-Type": mimeTypes[extname(filePath).toLowerCase()] || "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
      "Content-Length": content.length
    });
    response.end(request.method === "HEAD" ? undefined : content);
  } catch {
    response.writeHead(404).end("Not found");
  }
}

await loadLocalEnv();
model = process.env.OPENAI_MODEL || model;
port = Number(process.env.PORT) || port;
createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);
  if (url.pathname === "/api/ai/generate-recipe") {
    const origin = request.headers.origin || "";
    const localOrigin = /^https?:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin);
    const corsHeaders = localOrigin ? {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin"
    } : {};
    if (origin && !localOrigin) {
      sendJson(response, 403, { error: "Cross-origin requests are not allowed." });
      return;
    }
    if (request.method === "OPTIONS") {
      response.writeHead(204, { ...corsHeaders, "Access-Control-Max-Age": "600" }).end();
      return;
    }
    if (request.method !== "POST") {
      sendJson(response, 405, { error: "Method not allowed." }, corsHeaders);
      return;
    }
    if (!allowAiRequest(request.socket.remoteAddress || "unknown")) {
      sendJson(response, 429, { error: "Too many recipe requests. Please wait a minute and try again." }, corsHeaders);
      return;
    }
    await generateRecipe(request, response, corsHeaders);
    return;
  }
  if (url.pathname.startsWith("/api/")) {
    sendJson(response, 404, { error: "API route not found." });
    return;
  }
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" }).end("Method not allowed");
    return;
  }
  await serveStatic(request, response, url.pathname);
}).listen(port, "127.0.0.1", () => {
  console.log(`Foodie is running at http://localhost:${port}`);
});
