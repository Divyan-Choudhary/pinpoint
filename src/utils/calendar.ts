export function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T12:00:00Z");
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}
export function timeMinutes(value: string): number | null {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return null;
  const [h, m] = value.split(":").map(Number);
  return h * 60 + m;
}
export function durationMinutes(value: string): number | null {
  const match = /^(\d+)\s*(min|minutes?)?$/i.exec(value.trim());
  const n = match ? Number(match[1]) : 0;
  return n >= 1 && n <= 1440 ? n : null;
}
export function overlaps(
  a: { date: string; time: string; duration: string },
  b: { date: string; time: string; duration: string },
): boolean {
  const at = timeMinutes(a.time),
    bt = timeMinutes(b.time);
  const ad = durationMinutes(a.duration),
    bd = durationMinutes(b.duration);
  if (
    a.date !== b.date ||
    at === null ||
    bt === null ||
    ad === null ||
    bd === null
  )
    return false;
  return at < bt + bd && bt < at + ad;
}
