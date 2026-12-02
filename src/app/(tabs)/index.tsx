import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { ArrowUpRight, Search, Settings } from "lucide-react-native";
import {
  Page,
  Label,
  Row,
  Section,
  MeetingCard,
  IconButton,
} from "../../ui/kit";
import { useDemo, today, clock } from "../../demo/store";
import { useTheme } from "../../theme/ThemeProvider";
import { useDesktop } from "../../ui/workspace";
import { groupSchedule } from "../../utils/calendar-agenda";
import { serverMode } from "../../services/server-api";

export default function Home() {
  const d = useDemo();
  const c = useTheme();
  const desktop = useDesktop();
  const recent = d.meetings.filter((m) => !m.deleted).slice(0, 4);
  const date = today();
  const day = groupSchedule(d.events, d.tasks, date).get(date);
  const idle = d.recording === "idle";
  const seconds = idle ? 0 : d.seconds;
  const minute = Math.floor(seconds / 60);
  const record = async () => {
    if (idle) {
      const started = await d.start(
        "",
        {
          template: "Personal",
          participants: "",
          language: "Auto",
          saveAudio: true,
        },
      );
      if (!started) return;
    }
    router.push("/record");
  };

  return (
    <Page
      wide
      title="Studio"
      action={
        <Row>
          <IconButton
            icon={Search}
            label="Search recordings"
            onPress={() => router.push("/search")}
          />
          {!desktop && (
            <IconButton
              icon={Settings}
              label="Settings"
              onPress={() => router.push("/settings")}
            />
          )}
        </Row>
      }
    >
      {serverMode && <Label muted size={12}>Recordings are saved to your account on this website. Saving sends audio to the configured speech provider for transcription.</Label>}
      <View
        style={{
          backgroundColor: c.surface,
          borderWidth: 1,
          borderColor: c.border,
          borderRadius: 12,
          overflow: "hidden",
        }}
      >
        <View
          style={{
            paddingHorizontal: desktop ? 32 : 20,
            paddingVertical: desktop ? 28 : 20,
            gap: desktop ? 24 : 16,
          }}
        >
          <Row style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
            <Label bold size={14}>
              {idle
                ? "New recording"
                : d.recording === "paused"
                  ? "Recording paused"
                  : "Recording"}
            </Label>
            <Label muted size={13}>
              {new Date().toLocaleDateString(undefined, {
                weekday: "short",
                month: "short",
                day: "numeric",
              })}
            </Label>
          </Row>
          <Row
            style={{
              justifyContent: "space-between",
              alignItems: desktop ? "flex-end" : "flex-start",
              flexDirection: desktop ? "row" : "column",
              gap: 18,
            }}
          >
            <Label
              size={desktop ? 66 : 52}
              style={{
                lineHeight: desktop ? 76 : 60,
                letterSpacing: -3,
                fontVariant: ["tabular-nums"],
              }}
            >
              {clock(seconds)}
            </Label>
            <Pressable
              accessibilityRole="button"
              disabled={!d.loaded || d.busy}
              accessibilityState={{ disabled: !d.loaded || d.busy }}
              onPress={record}
              style={({ pressed }) => ({
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 10,
                paddingHorizontal: 22,
                minHeight: 46,
                borderRadius: 7,
                backgroundColor: c.text,
                opacity: !d.loaded || d.busy ? 0.5 : pressed ? 0.8 : 1,
              })}
            >
              {idle ? (
                <View
                  style={{
                    width: 13,
                    height: 13,
                    borderRadius: 7,
                    backgroundColor: c.recordIndicator,
                  }}
                />
              ) : (
                <ArrowUpRight color={c.surface} size={16} />
              )}
              <Label color={c.surface} size={14} bold>
                {idle ? "Start recording" : "Return to recording"}
              </Label>
            </Pressable>
          </Row>
        </View>
        <View
          aria-hidden
          importantForAccessibility="no-hide-descendants"
          style={{
            borderTopColor: c.border,
            borderTopWidth: 1,
            paddingHorizontal: desktop ? 32 : 20,
            paddingBottom: 9,
            backgroundColor: c.background,
          }}
        >
          <View
            style={{ flexDirection: "row", justifyContent: "space-between" }}
          >
            {Array.from({ length: 61 }, (_, i) => (
              <View
                key={i}
                style={{
                  width: 1,
                  height: i % 15 === 0 ? 14 : i % 5 === 0 ? 10 : 5,
                  backgroundColor: i % 5 === 0 ? c.textSecondary : c.border,
                }}
              />
            ))}
            <View
              style={{
                position: "absolute",
                left: `${((seconds % 60) / 60) * 100}%`,
                width: 2,
                height: 18,
                backgroundColor: c.danger,
              }}
            />
          </View>
          <Row style={{ justifyContent: "space-between", marginTop: 4 }}>
            {[0, 15, 30, 45, 60].map((offset) => (
              <Label
                key={offset}
                muted
                size={10}
                style={{ fontVariant: ["tabular-nums"] }}
              >
                {clock(minute * 60 + offset)}
              </Label>
            ))}
          </Row>
        </View>
      </View>
      <View
        style={{
          flexDirection: desktop ? "row" : "column",
          gap: desktop ? 44 : 8,
        }}
      >
        <View style={{ flex: desktop ? 1.55 : undefined, minWidth: 0 }}>
          <Section
            title="Recent recordings"
            link="Library"
            onPress={() => router.push("/library")}
          />
          {recent.length ? (
            recent.map((m) => <MeetingCard key={m.id} meeting={m} />)
          ) : (
            <Label
              muted
              size={14}
              style={{
                paddingVertical: 16,
                borderTopWidth: 1,
                borderColor: c.border,
              }}
            >
              {d.loaded ? "No recordings yet." : "Loading recordings…"}
            </Label>
          )}
        </View>
        <View style={{ flex: desktop ? 1 : undefined, minWidth: 0 }}>
          <Section
            title="Today"
            link="Calendar"
            onPress={() => router.push("/calendar")}
          />
          <View style={{ borderTopWidth: 1, borderColor: c.border }}>
            {day?.events.slice(0, 4).map((event) => (
              <Pressable
                key={event.id}
                accessibilityRole="button"
                onPress={() =>
                  router.push({ pathname: "/event", params: { id: event.id } })
                }
              >
                <Row style={{ minHeight: 48, paddingVertical: 6, gap: 12 }}>
                  <Label muted size={13}>
                    {event.time}
                  </Label>
                  <Label style={{ flex: 1 }}>{event.title}</Label>
                </Row>
              </Pressable>
            ))}
            {day?.tasks
              .slice(0, Math.max(0, 4 - day.events.length))
              .map((task) => (
                <Pressable
                  key={task.id}
                  accessibilityRole="button"
                  onPress={() =>
                    router.push({ pathname: "/task", params: { id: task.id } })
                  }
                >
                  <Row style={{ minHeight: 48, paddingVertical: 6, gap: 12 }}>
                    <Label muted size={13}>
                      Due
                    </Label>
                    <Label style={{ flex: 1 }}>{task.title}</Label>
                  </Row>
                </Pressable>
              ))}
            {!day && (
              <Label muted size={14} style={{ paddingVertical: 16 }}>
                {d.loaded ? "Nothing scheduled today." : "Loading schedule…"}
              </Label>
            )}
          </View>
        </View>
      </View>
    </Page>
  );
}
