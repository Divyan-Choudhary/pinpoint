// Convert calendar wall time in the account timezone, independent of the phone timezone.
export function zonedInstant(date: string, time: string, zone: string) {
  const target = Date.parse(date + "T" + time + ":00Z");
  if (!Number.isFinite(target)) throw new Error("Choose a valid date and time.");
  const format = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
  let guess = target;
  for (let i = 0; i < 4; i++) {
    const parts = Object.fromEntries(format.formatToParts(guess).map(p => [p.type, p.value]));
    const actual = Date.parse(`${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}Z`);
    const delta = target - actual;
    if (!delta) return new Date(guess).toISOString();
    guess += delta;
  }
  throw new Error("This time does not exist in your timezone. Choose another time.");
}
