import { Label } from "./kit";
export function AudioPlayer({ id }: { id: string }) {
  return <Label muted>Audio playback for {id} is available in the browser version.</Label>;
}
