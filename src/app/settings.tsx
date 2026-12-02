import { usesDeviceAI } from "../services/device-engine";
import { DevicePack } from "../ui/DevicePack";
import { useState } from "react";
import { router } from "expo-router";
import { Platform, Pressable, View } from "react-native";
import {
  Check,
  ChevronDown,
  ChevronUp,
  HardDrive,
  Monitor,
  Trash2,
} from "lucide-react-native";
import { Page, Surface, Label, Row, MenuRow, displayFont } from "../ui/kit";
import { useDemo } from "../demo/store";
import { useTheme, useThemeMode } from "../theme/ThemeProvider";
import { appearances, type Appearance } from "../theme/tokens";
import { AccountSettings } from "../ui/ServerAccount";
import { serverMode } from "../services/server-api";

const modes: Appearance[] = ["Light", "Walnut", "Terracotta", "Dark", "System"];

export default function Settings() {
  const { mode, setMode } = useThemeMode();
  const c = useTheme();
  const d = useDemo();
  const [trash, setTrash] = useState(false);
  const deleted = d.meetings.filter((m) => m.deleted);
  const Toggle = trash ? ChevronUp : ChevronDown;
  const support = typeof window !== "undefined" && typeof navigator !== "undefined" ? {
    secure: window.isSecureContext,
    microphone: !!navigator.mediaDevices?.getUserMedia,
    recorder: typeof MediaRecorder !== "undefined",
    worker: typeof Worker !== "undefined" && typeof WebAssembly !== "undefined",
    storage: typeof indexedDB !== "undefined" && !!globalThis.crypto?.subtle,
    formats: typeof MediaRecorder === "undefined" ? [] : ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"].filter(type => MediaRecorder.isTypeSupported(type)),
  } : undefined;
  return (
    <Page back title="Settings">
      {serverMode && <AccountSettings />}
      <Surface style={{ gap: 15 }}>
        <View>
          <Label size={24} style={{ fontFamily: displayFont }}>
            Appearance
          </Label>
        </View>
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel="Appearance"
          style={{ flexDirection: "row", flexWrap: "wrap", gap: 9 }}
        >
          {modes.map((name) => {
            const tone = name === "System" ? c : appearances[name];
            const selected = mode === name;
            return (
              <Pressable
                key={name}
                accessibilityRole="radio"
                aria-checked={selected}
                accessibilityState={{ checked: selected }}
                accessibilityLabel={name}
                onPress={() => setMode(name)}
                style={{
                  flexGrow: 1,
                  flexBasis: 100,
                  minHeight: 88,
                  padding: 9,
                  borderRadius: 11,
                  borderWidth: 1,
                  borderColor: selected ? c.primary : c.border,
                  backgroundColor: selected ? c.surfaceRaised : c.surface,
                }}
              >
                <View
                  style={{
                    height: 32,
                    borderRadius: 6,
                    overflow: "hidden",
                    flexDirection: "row",
                    borderWidth: 1,
                    borderColor: c.border,
                  }}
                >
                  {name === "System" ? (
                    <View
                      style={{
                        flex: 1,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Monitor size={16} color={c.textSecondary} />
                    </View>
                  ) : (
                    [tone.primary, tone.surfaceRaised, tone.background].map(
                      (color, i) => (
                        <View
                          key={i}
                          style={{ backgroundColor: color, flex: i ? 1 : 1.35 }}
                        />
                      ),
                    )
                  )}
                </View>
                <Row style={{ marginTop: 8, justifyContent: "space-between" }}>
                  <Label size={12} bold={selected}>
                    {name}
                  </Label>
                  {selected && <Check size={13} color={c.primary} />}
                </Row>
              </Pressable>
            );
          })}
        </View>
      </Surface>
      <Surface>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: trash }}
          onPress={() => setTrash(!trash)}
          style={{
            flexDirection: "row",
            gap: 14,
            alignItems: "center",
            minHeight: 46,
          }}
        >
          <Trash2 color={c.primary} size={20} />
          <View style={{ flex: 1 }}>
            <Label bold>Recently deleted</Label>
            <Label muted size={13}>
              {deleted.length}{" "}
              {deleted.length === 1 ? "recording" : "recordings"}
            </Label>
          </View>
          <Toggle size={17} color={c.textSecondary} />
        </Pressable>
        {trash &&
          (deleted.length ? (
            deleted.map((m) => (
              <MenuRow
                key={m.id}
                title={m.title}
                detail="Restore recording"
                onPress={() => d.restore(m.id)}
              />
            ))
          ) : (
            <Label muted size={13}>
              No deleted recordings.
            </Label>
          ))}
      </Surface>
      {usesDeviceAI() && <><DevicePack pack="speech" showReady /><DevicePack pack="assistant" showReady /></>}
      <Surface>
        <Label bold>Phone check</Label>
        <Label muted size={13}>
          {support?.secure ? "Secure connection" : "Open the HTTPS website address on your phone"} · {support?.microphone ? "Microphone available" : "Microphone unavailable"}
        </Label>
        <Label muted size={13}>
          {support?.recorder ? "Audio recording available" : "This browser cannot record audio"}{!serverMode ? support?.worker ? " · On-device AI available" : " · This browser cannot run on-device AI" : " · AI uses the website server"}
        </Label>
        {!serverMode && <Label muted size={13}>
          {support?.storage ? "Encrypted local storage available" : "Encrypted local storage unavailable"}
        </Label>}
        {support?.formats.length ? <Label muted size={12}>Audio format: {support.formats.join(", ")}</Label> : null}
        {Platform.OS === "web" && !support?.secure && <Label color={c.danger} size={12}>A phone&apos;s localhost is the phone itself. Use the public HTTPS domain, or enable HTTPS on a local network test server.</Label>}
      </Surface>
      <Surface>
        <Row>
          <HardDrive size={19} color={c.primary} />
          <Label bold>Storage &amp; privacy</Label>
        </Row>
        <Label muted size={13}>
          {serverMode ? "Your account stores recordings, transcripts and notes on the website server. Download important audio as a backup. Signing out closes access on this browser." : "This browser stores your recordings, transcripts and notes. Clearing its site data erases them. Download any audio you want to keep as a backup."}
        </Label>
        <Label muted size={13}>
          {serverMode ? "Your signed-in workspace and recordings are stored on this website’s server. AI and speech send selected content to the configured provider. API keys are encrypted on the server." : usesDeviceAI() ? "The encryption key stays in this browser profile. Speech and AI run on this device. Only model files are downloaded." : "The encryption key stays in this browser profile. Speech recognition and AI use the local services on your Mac."}
        </Label>
        <MenuRow
          title="Recording guide"
          onPress={() => router.push("/onboarding")}
        />
      </Surface>
    </Page>
  );
}
