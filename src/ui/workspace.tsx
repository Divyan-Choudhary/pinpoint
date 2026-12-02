import { Link, usePathname } from "expo-router";
import { Platform, Pressable, useWindowDimensions, View } from "react-native";
import {
  AudioLines,
  CalendarDays,
  CheckCheck,
  House,
  MessageCircle,
  Settings,
  type LucideIcon,
} from "lucide-react-native";
import { useTheme } from "../theme/ThemeProvider";
import { Label, Row } from "./kit";

export function useDesktop() {
  const { width } = useWindowDimensions();
  return Platform.OS === "web" && width >= 900;
}

const destinations = [
  { href: "/dashboard", label: "Dashboard", icon: House },
  { href: "/", label: "Studio", icon: House },
  { href: "/ai", label: "Pinpoint", icon: MessageCircle },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/tasks", label: "Tasks", icon: CheckCheck },
] as const;

export function Brand() {
  const c = useTheme();
  return (
    <Row style={{ gap: 10 }}>
      <View
        style={{
          width: 32,
          height: 32,
          borderRadius: 10,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: c.primary,
        }}
      >
        <AudioLines size={21} strokeWidth={2.2} color={c.onPrimary} />
      </View>
      <Label bold size={22} style={{ letterSpacing: -1 }}>
        Pinpoint
      </Label>
    </Row>
  );
}

function NavigationItem({
  href,
  label,
  icon: Icon,
}: {
  href: (typeof destinations)[number]["href"] | "/settings";
  label: string;
  icon: LucideIcon;
}) {
  const c = useTheme();
  const path = usePathname();
  const active = path === href || (href === "/ai" && path === "/ask");
  return (
    <Link href={href} asChild>
      <Pressable
        accessibilityRole="link"
        accessibilityState={{ selected: active }}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 13,
          minHeight: 46,
          borderRadius: 10,
          paddingHorizontal: 15,
          backgroundColor: active ? c.surfaceRaised : "transparent",
        }}
      >
        <Icon
          size={19}
          strokeWidth={active ? 2 : 1.6}
          color={active ? c.primary : c.textSecondary}
        />
        <Label size={14} bold={active} color={active ? c.primary : c.text}>
          {label}
        </Label>
      </Pressable>
    </Link>
  );
}

export function Sidebar() {
  const c = useTheme();
  return (
    <View
      style={{
        width: 210,
        paddingHorizontal: 16,
        paddingTop: 32,
        paddingBottom: 20,
        backgroundColor: c.surface,
        borderRightWidth: 1,
        borderRightColor: c.border,
      }}
    >
      <View style={{ paddingLeft: 12, marginBottom: 43 }}>
        <Brand />
      </View>
      <View style={{ gap: 4, flex: 1 }}>
        {destinations.map((item) => (
          <NavigationItem key={item.href} {...item} />
        ))}
      </View>
      <View
        style={{ borderTopWidth: 1, borderColor: c.border, paddingTop: 12 }}
      >
        <NavigationItem href="/settings" label="Settings" icon={Settings} />
      </View>
    </View>
  );
}
