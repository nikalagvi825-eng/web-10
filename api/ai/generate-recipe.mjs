const allowedDiets = new Set(["none", "vegetarian", "vegan", "gluten-free"]);
const allowedTimes = new Set([15, 30, 45, 60]);
const requestsByIp = new Map();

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

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

function allowRequest(ip) {
  const now = Date.now();
  const recent = (requestsByIp.get(ip) || []).filter(time => now - time < 60_000);
  if (recent.length >= 8) {
    requestsByIp.set(ip, recent);
    return false;
  }
  recent.push(now);
  requestsByIp.set(ip, recent);
  if (requestsByIp.size > 1000) {
    for (const [address, times] of requestsByIp) {
      if (!times.some(time => now - time < 60_000)) requestsByIp.delete(address);
    }
  }
  return true;
}

function validate(body) {
  const ingredients = body?.ingredients;
  const timeLimit = Number(body?.time_limit);
  if (!Array.isArray(ingredients) || ingredients.length < 1 || ingredients.length > 30 ||
      ingredients.some(item => typeof item !== "string" || !item.trim() || item.trim().length > 60)) {
    throw Object.assign(new Error("Add between 1 and 30 ingredients, each up to 60 characters."), { status: 400 });
  }
  if (!allowedDiets.has(body?.dietary_preference)) {
    throw Object.assign(new Error("Choose a supported dietary preference."), { status: 400 });
  }
  if (!allowedTimes.has(timeLimit)) {
    throw Object.assign(new Error("Choose a supported cooking time."), { status: 400 });
  }
  return {
    ingredients: ingredients.map(item => item.trim()),
    diet: body.dietary_preference,
    timeLimit,
    variation: Number.isInteger(Number(body?.variation)) ? Number(body.variation) : 0
  };
}

export const maxDuration = 60;

export default async function handler(request) {
  if (request.method !== "POST") {
    return json({ error: "Method not allowed." }, 405);
  }
  if (!process.env.OPENAI_API_KEY) {
    return json({ error: "AI is not configured. Add OPENAI_API_KEY in your Vercel project settings and redeploy." }, 503);
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!allowRequest(ip)) {
    return json({ error: "Too many recipe requests. Please wait a minute and try again." }, 429);
  }

  let input;
  try {
    const bodyText = await request.text();
    if (Buffer.byteLength(bodyText, "utf8") > 16_384) {
      return json({ error: "Request body is too large." }, 413);
    }
    input = validate(JSON.parse(bodyText));
  } catch (error) {
    return json({ error: error.status ? error.message : "Send a valid JSON request." }, error.status || 400);
  }

  const instructions = [
    "You are Foodie's practical recipe assistant.",
    "Create one safe, realistic recipe using the user's available ingredients as the main ingredients.",
    "Respect the dietary preference and the maximum cooking time. Do not claim medical or nutrition benefits.",
    "Use clear, concise cooking steps. Mention food safety when relevant.",
    "For vegetarian, vegan, or gluten-free requests, ensure every ingredient in the recipe follows that preference."
  ].join(" ");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 55_000);

  try {
    const upstream = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-6-luna",
        instructions,
        input: JSON.stringify({
          ingredients: input.ingredients,
          dietary_preference: input.diet,
          maximum_cooking_time_minutes: input.timeLimit,
          variation: input.variation
        }),
        store: false,
        max_output_tokens: 1100,
        text: { format: { type: "json_schema", name: "recipe", strict: true, schema: recipeSchema } }
      }),
      signal: controller.signal
    });
    const result = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      console.error("OpenAI API request failed:", upstream.status, result?.error?.code || "unknown_error");
      return json({
        error: upstream.status === 429
          ? "The AI service is busy or its usage limit has been reached. Please try again later."
          : "The AI service could not generate a recipe. Please check your API configuration and try again."
      }, upstream.status === 429 ? 429 : 502);
    }

    const outputText = (result.output || [])
      .flatMap(item => item.content || [])
      .find(item => item.type === "output_text")?.text;
    if (!outputText) throw new Error("The AI service returned no recipe.");
    const recipe = JSON.parse(outputText);
    if (!Number.isInteger(recipe.cooking_time) || recipe.cooking_time < 1 || recipe.cooking_time > input.timeLimit ||
        !Number.isInteger(recipe.prep_time) || recipe.prep_time < 0 || recipe.prep_time > recipe.cooking_time) {
      throw new Error("The AI service returned an invalid recipe.");
    }
    return json({ recipe });
  } catch (error) {
    console.error("Could not process AI recipe response:", error.message);
    return json({
      error: controller.signal.aborted
        ? "Recipe generation took too long. Please try again."
        : "The AI service returned an invalid recipe. Please try again."
    }, controller.signal.aborted ? 504 : 502);
  } finally {
    clearTimeout(timeout);
  }
}
