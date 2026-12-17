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
  const pagination = document.querySelector(".gilakebi");
  const filters = [...document.querySelectorAll(".search-suggestions button")];
  const pageSize = 6;
  let currentPage = 1;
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

  function renderPagination(pageCount) {
    if (!pagination) return;
    pagination.replaceChildren();
    pagination.hidden = pageCount <= 1;
    if (pageCount <= 1) return;

    const addPageButton = (label, page, { active = false, disabled = false, ariaLabel = label } = {}) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = active ? "pirvelibtn" : "sxvabtn";
      button.textContent = label;
      button.setAttribute("aria-label", ariaLabel);
      if (active) button.setAttribute("aria-current", "page");
      button.disabled = disabled;
      button.addEventListener("click", () => {
        currentPage = page;
        applyFilters();
        list.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      pagination.append(button);
    };

    const previous = document.createElement("button");
    previous.type = "button";
    previous.className = "sxvabtn2";
    previous.textContent = "← Previous";
    previous.disabled = currentPage === 1;
    previous.addEventListener("click", () => { currentPage--; applyFilters(); list.scrollIntoView({ behavior: "smooth", block: "start" }); });
    pagination.append(previous);
    for (let page = 1; page <= pageCount; page++) {
      addPageButton(String(page), page, { active: page === currentPage, ariaLabel: `Page ${page}` });
    }
    const next = document.createElement("button");
    next.type = "button";
    next.className = "sxvabtn2";
    next.textContent = "Next →";
    next.disabled = currentPage === pageCount;
    next.addEventListener("click", () => { currentPage++; applyFilters(); list.scrollIntoView({ behavior: "smooth", block: "start" }); });
    pagination.append(next);
  }

  function applyFilters() {
    const query = input.value.trim().toLowerCase();
    const cards = [...list.querySelectorAll(".featured-card")];
    const matching = cards.filter(card => (!query || recipeSearchText(card).includes(query)) && cardMatchesCategory(card));
    const pageCount = Math.ceil(matching.length / pageSize);
    currentPage = Math.min(currentPage, Math.max(1, pageCount));
    const start = (currentPage - 1) * pageSize;
    const currentCards = new Set(matching.slice(start, start + pageSize));
    cards.forEach(card => card.classList.toggle("is-filtered-out", !currentCards.has(card)));
    count.textContent = matching.length
      ? `Showing ${start + 1}–${Math.min(start + pageSize, matching.length)} of ${matching.length} recipes`
      : "Showing 0 recipes";
    emptyMessage.hidden = matching.length !== 0;
    renderPagination(pageCount);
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
      const rating = card => Number(card.dataset.rating ?? card.querySelector("#otxicxra")?.textContent ?? 0);
      return rating(b) - rating(a) || Number(b.dataset.createdAt || 0) - Number(a.dataset.createdAt || 0);
    });
    cards.forEach(card => list.append(card));
    applyFilters();
  }

  searchForm.addEventListener("submit", event => { event.preventDefault(); currentPage = 1; applyFilters(); });
  input.addEventListener("input", () => { currentPage = 1; applyFilters(); });
  filters.forEach(button => button.addEventListener("click", () => {
    selectedCategory = normalizeCategory(button.textContent);
    currentPage = 1;
    applyFilters();
  }));
  sort.addEventListener("change", () => { currentPage = 1; sortCards(); });
  window.addEventListener("foodie:catalogchange", () => { currentPage = 1; if (sort.value !== "popular") sortCards(); else applyFilters(); });
  if (selectedCategory) {
    const matchingButton = filters.find(button => normalizeCategory(button.textContent) === selectedCategory);
    if (matchingButton) selectedCategory = normalizeCategory(matchingButton.textContent);
  }
  applyFilters();
})();
