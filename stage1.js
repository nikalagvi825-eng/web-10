(() => {
  const isHome = Boolean(document.querySelector("#home-search"));
  const isExplore = Boolean(document.querySelector("#explore-search"));

  if (isHome) {
    document.querySelector("#home-search").addEventListener("submit", event => {
      event.preventDefault();
      const query = document.querySelector("#input1").value.trim();
      location.href = `explore.html${query ? `?search=${encodeURIComponent(query)}` : ""}`;
    });
    document.querySelectorAll(".category-card").forEach(card => {
      const goToCategory = () => location.href = `explore.html?category=${encodeURIComponent(card.dataset.category || card.querySelector("p")?.textContent || "")}`;
      card.addEventListener("click", goToCategory);
      card.addEventListener("keydown", event => { if (["Enter", " "].includes(event.key)) { event.preventDefault(); goToCategory(); } });
    });
    document.querySelector("#buttongreen")?.addEventListener("click", () => { location.href = "namdviladaiassistenti.html"; });
  }

  if (!isExplore) return;
  const searchForm = document.querySelector("#explore-search");
  const input = searchForm.querySelector(".didiinputi");
  const list = document.querySelector(".explorepage .featured-list");
  const count = document.querySelector(".delicious9");
  const sort = document.querySelector("#menu");
  const filters = [...document.querySelectorAll(".search-suggestions button")];
  const params = new URLSearchParams(location.search);
  let selectedCategory = normalizeCategory(params.get("category") || "");
  input.value = params.get("search") || "";
  const ingredientTerms = {
    "lemon ricotta pasta": "rigatoni ricotta lemon spinach peas parmesan olive oil basil",
    "mediterranean chickpea salad": "chickpeas cucumber tomato onion olive oil lemon",
    "lemon herb salmon": "salmon lemon olive oil herbs",
    "the perfect avocado toast": "sourdough bread avocado lemon chili",
    "sunday morning pancakes": "flour milk egg butter sugar",
    "roasted tomato soup": "tomato onion garlic vegetable stock olive oil",
    "brown butter cookies": "butter brown sugar flour egg chocolate",
    "garden lunch bowl": "grains chickpeas cucumber greens lemon",
    "creamy spring rigatoni": "rigatoni peas spinach ricotta lemon"
  };
  let emptyMessage = document.querySelector(".catalog-empty");
  if (!emptyMessage) {
    emptyMessage = document.createElement("p");
    emptyMessage.className = "catalog-empty";
    emptyMessage.hidden = true;
    emptyMessage.textContent = "No recipes match those choices. Try another search or category.";
    list.after(emptyMessage);
  }

  function normalizeCategory(value) {
    const category = String(value || "").trim().toLowerCase();
    if (["all", "all recipes"].includes(category)) return "";
    if (["dessert", "desserts"].includes(category)) return "dessert";
    if (["soups", "soup"].includes(category)) return "soup";
    if (["quick and easy", "quick & easy", "quick & easy"].includes(category)) return "quick";
    return category;
  }

  function recipeSearchText(card) {
    const title = card.querySelector("h3")?.textContent.trim().toLowerCase() || "";
    return [card.textContent, title, ingredientTerms[title] || "", card.dataset.searchText || ""].join(" ").toLowerCase();
  }

  function cardMatchesCategory(card) {
    if (!selectedCategory) return true;
    const title = card.querySelector("h3")?.textContent.toLowerCase() || "";
    const category = normalizeCategory(card.querySelector(".txtguli p")?.textContent || "");
    if (selectedCategory === "quick") {
      const time = Number((card.textContent.match(/(\d+)\s*min/i) || [])[1] || 999);
      return time <= 30 && /easy/i.test(card.textContent);
    }
    if (selectedCategory === "soup") return category.includes("soup") || title.includes("soup");
    return category.includes(selectedCategory) || title.includes(selectedCategory);
  }

  function applyFilters() {
    const query = input.value.trim().toLowerCase();
    const cards = [...list.querySelectorAll(".featured-card")];
    let visible = 0;
    cards.forEach(card => {
      const matches = (!query || recipeSearchText(card).includes(query)) && cardMatchesCategory(card);
      card.classList.toggle("is-filtered-out", !matches);
      if (matches) visible++;
    });
    count.textContent = `Showing ${visible} ${visible === 1 ? "recipe" : "recipes"}`;
    emptyMessage.hidden = visible !== 0;
    filters.forEach(button => {
      const active = normalizeCategory(button.textContent) === selectedCategory;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    const next = new URL(location.href);
    query ? next.searchParams.set("search", query) : next.searchParams.delete("search");
    selectedCategory ? next.searchParams.set("category", selectedCategory === "quick" ? "Quick & easy" : selectedCategory) : next.searchParams.delete("category");
    history.replaceState(null, "", next);
  }

  function sortCards() {
    const cards = [...list.querySelectorAll(".featured-card")];
    const mode = sort.value;
    const time = card => Number((card.textContent.match(/(\d+)\s*min/i) || [])[1] || 9999);
    cards.sort((a, b) => {
      if (mode === "quickest") return time(a) - time(b);
      if (mode === "az") return (a.querySelector("h3")?.textContent || "").localeCompare(b.querySelector("h3")?.textContent || "");
      if (mode === "newest") return Number(b.dataset.createdAt || 0) - Number(a.dataset.createdAt || 0);
      const rating = card => Number(card.querySelector("#otxicxra")?.textContent || 0);
      return rating(b) - rating(a);
    });
    cards.forEach(card => list.append(card));
    applyFilters();
  }

  searchForm.addEventListener("submit", event => { event.preventDefault(); applyFilters(); });
  input.addEventListener("input", applyFilters);
  filters.forEach(button => button.addEventListener("click", () => {
    selectedCategory = normalizeCategory(button.textContent);
    applyFilters();
  }));
  sort.addEventListener("change", sortCards);
  window.addEventListener("foodie:catalogchange", () => { if (sort.value !== "popular") sortCards(); else applyFilters(); });
  if (selectedCategory) {
    const matchingButton = filters.find(button => normalizeCategory(button.textContent) === selectedCategory);
    if (matchingButton) selectedCategory = normalizeCategory(matchingButton.textContent);
  }
  applyFilters();
})();
