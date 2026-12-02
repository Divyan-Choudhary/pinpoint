import { useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { Page, Field, Action, Label, Surface, Choices } from "../ui/kit";
import { serverMode } from "../services/server-api";
import { useDemo, today, type Event } from "../demo/store";
import {
  validDate,
  timeMinutes,
  durationMinutes,
  overlaps,
} from "../utils/calendar";
export default function EventForm() {
  const d = useDemo();
  const params = useLocalSearchParams<{ id: string; date: string }>();
  const existing = d.events.find((e) => e.id === params.id);
  if (!d.loaded) return <Page back title="Event"><Label muted>Loading event…</Label></Page>;
  if (params.id && !existing) return <Page back title="Event not found"><Label muted>This event may have been removed.</Label></Page>;
  return <EventEditor key={params.id || "new"} existing={existing} initialDate={params.date} />;
}
function EventEditor({ existing, initialDate }: { existing?: Event; initialDate?: string }) {
  const d = useDemo();
  const [title, setTitle] = useState(existing?.title || "");
  const [date, setDate] = useState(existing?.date || initialDate || today());
  const [time, setTime] = useState(existing?.time || "17:00");
  const [duration, setDuration] = useState(existing?.duration || "30 min");
  const [error, setError] = useState("");
  const [status, setStatus] = useState<Event["status"]>(existing?.status || "scheduled");
  const conflict = d.events.some(
    (e) => e.id !== existing?.id && overlaps(e, { date, time, duration }),
  );
  return (
    <Page
      back
      title={existing ? "Edit event" : "New event"}
    >
      <Field label="Event title" value={title} onChange={setTitle} />
      <Field label="Date (YYYY-MM-DD)" value={date} onChange={setDate} />
      <Field label="Start time (HH:MM)" value={time} onChange={setTime} />
      <Field label="Duration" value={duration} onChange={setDuration} />
      {serverMode && <Choices values={["scheduled", "done", "cancelled"]} value={status || "scheduled"} onChange={value => setStatus(value as Event["status"])} />}
      {conflict && (
        <Surface>
          <Label>
            Another event overlaps this time. You can change the time or keep
            both.
          </Label>
        </Surface>
      )}
      {!!error && <Label>{error}</Label>}
      <Action
        disabled={!title.trim() || !!d.storageError}
        onPress={() => {
          if (
            !validDate(date) ||
            timeMinutes(time) === null ||
            durationMinutes(duration) === null
          ) {
            setError(
              "Enter a real date, a time like 17:00, and a duration of 1–1440 minutes.",
            );
            return;
          }
          if (timeMinutes(time)! + durationMinutes(duration)! > 1440) {
            setError("Events must end on the same day. Choose a shorter duration.");
            return;
          }
          if (existing)
            d.updateEvent(existing.id, { title: title.trim(), date, time, duration, ...(serverMode ? { status } : {}) });
          else d.addEvent({ title: title.trim(), date, time, duration, ...(serverMode ? { status } : {}) });
          if (router.canGoBack()) router.back(); else router.replace("/calendar");
        }}
      >
        Save event
      </Action>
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
      {existing && (
        <Action
          danger
          quiet
          onPress={() => {
            d.removeEvent(existing.id);
            if (router.canGoBack()) router.back(); else router.replace("/calendar");
          }}
        >
          Delete event
        </Action>
      )}
    </Page>
  );
}
