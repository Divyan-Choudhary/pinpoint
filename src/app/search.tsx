import { useState } from "react";
import { router } from "expo-router";
import { Page, Field, Choices, MeetingCard, Label, Action } from "../ui/kit";
import { useDemo } from "../demo/store";
export default function Search() {
  const d = useDemo();
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState("Everything");
  const needle = query.trim().toLocaleLowerCase();
  const results = needle
    ? d.meetings.filter((m) => {
        if (m.deleted) return false;
        const parts =
          scope === "Notes"
            ? m.notes
            : scope === "Summaries"
              ? [m.summary]
              : [m.title, m.summary, m.transcript, ...m.notes];
        return parts.some((text) => text?.toLocaleLowerCase().includes(needle));
      })
    : [];
  return (
    <Page back title="Search">
      <Field
        label="Search recordings"
        value={query}
        onChange={setQuery}
        placeholder="Title, notes or transcript"
      />
      <Choices
        values={["Everything", "Summaries", "Notes"]}
        value={scope}
        onChange={setScope}
      />
      {results.map((m) => (
        <MeetingCard key={m.id} meeting={m} />
      ))}
      {!!needle && !results.length && (
        <Label muted>
          {d.loaded ? "No matching recordings." : "Searching…"}
        </Label>
      )}
      {!!needle && (
        <Action
          quiet
          onPress={() =>
            router.push({ pathname: "/ask", params: { query: query.trim() } })
          }
        >
          Ask about this search
        </Action>
      )}
    </Page>
  );
}
