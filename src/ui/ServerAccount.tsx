import { createContext, useContext, useEffect, useState } from "react";
import { View } from "react-native";
import { api, serverMode, type Account } from "../services/server-api";
import { Action, Choices, Field, Label, Page, Row, Surface } from "./kit";
import { router } from "expo-router";
import { flushServerWrites } from "../services/server-vault";
type Session = { account: Account; refresh: () => Promise<void>; logout: () => Promise<void> };
const SessionContext = createContext<Session | null>(null);
export const useAccount = () => useContext(SessionContext);
export function AccountGate({ children }: { children: React.ReactNode }) {
  const [account, setAccount] = useState<Account | null>(null);
  const [ready, setReady] = useState(!serverMode);
  const [error, setError] = useState("");
  const refresh = async () => { const data = await api<{ user: Account | null }>("/auth/me"); setAccount(data.user); };
  useEffect(() => {
    if (!serverMode) return;
    const expire = () => setAccount(null);
    window.addEventListener("pinpoint-session-expired", expire);
    void api<{ user: Account | null }>("/auth/me").then(data => setAccount(data.user)).catch(e => setError(e.message)).finally(() => setReady(true));
    return () => window.removeEventListener("pinpoint-session-expired", expire);
  }, []);
  if (!serverMode) return children;
  if (!ready) return <Page title="Pinpoint"><Label>Opening your workspace…</Label></Page>;
  if (!account) return <SignIn error={error} onSuccess={refresh} />;
  return <SessionContext.Provider value={{ account, refresh, logout: async () => { await flushServerWrites(); await api("/auth/logout", {}); setAccount(null); } }}>{children}</SessionContext.Provider>;
}
function SignIn({ error: initialError, onSuccess }: { error: string; onSuccess: () => Promise<void> }) {
  const token = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("token") : null;
  const [mode, setMode] = useState(token ? "Reset" : "Sign in");
  const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [name, setName] = useState("");
  const [error, setError] = useState(initialError); const [busy, setBusy] = useState(false); const [message, setMessage] = useState("");
  const submit = async () => {
    setBusy(true); setError(""); setMessage("");
    try {
      const action = { "Sign in": "login", "Create account": "signup", "Forgot password": "forgot", Reset: "reset" }[mode];
      const result = await api<{ message?: string }>("/auth/" + action, { email, password, display_name: name || "You", token });
      if (mode === "Forgot password") setMessage(result.message || "Check your email.");
      else if (mode === "Reset") { setMessage("Password reset. Sign in with your new password."); setMode("Sign in"); }
      else await onSuccess();
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  return <Page title="Your space to remember">
    <Surface style={{ gap: 16 }}><Label size={24} bold>Pinpoint</Label><Label muted>Record a thought, keep your plans, and pick up where you left off.</Label>
      {!token && <Choices values={["Sign in", "Create account"]} value={mode} onChange={setMode} />}
      {mode === "Create account" && <Field label="Your name" value={name} onChange={setName} />}
      {mode !== "Reset" && <Field label="Email address" value={email} onChange={setEmail} />}
      {mode !== "Forgot password" && <Field label={mode === "Reset" ? "New password (12+ characters)" : "Password"} value={password} onChange={setPassword} secure />}
      {!!error && <Label>{error}</Label>}{!!message && <Label>{message}</Label>}
      <Action disabled={busy || (mode !== "Reset" && !email) || (mode !== "Forgot password" && !password)} onPress={() => void submit()}>{busy ? "Please wait…" : mode}</Action>
      {mode === "Sign in" && <Action quiet onPress={() => setMode("Forgot password")}>Forgot password?</Action>}
    </Surface>
  </Page>;
}
export function AccountSettings() {
  const session = useAccount();
  const [name, setName] = useState(session?.account.display_name || "");
  const [timezone, setTimezone] = useState(session?.account.timezone || "Asia/Kolkata");
  const [provider, setProvider] = useState("gemini"); const [key, setKey] = useState("");
  const [keys, setKeys] = useState<{ provider: string; key_last4: string }[]>([]);
  const [models, setModels] = useState<{ id: number; display_name: string }[]>([]);
  const [usage, setUsage] = useState<{ used: number; cap: number | null }>();
  const [message, setMessage] = useState(""); const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState(""); const [current, setCurrent] = useState("");
  useEffect(() => { if (!session) return; void Promise.all([api<{ keys: typeof keys }>("/ai/keys"), api<{ models: typeof models }>("/ai/models"), api<{ used: number; cap: number | null }>("/ai/usage")]).then(([k, m, u]) => { setKeys(k.keys); setModels(m.models); setUsage(u); }).catch(e => setMessage(e.message)); }, [session?.account.tier]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!session) return null;
  const run = async (fn: () => Promise<unknown>) => { setBusy(true); setMessage(""); try { const result = await fn() as { message?: string }; setMessage(result?.message || "Saved."); } catch (e) { setMessage((e as Error).message); } finally { setBusy(false); } };
  return <>
    <Surface><Label bold>Account</Label><Label>{session.account.email} · {session.account.tier.toUpperCase()}</Label>
      {usage && <Label muted>{usage.used} messages today{usage.cap === null ? " · using your own key" : " of " + usage.cap}</Label>}
      <Field label="Name" value={name} onChange={setName} /><Field label="Timezone" value={timezone} onChange={setTimezone} />
      <Action disabled={busy} onPress={() => void run(async () => { await api("/auth/profile", { display_name: name, timezone }); await session.refresh(); })}>Save profile</Action>
      <Field label="Current password" value={current} onChange={setCurrent} secure /><Field label="New password (12+ characters)" value={password} onChange={setPassword} secure />
      <Action secondary disabled={busy || password.length < 12 || !current} onPress={() => void run(async () => { await api("/auth/profile", { current_password: current, password }); setPassword(""); setCurrent(""); })}>Change password</Action>
      {session.account.role === "admin" && <Action secondary onPress={() => router.push("/admin")}>Administration</Action>}
      <Action quiet onPress={() => void session.logout().catch(e => setMessage(e.message))}>Sign out</Action>
    </Surface>
    {session.account.tier === "byok" && <Surface><Label bold>Your AI keys</Label><Label muted>Keys are encrypted on the server. Only their last four characters are shown.</Label>
      <Choices values={["gemini", "groq", "openrouter", "openai", "anthropic"]} value={provider} onChange={setProvider} />
      <Field label="API key" value={key} onChange={setKey} secure />
      <Action disabled={busy || !key} onPress={() => void run(async () => { await api("/ai/keys", { provider, key }); setKey(""); const data = await api<{ keys: typeof keys }>("/ai/keys"); setKeys(data.keys); })}>Save key</Action>
      {keys.map(k => <View key={k.provider} style={{ gap: 8 }}><Label>{k.provider} · ending {k.key_last4}</Label><Row><Action secondary disabled={busy} onPress={() => void run(() => api("/ai/test_key", { provider: k.provider }))}>Test key</Action><Action quiet disabled={busy} onPress={() => void run(async () => { await api("/ai/keys", { provider: k.provider, operation: "delete" }); setKeys(keys.filter(item => item.provider !== k.provider)); })}>Delete key</Action></Row></View>)}
    </Surface>}
    {session.account.tier !== "free" && <Surface><Label bold>Assistant model</Label>{models.map(m => <Action key={m.id} secondary disabled={busy} onPress={() => void run(() => api("/ai/model", { id: m.id }))}>{m.display_name}</Action>)}</Surface>}
    {!!message && <Label>{message}</Label>}
  </>;
}
