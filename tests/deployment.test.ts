import { test } from "node:test";
import assert from "node:assert/strict";
import { supportsLocalAI } from "../src/utils/deployment.ts";

test("only the supported local preview hosts can call the Mac AI gateway", () => {
  assert.equal(supportsLocalAI("localhost"), true);
  assert.equal(supportsLocalAI("127.0.0.1"), true);
  for (const host of ["pinpoint.example", "localhost.evil.example", "192.168.1.5", ""]) {
    assert.equal(supportsLocalAI(host), false);
  }
});
