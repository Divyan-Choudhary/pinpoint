import { Stack, router, usePathname } from "expo-router";
import { useFonts } from "expo-font";
import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { View, Pressable, ActivityIndicator } from "react-native";
import { ThemeProvider, useTheme } from "../theme/ThemeProvider";
import { DemoProvider, useDemo, clock } from "../demo/store";
import { Label, Row } from "../ui/kit";
import { Sidebar, useDesktop } from "../ui/workspace";
import "../ui/motion";
import { AccountGate } from "../ui/ServerAccount";
import { ReminderPolling } from "../ui/ReminderPolling";
function Shell() {
  const c = useTheme();
  const d = useDemo();
  const pathname = usePathname();
  const desktop = useDesktop();
  const insecure = typeof window !== "undefined" && !window.isSecureContext;
  return (
    <View
      style={{ flex: 1, flexDirection: "row", backgroundColor: c.background }}
    >
      {desktop && <Sidebar />}
      <ReminderPolling />
      <View style={{ flex: 1, minWidth: 0 }}>
        {insecure && <Pressable
          accessibilityRole="button"
          onPress={() => d.notify("Open the HTTPS Hostinger address on your phone. Do not use the laptop's localhost address.")}
          style={{ padding: 10, backgroundColor: c.danger }}
        >
          <Label size={12} bold color={c.onPrimary}>
            Secure connection required · open the HTTPS website address
          </Label>
        </Pressable>}
        {d.recording !== "idle" && pathname !== "/record" && pathname !== "/" && (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/record")}
            style={{
              padding: 10,
              backgroundColor:
                d.recording === "paused" ? c.paused : c.recording,
            }}
          >
            <Label size={12} bold color={c.onPrimary}>
              ● {d.recording === "paused" ? "Paused" : "Recording"} ·{" "}
              {clock(d.seconds)} · Open recorder
            </Label>
          </Pressable>
        )}
        {!!d.storageError && (
          <Label color={c.text} size={13}>
            {d.storageError}
          </Label>
        )}
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: c.background },
          }}
        />
        {d.toast && (
          <View
            style={{
              position: "absolute",
              bottom: 100,
              left: 20,
              right: 20,
              backgroundColor: c.text,
              borderRadius: 16,
              padding: 16,
            }}
          >
            <Row style={{ justifyContent: "space-between" }}>
              <Label size={13} color={c.background}>
                {d.toast.text}
              </Label>
              {d.toast.undo && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    d.toast?.undo?.();
                    d.setToast(null);
                  }}
                >
                  <Label bold color={c.background}>
                    Undo
                  </Label>
                </Pressable>
              )}
            </Row>
          </View>
        )}
      </View>
    </View>
  );
}
export default function Layout() {
  const [loaded, error] = useFonts({ Inter_400Regular, Inter_600SemiBold });
  if (!loaded && !error)
    return <ActivityIndicator accessibilityLabel="Loading fonts" />;
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AccountGate><DemoProvider>
          <Shell />
        </DemoProvider></AccountGate>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
