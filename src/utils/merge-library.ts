// Preserve edits made by another tab between loading and saving a library.
type Records = Record<string, unknown>;
const collectionKeys = new Set(["meetings", "tasks", "events"]);
const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const conflict = () => new Error("Another tab changed the same item. Copy any unsaved edits, then reload this tab.");

function reconcile(previous: unknown, local: unknown, stored: unknown): unknown {
  if (equal(local, previous)) return stored;
  if (equal(stored, previous) || equal(stored, local)) return local;
  throw conflict();
}

function keyed(rows: unknown[]) {
  const map = new Map<string, unknown>();
  for (const row of rows) {
    if (!row || typeof row !== "object" || !("id" in row) || typeof row.id !== "string" || map.has(row.id)) throw conflict();
    map.set(row.id, row);
  }
  return map;
}

export function mergeLibrary(previous: Records, local: Records, stored: Records): Records {
  const result: Records = {};
  for (const key of new Set([...Object.keys(stored), ...Object.keys(local), ...Object.keys(previous)])) {
    const before = previous[key], next = local[key], disk = stored[key];
    if (collectionKeys.has(key) && Array.isArray(next) && Array.isArray(disk)) {
      const base = keyed(Array.isArray(before) ? before : []);
      const mine = keyed(next), theirs = keyed(disk);
      const rows = [];
      for (const id of new Set([...mine.keys(), ...theirs.keys()])) {
        const resolved = reconcile(base.get(id), mine.get(id), theirs.get(id));
        if (resolved !== undefined) rows.push(resolved);
      }
      result[key] = rows;
    } else {
      const resolved = reconcile(before, next, disk);
      if (resolved !== undefined) result[key] = resolved;
    }
  }
  return result;
}
