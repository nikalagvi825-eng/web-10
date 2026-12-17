import { del, get, list, put } from "@vercel/blob";

const ROOT = "foodie-v1";

function safePart(value) {
  return encodeURIComponent(String(value));
}

function recipePath(id) {
  return `${ROOT}/recipes/${safePart(id)}.json`;
}

function commentPath(recipeId, id) {
  return `${ROOT}/comments/${safePart(recipeId)}/${safePart(id)}.json`;
}

async function readJson(url) {
  const result = await get(url, { access: "private", useCache: false });
  if (!result || result.statusCode !== 200) return null;
  return JSON.parse(await new Response(result.stream).text());
}

async function listAll(prefix) {
  const blobs = [];
  let cursor;
  do {
    const page = await list({ prefix, cursor, limit: 1000 });
    blobs.push(...page.blobs);
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return blobs;
}

async function readMany(prefix) {
  const blobs = await listAll(prefix);
  const records = await Promise.all(blobs.map(blob => readJson(blob.url)));
  return records.filter(Boolean);
}

async function write(path, value) {
  await put(path, JSON.stringify(value), {
    access: "private",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
    cacheControlMaxAge: 0
  });
}

export const ContentStore = {
  async recipes() {
    return readMany(`${ROOT}/recipes/`);
  },
  async recipe(id) {
    return readJson(recipePath(id));
  },
  async saveRecipe(recipe) {
    await write(recipePath(recipe.id), recipe);
    return recipe;
  },
  async deleteRecipe(id) {
    const current = await this.recipe(id);
    if (current) await del(recipePath(id));
    return Boolean(current);
  },
  async comments(recipeId) {
    const prefix = recipeId
      ? `${ROOT}/comments/${safePart(recipeId)}/`
      : `${ROOT}/comments/`;
    return readMany(prefix);
  },
  async comment(recipeId, id) {
    return readJson(commentPath(recipeId, id));
  },
  async saveComment(comment) {
    await write(commentPath(comment.recipeId, comment.id), comment);
    return comment;
  },
  async deleteComment(recipeId, id) {
    const current = await this.comment(recipeId, id);
    if (current) await del(commentPath(recipeId, id));
    return Boolean(current);
  },
  async deleteAll(kind) {
    const prefix = kind === "recipes" ? `${ROOT}/recipes/` : `${ROOT}/comments/`;
    const blobs = await listAll(prefix);
    for (let offset = 0; offset < blobs.length; offset += 50) {
      await del(blobs.slice(offset, offset + 50).map(blob => blob.url));
    }
    return blobs.length;
  }
};
