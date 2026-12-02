import { useEffect, useState } from "react";
import { api, serverMode } from "../services/server-api";
import { useAccount } from "../ui/ServerAccount";
import { Action, Choices, Field, Label, Page, Row, Surface } from "../ui/kit";
type UserRow = { id: number; email: string; tier: string; disabled_at?: string };
type Model = { provider: string; model_id: string; display_name: string; tiers_allowed: string; supports_tools: number; priority: number; enabled: number };
export default function Administration() {
  const session = useAccount(); const [users, setUsers] = useState<UserRow[]>([]); const [models, setModels] = useState<Model[]>([]);
  const [usage, setUsage] = useState<Record<string, unknown>[]>([]); const [query, setQuery] = useState(""); const [error, setError] = useState("");
  const [provider, setProvider] = useState("gemini"); const [key, setKey] = useState(""); const [modelId, setModelId] = useState(""); const [tiers, setTiers] = useState("byok,paid");
  const [busy, setBusy] = useState(false);
  const refresh = async () => {
    const [u, m, g] = await Promise.all([api<{ users: UserRow[] }>("/admin/users?query=" + encodeURIComponent(query)), api<{ models: Model[] }>("/admin/models"), api<{ usage: typeof usage }>("/admin/usage")]);
    setUsers(u.users); setModels(m.models); setUsage(g.usage);
  };
  useEffect(() => {
    if (!serverMode || session?.account.role !== "admin") return;
    void Promise.all([api<{ users: UserRow[] }>("/admin/users"), api<{ models: Model[] }>("/admin/models"), api<{ usage: typeof usage }>("/admin/usage")]).then(([u, m, g]) => { setUsers(u.users); setModels(m.models); setUsage(g.usage); }).catch(e => setError(e.message));
  }, [session?.account.role]);
  if (!serverMode || session?.account.role !== "admin") return <Page back title="Administration"><Label>Administrator access required.</Label></Page>;
  const run = async (fn: () => Promise<unknown>) => { setBusy(true); setError(""); try { const result = await fn() as { message?: string }; if (result?.message) setError(result.message); await refresh(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } };
  return <Page back title="Administration">
    {!!error && <Label>{error}</Label>}
    <Surface><Label bold>Website updates</Label><Label muted>Back up the database before applying an update.</Label><Action secondary disabled={busy} onPress={() => void run(() => api("/admin/migrate", {}))}>Apply pending migrations</Action></Surface>
    <Surface><Label bold>Provider keys</Label><Label muted>Free and paid users use these server-held keys. Free provider quotas are shared across your visitors.</Label>
      <Choices values={["gemini", "groq", "openrouter", "openai", "anthropic"]} value={provider} onChange={setProvider} />
      <Field label="Provider API key" value={key} onChange={setKey} secure /><Row style={{ flexWrap: "wrap" }}>
        <Action disabled={busy || !key} onPress={() => void run(async () => { await api("/admin/keys", { provider, key }); setKey(""); })}>Save provider key</Action>
        <Action secondary disabled={busy} onPress={() => void run(() => api("/admin/keys", { provider, operation: "test" }))}>Test provider</Action>
        <Action quiet disabled={busy} onPress={() => void run(() => api("/admin/keys", { provider, operation: "delete" }))}>Remove key</Action>
      </Row>
    </Surface>
    <Surface><Label bold>Models</Label><Label muted>Add an exact model ID from the provider’s documentation. New entries remain marked unverified until tested.</Label>
      <Field label="Model ID" value={modelId} onChange={setModelId} /><Field label="Allowed tiers (comma separated)" value={tiers} onChange={setTiers} />
      <Action disabled={busy || !modelId} onPress={() => void run(() => api("/admin/models", { provider, model_id: modelId, display_name: modelId, tiers_allowed: tiers, enabled: true, supports_tools: true, priority: 100 }))}>Add model</Action>
      {models.map(m => <Surface key={m.provider + m.model_id}><Label>{m.display_name} · {m.provider}</Label><Label muted>{m.model_id} · {m.tiers_allowed} · priority {m.priority}</Label><Row style={{ flexWrap: "wrap" }}>
        <Action quiet disabled={busy} onPress={() => void run(() => api("/admin/models", { ...m, enabled: !m.enabled }))}>{m.enabled ? "Disable model" : "Enable model"}</Action>
        <Action quiet disabled={busy} onPress={() => void run(() => api("/admin/models", { ...m, priority: Number(m.priority) - 10 }))}>Move earlier</Action>
        <Action quiet disabled={busy} onPress={() => void run(() => api("/admin/models", { ...m, priority: Number(m.priority) + 10 }))}>Move later</Action>
      </Row></Surface>)}
    </Surface>
    <Surface><Label bold>Users</Label><Field label="Search email" value={query} onChange={setQuery} /><Action secondary disabled={busy} onPress={() => void run(async () => {})}>Search users</Action>
      {users.map(u => <Surface key={u.id}><Label>{u.email}</Label><Label muted>{u.disabled_at ? "Disabled" : "Active"}</Label><Choices values={["free", "byok", "paid"]} value={u.tier} onChange={tier => void run(() => api("/admin/users", { id: u.id, tier, disabled: !!u.disabled_at }))} />
        <Action quiet disabled={busy || u.id === session.account.id} onPress={() => void run(() => api("/admin/users", { id: u.id, tier: u.tier, disabled: !u.disabled_at }))}>{u.disabled_at ? "Enable user" : "Disable user"}</Action>
      </Surface>)}
    </Surface>
    <Surface><Label bold>Usage · last seven days</Label>{usage.length ? usage.map((row, i) => <Label key={i} size={13}>User {String(row.user_id)} · {String(row.provider)} · {String(row.model_id)} · {String(row.requests)} requests · {String(row.status)}</Label>) : <Label muted>No provider requests yet.</Label>}</Surface>
  </Page>;
}
