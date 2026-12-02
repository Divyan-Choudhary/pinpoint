import { useMemo, useState } from "react";
import { router } from "expo-router";
import { View, Pressable } from "react-native";
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  Circle,
  CalendarDays,
} from "lucide-react-native";
import {
  Page,
  Label,
  Row,
  Surface,
  IconButton,
  Action,
  displayFont,
} from "../../ui/kit";
import {
  CalendarGrid,
  type CalendarView,
  type DayMark,
} from "../../ui/CalendarGrid";
import { useDemo, today } from "../../demo/store";
import { useTheme } from "../../theme/ThemeProvider";
import { useDesktop } from "../../ui/workspace";
import { groupSchedule, type Day } from "../../utils/calendar-agenda";

const emptyDay: Day = { events: [], tasks: [] };
const views: CalendarView[] = ["Month", "Week", "Day", "Agenda"];

function DayItems({ day }: { day: Day }) {
  const c = useTheme();
  return (
    <View>
      {day.events.map((e) => (
        <Pressable
          key={e.id}
          accessibilityRole="button"
          accessibilityLabel={`Open ${e.title}, ${e.date} at ${e.time}`}
          onPress={() =>
            router.push({ pathname: "/event", params: { id: e.id } })
          }
          style={{
            flexDirection: "row",
            gap: 12,
            alignItems: "center",
            paddingVertical: 13,
            borderBottomWidth: 1,
            borderColor: c.border,
          }}
        >
          <View style={{ minWidth: 52 }}>
            <Label bold size={13} color={c.primary}>
              {e.time}
            </Label>
            <Label muted size={11}>
              {e.duration}
            </Label>
          </View>
          <Label bold size={15} style={{ flex: 1 }}>
            {e.title}
          </Label>
          <ChevronRight size={15} color={c.textSecondary} />
        </Pressable>
      ))}
      {day.tasks.map((t) => (
        <Pressable
          key={t.id}
          accessibilityRole="button"
          accessibilityLabel={`Edit task ${t.title}`}
          onPress={() =>
            router.push({ pathname: "/task", params: { id: t.id } })
          }
          style={{
            flexDirection: "row",
            gap: 12,
            alignItems: "center",
            paddingVertical: 13,
            borderBottomWidth: 1,
            borderColor: c.border,
          }}
        >
          <Circle size={16} color={c.primary} />
          <View style={{ flex: 1 }}>
            <Label muted size={11}>
              Task due
            </Label>
            <Label bold size={14}>
              {t.title}
            </Label>
          </View>
          <ChevronRight size={15} color={c.textSecondary} />
        </Pressable>
      ))}
    </View>
  );
}

