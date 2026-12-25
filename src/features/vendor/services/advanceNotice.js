import { getOsloDateTime } from "../../order/utils/orderFlowValidation.js";

export function getAdvanceNotice(vendors = [], products = [], now = new Date()) {
  const positive = value => Math.max(0, Number.isFinite(Number(value)) ? Number(value) : 0);
  const days = Math.max(0, ...products.map(p => positive(p?.minLeadTimeDays)));
  const hours = Math.max(0, ...vendors.map(v => positive(v?.minimumOrderNoticeHours ?? v?.deliverySettings?.minimumOrderNoticeHours)), ...products.map(p => positive(p?.minLeadTimeHours)), days * 24);
  const today = getOsloDateTime(now).date;
  const tomorrow = new Date(today + 'T00:00:00Z');
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  const cutoffDate = getOsloDateTime(new Date(now.getTime() + hours * 3600000)).date;
  return { hours, days, minDate: hours > 0 ? [tomorrow.toISOString().slice(0, 10), cutoffDate].sort().at(-1) : today };
}

export function noticeLabelParts(notice) {
  if (notice.hours >= 48 && notice.hours % 24 === 0) return { unit: 'days', count: notice.hours / 24 };
  return notice.hours > 0 ? { unit: 'hours', count: notice.hours } : null;
}

export function selectionMeetsAdvanceNotice(date, time, vendors = [], products = [], now = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || '')) || !/^\d{2}:\d{2}(?::\d{2})?$/.test(String(time || ''))) return false;
  const [hour, minute] = time.split(':').map(Number);
  if (hour > 23 || minute > 59) return false;
  const notice = getAdvanceNotice(vendors, products, now);
  if (date < notice.minDate) return false;
  const cutoff = getOsloDateTime(new Date(now.getTime() + notice.hours * 3600000));
  // Compare conservatively at minute precision: a partial minute is not enough notice.
  const cutoffMinutes = cutoff.minutes + (now.getUTCSeconds() || now.getUTCMilliseconds() ? 1 : 0);
  return date > cutoff.date || (date === cutoff.date && hour * 60 + minute >= cutoffMinutes);
}

export function offerSelectionMeetsNotice(date, time, vendors = [], products = [], now = new Date()) {
  return date > getOsloDateTime(now).date && selectionMeetsAdvanceNotice(date, time, vendors, products, now);
}

export function intersectAvailableSlots(groups) {
  if (!groups.length) return [];
  return groups.reduce((left, right) => left.flatMap(a => right.flatMap(b => {
    const start = a.start > b.start ? a.start : b.start;
    const end = a.end < b.end ? a.end : b.end;
    if (start >= end) return [];
    return [{ ...a, start, end, label: `${start} – ${end}`, isFullyBooked: a.isFullyBooked || b.isFullyBooked, remainingCapacity: Math.min(a.remainingCapacity, b.remainingCapacity) }];
  })));
}

export function applyAdvanceNotice(slots, date, vendors, products, now = new Date()) {
  const notice = getAdvanceNotice(vendors, products, now);
  if (date < notice.minDate) return [];
  const cutoff = new Date(now.getTime() + notice.hours * 3600000);
  cutoff.setTime(Math.ceil(cutoff.getTime() / 60000) * 60000);
  const oslo = getOsloDateTime(cutoff);
  if (date > oslo.date) return slots;
  if (date < oslo.date) return [];
  const time = `${String(Math.floor(oslo.minutes / 60)).padStart(2, "0")}:${String(oslo.minutes % 60).padStart(2, "0")}`;
  return slots.flatMap(slot => {
    if (slot.end.slice(0, 5) <= time) return [];
    if (slot.start.slice(0, 5) >= time) return [slot];
    return [{ ...slot, start: time, label: `${time} – ${slot.end}` }];
  });
}
