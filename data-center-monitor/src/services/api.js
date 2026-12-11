export const API_BASE_URL =
  process.env.REACT_APP_API_URL || "http://localhost:8080";

const TOKEN_KEY = "dcm_token";
const USER_KEY = "dcm_user";

let onUnauthorizedCallback = null;

export function setUnauthorizedHandler(fn) {
  onUnauthorizedCallback = fn;
}

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY) || "";
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

async function apiFetch(path, options = {}) {
  const { auth = true, headers = {}, body, ...rest } = options;
  const finalHeaders = { ...headers };

  if (auth) {
    const token = getStoredToken();
    if (token) {
      finalHeaders.Authorization = `Bearer ${token}`;
    }
  }

  if (body && !(body instanceof FormData) && !finalHeaders["Content-Type"]) {
    finalHeaders["Content-Type"] = "application/json";
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...rest,
    headers: finalHeaders,
    body,
  });

  let data = null;
  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    data = await res.json();
  } else {
    const text = await res.text();
    data = text ? { message: text } : null;
  }

  if (res.status === 401 && auth) {
    clearSession();
    if (typeof onUnauthorizedCallback === "function") {
      onUnauthorizedCallback();
    }
  }

  if (!res.ok) {
    const errMsg =
      (data && (data.error || data.message)) ||
      `Permintaan gagal (HTTP ${res.status})`;
    const err = new Error(errMsg);
    err.status = res.status;
    throw err;
  }

  return data;
}

export function loginRequest(username, password) {
  return apiFetch("/login", {
    method: "POST",
    auth: false,
    body: JSON.stringify({ username, password }),
  });
}

export function registerRequest(username, password) {
  return apiFetch("/register", {
    method: "POST",
    auth: false,
    body: JSON.stringify({ username, password }),
  });
}

export function fetchMe() {
  return apiFetch("/me", { method: "GET" });
}

export function fetchDBSizes() {
  return apiFetch("/db-sizes", { method: "GET" });
}

export function updateDBSize(id, payload) {
  return apiFetch(`/db-sizes/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function deleteDBSize(id) {
  return apiFetch(`/db-sizes/${id}`, { method: "DELETE" });
}

export function uploadSQLFile(formData) {
  return apiFetch("/upload", {
    method: "POST",
    body: formData,
  });
}

export function fetchAlerts() {
  return apiFetch("/alerts", { method: "GET" });
}