export default function Calendar() {
  const d = useDemo();
  const c = useTheme();
  const desktop = useDesktop();
  const [view, setView] = useState<CalendarView>("Month");
  const [date, setDate] = useState(new Date());
  const key = date.toLocaleDateString("en-CA");
  const now = today();
  const { days, marks } = useMemo(() => {
    const days = groupSchedule(d.events, d.tasks, now);
    const marks = new Map<string, DayMark[]>();
    for (const [iso, day] of days) {
      marks.set(iso, [...day.events, ...day.tasks]);
    }
    return { days, marks };
  }, [d.events, d.tasks, now]);
  const selected = days.get(key) || emptyDay;
  const agenda = view === "Agenda";
  const upcoming = agenda
    ? [...days.keys()].filter((iso) => iso >= now).sort()
    : [];
  const shift = (direction: number) => {
    const next = new Date(date);
    if (view === "Month") {
      next.setDate(1);
      next.setMonth(next.getMonth() + direction);
      next.setDate(
        Math.min(
          date.getDate(),
          new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate(),
        ),
      );
    } else next.setDate(next.getDate() + direction * (view === "Week" ? 7 : 1));
    setDate(next);
  };
  const add = () =>
    router.push({ pathname: "/event", params: { date: agenda ? now : key } });
  const plan = () =>
    router.push({
      pathname: "/ask",
      params: {
        query: "What is on my calendar for " + (agenda ? now : key) + "?",
      },
    });
  const count = selected.events.length + selected.tasks.length;

  return (
    <Page
      wide
      title="Calendar"
      action={
        <Action icon={Plus} onPress={add}>
          Add event
        </Action>
      }
    >
      <Row
        style={{
          gap: 2,
          alignSelf: "flex-start",
          backgroundColor: c.surfaceRaised,
          padding: 3,
          borderRadius: 12,
        }}
      >
        {views.map((v) => (
          <Pressable
            key={v}
            accessibilityRole="button"
            aria-pressed={view === v}
            onPress={() => setView(v)}
            style={{
              paddingHorizontal: desktop ? 18 : 12,
              minHeight: 40,
              justifyContent: "center",
              borderRadius: 9,
              backgroundColor: v === view ? c.surface : "transparent",
            }}
          >
            <Label
              size={13}
              bold={v === view}
              color={v === view ? c.primary : c.textSecondary}
            >
              {v}
            </Label>
          </Pressable>
        ))}
      </Row>
      {agenda ? (
        <Surface>
          <Label size={25} style={{ fontFamily: displayFont }}>
            Upcoming
          </Label>
          {!upcoming.length && (
            <Label muted>
              {d.loaded
                ? "No upcoming events or tasks due."
                : "Opening your calendar…"}
            </Label>
          )}
          {upcoming.map((iso) => (
            <View key={iso} style={{ gap: 4, paddingTop: 10 }}>
              <Label bold size={13} color={c.primary}>
                {new Date(iso + "T12:00:00").toLocaleDateString(undefined, {
                  dateStyle: "full",
                })}
              </Label>
              <DayItems day={days.get(iso)!} />
            </View>
          ))}
        </Surface>
      ) : (
        <View
          style={{
            flexDirection: desktop && view !== "Day" ? "row" : "column",
            gap: 16,
          }}
        >
          {view !== "Day" && (
            <Surface
              style={{
                flex: desktop ? 1.6 : undefined,
                minWidth: 0,
                alignSelf: desktop ? "flex-start" : "stretch",
                padding: desktop ? 22 : 12,
                gap: 15,
              }}
            >
              <Row
                style={{
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 0,
                }}
              >
                <Label
                  size={desktop ? 31 : 23}
                  style={{ fontFamily: displayFont, letterSpacing: -0.8 }}
                >
                  {date.toLocaleDateString(undefined, {
                    month: "long",
                    year: "numeric",
                  })}
                </Label>
                <Row style={{ gap: 0 }}>
                  <IconButton
                    icon={ChevronLeft}
                    label="Previous period"
                    onPress={() => shift(-1)}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Return to today"
                    onPress={() => setDate(new Date())}
                    style={{ minHeight: 44, justifyContent: "center" }}
                  >
                    <Label bold size={12} color={c.primary}>
                      Today
                    </Label>
                  </Pressable>
                  <IconButton
                    icon={ChevronRight}
                    label="Next period"
                    onPress={() => shift(1)}
                  />
                </Row>
              </Row>
              <CalendarGrid
                date={date}
                week={view === "Week"}
                today={now}
                marks={marks}
                select={setDate}
              />
            </Surface>
          )}
          <Surface
            style={{
              flex: desktop && view !== "Day" ? 1 : undefined,
              minWidth: 0,
              alignSelf: desktop && view !== "Day" ? "flex-start" : "stretch",
              padding: 0,
              overflow: "hidden",
              gap: 0,
            }}
          >
            <Row
              style={{
                backgroundColor: c.primary,
                paddingVertical: 15,
                paddingHorizontal: 20,
                gap: 16,
              }}
            >
              <Label
                color={c.onPrimary}
                size={54}
                style={{
                  fontFamily: displayFont,
                  lineHeight: 62,
                  letterSpacing: -2,
                }}
              >
                {date.getDate()}
              </Label>
              <View
                style={{
                  flex: 1,
                  borderLeftWidth: 1,
                  borderColor: c.onPrimary + "55",
                  paddingLeft: 14,
                }}
              >
                <Label color={c.onPrimary} bold size={15}>
                  {date.toLocaleDateString(undefined, { weekday: "long" })}
                </Label>
                <Label color={c.onPrimary} size={12}>
                  {date.toLocaleDateString(undefined, {
                    month: "long",
                    year: "numeric",
                  })}
                </Label>
              </View>
            </Row>
            <View style={{ padding: 18, gap: 12 }}>
              {view === "Day" && (
                <Row style={{ justifyContent: "space-between" }}>
                  <IconButton
                    icon={ChevronLeft}
                    label="Previous period"
                    onPress={() => shift(-1)}
                  />
                  <Action quiet onPress={() => setDate(new Date())}>
                    Today
                  </Action>
                  <IconButton
                    icon={ChevronRight}
                    label="Next period"
                    onPress={() => shift(1)}
                  />
                </Row>
              )}
              <Row>
                <CalendarDays size={17} color={c.primary} />
                <Label bold size={15}>
                  Schedule
                </Label>
              </Row>
              {count ? (
                <DayItems day={selected} />
              ) : (
                <Label muted size={14}>
                  {d.loaded
                    ? "No events or tasks due on this day."
                    : "Opening your calendar…"}
                </Label>
              )}
              <Action secondary icon={MessageCircle} onPress={plan}>
                Ask about this day
              </Action>
            </View>
          </Surface>
        </View>
      )}
    </Page>
  );
}
