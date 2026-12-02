import { Tabs } from "expo-router";
import { House, AudioLines, MessageCircle, CalendarDays, ListChecks } from "lucide-react-native";
import { useTheme } from "../../theme/ThemeProvider";
import { useDesktop } from "../../ui/workspace";

export default function TabsLayout() {
  const c = useTheme();
  const desktop = useDesktop();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        animation: "none",
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.textSecondary,
        tabBarStyle: {
          display: desktop ? "none" : "flex",
          backgroundColor: c.surface,
          borderTopColor: c.border,
          height: 74,
          paddingTop: 10,
          paddingBottom: 14,
        },
        tabBarLabelStyle: { fontFamily: "Inter_600SemiBold", fontSize: 11 },
      }}
    >
      <Tabs.Screen name="dashboard" options={{ title: "Dashboard", tabBarIcon: ({ color }) => <House size={22} color={color} /> }} />
      <Tabs.Screen
        name="index"
        options={{
          title: "Studio",
          tabBarIcon: ({ color }) => <AudioLines size={22} color={color} />,
        }}
      />
      <Tabs.Screen
        name="ai"
        options={{
          title: "Pinpoint",
          tabBarIcon: ({ color }) => <MessageCircle size={22} color={color} />,
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen name="calendar" options={{ title: "Calendar", tabBarIcon: ({color}) => <CalendarDays size={22} color={color} /> }} />
      <Tabs.Screen name="tasks" options={{ title: "Tasks", tabBarIcon: ({color}) => <ListChecks size={22} color={color} /> }} />
      <Tabs.Screen name="start" options={{ href: null }} />
    </Tabs>
  );
}
