import { test } from "node:test";
import assert from "node:assert/strict";
import { zonedInstant } from "../src/utils/zoned-time.ts";
test("calendar wall time uses account timezone and daylight saving", () => {
  assert.equal(zonedInstant("2026-12-04", "20:00", "Asia/Kolkata"), "2026-12-04T14:30:00.000Z");
  assert.equal(zonedInstant("2026-07-04", "20:00", "America/New_York"), "2026-07-05T00:00:00.000Z");
  assert.equal(zonedInstant("2026-12-04", "20:00", "America/New_York"), "2026-12-05T01:00:00.000Z");
  assert.throws(() => zonedInstant("2026-03-08", "02:30", "America/New_York"), /does not exist/);
});
