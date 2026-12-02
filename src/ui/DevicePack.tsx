import { useEffect, useRef, useState } from "react";
import { Download } from "lucide-react-native";
import { enablePack, type Pack } from "../services/device-engine";
import { Action, Label, Surface } from "./kit";

import { usePackReady } from "../services/use-device-pack";

export function DevicePack({
  pack,
  showReady = false,
}: {
  pack: Pack;
  showReady?: boolean;
}) {
  const ready = usePackReady(pack);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      request.current?.abort();
    },
    [],
  );
  if (ready)
    return showReady ? (
      <Label muted size={13}>
        {pack === "speech" ? "Speech recognition" : "Recording assistant"}{" "}
        enabled on this device
      </Label>
    ) : null;
  const speech = pack === "speech";
  const start = async () => {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setMessage("Preparing download…");
    try {
      await enablePack(pack, controller.signal, setMessage);
    } catch (error) {
      setMessage(
        controller.signal.aborted
          ? "Download cancelled."
          : error instanceof Error
            ? error.message
            : "Download failed.",
      );
    } finally {
      request.current = null;
      setBusy(false);
    }
  };
  return (
    <Surface>
      <Label bold>
        {speech ? "Transcribe on this device" : "Ask on this device"}
      </Label>
      <Label muted size={13}>
        {speech
          ? "Transcribe Hindi and English recordings in this browser."
          : "Ask questions in English about your saved recordings."}{" "}
        Your recordings stay on this device.
      </Label>
      {busy ? (
        <Action quiet onPress={() => request.current?.abort()}>
          Cancel download
        </Action>
      ) : (
        <Action secondary icon={Download} onPress={start}>
          {speech
            ? "Enable speech · about 91 MB"
            : "Enable assistant · about 109 MB"}
        </Action>
      )}
      {!!message && (
        <Label muted size={12}>
          {message}
        </Label>
      )}
    </Surface>
  );
}
