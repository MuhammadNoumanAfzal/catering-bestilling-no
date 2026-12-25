import { test } from "node:test";
import assert from "node:assert/strict";
import { applyAdvanceNotice, getAdvanceNotice, intersectAvailableSlots, noticeLabelParts, selectionMeetsAdvanceNotice, offerSelectionMeetsNotice } from "./advanceNotice.js";

test("offer selections respect both date and exact Oslo notice cutoff", () => {
  const now = new Date("2026-12-16T10:00:00Z"), vendor = { minimumOrderNoticeHours: 72 };
  assert.equal(selectionMeetsAdvanceNotice("2026-12-18", "12:00", [vendor], [], now), false);
  assert.equal(selectionMeetsAdvanceNotice("2026-12-19", "10:59", [vendor], [], now), false);
  assert.equal(selectionMeetsAdvanceNotice("2026-12-19", "11:00", [vendor], [], now), true);
  assert.equal(selectionMeetsAdvanceNotice("2026-12-20", "11:00", [vendor], [], now), true);
  assert.equal(selectionMeetsAdvanceNotice("2026-12-20", "11:00", [vendor], [{minLeadTimeDays: 5}], now), false);
  assert.deepEqual(noticeLabelParts({days: 3, hours: 72}), {unit:'days',count:3});
  assert.deepEqual(noticeLabelParts({days: 0, hours: 36}), {unit:'hours',count:36});
});

test("uses Oslo calendar day and strictest product and vendor notice", () => {
  const now = new Date("2026-12-16T23:30:00Z");
  assert.deepEqual(getAdvanceNotice([{ minimumOrderNoticeHours: 72 }], [{ minLeadTimeDays: 4, minLeadTimeHours: 24 }], now), { hours: 96, days: 4, minDate: "2026-12-21" });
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

test("offer dates exclude today and lead days enforce the exact time", () => {
  const now = new Date("2026-12-16T10:00:00Z");
  assert.equal(offerSelectionMeetsNotice("2026-12-16", "18:00", [], [], now), false);
  assert.equal(selectionMeetsAdvanceNotice("2026-12-18", "10:59", [], [{ minLeadTimeDays: 2 }], now), false);
  assert.equal(selectionMeetsAdvanceNotice("2026-12-18", "11:00", [], [{ minLeadTimeDays: 2 }], now), true);
  assert.equal(getAdvanceNotice([{ minimumOrderNoticeHours: 1 }], [], now).minDate, "2026-12-17");
  assert.deepEqual(noticeLabelParts({ hours: 24 }), { unit: "hours", count: 24 });
});
