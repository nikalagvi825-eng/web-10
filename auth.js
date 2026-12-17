(() => {
  const USERS_KEY = "foodie.users.v1";
  const SESSION_KEY = "foodie.session.v1";
  const REMEMBER_KEY = "foodie.remembered-session.v1";
  const ADMIN_KEY = "foodie.admin.user-id.v1";
  const encoder = new TextEncoder();

  function destinationAfterAuth() {
    const requested = new URLSearchParams(location.search).get("next") || "";
    return /^[a-zA-Z0-9_-]+\.html(?:\?[^#]*)?$/.test(requested) ? requested : "index.html";
  }

  const read = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch { return fallback; }
  };

  const getUsers = () => read(USERS_KEY, []);
  const normalizeEmail = value => value.trim().toLowerCase();
  const makeId = () => crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

  async function hashPassword(password, salt) {
    const material = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 210000, hash: "SHA-256" }, material, 256);
    return Array.from(new Uint8Array(bits), byte => byte.toString(16).padStart(2, "0")).join("");
  }

  async function makePasswordRecord(password) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    return {
      salt: Array.from(salt, byte => byte.toString(16).padStart(2, "0")).join(""),
      hash: await hashPassword(password, salt)
    };
  }

  function hexToBytes(hex) {
    return new Uint8Array(hex.match(/.{2}/g).map(byte => parseInt(byte, 16)));
  }

  function setInitialAdmin(user) {
    if (user?.role === "admin" && user?.authProvider === "vercel-admin") return user;
    const users = getUsers();
    let adminId = read(ADMIN_KEY, "");
    if (!adminId && users.some(item => item.id === user.id)) {
      adminId = user.id;
      localStorage.setItem(ADMIN_KEY, adminId);
    }
    if (adminId) {
      const updated = users.map(item => {
        if (item.id === adminId) return { ...item, role: "admin" };
        if (item.role === "admin") { const copy = { ...item }; delete copy.role; return copy; }
        return item;
      });
      localStorage.setItem(USERS_KEY, JSON.stringify(updated));
    }
    const sessionUser = { ...user };
    if (adminId === user.id) sessionUser.role = "admin";
    else delete sessionUser.role;
    return sessionUser;
  }

  function setSession(user, remember) {
    const account = setInitialAdmin(user);
    const session = { id: account.id, name: account.name, email: account.email, ...(account.role ? { role: account.role } : {}) };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    if (remember) localStorage.setItem(REMEMBER_KEY, JSON.stringify(session));
    else localStorage.removeItem(REMEMBER_KEY);
  }

  function getSession() {
    try {
      return JSON.parse(sessionStorage.getItem(SESSION_KEY)) || read(REMEMBER_KEY, null);
    } catch { return null; }
  }

  function showMessage(element, message, isError = true) {
    if (!element) return;
    element.textContent = message;
    element.hidden = false;
    element.dataset.state = isError ? "error" : "success";
  }

  const loginForm = document.querySelector("#login-form");
  const registerForm = document.querySelector("#register-form");
  const message = document.querySelector("#auth-message");
  const forgotPassword = document.querySelector("#dagaviwyda");
  const requestedDestination = new URLSearchParams(location.search).get("next");
  if (requestedDestination && /^[a-zA-Z0-9_-]+\.html(?:\?[^#]*)?$/.test(requestedDestination)) {
    const switchAuthLink = document.querySelector(loginForm ? '.login-form-footer a[href="register.html"]' : '.login-form-footer a[href="login.html"]');
    if (switchAuthLink) switchAuthLink.href = `${loginForm ? "register" : "login"}.html?next=${encodeURIComponent(requestedDestination)}`;
  }

  if (forgotPassword && loginForm) {
    forgotPassword.addEventListener("click", event => {
      event.preventDefault();
      showMessage(message, "Password reset isn't configured for this site yet. Please create a new account with another email if you can't access this one.");
    });
  }

  if (loginForm) {
    loginForm.addEventListener("submit", async event => {
      event.preventDefault();
      message.hidden = true;
      const email = normalizeEmail(loginForm.elements.email.value);
      const password = loginForm.elements.password.value;
      if (!email || !password) return showMessage(message, "Enter your email address and password.");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showMessage(message, "Enter a valid email address.");

      const user = getUsers().find(item => item.email === email);
      if (!user) return showMessage(message, "We couldn't find an account with those details.");
      try {
        const candidate = await hashPassword(password, hexToBytes(user.salt));
        if (candidate !== user.passwordHash) return showMessage(message, "The email or password is incorrect.");
        setSession(user, loginForm.elements.remember.checked);
        window.location.assign(destinationAfterAuth());
      } catch {
        showMessage(message, "Sign in is unavailable in this browser. Please use a modern browser over localhost or HTTPS.");
      }
    });
  }

  if (registerForm) {
    registerForm.addEventListener("submit", async event => {
      event.preventDefault();
      message.hidden = true;
      const name = registerForm.elements.name.value.trim();
      const email = normalizeEmail(registerForm.elements.email.value);
      const password = registerForm.elements.password.value;
      const confirmation = registerForm.elements["confirm-password"].value;
      if (!name || !email || !password || !confirmation || !registerForm.elements.terms.checked) {
        return showMessage(message, "Complete every field and agree to the terms to continue.");
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showMessage(message, "Enter a valid email address.");
      if (password.length < 8 || !/\d/.test(password)) return showMessage(message, "Use at least 8 characters, including one number.");
      if (password !== confirmation) return showMessage(message, "The passwords don't match.");

      const users = getUsers();
      if (users.some(item => item.email === email)) return showMessage(message, "An account with this email already exists.");
      try {
        const passwordRecord = await makePasswordRecord(password);
        const user = { id: makeId(), name, email, ...{ passwordHash: passwordRecord.hash, salt: passwordRecord.salt } };
        users.push(user);
        localStorage.setItem(USERS_KEY, JSON.stringify(users));
        setSession(user, true);
        window.location.assign(destinationAfterAuth());
      } catch {
        showMessage(message, "Account creation is unavailable in this browser. Please use a modern browser over localhost or HTTPS.");
      }
    });
  }

  let user = getSession();
  if (user) {
    user = setInitialAdmin(user);
    if (sessionStorage.getItem(SESSION_KEY)) sessionStorage.setItem(SESSION_KEY, JSON.stringify(user));
    if (localStorage.getItem(REMEMBER_KEY)) localStorage.setItem(REMEMBER_KEY, JSON.stringify(user));
  }
  const authLink = document.querySelector(".logg .login");
  if (authLink && user) {
    authLink.textContent = user.name.split(/\s+/)[0];
    authLink.href = "profile.html";
    authLink.setAttribute("aria-label", `Signed in as ${user.name}. Open profile`);
    if (!document.querySelector(".logg .logout")) {
      const logout = document.createElement("button");
      logout.type = "button";
      logout.className = "logout";
      logout.textContent = "Log out";
      logout.addEventListener("click", async () => {
        logout.disabled = true;
        logout.textContent = "Logging out…";
        if (getSession()?.authProvider === "vercel-admin") {
          fetch("/api/admin/session", { method: "DELETE", credentials: "same-origin" }).catch(() => {});
        }
        sessionStorage.removeItem(SESSION_KEY);
        localStorage.removeItem(REMEMBER_KEY);
        window.location.assign("index.html");
      });
      authLink.parentElement.append(logout);
    }
  }
})();
