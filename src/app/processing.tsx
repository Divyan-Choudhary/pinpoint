import { router, useLocalSearchParams } from "expo-router";
import { Page, Label, Action } from "../ui/kit";
import { useDemo } from "../demo/store";
export default function Processing() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const d = useDemo();
  const saved = d.meetings.some(m => m.id === id && m.hasAudio);
  return (
    <Page title={saved ? "Recording saved" : "Recording unavailable"}>
      <Label muted>{saved ? "Audio and notes are stored in this browser." : "Open your library to find a saved recording."}</Label>
      <Action disabled={!saved} onPress={() => router.replace({ pathname: "/meeting", params: { id } })}>Open recording</Action>
      <Action secondary onPress={() => router.replace("/")}>Back to studio</Action>
    </Page>
  );
}
