import { router } from "expo-router";
import { Page, Label, Surface, Action } from "../ui/kit";
export default function Intro() {
  return (
    <Page back title="Recording guide">
      <Surface>
        <Label bold>Microphone</Label>
        <Label>
          Allow microphone access when you start. Let anyone joining the
          recording know first.
        </Label>
        <Label bold>During a recording</Label>
        <Label>
          Use Mark moment to save a timestamp. You can also pause or add a note.
        </Label>
        <Label bold>Saving your audio</Label>
        <Label>
          Keep this tab open until you save. Open Library to listen again or
          download a copy.
        </Label>
      </Surface>
      <Action onPress={() => router.replace("/")}>Open studio</Action>
    </Page>
  );
}
