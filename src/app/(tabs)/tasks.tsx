import { useState } from "react";
import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { Circle, CheckCircle2, Plus } from "lucide-react-native";
import {
  Page,
  Choices,
  Surface,
  Label,
  Row,
  Action,
  Empty,
  Field,
} from "../../ui/kit";
import { useDemo, Task, today } from "../../demo/store";
import { taskMatches, taskDate } from "../../utils/tasks";
import { useTheme } from "../../theme/ThemeProvider";
export default function Tasks() {
  const d = useDemo();
  const c = useTheme();
  const [view, setView] = useState("List");
  const [filter, setFilter] = useState("Open");
  const [query, setQuery] = useState("");
  const date = today();
  const tasks = d.tasks.filter(t => taskMatches(t, filter, query, date)).sort((a, b) => (taskDate(a.due, date) || "9999").localeCompare(taskDate(b.due, date) || "9999"));
  return (
    <Page
      title="Tasks"
      action={<Action icon={Plus} disabled={!d.loaded} onPress={() => router.push("/task")}>Add task</Action>}
    >
      <Field label="Find a task" value={query} onChange={setQuery} placeholder="Search tasks" />
      <Choices values={["List", "Board"]} value={view} onChange={(v) => { setView(v); if (v === "Board") setFilter("All"); }} />
      <Choices
        values={["Open", "Today", "Overdue", "Done", "All", ...(d.tasks.some(t => t.suggested) ? ["Suggested"] : [])]}
        value={filter}
        onChange={setFilter}
      />
      {view === "List"
        ? tasks.map((t) => (
            <View key={t.id} style={{ borderBottomWidth: 1, borderColor: c.border, paddingBottom: 8 }}>
              <Row>
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityLabel={`${t.status === "Done" ? "Reopen" : "Complete"} ${t.title}`}
                  accessibilityState={{ checked: t.status === "Done" }}
                  onPress={() => d.toggleTask(t.id)}
                  style={{ padding: 10 }}
                >
                  {t.status === "Done" ? (
                    <CheckCircle2 size={24} color={c.primary} />
                  ) : (
                    <Circle size={24} color={c.textSecondary} />
                  )}
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Edit ${t.title}`}
                  style={{ flex: 1 }}
                  onPress={() =>
                    router.push({ pathname: "/task", params: { id: t.id } })
                  }
                >
                  <Label bold>{t.title}</Label>
                  <Label muted size={12}>
                    {[t.owner, t.due, t.status].filter(Boolean).join(" · ")}
                  </Label>
                </Pressable>
              </Row>
              {t.suggested && (
                <Action secondary onPress={() => router.push("/review")}>
                  Review suggestion
                </Action>
              )}
            </View>
          ))
        : (["To do", "Doing", "Done"] as Task["status"][]).map((status) => (
            <View key={status} style={{ gap: 12 }}>
              <Label bold>
                {status} · {tasks.filter((t) => t.status === status).length}
              </Label>
              {tasks
                .filter((t) => t.status === status)
                .map((t) => (
                  <Surface key={t.id}>
                    <Label bold>{t.title}</Label>
                    <Label muted size={12}>
                      {[t.owner, t.due].filter(Boolean).join(" · ")}
                    </Label>
                    <Choices
                      values={["To do", "Doing", "Done"]}
                      value={t.status}
                      onChange={(v) => d.moveTask(t.id, v as Task["status"])}
                    />
                  </Surface>
                ))}
            </View>
          ))}
      {!d.loaded && <Label muted size={13}>Loading tasks…</Label>}
      {d.loaded && !tasks.length && (
        <Empty
          title={query ? "No matching tasks" : "No tasks in this view"}
        />
      )}
    </Page>
  );
}
