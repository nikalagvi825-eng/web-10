(() => {
  const form = document.querySelector("#recipe-form");
  if (!form) return;

  const q = selector => document.querySelector(selector);
  const ingredientList = q("#ingredient-list");
  const instructionList = q("#instruction-list");
  const status = q("#form-status");
  const fileInput = q("#photo-input");
  const photoPreview = q("#photo-preview");
  const photoPrompt = q("#photo-prompt");
  const previewImage = q("#photo-preview-image");
  let recoveryKey;
  const fields = {
    title: q("#recipe-title"), description: q("#recipe-description"),
    category: q("#recipe-category"), cookingTime: q("#cooking-time"), prepTime: q("#prep-time"),
    difficulty: q("#recipe-difficulty"), servings: q("#recipe-servings")
  };
  let selectedPhoto = null;
  let removeExistingPhoto = false;
  let photoUrl = "";
  let editingId = new URLSearchParams(location.search).get("draft");

  function session() {
    try {
      return JSON.parse(sessionStorage.getItem("foodie.session.v1")) || JSON.parse(localStorage.getItem("foodie.remembered-session.v1"));
    } catch { return null; }
  }
  const user = session();
  recoveryKey = `foodie-recipe-form-recovery.v1:${user?.id || "guest"}`;
  if (!user) {
    location.replace(`login.html?next=${encodeURIComponent(location.pathname.split("/").pop() + location.search)}`);
    return;
  }

  const id = () => `recipe-${crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
  const escapeHTML = value => String(value).replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);

  function ingredientRow(item = {}) {
    const row = document.createElement("div");
    row.className = "ingredient-row";
    row.innerHTML = `<input name="ingredient-amount" type="text" placeholder="Amount" aria-label="Ingredient amount" value="${escapeHTML(item.amount || "")}"><input name="ingredient-name" type="text" placeholder="Ingredient name" aria-label="Ingredient name" value="${escapeHTML(item.name || "")}"><button type="button" class="remove-row" aria-label="Remove ingredient">×</button>`;
    row.querySelector(".remove-row").addEventListener("click", () => { row.remove(); persistRecovery(); });
    row.querySelectorAll("input").forEach(input => input.addEventListener("input", persistRecovery));
    ingredientList.append(row);
    row.querySelector(".remove-row").textContent = "\u00d7";
  }

  function renumberSteps() {
    instructionList.querySelectorAll(".instruction-step").forEach((step, index) => {
      step.querySelector(".step-label").textContent = `Step ${index + 1}`;
      const textarea = step.querySelector("textarea");
      textarea.placeholder = index ? "What happens next?" : "Start with the first step...";
      textarea.setAttribute("aria-label", `Step ${index + 1} instructions`);
    });
  }

  function instructionStep(value = "") {
    const step = document.createElement("div");
    step.className = "instruction-step";
    step.innerHTML = `<div class="step-heading"><span class="step-label"></span><button type="button" class="remove-row" aria-label="Remove instruction step">×</button></div><textarea name="instruction" rows="3"></textarea>`;
    step.querySelector("textarea").value = value;
    step.querySelector("textarea").addEventListener("input", persistRecovery);
    step.querySelector(".remove-row").addEventListener("click", () => { step.remove(); renumberSteps(); persistRecovery(); });
    instructionList.append(step);
    step.querySelector(".remove-row").textContent = "\u00d7";
    renumberSteps();
  }

  function snapshot() {
    return {
      ...Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, field.value])),
      ingredients: [...ingredientList.querySelectorAll(".ingredient-row")].map(row => ({
        amount: row.querySelector('[name="ingredient-amount"]').value.trim(),
        name: row.querySelector('[name="ingredient-name"]').value.trim()
      })),
      instructions: [...instructionList.querySelectorAll("textarea")].map(textarea => textarea.value.trim())
    };
  }

  function persistRecovery() {
    try { localStorage.setItem(recoveryKey, JSON.stringify({ ...snapshot(), updatedAt: Date.now() })); } catch { /* Keep editing even if browser storage is full. */ }
  }

  ingredientRow();
  instructionStep();

  function setPhoto(file) {
    q("#photo-error").textContent = "";
    if (!file || !["image/jpeg", "image/png"].includes(file.type)) {
      q("#photo-error").textContent = "Choose a JPG or PNG image.";
      return false;
    }
    if (file.size > 10 * 1024 * 1024) {
      q("#photo-error").textContent = "The image must be 10 MB or smaller.";
      return false;
    }
    selectedPhoto = file;
    removeExistingPhoto = false;
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    photoUrl = URL.createObjectURL(file);
    previewImage.src = photoUrl;
    q("#photo-file-name").textContent = file.name || "Recipe photo";
    photoPrompt.hidden = true;
    photoPreview.hidden = false;
    return true;
  }

  q("#choose-photo").addEventListener("click", event => { event.stopPropagation(); fileInput.click(); });
  q("#replace-photo").addEventListener("click", event => { event.stopPropagation(); fileInput.click(); });
  q("#photo-dropzone").addEventListener("click", event => {
    if (event.target === fileInput || event.target.closest("button")) return;
    fileInput.click();
  });
  q("#photo-dropzone").addEventListener("keydown", event => {
    if (["Enter", " "].includes(event.key)) { event.preventDefault(); fileInput.click(); }
  });
  fileInput.addEventListener("change", () => { if (fileInput.files[0] && setPhoto(fileInput.files[0])) persistRecovery(); });
  q("#photo-dropzone").addEventListener("dragover", event => { event.preventDefault(); event.currentTarget.classList.add("is-dragging"); });
  q("#photo-dropzone").addEventListener("dragleave", event => event.currentTarget.classList.remove("is-dragging"));
  q("#photo-dropzone").addEventListener("drop", event => {
    event.preventDefault(); event.currentTarget.classList.remove("is-dragging");
    const file = event.dataTransfer.files[0];
    if (file && setPhoto(file)) persistRecovery();
  });
  q("#remove-photo").addEventListener("click", event => {
    event.stopPropagation(); selectedPhoto = null; fileInput.value = ""; previewImage.removeAttribute("src");
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    photoUrl = ""; removeExistingPhoto = true; photoPreview.hidden = true; photoPrompt.hidden = false; q("#photo-error").textContent = ""; persistRecovery();
  });

  q("#add-ingredient").addEventListener("click", () => { ingredientRow(); persistRecovery(); ingredientList.lastElementChild.querySelector("input").focus(); });
  q("#add-step").addEventListener("click", () => { instructionStep(); persistRecovery(); instructionList.lastElementChild.querySelector("textarea").focus(); });
  Object.values(fields).forEach(field => {
    field.addEventListener("input", persistRecovery);
    field.addEventListener("change", persistRecovery);
  });

  function fill(data) {
    Object.entries(fields).forEach(([key, field]) => { if (data[key] != null) field.value = data[key]; });
    ingredientList.replaceChildren();
    (data.ingredients?.length ? data.ingredients : [{}]).forEach(ingredientRow);
    instructionList.replaceChildren();
    (data.instructions?.length ? data.instructions : [""]).forEach(instructionStep);
    if (data.photo) setPhoto(data.photo);
  }

  async function load() {
    const params = new URLSearchParams(location.search);
    if (editingId) {
      const record = await FoodieRecipes.get(editingId);
      if (!record || record.userId !== user.id || record.status !== "draft") {
        editingId = null;
        status.textContent = "That draft isn't available in this account.";
        return;
      }
      let data = record;
      try {
        const recovery = JSON.parse(localStorage.getItem(recoveryKey) || "null");
        if (recovery && Number(recovery.updatedAt) > Date.parse(record.updatedAt)) data = { ...record, ...recovery, photo: record.photo };
      } catch { /* Continue with the saved draft if the recovery copy is damaged. */ }
      fill(data);
      q("#recipe-create-title").textContent = "Finish your recipe.";
      return;
    }
    const recovery = JSON.parse(localStorage.getItem(recoveryKey) || "null");
    if (recovery) fill(recovery);
  }

  async function getDrafts() {
    const drafts = (await FoodieRecipes.all()).filter(recipe => recipe.status === "draft" && recipe.userId === user.id);
    const area = document.createElement("section");
    area.className = "recipe-drafts";
    area.setAttribute("aria-label", "Saved drafts");
    area.innerHTML = `<h2>Your drafts <span>(${drafts.length})</span></h2>`;
    if (drafts.length) {
      const list = document.createElement("div");
      list.className = "recipe-draft-list";
      drafts.forEach(draft => {
        const item = document.createElement("a");
        item.href = `addrecepie.html?draft=${encodeURIComponent(draft.id)}`;
        item.textContent = draft.title || "Untitled recipe";
        list.append(item);
      });
      area.append(list);
    } else {
      const note = document.createElement("p"); note.textContent = "Drafts you save will stay here."; area.append(note);
    }
    form.before(area);
  }

  async function save(publish) {
    const data = snapshot();
    const basic = [
      ["title", "#title-error", !data.title.trim(), "Add a recipe title."],
      ["category", "#category-error", !data.category, "Choose a category."],
      ["cookingTime", "#time-error", !data.cookingTime || !fields.cookingTime.validity.valid, "Enter a positive whole cooking time."],
      ["difficulty", "#difficulty-error", !data.difficulty, "Choose a difficulty."]
    ];
    let firstInvalid = null;
    basic.forEach(([key, errorSelector, invalid, message]) => {
      q(errorSelector).textContent = publish && invalid ? message : "";
      fields[key].setAttribute("aria-invalid", publish && invalid ? "true" : "false");
      if (publish && invalid && !firstInvalid) firstInvalid = fields[key];
    });
    const ingredients = publish ? data.ingredients.filter(item => item.name) : data.ingredients;
    const instructions = publish ? data.instructions.filter(Boolean) : data.instructions;
    if (firstInvalid) { status.textContent = "Complete the required details before publishing."; firstInvalid.focus(); return; }
    if (publish && !ingredients.length) { status.textContent = "Add at least one ingredient with a name."; q("#ingredients-title").scrollIntoView({ behavior: "smooth" }); return; }
    if (publish && (!instructions.length || instructions.length !== data.instructions.length)) { status.textContent = "Add text to every instruction step."; q("#instructions-title").scrollIntoView({ behavior: "smooth" }); return; }
    if (data.servings && !fields.servings.validity.valid) { status.textContent = "Servings must be a positive whole number."; fields.servings.focus(); return; }
    if (data.prepTime && !fields.prepTime.validity.valid) { status.textContent = "Prep time must be zero or a positive whole number."; fields.prepTime.focus(); return; }

    const existing = editingId ? await FoodieRecipes.get(editingId) : null;
    const recipe = {
      ...existing,
      ...data,
      ingredients,
      instructions,
      photo: selectedPhoto || (removeExistingPhoto ? null : existing?.photo) || null,
      id: editingId || id(), userId: user.id, authorName: user.name, authorEmail: user.email,
      createdAt: existing?.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString(),
      status: publish ? "published" : "draft"
    };
    status.textContent = publish ? "Publishing recipe…" : "Saving draft…";
    try {
      await FoodieRecipes.put(recipe);
      localStorage.removeItem(recoveryKey);
      editingId = recipe.id;
      if (publish) {
        history.replaceState(null, "", `addrecepie.html?draft=${encodeURIComponent(recipe.id)}`);
        status.textContent = "Your recipe is published and visible in Explore.";
        setTimeout(() => location.assign(`recipe.html?id=${encodeURIComponent(recipe.id)}`), 700);
      } else {
        status.textContent = "Draft saved on this device.";
        q(".recipe-drafts")?.remove();
        getDrafts();
      }
    } catch {
      status.textContent = "Could not save the recipe in this browser. Your form is still open.";
    }
  }

  q("#save-draft").addEventListener("click", () => save(false));
  form.addEventListener("submit", event => { event.preventDefault(); save(true); });
  load().then(getDrafts).catch(() => { status.textContent = "Recipe storage is unavailable in this browser."; });
})();
