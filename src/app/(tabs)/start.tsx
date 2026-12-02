import { useState } from "react";
import { router } from "expo-router";
import { Mic } from "lucide-react-native";
import { Page, Label, Action, Field, Choices } from "../../ui/kit";
import { useDemo } from "../../demo/store";
export default function Start() {
  const d = useDemo();
  const [title, setTitle] = useState("");
  const [more, setMore] = useState(false);
  const [language, setLanguage] = useState("Auto");
  return (
    <Page back title="New recording">
      <Action
        icon={Mic}
        disabled={d.busy || !d.loaded}
        onPress={async () => {
          if (d.recording === "idle") {
            const started = await d.start(
              title.trim(),
              {
                template: "Personal",
                participants: "",
                language,
                saveAudio: true,
              },
            );
            if (!started) return;
          }
          router.push("/record");
        }}
      >
        {d.recording === "idle" ? "Record" : "Continue recording"}
      </Action>
      <Label muted size={12}>
        Save before closing this tab.
      </Label>
      <Action secondary onPress={() => setMore(!more)}>
        {more ? "Hide options" : "Optional details"}
      </Action>
      {more && (
        <>
          <Field
            label="Title (optional)"
            value={title}
            onChange={setTitle}
            placeholder="You can name it later"
          />
          <Label bold size={13}>
            Language
          </Label>
          <Choices
            values={["Auto", "English", "Hindi"]}
            value={language}
            onChange={setLanguage}
          />
        </>
      )}
    </Page>
  );
}
