import { test } from "node:test";
import assert from "node:assert/strict";
import { applyAdvanceNotice, getAdvanceNotice, intersectAvailableSlots } from "./advanceNotice.js";

test("uses Oslo calendar day and strictest product and vendor notice", () => {
  const now = new Date("2026-12-16T23:30:00Z");
  assert.deepEqual(getAdvanceNotice([{ minimumOrderNoticeHours: 72 }], [{ minLeadTimeDays: 4, minLeadTimeHours: 24 }], now), { hours: 72, days: 4, minDate: "2026-12-21" });
});

test("cuts off past hours without depending on the browser timezone", () => {
  const slot = { start: "10:00", end: "15:00", remainingCapacity: 2, isFullyBooked: false };
  const now = new Date("2026-12-16T10:00:00Z");
  assert.equal(applyAdvanceNotice([slot], "2026-12-19", [{ minimumOrderNoticeHours: 72 }], [], now)[0].start, "11:00");
  assert.deepEqual(applyAdvanceNotice([slot], "2026-12-18", [{ minimumOrderNoticeHours: 72 }], [], now), []);
});

test("checkout only offers time windows shared by every vendor", () => {
  const slot = (start, end) => ({ start, end, remainingCapacity: 2, isFullyBooked: false });
  const result = intersectAvailableSlots([[slot("10:00", "14:00")], [slot("12:00", "16:00")]]);
  assert.equal(result[0].start, "12:00");
  assert.equal(result[0].end, "14:00");
});
