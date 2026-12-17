(() => {
  const lists = [...document.querySelectorAll(".featured-list")];
  if (!lists.length) return;
  const session = (() => {
    try { return JSON.parse(sessionStorage.getItem("foodie.session.v1")) || JSON.parse(localStorage.getItem("foodie.remembered-session.v1")); }
    catch { return null; }
  })();
  const escape = value => String(value || "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

  function bindSaveHeart(card) {
    const heart = card.querySelector(".txtguli img");
    if (!heart || heart.dataset.saveBound) return;
    heart.dataset.saveBound = "true";
    const id = card.dataset.recipeId || `built-in:${card.querySelector("h3")?.textContent || ""}`;
    const state = () => {
      try { return JSON.parse(localStorage.getItem("foodie.saved-recipes.v1") || "[]").some(item => item.userId === session?.id && item.recipeId === id); }
      catch { return false; }
    };
    const update = () => {
      const active = state();
      heart.classList.toggle("is-saved", active);
      heart.setAttribute("role", "button");
      heart.setAttribute("tabindex", "0");
      heart.setAttribute("aria-pressed", String(active));
      heart.setAttribute("aria-label", active ? "Remove from saved recipes" : "Save recipe");
    };
    const toggle = event => {
      event.preventDefault(); event.stopPropagation();
      if (!session) { location.href = `login.html?next=${encodeURIComponent(card.dataset.recipeId ? `recipe.html?id=${id}` : `recipe.html?title=${encodeURIComponent(card.querySelector("h3")?.textContent || "")}`)}`; return; }
      let saved = [];
      try { saved = JSON.parse(localStorage.getItem("foodie.saved-recipes.v1") || "[]"); } catch { saved = []; }
      const index = saved.findIndex(item => item.userId === session.id && item.recipeId === id);
      if (index >= 0) saved.splice(index, 1); else saved.push({ userId: session.id, recipeId: id });
      try { localStorage.setItem("foodie.saved-recipes.v1", JSON.stringify(saved)); update(); }
      catch { heart.setAttribute("aria-label", "Could not save recipe"); }
    };
    heart.addEventListener("click", toggle);
    heart.addEventListener("keydown", event => { if (["Enter", " "].includes(event.key)) toggle(event); });
    update();
  }

  function linkCard(card) {
    if (card.dataset.recipeLinked) return;
    card.dataset.recipeLinked = "true";
    card.tabIndex = 0;
    card.setAttribute("role", "link");
    card.setAttribute("aria-label", `View recipe: ${card.querySelector("h3")?.textContent || "recipe"}`);
    const navigate = () => {
      const target = card.dataset.recipeId
        ? `recipe.html?id=${encodeURIComponent(card.dataset.recipeId)}`
        : `recipe.html?title=${encodeURIComponent(card.querySelector("h3")?.textContent || "")}`;
      location.href = target;
    };
    card.addEventListener("click", event => { if (!event.target.closest("button,a")) navigate(); });
    card.addEventListener("keydown", event => { if (event.key === "Enter" && !event.target.closest("button,[role='button']")) navigate(); });
  }

  lists.forEach(list => list.querySelectorAll(".featured-card").forEach(card => { bindSaveHeart(card); linkCard(card); }));
  const isProfile = document.body.classList.contains("profile");
  const destination = isProfile
    ? document.querySelector("#my-recipes .featured-list")
    : document.querySelector(".explore .featured-list") || lists[0];
  const savedDestination = isProfile ? document.querySelector("#saved-recipes .featured-list") : null;
  if (!destination || !window.FoodieRecipes) return;

  FoodieRecipes.all().then(recipes => {
    const ordered = recipes.filter(recipe => recipe.status === "published").sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    function makeCard(recipe) {
      const card = document.createElement("article");
      card.className = "featured-card";
      card.dataset.recipeId = recipe.id;
      card.dataset.createdAt = String(Date.parse(recipe.createdAt) || Date.now());
      card.dataset.rating = String(Number(recipe.rating) || 0);
      card.dataset.searchText = [recipe.description, ...(recipe.ingredients || []).flatMap(item => [item.amount, item.name])].filter(Boolean).join(" ");
      const image = document.createElement("img");
      image.alt = recipe.title;
      image.src = recipe.photo instanceof Blob ? URL.createObjectURL(recipe.photo) : recipe.image || "imgs/Pasta photo.png";
      const meta = document.createElement("div"); meta.className = "txtguli";
      const category = document.createElement("p"); category.className = "recipe-card-category"; category.textContent = recipe.category.toUpperCase();
      const heart = document.createElement("img"); heart.id = "guli"; heart.src = "imgs/heart.png"; heart.alt = "";
      meta.append(category, heart);
      const title = document.createElement("h3"); title.textContent = recipe.title;
      const author = document.createElement("p"); author.textContent = `By ${recipe.authorName}`;
      const footer = document.createElement("div"); footer.className = "mtavaridiv";
      const time = document.createElement("span"); time.textContent = `${recipe.cookingTime} min · ${recipe.difficulty}`;
      const rating = document.createElement("div"); rating.className = "varskvlavi";
      const star = document.createElement("img"); star.id = "star"; star.className = "recipe-rating-star"; star.src = "imgs/star.png"; star.alt = "";
      const ratingValue = document.createElement("span"); ratingValue.className = "recipe-rating-value";
      ratingValue.textContent = (Number(recipe.rating) || 0).toFixed(1);
      rating.append(star, ratingValue);
      footer.append(time, rating);
      card.append(image, meta, title, author, footer);
      bindSaveHeart(card);
      linkCard(card);
      return card;
    }
    ordered.filter(recipe => !isProfile || recipe.userId === session?.id).reverse()
      .forEach(recipe => destination.prepend(makeCard(recipe)));
    if (savedDestination && session) {
      let saved = [];
      try { saved = JSON.parse(localStorage.getItem("foodie.saved-recipes.v1") || "[]"); } catch { saved = []; }
      const savedIds = new Set(saved.filter(item => item.userId === session.id).map(item => item.recipeId));
      ordered.filter(recipe => savedIds.has(recipe.id)).forEach(recipe => savedDestination.prepend(makeCard(recipe)));
    }
    window.dispatchEvent(new Event("foodie:catalogchange"));
  }).catch(() => { /* Static recipes remain available if browser storage cannot be read. */ });
})();
