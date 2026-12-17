(() => {
  const loginForm = document.querySelector("#admin-login-form");
  const dashboard = document.querySelector("#admin-dashboard");
  const message = document.querySelector("#admin-message");
  const status = document.querySelector("#admin-status");
  const recipesPanel = document.querySelector("#admin-recipes");
  const commentsPanel = document.querySelector("#admin-comments");
  const sessionKey = "foodie.session.v1";

  async function api(path, options = {}) {
    const response = await fetch(path, {
      credentials: "same-origin",
      headers: { Accept: "application/json", ...(options.body ? { "Content-Type": "application/json" } : {}) },
      ...options
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Request failed (${response.status}).`);
    return data;
  }

  function saveAdminSession(user) {
    const session = { id: user.id, name: user.name, role: "admin", authProvider: "vercel-admin" };
    sessionStorage.setItem(sessionKey, JSON.stringify(session));
  }

  function showDashboard(user) {
    saveAdminSession(user);
    loginForm.hidden = true;
    dashboard.hidden = false;
    message.textContent = "Signed in as site admin.";
    loadContent();
  }

  function row(title, subtitle, onDelete, deleteLabel) {
    const container = document.createElement("article");
    container.className = "foodie-admin-row";
    const copy = document.createElement("div");
    const heading = document.createElement("strong"); heading.textContent = title;
    const detail = document.createElement("p"); detail.textContent = subtitle;
    copy.append(heading, detail);
    const button = document.createElement("button");
    button.type = "button"; button.className = "assistant-danger"; button.textContent = "Delete";
    button.setAttribute("aria-label", deleteLabel);
    button.addEventListener("click", onDelete);
    container.append(copy, button);
    return container;
  }

  async function loadContent() {
    status.textContent = "Loading site content...";
    try {
      const { recipes, comments } = await api("/api/admin/content");
      document.querySelector("#admin-recipe-count").textContent = `${recipes.length} ${recipes.length === 1 ? "recipe" : "recipes"}`;
      document.querySelector("#admin-comment-count").textContent = `${comments.length} ${comments.length === 1 ? "comment" : "comments"}`;
      recipesPanel.replaceChildren();
      commentsPanel.replaceChildren();
      recipes.forEach(recipe => recipesPanel.append(row(
        recipe.title || "Untitled recipe",
        `${recipe.authorName || recipe.author || "Foodie cook"} · ${recipe.status || "published"}`,
        () => deleteRecipe(recipe),
        `Delete recipe ${recipe.title || "Untitled recipe"}`
      )));
      comments.forEach(comment => commentsPanel.append(row(
        comment.text || "Empty comment",
        `${comment.author || "Foodie cook"} · on ${comment.recipeId}`,
        () => deleteComment(comment),
        `Delete comment by ${comment.author || "Foodie cook"}`
      )));
      if (!recipes.length) recipesPanel.append(empty("No shared recipes yet."));
      if (!comments.length) commentsPanel.append(empty("No shared comments yet."));
      status.textContent = "Content refreshed.";
    } catch (error) {
      status.textContent = error.message;
      if (/sign-in|required|expired/i.test(error.message)) signOut(false);
    }
  }

  function empty(text) {
    const item = document.createElement("p");
    item.className = "foodie-admin-empty";
    item.textContent = text;
    return item;
  }

  async function deleteRecipe(recipe) {
    if (!window.confirm(`Delete “${recipe.title || "Untitled recipe"}”?`)) return;
    try {
      await api("/api/recipes", { method: "DELETE", body: JSON.stringify({ id: recipe.id }) });
      await loadContent();
    } catch (error) { status.textContent = error.message; }
  }

  async function deleteComment(comment) {
    if (!window.confirm("Delete this comment?")) return;
    try {
      await api("/api/comments", { method: "DELETE", body: JSON.stringify({ id: comment.id, recipeId: comment.recipeId }) });
      await loadContent();
    } catch (error) { status.textContent = error.message; }
  }

  async function deleteAll(kind) {
    const label = kind === "recipes" ? "every shared recipe" : "every shared comment";
    if (!window.confirm(`This permanently deletes ${label}. Continue?`)) return;
    try {
      const result = await api("/api/admin/content", { method: "DELETE", body: JSON.stringify({ kind }) });
      status.textContent = `Deleted ${result.deleted} ${kind}.`;
      await loadContent();
    } catch (error) { status.textContent = error.message; }
  }

  async function signOut(callApi = true) {
    if (callApi) await api("/api/admin/session", { method: "DELETE" }).catch(() => {});
    sessionStorage.removeItem(sessionKey);
    dashboard.hidden = true;
    loginForm.hidden = false;
    message.textContent = "You are signed out.";
  }

  loginForm.addEventListener("submit", async event => {
    event.preventDefault();
    message.textContent = "Signing in...";
    const username = loginForm.elements.username.value.trim();
    const password = loginForm.elements.password.value;
    try {
      const { user } = await api("/api/admin/session", { method: "POST", body: JSON.stringify({ username, password }) });
      loginForm.elements.password.value = "";
      showDashboard(user);
    } catch (error) { message.textContent = error.message; }
  });

  document.querySelector("#admin-refresh").addEventListener("click", loadContent);
  document.querySelector("#admin-logout").addEventListener("click", () => signOut());
  document.querySelector("#admin-delete-all-recipes").addEventListener("click", () => deleteAll("recipes"));
  document.querySelector("#admin-delete-all-comments").addEventListener("click", () => deleteAll("comments"));

  api("/api/admin/session").then(({ user }) => showDashboard(user)).catch(() => {});
})();
