(() => {
  const form = document.querySelector("#assistant-form");
  if (!form) return;

  const input = document.querySelector("#textarea1");
  const diet = document.querySelector("#assistant-diet");
  const timeLimit = document.querySelector("#assistant-time");
  const generateButton = document.querySelector("#assistant-generate");
  const cancelButton = document.querySelector("#assistant-cancel");
  const status = document.querySelector("#assistant-status");
  const resultPanel = document.querySelector("#assistant-result");
  const saveButton = document.querySelector("#assistant-save");
  const PENDING_KEY = "foodie.ai.pending.v1";
  const localHost = location.hostname === "localhost" || location.hostname === "127.0.0.1";
  const apiHost = location.hostname === "localhost" ? "127.0.0.1" : location.hostname;
  const apiEndpoint = localHost && location.port && location.port !== "3000"
    ? `${location.protocol}//${apiHost}:3000/api/ai/generate-recipe`
    : "/api/ai/generate-recipe";
  let generation = 0;
  let requestController = null;
  let currentRecipe = null;
  let savedRecipeId = "";

  const getUser = () => {
    try { return JSON.parse(sessionStorage.getItem("foodie.session.v1")) || JSON.parse(localStorage.getItem("foodie.remembered-session.v1")); }
    catch { return null; }
  };
  function parseIngredients() {
    return [...new Set(input.value.split(/[,;\n]+/).map(item => item.trim().replace(/\s+/g, " ")).filter(Boolean))];
  }

  function pickImage(ingredients) {
    const text = ingredients.join(" ").toLowerCase();
    if (/pasta|noodle|rigatoni|spaghetti|rice/.test(text)) return "imgs/Pasta photo.png";
    if (/tomato|soup|bean|chickpea|spinach|greens|salad/.test(text)) return "imgs/soups.png";
    if (/egg|avocado|bread|toast/.test(text)) return "imgs/Recipe photo.png";
    return "imgs/salad.png";
  }

  function normalizeRecipe(data, ingredients) {
    const source = data?.recipe || data?.generated_recipe || data;
    const title = String(source?.title || "").trim();
    const description = String(source?.description || "").trim();
    const recipeIngredients = Array.isArray(source?.ingredients) ? source.ingredients : [];
    const instructions = Array.isArray(source?.instructions) ? source.instructions : [];
    const cookingTime = Number(source?.cookingTime ?? source?.cooking_time ?? source?.time);
    if (!title || !description || !recipeIngredients.length || !instructions.length || !Number.isFinite(cookingTime)) {
      throw new Error("The recipe service returned an incomplete recipe. Please try again.");
    }
    const normalizedIngredients = recipeIngredients.map(item => {
      if (typeof item === "string") return { amount: "", name: item.trim() };
      return { amount: String(item?.amount || ""), name: String(item?.name || "").trim() };
    }).filter(item => item.name);
    const normalizedSteps = instructions.map(step => String(step).trim()).filter(Boolean);
    if (!normalizedIngredients.length || !normalizedSteps.length) {
      throw new Error("The recipe service returned an incomplete recipe. Please try again.");
    }
    return {
      id: `ai-${crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`}`,
      title,
      description,
      category: String(source.category || "AI recipe"),
      cookingTime,
      prepTime: Number(source?.prepTime ?? source?.prep_time) || 0,
      difficulty: String(source.difficulty || "Easy"),
      servings: Number(source.servings) || 2,
      ingredients: normalizedIngredients,
      instructions: normalizedSteps,
      image: String(source.image || source.cover_image || pickImage(ingredients)),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: "generated",
      preference: diet.value
    };
  }

  function renderRecipe(recipe) {
    currentRecipe = recipe;
    document.querySelector(".assistant-saved-link")?.remove();
    resultPanel.hidden = false;
    document.querySelector("#assistant-result-image").src = recipe.image;
    document.querySelector("#assistant-result-image").alt = recipe.title;
    document.querySelector("#assistant-result-category").textContent = recipe.category.toUpperCase();
    document.querySelector("#assistant-result-title").textContent = recipe.title;
    document.querySelector("#assistant-result-description").textContent = recipe.description;
    document.querySelector("#assistant-result-time").textContent = `${recipe.cookingTime} minutes`;
    document.querySelector("#assistant-result-difficulty").textContent = recipe.difficulty;
    document.querySelector("#assistant-result-servings").textContent = `${recipe.servings} people`;
    const ingredientList = document.querySelector("#assistant-result-ingredients");
    ingredientList.replaceChildren(...recipe.ingredients.map(item => {
      const li = document.createElement("li"); li.textContent = item.name; return li;
    }));
    const steps = document.querySelector("#assistant-result-steps");
    steps.replaceChildren(...recipe.instructions.map(text => {
      const li = document.createElement("li"); li.textContent = text; return li;
    }));
    savedRecipeId = recipe.savedId || "";
    saveButton.disabled = Boolean(savedRecipeId);
    saveButton.textContent = savedRecipeId ? "Recipe saved" : "Save recipe";
    resultPanel.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function startGeneration() {
    if (requestController) return;
    let ingredients;
    try {
      ingredients = parseIngredients();
      if (!ingredients.length) throw new Error("Add at least one ingredient, separated by commas.");
      if (ingredients.some(item => item.length > 60)) throw new Error("Keep each ingredient under 60 characters.");
      if (ingredients.length > 30) throw new Error("Add no more than 30 ingredients at a time.");
    } catch (error) {
      status.textContent = error.message;
      input.focus();
      return;
    }
    const controller = new AbortController();
    requestController = controller;
    generation++;
    currentRecipe = null;
    resultPanel.hidden = true;
    status.textContent = "Creating a recipe from your ingredients...";
    generateButton.disabled = true;
    cancelButton.hidden = false;
    form.setAttribute("aria-busy", "true");
    try {
      const response = await fetch(apiEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          ingredients,
          dietary_preference: diet.value,
          time_limit: Number(timeLimit.value),
          variation: generation
        }),
        signal: controller.signal
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data?.error || data?.message || `Recipe generation failed (${response.status}). Please try again.`);
      }
      const recipe = normalizeRecipe(data, ingredients);
      renderRecipe(recipe);
      status.textContent = "Your recipe is ready. Review the ingredients and cook safely.";
    } catch (error) {
      if (error.name === "AbortError") {
        status.textContent = "Recipe generation cancelled.";
      } else if (error instanceof TypeError) {
        status.textContent = "The recipe service is unavailable right now. Please try again in a moment.";
      } else {
        status.textContent = error.message || "Couldn't generate a recipe. Please try again.";
      }
    } finally {
      if (requestController === controller) requestController = null;
      generateButton.disabled = false;
      cancelButton.hidden = true;
      form.removeAttribute("aria-busy");
    }
  }

  form.addEventListener("submit", event => { event.preventDefault(); startGeneration(); });
  cancelButton.addEventListener("click", () => {
    if (requestController) requestController.abort();
  });
  document.querySelectorAll(".assistant-prompt").forEach(button => button.addEventListener("click", () => {
    input.value = button.textContent.trim(); input.focus(); input.scrollIntoView({ behavior: "smooth", block: "center" });
  }));
  document.querySelector("#assistant-try-again").addEventListener("click", startGeneration);
  document.querySelector("#assistant-new").addEventListener("click", () => {
    resultPanel.hidden = true; status.textContent = "Change an ingredient or preference, then generate another recipe.";
    form.scrollIntoView({ behavior: "smooth", block: "start" }); input.focus();
  });

  async function saveCurrentRecipe() {
    if (!currentRecipe) return;
    const user = getUser();
    if (!user) {
      try { sessionStorage.setItem(PENDING_KEY, JSON.stringify(currentRecipe)); } catch { /* The login return still works without preserving this idea. */ }
      location.href = `login.html?next=${encodeURIComponent("namdviladaiassistenti.html")}`;
      return;
    }
    saveButton.disabled = true;
    saveButton.textContent = "Saving...";
    try {
      const saved = {
        ...currentRecipe,
        id: `ai-${crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`}`,
        userId: user.id,
        authorName: user.name,
        authorEmail: user.email,
        status: "published",
        isAiGenerated: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      if (!window.FoodieRecipes?.put) throw new Error("Recipe storage is unavailable.");
      await FoodieRecipes.put(saved);
      currentRecipe.savedId = saved.id;
      savedRecipeId = saved.id;
      sessionStorage.removeItem(PENDING_KEY);
      saveButton.textContent = "Recipe saved";
      status.textContent = "Saved to your profile and Explore.";
      const link = document.createElement("a");
      link.href = `recipe.html?id=${encodeURIComponent(saved.id)}`;
      link.className = "assistant-saved-link";
      link.textContent = "View saved recipe";
      document.querySelector(".assistant-result-actions").append(link);
    } catch {
      saveButton.disabled = false;
      saveButton.textContent = "Save recipe";
      status.textContent = "Could not save the recipe in this browser. Please try again.";
    }
  }

  saveButton.addEventListener("click", saveCurrentRecipe);

  try {
    const pending = JSON.parse(sessionStorage.getItem(PENDING_KEY) || "null");
    if (pending) {
      renderRecipe(pending);
      if (getUser()) saveCurrentRecipe();
      else status.textContent = "Sign in to save this recipe to your profile.";
    }
  } catch { /* Start with the empty assistant form if a saved idea is unavailable. */ }
})();
