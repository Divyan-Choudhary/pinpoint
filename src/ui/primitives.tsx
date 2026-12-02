import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { spacing, radius, type } from "../theme/tokens";
import { useTheme } from "../theme/ThemeProvider";

export function Card({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useTheme();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: c.surface, borderColor: c.border },
        style,
      ]}
    >
      {children}
    </View>
  );
}
export function Button({
  label,
  onPress,
  kind = "primary",
}: {
  label: string;
  onPress?: () => void;
  kind?: "primary" | "secondary" | "tertiary";
}) {
  const c = useTheme();
  const filled = kind === "primary";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: filled
            ? pressed
              ? c.primaryPressed
              : c.primary
            : kind === "secondary"
              ? c.surface
              : "transparent",
          borderColor: c.primary,
          borderWidth: kind === "secondary" ? 1 : 0,
        },
      ]}
    >
      <Text
        style={{
          color: filled ? "#fff" : c.primary,
          fontWeight: "700",
          fontSize: type.button,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
export function Chip({
  label,
  active = false,
}: {
  label: string;
  active?: boolean;
}) {
  const c = useTheme();
  return (
    <View
      style={[
        styles.chip,
        { backgroundColor: active ? `${c.primary}1F` : c.surfaceRaised },
      ]}
    >
      <Text
        style={{
          color: active ? c.primary : c.textSecondary,
          fontWeight: "600",
          fontSize: type.caption,
        }}
      >
        {label}
      </Text>
    </View>
  );
}
export function SectionTitle({ children }: { children: React.ReactNode }) {
  const c = useTheme();
  return (
    <Text
      style={{
        color: c.text,
        fontSize: type.title,
        fontWeight: "700",
        marginBottom: spacing.md,
      }}
    >
      {children}
    </Text>
  );
}
const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.lg, padding: spacing.lg },
  button: {
    height: 48,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
  },
  chip: {
    height: 32,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    alignItems: "center",
    justifyContent: "center",
  },
});
