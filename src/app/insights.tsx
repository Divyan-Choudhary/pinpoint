import { useState } from "react";
import { Page, Choices, Surface, Label, Row } from "../ui/kit";
import { useDemo } from "../demo/store";

export default function Insights() {
  const d = useDemo();
  const [range, setRange] = useState("This week");
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  if (range === "This week")
    start.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  if (range === "Last 3 months") start.setMonth(start.getMonth() - 2);
  const meetings = d.meetings.filter(
    (m) =>
      !m.deleted &&
      m.date >= start.toLocaleDateString("en-CA") &&
      m.date <= now.toLocaleDateString("en-CA"),
  );
  return (
    <Page back title="Recording activity">
      <Choices
        values={["This week", "This month", "Last 3 months"]}
        value={range}
        onChange={setRange}
      />
      {d.loaded ? (
        <Surface>
          <Row style={{ justifyContent: "space-between" }}>
            <Label>Recordings</Label>
            <Label bold>{meetings.length}</Label>
          </Row>
          <Row style={{ justifyContent: "space-between" }}>
            <Label>Total duration</Label>
            <Label bold>
              {meetings.reduce((n, m) => n + m.minutes, 0)} min
            </Label>
          </Row>
        </Surface>
      ) : (
        <Label muted>Loading recordings…</Label>
      )}
      {d.loaded && (
        <Surface>
          <Label bold>Tasks · all time</Label>
          <Row style={{ justifyContent: "space-between" }}>
            <Label>Open</Label>
            <Label>
              {
                d.tasks.filter((t) => !t.suggested && t.status !== "Done")
                  .length
              }
            </Label>
          </Row>
          <Row style={{ justifyContent: "space-between" }}>
            <Label>Completed</Label>
            <Label>
              {
                d.tasks.filter((t) => !t.suggested && t.status === "Done")
                  .length
              }
            </Label>
          </Row>
        </Surface>
      )}
    </Page>
  );
}
