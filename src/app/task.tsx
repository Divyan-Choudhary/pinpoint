import { useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { Page, Field, Choices, Action, Label } from "../ui/kit";
import { useDemo, Task, today } from "../demo/store";
import { taskDate } from "../utils/tasks";
export default function TaskForm() {
  const d = useDemo();
  const { id, meetingId } = useLocalSearchParams<{
    id: string;
    meetingId: string;
  }>();
  const existing = d.tasks.find((t) => t.id === id);
  if (!d.loaded) return <Page back title="Task"><Label muted>Loading your task…</Label></Page>;
  if (id && !existing) return <Page back title="Task not found"><Label muted>This task may have been removed.</Label></Page>;
  return <TaskEditor key={id || "new"} existing={existing} meetingId={meetingId} />;
}
function TaskEditor({ existing, meetingId }: { existing?: Task; meetingId?: string }) {
  const d = useDemo();
  const [title, setTitle] = useState(existing?.title || "");
  const [owner, setOwner] = useState(existing?.owner || "Me");
  const [due, setDue] = useState(existing?.due ?? today());
  const normalizedDue = taskDate(due, today());
  const dueError = !!due.trim() && !normalizedDue;
  const dueChoice = !due ? "No date" : normalizedDue === today() ? "Today" : normalizedDue === taskDate("tomorrow", today()) ? "Tomorrow" : "Custom";
  const [status, setStatus] = useState(existing?.status || "To do");
  return (
    <Page
      back
      title={existing ? "Edit task" : "New task"}
    >
      <Field label="What needs to happen?" value={title} onChange={setTitle} />
      <Field label="Owner" value={owner} onChange={setOwner} />
      <Field
        label="Due"
        value={due}
        onChange={setDue}
        placeholder="YYYY-MM-DD, today, tomorrow, or leave blank"
      />
      {dueError && <Label>Use a date such as 2026-12-01, today or tomorrow.</Label>}
      <Choices values={["Today", "Tomorrow", "No date"]} value={dueChoice} onChange={value => {
        if (value === "Today" || value === "Tomorrow") setDue(taskDate(value, today()));
        else if (value === "No date") setDue("");
      }} />
      <Choices
        values={["To do", "Doing", "Done"]}
        value={status}
        onChange={(v) => setStatus(v as Task["status"])}
      />
      {existing?.meetingId && (
          <Action
            secondary
            onPress={() =>
              router.push({
                pathname: "/meeting",
                params: { id: existing.meetingId },
              })
            }
          >
            Open source recording
          </Action>
      )}
      <Action
        disabled={!title.trim() || dueError || !!d.storageError}
        onPress={() => {
          if (existing) {
            d.updateTask(existing.id, {
              title: title.trim(),
              owner,
              due: normalizedDue,
              status,
            });
          } else
            d.addTask({ title: title.trim(), owner, due: normalizedDue, status, meetingId });
          if (router.canGoBack()) router.back(); else router.replace("/tasks");
        }}
      >
        Save task
      </Action>
      {existing && (
        <Action
          danger
          quiet
          onPress={() => {
            d.removeTask(existing.id);
            if (router.canGoBack()) router.back(); else router.replace("/tasks");
          }}
        >
          Delete task
        </Action>
      )}
    </Page>
  );
}
