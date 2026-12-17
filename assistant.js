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
  let timer = 0;
  let generation = 0;
  let currentRecipe = null;
  let savedRecipeId = "";

  const getUser = () => {
    try { return JSON.parse(sessionStorage.getItem("foodie.session.v1")) || JSON.parse(localStorage.getItem("foodie.remembered-session.v1")); }
    catch { return null; }
  };
  const titleCase = value => value.replace(/\b\w/g, letter => letter.toUpperCase());

  function parseIngredients() {
    return [...new Set(input.value.split(/[,;\n]+/).map(item => item.trim().replace(/\s+/g, " ")).filter(Boolean))];
  }

  function preferenceConflict(ingredient, preference) {
    const value = ingredient.toLowerCase();
    const animal = /\b(beef|pork|chicken|turkey|lamb|bacon|ham|sausage|fish|salmon|tuna|shrimp|prawn|seafood|meat)\b/;
    const dairyOrEgg = /\b(milk|cheese|feta|ricotta|yogurt|butter|cream|egg|eggs|whey|ghee)\b/;
    const gluten = /\b(wheat|flour|bread|pasta|noodle|couscous|barley|rye|seitan)\b/;
    if ((preference === "vegetarian" || preference === "vegan") && animal.test(value)) return true;
    if (preference === "vegan" && (dairyOrEgg.test(value) || /\bhoney\b/.test(value))) return true;
    if (preference === "gluten-free" && gluten.test(value) && !/gluten[- ]free/.test(value)) return true;
    return false;
  }

  function pickImage(ingredients) {
    const text = ingredients.join(" ").toLowerCase();
    if (/pasta|noodle|rigatoni|spaghetti|rice/.test(text)) return "imgs/Pasta photo.png";
    if (/tomato|soup|bean|chickpea|spinach|greens|salad/.test(text)) return "imgs/soups.png";
    if (/egg|avocado|bread|toast/.test(text)) return "imgs/Recipe photo.png";
    return "imgs/Salad.png";
  }

  function makeRecipe(variation) {
    const ingredients = parseIngredients();
    if (!ingredients.length) throw new Error("Add at least one ingredient, separated by commas.");
    const preference = diet.value;
    const excluded = ingredients.filter(item => preferenceConflict(item, preference));
    const used = ingredients.filter(item => !preferenceConflict(item, preference));
    if (!used.length) throw new Error(`Those ingredients don't match the ${diet.options[diet.selectedIndex].text.toLowerCase()} preference. Change the preference or ingredient list.`);

    const limit = Number(timeLimit.value) || 30;
    const first = titleCase(used[0]);
    const second = used[1] ? titleCase(used[1]) : "";
    const titles = second ? [
      `${first} & ${second} kitchen bowl`,
      `Quick ${first} skillet with ${second}`,
      `Fresh ${first} and ${second} toss`
    ] : [
      `${first} kitchen bowl`,
      `Quick ${first} skillet`,
      `Fresh ${first} plate`
    ];
    const dietaryPhrase = preference === "none" ? "" : ` A ${diet.options[diet.selectedIndex].text.toLowerCase()} idea`;
    const exclusionNote = excluded.length ? ` I left out ${excluded.join(", ")} to match your preference.` : "";
    const category = preference === "vegetarian" || preference === "vegan" ? "Vegetarian" : preference === "gluten-free" ? "Gluten-free" : "Quick & easy";
    const cookingTime = Math.min(limit, used.length > 6 ? Math.max(20, limit - 5) : Math.min(limit, 25));
    const time = Math.max(5, cookingTime);
    const namedIngredients = used.map(name => ({ amount: "as needed", name }));
    const joined = used.join(", ");
    const methods = [
      [
        `Rinse and prepare ${joined}. Cut larger ingredients into even pieces.`,
        "Warm a pan over medium heat. Add the firmest ingredients first and stir often; use a splash of water or oil if needed.",
        "Add the remaining ingredients and cook until everything is tender and heated through. Season to taste with pantry staples.",
        "Taste, adjust the seasoning, and serve warm."
      ],
      [
        `Rinse and prepare ${joined}. Cut larger ingredients into even pieces.`,
        "Add the ingredients that take longest to a pot with a small splash of water. Cover and simmer gently, stirring occasionally.",
        "Stir in the quicker-cooking ingredients and continue until everything is tender and safely cooked through.",
        "Season to taste and serve in warm bowls."
      ],
      [
        `Rinse and prepare ${joined}. Keep the pieces a similar size so they cook evenly.`,
        "Cook the firmer ingredients in a pan first, then transfer them to a plate while softer ingredients cook.",
        "Return everything to the pan and toss together until hot throughout. Add a splash of water if the pan gets dry.",
        "Taste, season with pantry staples, and serve right away."
      ]
    ];
    const steps = methods[variation % methods.length];
    return {
      id: `ai-${crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`}`,
      title: titles[variation % titles.length],
      description: `${dietaryPhrase} made around ${used.slice(0, 3).join(", ")}. Ready in about ${time} minutes, with room to make it your own.${exclusionNote}`.trim(),
      category,
      cookingTime: time,
      difficulty: used.length > 6 ? "Medium" : "Easy",
      servings: 2,
      ingredients: namedIngredients,
      instructions: steps,
      image: pickImage(used),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: "generated",
      preference,
      excludedIngredients: excluded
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

  function startGeneration() {
    try {
      const ingredients = parseIngredients();
      if (!ingredients.length) throw new Error("Add at least one ingredient, separated by commas.");
      if (ingredients.some(item => item.length > 60)) throw new Error("Keep each ingredient under 60 characters.");
    } catch (error) {
      status.textContent = error.message;
      input.focus();
      return;
    }
    const run = ++generation;
    currentRecipe = null;
    resultPanel.hidden = true;
    status.textContent = "Finding a recipe idea from your ingredients...";
    generateButton.disabled = true;
    cancelButton.hidden = false;
    timer = window.setTimeout(() => {
      if (run !== generation) return;
      try {
        const recipe = makeRecipe(run - 1);
        renderRecipe(recipe);
        status.textContent = "Your recipe idea is ready. This assistant currently uses a local recipe helper and isn't connected to an AI service.";
      } catch (error) {
        status.textContent = error.message || "Couldn't make a recipe from those ingredients. Try changing the preference or ingredient list.";
      } finally {
        generateButton.disabled = false;
        cancelButton.hidden = true;
        timer = 0;
      }
    }, 550);
  }

  form.addEventListener("submit", event => { event.preventDefault(); startGeneration(); });
  cancelButton.addEventListener("click", () => {
    if (timer) window.clearTimeout(timer);
    timer = 0; generation++; generateButton.disabled = false; cancelButton.hidden = true;
    status.textContent = "Recipe generation cancelled.";
  });
  document.querySelectorAll(".assistant-prompt").forEach(button => button.addEventListener("click", () => {
    input.value = button.textContent.trim(); input.focus(); input.scrollIntoView({ behavior: "smooth", block: "center" });
  }));
  document.querySelector("#assistant-try-again").addEventListener("click", startGeneration);
  document.querySelector("#assistant-new").addEventListener("click", () => {
    resultPanel.hidden = true; status.textContent = "Change an ingredient or preference, then generate another recipe.";
    form.scrollIntoView({ behavior: "smooth", block: "start" }); input.focus();
  });

  saveButton.addEventListener("click", async () => {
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
  });

  try {
    const pending = JSON.parse(sessionStorage.getItem(PENDING_KEY) || "null");
    if (pending) { renderRecipe(pending); sessionStorage.removeItem(PENDING_KEY); status.textContent = "Sign in to save this recipe to your profile."; }
  } catch { /* Start with the empty assistant form if a saved idea is unavailable. */ }
})();
