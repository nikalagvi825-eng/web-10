(() => {
  const params = new URLSearchParams(location.search);
  const recipeId = params.get("id");
  const staticTitle = params.get("title");
  const staticRecipes = {
    "Lemon ricotta pasta": { category: "Vegetarian", image: "imgs/Pasta photo.png", author: "Emma Wilson", time: 25, prepTime: 10, servings: 4, description: "Creamy, bright and ready in 25 minutes. A little sunshine for the dinner table.", ingredients: [["400 g", "rigatoni pasta"], ["250 g", "ricotta"], ["1", "lemon, zest and juice"], ["100 g", "baby spinach"], ["100 g", "frozen peas"], ["40 g", "grated Parmesan"], ["2 tbsp", "olive oil"], ["", "Salt, pepper & fresh basil"]], instructions: ["Cook the rigatoni in salted boiling water. Add peas for the final 2 minutes, reserve a mug of pasta water, then drain.", "Whisk ricotta with lemon zest and juice, olive oil, Parmesan, salt and black pepper.", "Toss the hot pasta, peas and spinach with the sauce. Add pasta water until silky.", "Serve with fresh basil, extra Parmesan and lemon zest."] },
    "Mediterranean chickpea salad": { category: "Lunch", image: "imgs/Salad.png", author: "Sofia Chen", time: 15, servings: 2, description: "A bright, crunchy chickpea salad for an easy lunch.", ingredients: [["1 can", "chickpeas"], ["1", "cucumber"], ["1 cup", "cherry tomatoes"], ["½", "red onion"], ["2 tbsp", "olive oil and lemon juice"]], instructions: ["Rinse and drain the chickpeas. Chop the vegetables.", "Toss everything with olive oil, lemon juice, salt and pepper.", "Let the salad sit for five minutes, then serve."] },
    "Lemon herb salmon": { category: "Dinner", image: "imgs/salmon.png", author: "James Oliver", time: 35, servings: 2, description: "Tender salmon with fresh herbs and a simple lemon finish.", ingredients: [["2", "salmon fillets"], ["1", "lemon"], ["1 tbsp", "olive oil"], ["2 tbsp", "chopped fresh herbs"], ["", "Salt and black pepper"]], instructions: ["Heat the oven to 200°C and line a baking tray.", "Brush salmon with olive oil and season with herbs, salt and pepper.", "Bake for 12 to 15 minutes, then finish with fresh lemon."] },
    "The perfect avocado toast": { category: "Breakfast", image: "imgs/Recipe photo.png", author: "Emma Wilson", time: 10, servings: 2, description: "Crisp sourdough, creamy avocado and a little chili for a quick breakfast.", ingredients: [["2 slices", "sourdough bread"], ["1", "ripe avocado"], ["½", "lemon"], ["", "Chili flakes, salt and pepper"]], instructions: ["Toast the sourdough until golden.", "Mash avocado with lemon juice, salt and pepper.", "Spread over toast and finish with chili flakes."] },
    "Sunday morning pancakes": { category: "Breakfast", image: "imgs/Pancakes.png", author: "Sofia Chen", time: 20, servings: 4, description: "Soft, golden pancakes made for a slow weekend morning.", ingredients: [["1½ cups", "flour"], ["1 cup", "milk"], ["1", "egg"], ["2 tbsp", "melted butter"], ["1 tbsp", "sugar"]], instructions: ["Whisk flour and sugar in a bowl. Add milk, egg and melted butter.", "Cook small ladles of batter in a buttered pan until bubbles appear.", "Flip and cook until golden. Serve warm."] },
    "Roasted tomato soup": { category: "Comfort Food", image: "imgs/soups.png", author: "Emma Wilson", time: 40, servings: 4, description: "Slow-roasted tomatoes make this cozy soup extra rich and sweet.", ingredients: [["800 g", "ripe tomatoes"], ["1", "onion"], ["3 cloves", "garlic"], ["500 ml", "vegetable stock"], ["2 tbsp", "olive oil"]], instructions: ["Roast tomatoes, onion and garlic with olive oil until soft and caramelized.", "Transfer to a pot, add stock and simmer for 10 minutes.", "Blend until smooth, season to taste and serve warm."] },
    "Brown butter cookies": { category: "Dessert", image: "imgs/Cookies.png", author: "James Oliver", time: 30, servings: 12, description: "Chewy cookies with toasted butter and crisp, golden edges.", ingredients: [["170 g", "butter"], ["1 cup", "brown sugar"], ["1", "egg"], ["1½ cups", "flour"], ["½ cup", "chocolate chips"]], instructions: ["Brown the butter in a saucepan and cool for 10 minutes.", "Mix with sugar and egg, then fold in flour and chocolate chips.", "Scoop onto a tray and bake at 180°C for 10 to 12 minutes."] },
    "Garden lunch bowl": { category: "Vegetarian", image: "imgs/Salad.png", author: "Sofia Chen", time: 15, servings: 2, description: "A fresh lunch bowl full of crisp vegetables and chickpeas.", ingredients: [["1 cup", "cooked grains"], ["1 cup", "chickpeas"], ["1", "cucumber"], ["1 cup", "greens"], ["2 tbsp", "lemon dressing"]], instructions: ["Divide the grains and greens between two bowls.", "Add chickpeas and sliced vegetables.", "Drizzle with lemon dressing and serve."] },
    "Creamy spring rigatoni": { category: "Dinner", image: "imgs/Pasta photo.png", author: "Emma Wilson", time: 25, servings: 4, description: "A creamy spring pasta with peas, spinach and bright lemon.", ingredients: [["400 g", "rigatoni"], ["100 g", "peas"], ["100 g", "spinach"], ["200 g", "ricotta"], ["1", "lemon"]], instructions: ["Boil rigatoni until al dente and save a cup of pasta water.", "Stir ricotta, lemon zest and juice together.", "Toss pasta with peas, spinach and ricotta. Loosen with pasta water."] }
  };

  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  };
  const getSession = () => {
    try { return JSON.parse(sessionStorage.getItem("foodie.session.v1")) || JSON.parse(localStorage.getItem("foodie.remembered-session.v1")); }
    catch { return null; }
  };

  function confirmPopup(titleText, messageText, confirmText) {
    return new Promise(resolve => {
      const dialog = document.createElement("dialog");
      dialog.className = "foodie-confirm-popup";
      dialog.setAttribute("aria-labelledby", "foodie-confirm-title");
      dialog.setAttribute("aria-describedby", "foodie-confirm-message");
      const content = element("div", "foodie-confirm-content");
      content.append(element("p", "foodie-confirm-eyebrow", "FOODIE CONFIRMATION"));
      content.append(element("h2", "", titleText));
      const message = element("p", "foodie-confirm-message", messageText);
      message.id = "foodie-confirm-message";
      content.lastElementChild.id = "foodie-confirm-title";
      const actions = element("div", "foodie-confirm-actions");
      const cancel = element("button", "foodie-confirm-cancel", "Cancel");
      cancel.type = "button";
      const confirm = element("button", "foodie-confirm-delete", confirmText);
      confirm.type = "button";
      actions.append(cancel, confirm);
      content.append(message, actions);
      dialog.append(content);
      let settled = false;
      const finish = answer => {
        if (settled) return;
        settled = true;
        if (dialog.open) dialog.close();
        dialog.remove();
        resolve(answer);
      };
      cancel.addEventListener("click", () => finish(false));
      confirm.addEventListener("click", () => finish(true));
      dialog.addEventListener("click", event => { if (event.target === dialog) finish(false); });
      dialog.addEventListener("close", () => finish(false));
      document.body.append(dialog);
      dialog.showModal();
      cancel.focus();
    });
  }

  function clearExistingCommentsOnce() {
    const marker = "foodie.comments.legacy-cleanup.v1";
    try {
      if (localStorage.getItem(marker) === "done") return 0;
      const keys = Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index))
        .filter(key => key && key.startsWith("foodie.comments."));
      let removed = 0;
      keys.forEach(key => {
        try { removed += JSON.parse(localStorage.getItem(key) || "[]").length; } catch { /* Remove unreadable old comment data too. */ }
        localStorage.removeItem(key);
      });
      localStorage.setItem(marker, "done");
      return removed;
    } catch { return 0; }
  }
  const removedOldCommentCount = clearExistingCommentsOnce();

  function render(recipe) {
    document.title = `${recipe.title} | Foodie`;
    document.querySelector(".pirvelidivhere p").textContent = `Explore  /  ${recipe.category}  /  ${recipe.title}`;
    document.querySelector(".assistant-intro .assistant-eyebrow").textContent = recipe.category.toUpperCase();
    document.querySelector(".assistant-intro h2").textContent = recipe.title;
    document.querySelector(".assistant-intro p:not(.assistant-eyebrow)").textContent = recipe.description || "A recipe to share around the table.";
    document.querySelector("#emakuna").textContent = recipe.authorName || recipe.author || "Foodie cook";
    const rating = Number(recipe.rating) || 0;
    const ratingCount = Number(recipe.ratingCount) || 0;
    const isBuiltInRecipe = !recipeId && Boolean(staticTitle);
    document.querySelector("#shepaseba").textContent = isBuiltInRecipe
      ? "·  4.9 (48 reviews)"
      : ratingCount ? `·  ${rating.toFixed(1)} (${ratingCount} reviews)` : "·  New recipe · No reviews yet";
    const image = document.querySelector("#didipasta");
    if (recipe.photo instanceof Blob) {
      if (image.dataset.objectUrl) URL.revokeObjectURL(image.dataset.objectUrl);
      image.dataset.objectUrl = URL.createObjectURL(recipe.photo);
      image.src = image.dataset.objectUrl;
    } else if (recipe.image) image.src = recipe.image;
    image.alt = recipe.title;
    const stats = document.querySelectorAll("#bevrip .dro");
    stats[0].textContent = `${recipe.cookingTime || recipe.time} minutes`;
    stats[1].textContent = `${recipe.prepTime ?? "—"} / ${recipe.cookingTime || recipe.time} MIN`;
    stats[2].textContent = recipe.difficulty || "Easy";
    stats[3].textContent = `${recipe.servings || 2} people`;

    const ingredients = document.querySelector(".ingridientebi .chekboxebi").parentElement;
    ingredients.querySelectorAll(".chekboxebi").forEach(node => node.remove());
    ingredients.querySelector(".greendiv").before(...recipe.ingredients.map((item, index) => {
      const row = element("div", "chekboxebi");
      const label = element("label", "", `${item.amount ? `${item.amount} ` : ""}${item.name}`);
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox"; checkbox.id = `ingredient-${index}`;
      label.htmlFor = checkbox.id;
      row.append(label, checkbox);
      return row;
    }));
    document.querySelector(".ingridientebi > p").textContent = `For ${recipe.servings || 2} servings`;

    const steps = document.querySelector(".recipe-steps");
    steps.replaceChildren(...recipe.instructions.map((text, index) => {
      const li = document.createElement("li");
      const heading = element("h3");
      heading.append(element("span", "", String(index + 1).padStart(2, "0")), document.createTextNode(`  – ${index === 0 ? "Let's get started" : "Step by step"}`));
      li.append(heading, element("p", "", text));
      return li;
    }));
    const saveButton = document.querySelector(".assistant-primary");
    saveButton.textContent = "Save recipe";
    saveButton.dataset.recipeId = recipe.id || `built-in:${recipe.title}`;
    saveButton.addEventListener("click", toggleSaved);
    try {
      const saved = JSON.parse(localStorage.getItem("foodie.saved-recipes.v1") || "[]");
      if (saved.some(item => item.recipeId === saveButton.dataset.recipeId && item.userId === getSession()?.id)) {
        saveButton.textContent = "Recipe saved";
        saveButton.dataset.saved = "true";
      }
    } catch { /* Keep the default save label when storage is unavailable. */ }
    document.querySelector(".assistant-secondary").textContent = "Share recipe";
    document.querySelector(".assistant-secondary").addEventListener("click", async () => {
      try {
        if (navigator.share) await navigator.share({ title: recipe.title, url: location.href });
        else { await navigator.clipboard.writeText(location.href); document.querySelector(".assistant-secondary").textContent = "Link copied"; }
      } catch { /* The share sheet was dismissed. */ }
    });
    addRecipeDeleteAction(recipe);
    setupComments(recipe.id || `built-in:${recipe.title}`);
  }

  function addRecipeDeleteAction(recipe) {
    const user = getSession();
    if (!recipe.id || !user || (recipe.userId !== user.id && user.role !== "admin")) return;
    const button = element("button", "assistant-delete", "Delete recipe");
    button.type = "button";
    button.addEventListener("click", async () => {
      if (!await confirmPopup("Delete this recipe?", "Are you sure you want to delete this recipe?", "Delete recipe")) return;
      button.disabled = true;
      try {
        const latest = await FoodieRecipes.get(recipe.id);
        const activeUser = getSession();
        if (!latest || !activeUser || (latest.userId !== activeUser.id && activeUser.role !== "admin")) {
          document.querySelector("#comment-status").textContent = "You can only delete your own recipes.";
          button.disabled = false;
          return;
        }
        await FoodieRecipes.remove(recipe.id);
        try {
          const saved = JSON.parse(localStorage.getItem("foodie.saved-recipes.v1") || "[]");
          localStorage.setItem("foodie.saved-recipes.v1", JSON.stringify(saved.filter(item => item.recipeId !== recipe.id)));
        } catch { /* The recipe is removed even if saved-list cleanup is unavailable. */ }
        try { localStorage.removeItem(`foodie.comments.${recipe.id}`); } catch { /* The recipe is removed even if comment cleanup is unavailable. */ }
        location.assign("profile.html");
      } catch {
        document.querySelector("#comment-status").textContent = "Could not delete this recipe from browser storage. Please try again.";
        button.disabled = false;
      }
    });
    document.querySelector(".assistant-actions").append(button);
  }

  function toggleSaved(event) {
    const user = getSession();
    if (!user) { location.href = `login.html?next=${encodeURIComponent(location.pathname.split("/").pop() + location.search)}`; return; }
    const key = "foodie.saved-recipes.v1";
    let saved = [];
    try { saved = JSON.parse(localStorage.getItem(key) || "[]"); } catch { saved = []; }
    const recipeId = event.currentTarget.dataset.recipeId;
    const index = saved.findIndex(item => item.recipeId === recipeId && item.userId === user.id);
    if (index >= 0) saved.splice(index, 1);
    else saved.push({ recipeId, userId: user.id });
    localStorage.setItem(key, JSON.stringify(saved));
    event.currentTarget.textContent = index >= 0 ? "Save recipe" : "Recipe saved";
    event.currentTarget.dataset.saved = index < 0 ? "true" : "false";
  }

  function setupComments(recipeId) {
    const form = document.querySelector("#kitchen");
    const button = document.querySelector("#comment");
    const list = document.querySelector(".komentarebi");
    const status = document.querySelector("#comment-status");
    const key = `foodie.comments.${recipeId}`;
    const currentUser = getSession();
    let comments = [];
    try { comments = JSON.parse(localStorage.getItem(key) || "[]"); } catch { comments = []; }
    function legacyCommentOwner(comment) {
      if (!currentUser || comment.userId) return comment.userId || "";
      let users = [];
      try { users = JSON.parse(localStorage.getItem("foodie.users.v1") || "[]"); } catch { return ""; }
      const currentAccount = users.find(user => user.id === currentUser.id);
      if (!currentAccount) return "";
      const matchingUsers = users.filter(user =>
        (comment.author && user.name === comment.author) ||
        (comment.avatar && user.avatar && user.avatar === comment.avatar)
      );
      return matchingUsers.length === 1 && matchingUsers[0].id === currentUser.id ? currentUser.id : "";
    }
    comments = comments.map(comment => {
      const userId = legacyCommentOwner(comment);
      const isAdmin = currentUser?.role === "admin";
      if (!userId && !isAdmin) return comment;
      return {
        ...comment,
        id: comment.id || (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`),
        ...(userId ? { userId } : {})
      };
    });
    list.replaceChildren();
    comments.forEach(addCommentCard);
    if (removedOldCommentCount) status.textContent = `${removedOldCommentCount} old comment${removedOldCommentCount === 1 ? " was" : "s were"} cleared from this browser.`;
    form.addEventListener("input", () => { form.setCustomValidity(""); status.textContent = ""; });
    button.addEventListener("click", () => {
      const user = getSession();
      if (!user) { location.href = `login.html?next=${encodeURIComponent(location.pathname.split("/").pop() + location.search)}`; return; }
      const text = form.value.trim();
      if (!text) { status.textContent = "Write a comment before posting."; form.setCustomValidity("Write a comment before posting."); form.reportValidity(); return; }
      const comment = { id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`, userId: user.id, author: user.name, avatar: user.avatar || "", text, createdAt: new Date().toISOString() };
      comments.push(comment);
      try { localStorage.setItem(key, JSON.stringify(comments)); } catch { status.textContent = "Could not save your comment in browser storage."; return; }
      addCommentCard(comment);
      form.value = "";
      status.textContent = "Your comment has been posted.";
    });
    function addCommentCard(comment) {
      const row = element("div", "komentpng");
      row.dataset.commentId = comment.id || "";
      const avatar = document.createElement("img");
      avatar.id = "emawill"; avatar.src = comment.avatar || "imgs/emma wilson.png"; avatar.alt = comment.avatar ? `${comment.author}'s profile photo` : "";
      const body = element("div", "komenttxt");
      body.append(element("h3", "", `${comment.author} · ${new Date(comment.createdAt).toLocaleDateString()}`), element("p", "", comment.text));
      const isAdmin = currentUser?.role === "admin";
      if (currentUser && comment.id && (isAdmin || comment.userId === currentUser.id)) {
        const remove = element("button", "comment-delete", "Delete comment");
        remove.type = "button";
        remove.setAttribute("aria-label", isAdmin ? `Delete comment by ${comment.author}` : `Delete your comment by ${comment.author}`);
        remove.addEventListener("click", async () => {
          if (!await confirmPopup("Delete this comment?", "Are you sure you want to delete this comment?", "Delete comment")) return;
          const index = comments.findIndex(item => item.id === comment.id && (isAdmin || item.userId === currentUser.id));
          if (index < 0) return;
          const remaining = comments.filter((item, itemIndex) => itemIndex !== index);
          try { localStorage.setItem(key, JSON.stringify(remaining)); }
          catch { status.textContent = "Could not delete the comment from browser storage."; return; }
          comments = remaining;
          row.remove();
          status.textContent = "Your comment has been deleted.";
        });
        body.append(remove);
      }
      row.append(avatar, body); list.append(row);
    }
  }

  (async () => {
    let recipe;
    if (recipeId) recipe = await FoodieRecipes.get(recipeId);
    else if (staticTitle) recipe = staticRecipes[staticTitle];
    const viewer = getSession();
    if (recipe?.status === "draft" && recipe.userId !== viewer?.id && viewer?.role !== "admin") recipe = null;
    if (!recipe) {
      document.querySelector(".assistant-intro h2").textContent = "Recipe not found";
      document.querySelector(".assistant-intro p:not(.assistant-eyebrow)").textContent = "This recipe may have been removed from this browser.";
      return;
    }
    render({ ...recipe, title: recipe.title || staticTitle });
  })().catch(() => {
    document.querySelector(".assistant-intro h2").textContent = "Recipe unavailable";
    document.querySelector(".assistant-intro p:not(.assistant-eyebrow)").textContent = "Recipe storage could not be opened in this browser.";
  });
})();
