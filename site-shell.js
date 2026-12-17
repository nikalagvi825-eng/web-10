(() => {
  const header = document.querySelector("header");
  if (!header) return;
  const nav = header.querySelector(".home");
  const actions = header.querySelector(".logg");
  if (!nav || !actions) return;

  const mobileSearch = document.createElement("a");
  mobileSearch.className = "mobile-search-control";
  mobileSearch.href = "explore.html";
  mobileSearch.setAttribute("aria-label", "Search recipes");
  mobileSearch.title = "Search recipes";

  const menuButton = document.createElement("button");
  menuButton.className = "mobile-menu-control";
  menuButton.type = "button";
  menuButton.setAttribute("aria-label", "Open navigation menu");
  menuButton.setAttribute("aria-expanded", "false");
  menuButton.setAttribute("aria-controls", "site-navigation");
  menuButton.innerHTML = "<span></span><span></span><span></span>";
  nav.id = "site-navigation";
  actions.append(mobileSearch, menuButton);

  const loggedIn = (() => {
    try { return JSON.parse(sessionStorage.getItem("foodie.session.v1")) || JSON.parse(localStorage.getItem("foodie.remembered-session.v1")); }
    catch { return null; }
  })();
  const accountLink = document.createElement("a");
  accountLink.className = "mobile-menu-link";
  accountLink.href = loggedIn ? "profile.html" : "login.html";
  accountLink.textContent = loggedIn ? `${loggedIn.name.split(/\s+/)[0]}'s profile` : "Log in";
  const shareLink = document.createElement("a");
  shareLink.className = "mobile-menu-link";
  shareLink.href = "addrecepie.html";
  shareLink.textContent = "Share a recipe";
  nav.append(accountLink, shareLink);

  function closeMenu() {
    nav.classList.remove("is-open");
    menuButton.setAttribute("aria-expanded", "false");
    menuButton.setAttribute("aria-label", "Open navigation menu");
  }
  menuButton.addEventListener("click", () => {
    const open = menuButton.getAttribute("aria-expanded") !== "true";
    nav.classList.toggle("is-open", open);
    menuButton.setAttribute("aria-expanded", String(open));
    menuButton.setAttribute("aria-label", open ? "Close navigation menu" : "Open navigation menu");
  });
  nav.addEventListener("click", event => { if (event.target.closest("a")) closeMenu(); });
  document.addEventListener("keydown", event => { if (event.key === "Escape") closeMenu(); });
  document.addEventListener("click", event => {
    if (!header.contains(event.target)) closeMenu();
  });
})();
