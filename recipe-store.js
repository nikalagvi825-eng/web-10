(() => {
  async function request(url, options) {
    const response = await fetch(url, {
      headers: { Accept: "application/json", ...(options?.body ? { "Content-Type": "application/json" } : {}) },
      credentials: "same-origin",
      ...options
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Recipe storage failed (${response.status}).`);
    return data;
  }

  window.FoodieRecipes = {
    async get(id) {
      const data = await request(`/api/recipes?id=${encodeURIComponent(id)}`);
      return data.recipe;
    },
    async all() {
      const data = await request("/api/recipes");
      return data.recipes || [];
    },
    async put(recipe) {
      const data = await request("/api/recipes", { method: "POST", body: JSON.stringify(recipe) });
      return data.recipe;
    },
    async remove(id) {
      return request("/api/recipes", { method: "DELETE", body: JSON.stringify({ id }) });
    }
  };
})();
