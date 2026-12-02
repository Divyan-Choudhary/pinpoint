import React from "react";
import {
  Pressable,
  Platform,
  useWindowDimensions,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import {
  ArrowLeft,
  AudioLines,
  ChevronRight,
  Pin,
  type LucideIcon,
} from "lucide-react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../theme/ThemeProvider";
import { Meeting } from "../demo/store";

export function Label({
  children,
  size = 15,
  muted = false,
  bold = false,
  color,
  style,
  maxLines,
}: {
  children: React.ReactNode;
  size?: number;
  muted?: boolean;
  bold?: boolean;
  color?: string;
  style?: TextStyle;
  maxLines?: number;
}) {
  const c = useTheme();
  return (
    <Text
      numberOfLines={maxLines}
      style={[
        {
          fontFamily: bold ? "Inter_600SemiBold" : "Inter_400Regular",
          fontSize: size,
          lineHeight: size * 1.5,
          color: color || (muted ? c.textSecondary : c.text),
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
export function Row({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  return <View style={[s.row, style]}>{children}</View>;
}
export function Surface({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  const c = useTheme();
  return (
    <View
      style={[
        s.surface,
        { backgroundColor: c.surface, borderColor: c.border },
        style,
      ]}
    >
      {children}
    </View>
  );
}
export function Action({
  children,
  onPress,
  secondary = false,
  quiet = false,
  danger = false,
  icon: Icon,
  disabled = false,
}: {
  children: string;
  onPress: () => void;
  secondary?: boolean;
  quiet?: boolean;
  danger?: boolean;
  icon?: LucideIcon;
  disabled?: boolean;
}) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.action,
        {
          backgroundColor: quiet ? "transparent" : secondary
            ? c.surfaceRaised
            : danger
              ? c.danger
              : c.primary,
          opacity: disabled ? 0.4 : pressed ? 0.75 : 1,
        },
      ]}
    >
      {Icon && <Icon size={19} color={secondary || quiet ? c.text : c.onPrimary} />}
      <Label
        bold
        color={quiet && danger ? c.danger : secondary || quiet ? c.text : c.onPrimary}
        style={{ flexShrink: 1, textAlign: "center" }}
      >
        {children}
      </Label>
    </Pressable>
  );
}
export function IconButton({
  icon: Icon,
  label,
  onPress,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
}) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [s.icon, { backgroundColor: pressed ? c.surfaceRaised : "transparent", borderRadius: 10 }]}
    >
      <Icon size={21} color={c.text} strokeWidth={1.7} />
    </Pressable>
  );
}
export function Pill({
  text,
  selected = false,
  onPress,
}: {
  text: string;
  selected?: boolean;
  onPress?: () => void;
}) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole={onPress ? "button" : "text"}
      accessibilityState={{ selected }}
      onPress={onPress}
      disabled={!onPress}
      style={[
        s.pill,
        {
          backgroundColor: selected ? `${c.primary}16` : c.surface,
          borderColor: selected ? `${c.primary}60` : c.border,
        },
      ]}
    >
      <Label size={12} bold color={selected ? c.primary : c.textSecondary}>
        {text}
      </Label>
    </Pressable>
  );
}
export function Choices({
  values,
  value,
  onChange,
}: {
  values: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 8, paddingVertical: 4 }}
    >
      {values.map((v) => (
        <Pill
          key={v}
          text={v}
          selected={value === v}
          onPress={() => onChange(v)}
        />
      ))}
    </ScrollView>
  );
}
export function Field({
  label,
  value,
  onChange,
  placeholder,
  multiline = false,
  secure = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  multiline?: boolean;
  secure?: boolean;
}) {
  const c = useTheme();
  return (
    <View style={{ gap: 8 }}>
      <Label size={13} bold>
        {label}
      </Label>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={c.textSecondary}
        multiline={multiline}
        secureTextEntry={secure}
        style={[
          s.input,
          {
            color: c.text,
            backgroundColor: c.surface,
            borderColor: c.border,
            minHeight: multiline ? 100 : 52,
          },
        ]}
      />
    </View>
  );
}
export function Page({
  title,
  back = false,
  action,
  children,
  wide = false,
}: {
  title: string;
  back?: boolean;
  action?: React.ReactNode;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const desktop = Platform.OS === "web" && width >= 900;
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      style={{ flex: 1, backgroundColor: c.background }}
      contentContainerStyle={[s.page, { maxWidth: wide ? 1210 : 850, paddingHorizontal: desktop ? 44 : 20, paddingTop: insets.top + (desktop ? 38 : 20) }]}
    >
      <Row style={{ justifyContent: "space-between" }}>
        <Row style={{ flex: 1, minWidth: 0 }}>
          {back && (
            <IconButton
              icon={ArrowLeft}
              label="Go back"
              onPress={() =>
                router.canGoBack() ? router.back() : router.replace("/")
              }
            />
          )}
          <View accessibilityRole="header" style={{ flexShrink: 1 }}>
            <Label size={desktop ? 40 : 31} style={{ fontFamily: displayFont, letterSpacing: -1.2, lineHeight: desktop ? 50 : 40 }}>
              {title}
            </Label>
          </View>
        </Row>
        {action}
      </Row>
      {children}
    </ScrollView>
  );
}
export function Section({
  title,
  link,
  onPress,
}: {
  title: string;
  link?: string;
  onPress?: () => void;
}) {
  const c = useTheme();
  return (
    <Row style={{ justifyContent: "space-between", marginTop: 10, minHeight: 48 }}>
      <Label size={23} style={{ fontFamily: displayFont, letterSpacing: -0.5 }}>
        {title}
      </Label>
      {link && (
        <Pressable
          accessibilityRole="button"
          onPress={onPress}
          style={{ minHeight: 48, justifyContent: "center" }}
        >
          <Label size={12} bold color={c.primary}>
            {link} →
          </Label>
        </Pressable>
      )}
    </Row>
  );
}
export function MeetingCard({ meeting }: { meeting: Meeting }) {
  const c = useTheme();
  return (
    <View><Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open ${meeting.title}`}
      onPress={() =>
        router.push({ pathname: "/meeting", params: { id: meeting.id } })
      }
    >
      <Row style={{ paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: c.border, gap: 14 }}>
        <View style={{ width: 43, height: 47, borderRadius: 9, alignItems: "center", justifyContent: "center", backgroundColor: c.surfaceRaised }}>
          <AudioLines size={22} color={c.primary} strokeWidth={1.6} />
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <Label bold size={15} maxLines={2}>{meeting.title}</Label>
          <Label muted size={12}>{[meeting.date, meeting.minutes + " min", meeting.tag === "Personal" ? "" : meeting.tag].filter(Boolean).join(" · ")}</Label>
          {!!meeting.summary && <Label muted size={13} maxLines={1}>{meeting.summary}</Label>}
        </View>
        {meeting.pinned ? <Pin size={16} color={c.primary} /> : <ChevronRight size={16} color={c.textSecondary} />}
      </Row>
    </Pressable><Action quiet onPress={() => router.push({ pathname: "/ask", params: { id: meeting.id } })}>Ask Pinpoint</Action></View>
  );
}
export function Empty({ title, detail }: { title: string; detail?: string }) {
  return (
    <View style={{ paddingVertical: 16, gap: 4 }}>
      <Label size={15}>{title}</Label>
      {detail && <Label muted size={13}>{detail}</Label>}
    </View>
  );
}
export function MenuRow({
  title,
  detail,
  onPress,
}: {
  title: string;
  detail?: string;
  onPress: () => void;
}) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={{ paddingVertical: 14 }}
    >
      <Row style={{ justifyContent: "space-between" }}>
        <View style={{ flex: 1 }}>
          <Label bold>{title}</Label>
          {detail && (
            <Label size={12} muted>
              {detail}
            </Label>
          )}
        </View>
        <ChevronRight size={18} color={c.textSecondary} />
      </Row>
    </Pressable>
  );
}
const s = StyleSheet.create({
  page: {
    paddingHorizontal: 24,
    paddingBottom: 36,
    gap: 18,
    width: "100%",
    alignSelf: "center",
  },
  row: { flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 1 },
  surface: { padding: 20, borderRadius: 12, borderWidth: 1, gap: 10 },
  action: {
    minHeight: 50,
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 10,
  },
  icon: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  pill: {
    minHeight: 44,
    borderRadius: 7,
    paddingHorizontal: 14,
    justifyContent: "center",
    borderWidth: 1,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    textAlignVertical: "top",
  },
});
export const displayFont = Platform.select({ web: "Georgia, 'Times New Roman', serif", ios: "Georgia", default: "serif" });
