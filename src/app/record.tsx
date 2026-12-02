import { usePackReady } from "../services/use-device-pack";
import { DevicePack } from "../ui/DevicePack";
import { useState } from "react";
import { router } from "expo-router";
import { View } from "react-native";
import { Pause, Play, Square, Bookmark, Plus } from "lucide-react-native";
import { Page, Label, Row, Surface, Action, Field, Choices } from "../ui/kit";
import { useDemo, clock } from "../demo/store";
import { useTheme } from "../theme/ThemeProvider";
export default function Record() {
  const d = useDemo();
  const speechReady = usePackReady("speech");
  const c = useTheme();
  const [note, setNote] = useState("");
  const [notesOpen, setNotesOpen] = useState(false);
  const [discard, setDiscard] = useState(false);
  if (d.recording === "idle")
    return (
      <Page back title="Voice recorder">
        <Action onPress={() => router.replace("/start")}>New recording</Action>
      </Page>
    );
  return (
    <Page
      back
      title="Recording session"
    >
      <Surface style={{ alignItems: "center", paddingVertical: 28 }}>
        <Row><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: d.recording === "paused" ? c.paused : c.recording }} />
          <Label bold size={13}>{d.recording === "paused" ? "Paused" : "Recording"}</Label></Row>
        <Label size={60} style={{ letterSpacing: -2.8, lineHeight: 76, fontVariant: ["tabular-nums"] }}>{clock(d.seconds)}</Label>
        <Label muted size={12}>Keep this tab open and your phone unlocked until you save.</Label>
      </Surface>
      <Row style={{ marginTop: 16 }}>
        <View style={{ flex: 1 }}>
          <Action
            secondary
            icon={d.recording === "paused" ? Play : Pause}
            disabled={d.busy}
            onPress={d.pause}
          >
            {d.recording === "paused" ? "Resume" : "Pause"}
          </Action>
        </View>
        <View style={{ flex: 1 }}>
          <Action
            icon={Square}
            disabled={d.busy}
            onPress={async () => {
              const id = await d.stop();
              if (!id) return;
              router.replace({ pathname: "/meeting", params: { id, tab: "Transcript" } });
            }}
          >
            {d.busy ? "Please wait…" : "Save"}
          </Action>
        </View>
      </Row>
      <Surface>
        <Label bold>Live transcript · beta</Label>
        {!speechReady && <DevicePack pack="speech" />}
        <Label muted size={12}>Text appears in sections. Saving transcribes the full recording.</Label>
        <Choices values={["Hinglish", "Hindi", "English"]} value={d.liveLanguage} onChange={d.setLiveLanguage} />
        <Action secondary disabled={!speechReady || d.busy || d.recording === "paused"} onPress={() => d.setLiveEnabled(!d.liveEnabled)}>{d.liveEnabled ? "Turn live text off" : "Turn live text on"}</Action>
        {d.liveEnabled && <Label muted size={12}>{d.recording === "paused" ? "Live transcript paused." : d.liveStatus}</Label>}
        {!!d.liveText && <Label>{d.liveText}</Label>}
      </Surface>
      <Row>
        <View style={{ flex: 1 }}>
          <Action secondary icon={Bookmark} onPress={d.bookmark}>
            Mark moment
          </Action>
        </View>
        <View style={{ flex: 1 }}>
          <Action
            secondary
            icon={Plus}
            onPress={() => setNotesOpen(!notesOpen)}
          >
            Add a note
          </Action>
        </View>
      </Row>
      {(d.bookmarks.length > 0 || d.liveNotes.length > 0) && (
        <Label muted size={12} style={{ textAlign: "center" }}>
          {d.bookmarks.length} {d.bookmarks.length === 1 ? "moment" : "moments"} marked · {d.liveNotes.length} {d.liveNotes.length === 1 ? "note" : "notes"}
        </Label>
      )}
      {notesOpen && (
        <Surface>
          <Field
            label="Your note"
            value={note}
            onChange={setNote}
            multiline
          />
          <Action
            disabled={!note.trim()}
            onPress={() => {
              d.addLiveNote(note.trim());
              setNote("");
              setNotesOpen(false);
              d.notify("Note saved");
            }}
          >
            Save note
          </Action>
        </Surface>
      )}
      <Action secondary onPress={() => setDiscard(!discard)}>
        Discard
      </Action>
      {discard && (
        <Surface>
          <Label bold>Discard this recording?</Label>
          <Action
            danger
            disabled={d.busy}
            onPress={async () => {
              if (!await d.discard()) return;
              router.replace("/");
            }}
          >
            Discard recording
          </Action>
          <Action secondary onPress={() => setDiscard(false)}>
            Keep recording
          </Action>
        </Surface>
      )}
    </Page>
  );
}
