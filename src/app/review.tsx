import { router } from "expo-router";
import { Page, Surface, Label, Action, Empty } from "../ui/kit";
import { useDemo } from "../demo/store";
export default function Review() {
  const d = useDemo();
  const items = d.tasks.filter((t) => t.suggested);
  return (
    <Page back title="Suggested tasks">
      {items.map((t) => (
        <Surface key={t.id}>
          <Label bold size={20}>
            {t.title}
          </Label>
          <Label muted>{[t.owner, t.due].filter(Boolean).join(" · ")}</Label>
          {d.meetings.some((m) => m.id === t.meetingId && !m.deleted) && (
            <Action
              secondary
              onPress={() =>
                router.push({
                  pathname: "/meeting",
                  params: { id: t.meetingId, tab: "Transcript" },
                })
              }
            >
              Open source recording
            </Action>
          )}
          <Action onPress={() => d.review(t.id, true)}>Add to tasks</Action>
          <Action
            secondary
            onPress={() =>
              router.push({ pathname: "/task", params: { id: t.id } })
            }
          >
            Edit details
          </Action>
          <Action secondary onPress={() => d.review(t.id, false)}>
            Dismiss
          </Action>
        </Surface>
      ))}
      {d.loaded && !items.length && <Empty title="No tasks to review" />}
    </Page>
  );
}
