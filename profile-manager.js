(() => {
  const user = (() => {
    try { return JSON.parse(sessionStorage.getItem("foodie.session.v1")) || JSON.parse(localStorage.getItem("foodie.remembered-session.v1")); }
    catch { return null; }
  })();
  if (!user) {
    location.replace(`login.html?next=${encodeURIComponent("profile.html")}`);
    return;
  }

  const USERS_KEY = "foodie.users.v1";
  const SAVED_KEY = "foodie.saved-recipes.v1";
  const defaultAvatar = "imgs/didi emmakuna.png";
  const staticRecipes = {
    "Lemon ricotta pasta": ["Vegetarian", 25, "Emma Wilson", "imgs/Pasta photo.png"],
    "Mediterranean chickpea salad": ["Lunch", 15, "Sofia Chen", "imgs/salad.png"],
    "Lemon herb salmon": ["Dinner", 35, "James Oliver", "imgs/salmon.png"],
    "The perfect avocado toast": ["Breakfast", 10, "Emma Wilson", "imgs/Recipe photo.png"],
    "Sunday morning pancakes": ["Breakfast", 20, "Sofia Chen", "imgs/Pancakes.png"],
    "Roasted tomato soup": ["Comfort Food", 40, "Emma Wilson", "imgs/soups.png"],
    "Brown butter cookies": ["Dessert", 30, "James Oliver", "imgs/Cookies.png"],
    "Garden lunch bowl": ["Vegetarian", 15, "Sofia Chen", "imgs/salad.png"],
    "Creamy spring rigatoni": ["Dinner", 25, "Emma Wilson", "imgs/Pasta photo.png"]
  };
  const nameInput = document.querySelector("#edit-full-name");
  const usernameInput = document.querySelector("#edit-username");
  const locationInput = document.querySelector("#edit-location");
  const bioInput = document.querySelector("#edit-bio");
  const avatarInput = document.querySelector("#edit-avatar");
  const dialog = document.querySelector("#profile-editor");
  const form = document.querySelector("#profile-editor-form");
  const message = document.querySelector("#profile-editor-status");
  let account;
  let accountList;

  function readSaved() {
    try { return JSON.parse(localStorage.getItem(SAVED_KEY) || "[]").filter(item => item.userId === user.id); }
    catch { return []; }
  }

  function setCounts(recipeCount, savedCount) {
    document.querySelector("#profile-recipe-count").textContent = recipeCount;
    document.querySelector("#my-recipes-count").textContent = recipeCount;
    document.querySelector("#saved-recipes-count").textContent = savedCount;
  }

  function makeCard(recipe, saved = false) {
    const card = document.createElement("article");
    card.className = "featured-card";
    const recipeId = recipe.id || `built-in:${recipe.title}`;
    card.dataset.recipeId = recipeId;
    card.tabIndex = 0;
    card.setAttribute("role", "link");
    card.setAttribute("aria-label", `View recipe: ${recipe.title}`);

    const image = document.createElement("img");
    image.alt = recipe.title;
    image.src = recipe.photo instanceof Blob ? URL.createObjectURL(recipe.photo) : recipe.image || "imgs/Pasta photo.png";
    const meta = document.createElement("div"); meta.className = "txtguli";
    const category = document.createElement("p"); category.textContent = (recipe.category || "Recipe").toUpperCase();
    const save = document.createElement("button");
    save.type = "button"; save.className = "card-save"; save.setAttribute("aria-label", saved ? "Remove saved recipe" : "Save recipe");
    save.setAttribute("aria-pressed", String(saved));
    const heart = document.createElement("img"); heart.src = "imgs/heart.png"; heart.alt = ""; heart.id = "guli";
    save.append(heart); meta.append(category, save);

    const title = document.createElement("h3"); title.textContent = recipe.title;
    const author = document.createElement("p"); author.textContent = `By ${recipe.authorName || recipe.author || "Foodie cook"}`;
    const foot = document.createElement("div"); foot.className = "mtavaridiv";
    const time = document.createElement("div"); time.className = "clockandtxt";
    const minutes = document.createElement("div"); minutes.textContent = `${recipe.cookingTime || recipe.time || "—"} min`;
    const difficulty = document.createElement("div"); difficulty.textContent = `· ${recipe.difficulty || "Easy"}`;
    time.append(minutes, difficulty); foot.append(time);
    card.append(image, meta, title, author, foot);

    const target = recipe.id
      ? `recipe.html?id=${encodeURIComponent(recipe.id)}`
      : `recipe.html?title=${encodeURIComponent(recipe.title)}`;
    card.addEventListener("click", event => { if (!event.target.closest("button")) location.href = target; });
    card.addEventListener("keydown", event => { if (event.key === "Enter" && !event.target.closest("button")) location.href = target; });
    save.addEventListener("click", event => {
      event.stopPropagation();
      const all = (() => { try { return JSON.parse(localStorage.getItem(SAVED_KEY) || "[]"); } catch { return []; } })();
      const savedIndex = all.findIndex(item => item.userId === user.id && item.recipeId === recipeId);
      if (savedIndex >= 0) all.splice(savedIndex, 1);
      else all.push({ userId: user.id, recipeId });
      try { localStorage.setItem(SAVED_KEY, JSON.stringify(all)); }
      catch { message.textContent = "Could not update saved recipes in browser storage."; return; }
      renderCollections();
    });
    return card;
  }

  async function renderCollections() {
    const mine = document.querySelector("#my-recipes-list");
    const savedList = document.querySelector("#saved-recipes-list");
    mine.replaceChildren(); savedList.replaceChildren();
    const recipes = (await FoodieRecipes.all()).filter(recipe => recipe.status === "published");
    const ownRecipes = recipes.filter(recipe => recipe.userId === user.id).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    ownRecipes.forEach(recipe => mine.append(makeCard(recipe, readSaved().some(item => item.recipeId === recipe.id))));

    const savedIds = readSaved().map(item => item.recipeId);
    const savedRecipes = [];
    savedIds.forEach(id => {
      const custom = recipes.find(recipe => recipe.id === id);
      if (custom) savedRecipes.push(custom);
      else if (id.startsWith("built-in:")) {
        const title = id.slice("built-in:".length);
        const info = staticRecipes[title];
        if (info) savedRecipes.push({ title, category: info[0], time: info[1], author: info[2], image: info[3] });
      }
    });
    savedRecipes.forEach(recipe => savedList.append(makeCard(recipe, true)));

    if (!ownRecipes.length) {
      const empty = document.createElement("p"); empty.className = "profile-empty"; empty.textContent = "Your recipes will show up here after you publish one."; mine.append(empty);
    }
    if (!savedRecipes.length) {
      const empty = document.createElement("p"); empty.className = "profile-empty"; empty.textContent = "Save a recipe you love and it will be waiting here."; savedList.append(empty);
    }
    setCounts(ownRecipes.length, savedRecipes.length);
  }

  function applyProfile(profile) {
    const name = profile.name || user.name || "Foodie cook";
    const username = profile.username || name.toLowerCase().replace(/[^a-z0-9]+/g, ".").replace(/^\.|\.$/g, "") || "homecook";
    document.querySelector("#emmaprofile").textContent = name;
    document.querySelector(".emmaemail").textContent = `@${username} · ${profile.location || "Add your location"}`;
    document.querySelector("#profile-bio").textContent = profile.bio || "Welcome to your kitchen. Add a little about what you love to cook.";
    const avatar = document.querySelector("#profile-avatar");
    avatar.src = profile.avatar || defaultAvatar;
    avatar.alt = `${name}'s profile photo`;
    document.querySelector("#inspo").textContent = `Recipes you’ve shared with the community.`;
    document.title = `${name}'s kitchen | Foodie`;
  }

  function openEditor() {
    nameInput.value = account.name || "";
    usernameInput.value = account.username || account.name.toLowerCase().replace(/[^a-z0-9]+/g, ".").replace(/^\.|\.$/g, "");
    locationInput.value = account.location || "";
    bioInput.value = account.bio || "";
    avatarInput.value = "";
    message.textContent = "";
    dialog.showModal();
  }

  async function readAvatar(file) {
    if (!file) return account.avatar || "";
    if (!["image/jpeg", "image/png"].includes(file.type) || file.size > 2 * 1024 * 1024) {
      throw new Error("Choose a JPG or PNG image smaller than 2 MB.");
    }
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("Could not read that image."));
      reader.readAsDataURL(file);
    });
  }

  document.querySelector("#edit-profile-button").addEventListener("click", openEditor);
  document.querySelector(".profile-editor-close").textContent = "\u00d7";
  document.querySelector(".profile-editor-close").addEventListener("click", () => dialog.close());
  document.querySelector(".profile-editor-cancel").addEventListener("click", () => dialog.close());
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const name = nameInput.value.trim();
    const username = usernameInput.value.trim().replace(/^@/, "").toLowerCase();
    if (!name || !username) { message.textContent = "Your name and username are required."; return; }
    if (!/^[a-z0-9_.-]{2,24}$/.test(username)) { message.textContent = "Use 2–24 letters, numbers, dots, dashes or underscores for your username."; usernameInput.focus(); return; }
    if (accountList.some(item => item.id !== user.id && (item.username || "").toLowerCase() === username)) {
      message.textContent = "That username is already in use."; usernameInput.focus(); return;
    }
    try {
      const avatar = await readAvatar(avatarInput.files[0]);
      const updated = { ...account, name, username, location: locationInput.value.trim(), bio: bioInput.value.trim(), avatar };
      accountList = accountList.map(item => item.id === user.id ? updated : item);
      localStorage.setItem(USERS_KEY, JSON.stringify(accountList));
      account = updated;
      const session = { ...user, name, username, location: updated.location, bio: updated.bio, avatar };
      sessionStorage.setItem("foodie.session.v1", JSON.stringify(session));
      if (localStorage.getItem("foodie.remembered-session.v1")) localStorage.setItem("foodie.remembered-session.v1", JSON.stringify(session));
      applyProfile(updated);
      document.querySelector(".logg .login").textContent = name.split(/\s+/)[0];
      message.textContent = "Profile updated.";
      dialog.close();
    } catch (error) {
      message.textContent = error.message || "Could not save your profile.";
    }
  });

  accountList = (() => { try { return JSON.parse(localStorage.getItem(USERS_KEY) || "[]"); } catch { return []; } })();
  account = accountList.find(item => item.id === user.id);
  if (!account) {
    location.replace("login.html");
    return;
  }
  applyProfile(account);
  renderCollections().catch(() => {
    document.querySelector("#my-recipes-list").innerHTML = '<p class="profile-empty">Recipe storage is unavailable in this browser.</p>';
  });
})();
