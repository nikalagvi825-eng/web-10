(() => {
  const DATABASE = "foodie-recipe-library";
  let connection;

  function open() {
    if (connection) return connection;
    connection = new Promise((resolve, reject) => {
      const request = indexedDB.open(DATABASE, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains("recipes")) {
          request.result.createObjectStore("recipes", { keyPath: "id" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Could not open recipe storage."));
    });
    return connection;
  }

  async function request(mode, action) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("recipes", mode);
      const result = action(transaction.objectStore("recipes"));
      transaction.oncomplete = () => resolve(result?.result);
      transaction.onerror = () => reject(transaction.error || new Error("Recipe storage failed."));
      transaction.onabort = () => reject(transaction.error || new Error("Recipe storage was interrupted."));
    });
  }

  window.FoodieRecipes = {
    get: id => request("readonly", store => store.get(id)),
    all: () => request("readonly", store => store.getAll()),
    put: recipe => request("readwrite", store => store.put(recipe)),
    remove: id => request("readwrite", store => store.delete(id))
  };
})();
