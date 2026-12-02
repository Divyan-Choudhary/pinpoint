import { Pressable, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { Label } from "./kit";
import { useDesktop } from "./workspace";

export type CalendarView = "Month" | "Week" | "Day" | "Agenda";
export type DayMark = { title: string; time?: string };

export function CalendarGrid({
  date,
  week,
  today,
  marks,
  select,
}: {
  date: Date;
  week: boolean;
  today: string;
  marks: Map<string, DayMark[]>;
  select: (date: Date) => void;
}) {
  const c = useTheme();
  const desktop = useDesktop();
  const key = date.toLocaleDateString("en-CA");
  const month = date.getMonth();
  const year = date.getFullYear();
  const first = week
    ? date.getDate() - date.getDay()
    : 1 - new Date(year, month, 1).getDay();
  const rows = week
    ? 1
    : Math.ceil((new Date(year, month + 1, 0).getDate() - first + 1) / 7);
  return (
    <View>
      <View style={{ flexDirection: "row", paddingBottom: 8 }}>
        {Array.from({ length: 7 }, (_, col) => (
          <View key={col} style={{ flex: 1, alignItems: "center" }}>
            <Label muted bold size={10} style={{ letterSpacing: 0.8 }}>
              {new Date(2024, 0, 7 + col)
                .toLocaleDateString(undefined, { weekday: "short" })
                .toUpperCase()}
            </Label>
          </View>
        ))}
      </View>
      {Array.from({ length: rows }, (_, row) => (
        <View
          key={row}
          style={{
            flexDirection: "row",
            borderTopWidth: 1,
            borderColor: c.border,
          }}
        >
          {Array.from({ length: 7 }, (_, col) => {
            const day = new Date(year, month, first + row * 7 + col);
            const iso = day.toLocaleDateString("en-CA");
            const items = marks.get(iso) ?? [];
            const selected = iso === key;
            const current = iso === today;
            return (
              <Pressable
                key={iso}
                accessibilityRole="button"
                aria-pressed={selected}
                accessibilityLabel={day.toLocaleDateString(undefined, {
                  dateStyle: "full",
                })}
                accessibilityHint={
                  items.length ? items.length + " scheduled items" : undefined
                }
                onPress={() => select(day)}
                style={({ pressed }) => ({
                  flex: 1,
                  minWidth: 0,
                  minHeight: desktop ? 67 : 46,
                  paddingVertical: 5,
                  paddingHorizontal: 2,
                  alignItems: "center",
                  backgroundColor:
                    pressed || selected ? c.surfaceRaised : "transparent",
                })}
              >
                <View
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 15,
                    alignItems: "center",
                    justifyContent: "center",
                    borderWidth: current && !selected ? 1 : 0,
                    borderColor: c.primary,
                    backgroundColor: selected ? c.primary : "transparent",
                  }}
                >
                  <Label
                    size={14}
                    bold={selected || current}
                    color={
                      selected
                        ? c.onPrimary
                        : day.getMonth() !== month
                          ? c.textSecondary
                          : c.text
                    }
                  >
                    {day.getDate()}
                  </Label>
                </View>
                {items.length > 0 &&
                  (desktop ? (
                    <Label
                      size={10}
                      maxLines={1}
                      color={c.primary}
                      style={{ maxWidth: "98%" }}
                    >
                      {items[0].time || items[0].title}
                      {items.length > 1 ? " +" + (items.length - 1) : ""}
                    </Label>
                  ) : (
                    <View style={{ flexDirection: "row", gap: 2 }}>
                      {items.slice(0, 3).map((_, i) => (
                        <View
                          key={i}
                          style={{
                            width: 4,
                            height: 4,
                            borderRadius: 2,
                            backgroundColor: c.primary,
                          }}
                        />
                      ))}
                    </View>
                  ))}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}
