import assert from "node:assert/strict";
import { test } from "node:test";
import { getOsloDateTime } from "./orderFlowValidation.js";

test("booking dates and times use Norway time across midnight and daylight saving", () => {
  assert.deepEqual(getOsloDateTime(new Date("2026-12-10T23:30:00Z")), { date: "2026-12-11", minutes: 30 });
  assert.deepEqual(getOsloDateTime(new Date("2026-06-10T22:30:00Z")), { date: "2026-06-11", minutes: 30 });
  assert.deepEqual(getOsloDateTime(new Date("2026-03-29T01:30:00Z")), { date: "2026-03-29", minutes: 210 });
});
