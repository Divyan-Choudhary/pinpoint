import { useState } from "react";
import { View, Pressable } from "react-native";
import { SlidersHorizontal } from "lucide-react-native";
import {
  Page,
  Choices,
  MeetingCard,
  Field,
  Empty,
  Label,
  Action,
  IconButton,
  Surface,
  Row,
} from "../../ui/kit";
import { useDemo } from "../../demo/store";
import { useTheme } from "../../theme/ThemeProvider";
export default function Library() {
  const d = useDemo();
  const c = useTheme();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [options, setOptions] = useState(false);
  const [sort, setSort] = useState("Newest");
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [confirm, setConfirm] = useState(false);
  const recordings = d.meetings
    .filter(
      (m) =>
        (filter === "Recently deleted" ? m.deleted : !m.deleted) &&
        (filter !== "Pinned" || m.pinned) &&
        (filter !== "With transcript" || !!m.transcript) &&
        (filter !== "Audio only" || !m.transcript) &&
        `${m.title} ${m.summary} ${m.transcript || ""} ${m.notes.join(" ")}`
          .toLowerCase()
          .includes(query.toLowerCase()),
    )
    .sort(
      (a, b) =>
        Number(b.pinned) - Number(a.pinned) ||
        (sort === "A to Z"
          ? a.title.localeCompare(b.title)
          : sort === "Longest"
            ? b.minutes - a.minutes
            : (b.createdAt || b.date).localeCompare(a.createdAt || a.date)),
    );
  return (
    <Page
      title="Library"
      action={
        <Row>
        <Action quiet onPress={() => { setSelecting(!selecting); setSelected([]); setConfirm(false); }}>{selecting ? "Cancel" : "Select"}</Action>
        <IconButton
          icon={SlidersHorizontal}
          label="Library options"
          onPress={() => setOptions(!options)}
        />
        </Row>
      }
    >
      <Field
        label="Search"
        value={query}
        onChange={value => { setQuery(value); setSelected([]); setConfirm(false); }}
        placeholder="Search titles, notes and transcripts"
      />
      <Choices values={["All", "Pinned", "With transcript", "Audio only", "Recently deleted"]} value={filter} onChange={value => { setFilter(value); setSelected([]); setConfirm(false); }} />
      {selecting && <Surface>
        <Label bold>{selected.length} selected</Label>
        <Action quiet disabled={!recordings.length} onPress={() => { setSelected(selected.length === recordings.length ? [] : recordings.map(m => m.id)); setConfirm(false); }}>{selected.length === recordings.length && recordings.length ? "Deselect all" : "Select all shown"}</Action>
        <Action danger={filter !== "Recently deleted"} disabled={!selected.length || !!d.storageError} onPress={() => {
          if (filter === "Recently deleted") selected.forEach(d.restore);
          else if (!confirm) { setConfirm(true); return; }
          else d.deleteMeetings(selected);
          setSelected([]); setConfirm(false); setSelecting(false);
        }}>{filter === "Recently deleted" ? "Restore selected" : confirm ? `Confirm delete ${selected.length} ${selected.length === 1 ? "recording" : "recordings"}` : `Delete selected (${selected.length})`}</Action>
        <Label muted size={12}>Restore deleted recordings from Recently deleted.</Label>
      </Surface>}
      {options && (
        <>
          <Choices
            values={["Newest", "Longest", "A to Z"]}
            value={sort}
            onChange={setSort}
          />
        </>
      )}
      {recordings.map((m) => (
        <View key={m.id} style={{ gap: 8 }}>
          {selecting && (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityLabel={`Select ${m.title}`}
              accessibilityState={{ checked: selected.includes(m.id) }}
              onPress={() => { setConfirm(false);
                setSelected((ids) =>
                  ids.includes(m.id)
                    ? ids.filter((id) => id !== m.id)
                    : [...ids, m.id],
                );
              }}
              style={{ minHeight: 72, justifyContent: "center", padding: 14, borderRadius: 12, borderWidth: 1, borderColor: selected.includes(m.id) ? c.primary : c.border, backgroundColor: selected.includes(m.id) ? `${c.primary}0D` : c.surface }}
            >
              <Label>
                {selected.includes(m.id) ? "☑" : "□"} {m.title}
              </Label>
              <Label muted size={12}>{m.date} · {m.minutes} min · {m.transcript ? "Transcript" : "Audio"}</Label>
            </Pressable>
          )}
          {!selecting && (filter === "Recently deleted" ? <Surface><Label bold>{m.title}</Label><Action secondary onPress={() => d.restore(m.id)}>Restore recording</Action></Surface> : <MeetingCard meeting={m} />)}
        </View>
      ))}
      {!d.loaded && <Label muted size={13}>Opening your library…</Label>}
      {d.loaded && !recordings.length && (
        <Empty
          title={query ? "No matching recordings" : filter === "Recently deleted" ? "No deleted recordings" : filter === "Pinned" ? "No pinned recordings" : filter === "All" ? "No recordings yet" : "No recordings in this view"}
        />
      )}
    </Page>
  );
}
