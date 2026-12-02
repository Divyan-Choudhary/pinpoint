import { useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { Share, Modal, View } from "react-native";
import { serverMode } from "../services/server-api";
import { ServerPinpoint } from "../ui/ServerPinpoint";
import { useTheme } from "../theme/ThemeProvider";
import { MoreHorizontal, Pin } from "lucide-react-native";
import {
  Page,
  Label,
  Surface,
  Choices,
  Field,
  Action,
  IconButton,
} from "../ui/kit";
import { AudioPlayer } from "../ui/AudioPlayer";
import { Transcript } from "../ui/Transcript";
import { useDemo, clock } from "../demo/store";
export default function RecordingDetail() {
  const d = useDemo();
  const c = useTheme();
  const [assistant, setAssistant] = useState(false);
  const { id, tab: initialTab } = useLocalSearchParams<{
    id: string;
    tab: string;
  }>();
  const m = d.meetings.find((x) => x.id === id);
  const [tab, setTab] = useState(
    initialTab === "Transcript" ? "Transcript" : "Summary",
  );
  const [note, setNote] = useState("");
  const [options, setOptions] = useState(false);
  const [title, setTitle] = useState(m?.title || "");
  const [editing, setEditing] = useState(false);
  const [summary, setSummary] = useState(m?.summary || "");
  const [remove, setRemove] = useState(false);
  if (!m || m.deleted)
    return (
      <Page back title={d.loaded ? "Recording unavailable" : "Loading recording…"}>
        {d.loaded && <Label muted>Check Recently deleted in Settings.</Label>}
      </Page>
    );
  return (
    <Page
      back
      title={m.title}
      action={
        <IconButton
          icon={MoreHorizontal}
          label="Recording options"
          onPress={() => { setTitle(m.title); setOptions(!options); }}
        />
      }
    >
      <Label muted size={12}>
        {m.date} · {m.minutes} min · {m.tag}
      </Label>
      {m.hasAudio && <AudioPlayer key={`audio-${m.id}`} id={m.id} />}
      {serverMode && <><Action secondary onPress={() => setAssistant(true)}>Ask Pinpoint</Action>
        <Modal visible={assistant} transparent animationType="slide" onRequestClose={() => setAssistant(false)}>
          <View style={{ flex: 1, flexDirection: "row", justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.18)" }}>
            <View style={{ width: "100%", maxWidth: 680, backgroundColor: c.background, paddingTop: 16 }}>
              <Action quiet onPress={() => setAssistant(false)}>Close recording assistant</Action>
              <ServerPinpoint embedded onHandoff={() => setAssistant(false)} />
            </View>
          </View>
        </Modal>
      </>}
      {options && (
        <Surface>
          <Field label="Title" value={title} onChange={setTitle} />
          <Action
            disabled={!title.trim()}
            onPress={() => {
              d.updateMeeting(m.id, { title: title.trim() });
              setOptions(false);
            }}
          >
            Save title
          </Action>
          <Action secondary icon={Pin} onPress={() => d.pin(m.id)}>
            {m.pinned ? "Unpin recording" : "Pin recording"}
          </Action>
          <Action
            secondary
            onPress={async () => {
              try {
                await Share.share({
                  title: m.title,
                  message:
                    m.title + "\n\n" + m.summary + "\n\n" + m.notes.join("\n"),
                });
              } catch {
                d.notify("Sharing is unavailable in this browser.");
              }
            }}
          >
            Share text
          </Action>
          <Label muted size={11}>
            Shared text is not encrypted.
          </Label>
          <Action secondary onPress={() => setRemove(true)}>
            Delete recording
          </Action>
        </Surface>
      )}
      <Choices
        values={["Summary", "Transcript", "Notes"]}
        value={tab}
        onChange={setTab}
      />
      {tab === "Summary" && (
        <>
          <Surface>
            {editing ? (
              <Field
                label="Summary"
                value={summary}
                onChange={setSummary}
                multiline
              />
            ) : (
              m.summary ? <Label>{m.summary}</Label> : null
            )}
            <Action
              secondary
              onPress={() => {
                if (editing) d.updateMeeting(m.id, { summary });
                else setSummary(m.summary);
                setEditing(!editing);
              }}
            >
              {editing ? "Save changes" : m.summary ? "Edit summary" : "Add summary"}
            </Action>
          </Surface>
          {!serverMode && <Action
            secondary
            onPress={() =>
              router.push({ pathname: "/ask", params: { id: m.id } })
            }
          >
            Ask about this recording
          </Action>}
        </>
      )}
      {tab === "Transcript" && <Transcript key={`transcript-${m.id}`} meeting={m} />}
      {tab === "Notes" && (
        <>
          {m.notes.map((n, i) => (
            <Surface key={i}>
              <Label>{n}</Label>
            </Surface>
          ))}
          {!!m.bookmarks?.length && (
            <Surface>
              <Label bold>Marked moments</Label>
              <Label muted>{m.bookmarks.map(clock).join(" · ")}</Label>
            </Surface>
          )}
          <Field
            label="Add a note"
            value={note}
            onChange={setNote}
            multiline
          />
          <Action
            disabled={!note.trim()}
            onPress={() => {
              d.updateMeeting(m.id, { notes: [...m.notes, note.trim()] });
              setNote("");
              d.notify("Note saved");
            }}
          >
            Save note
          </Action>
        </>
      )}
      {remove && (
        <Surface>
          <Label bold>Move to Recently deleted?</Label>
          <Label muted size={13}>
            You can restore this recording in Settings.
          </Label>
          <Action
            danger
            onPress={() => {
              d.deleteMeeting(m.id);
              router.replace("/library");
            }}
          >
            Move to Recently deleted
          </Action>
          <Action secondary onPress={() => setRemove(false)}>
            Keep recording
          </Action>
        </Surface>
      )}
    </Page>
  );
}
