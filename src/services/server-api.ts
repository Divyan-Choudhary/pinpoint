export const serverMode = process.env.EXPO_PUBLIC_PINPOINT_SERVER === "1";
let csrfToken = "";
let accountId: number | null = null;
let accountTimezone = "Asia/Kolkata";
export const currentAccountId = () => accountId;
export const currentAccountTimezone = () => accountTimezone;
export type Account = { id: number; email: string; display_name: string; timezone: string; tier: "free" | "byok" | "paid"; role: "user" | "admin" };
export async function api<T = Record<string, unknown>>(path: string, data?: unknown, signal?: AbortSignal): Promise<T> {
  if (data !== undefined && !csrfToken) await api("/auth/me");
  const form = typeof FormData !== "undefined" && data instanceof FormData;
  const response = await fetch("/api" + path, {
    method: data === undefined ? "GET" : "POST", credentials: "same-origin", signal,
    headers: data === undefined ? {} : { "X-CSRF-Token": csrfToken, ...(form ? {} : { "Content-Type": "application/json" }) },
    body: data === undefined ? undefined : form ? data as FormData : JSON.stringify(data),
  });
  let value;
  try { value = await response.json(); } catch { throw new Error("The server returned an invalid response. Check website setup."); }
  if (value.csrf) csrfToken = value.csrf;
  if (Object.prototype.hasOwnProperty.call(value, "user")) accountId = value.user?.id ?? null;
  if (value.user?.timezone) accountTimezone = value.user.timezone;
  if (!response.ok) {
    if (response.status === 401 && typeof window !== "undefined") window.dispatchEvent(new Event("pinpoint-session-expired"));
    throw new Error((value.error || "Request failed.") + (value.request_id ? " · " + value.request_id : ""));
  }
  return value as T;
}
