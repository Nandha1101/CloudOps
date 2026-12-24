const apiBaseUrl = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
let accessToken = null;

export function setAccessToken(token) {
  accessToken = token;
}

export async function apiRequest(path, { method = "GET", body } = {}) {
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  const response = await fetch(`${apiBaseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(payload.message || "The request could not be completed");
  }
  if (method !== "GET") {
    window.dispatchEvent(new Event("cloudops:api-write"));
  }
  return payload;
}
