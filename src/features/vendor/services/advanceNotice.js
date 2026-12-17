import { getOsloDateTime } from "../../order/utils/orderFlowValidation.js";

export function getAdvanceNotice(vendors = [], products = [], now = new Date()) {
  const hours = Math.max(0, ...vendors.map(v => Number(v?.minimumOrderNoticeHours ?? v?.deliverySettings?.minimumOrderNoticeHours) || 0), ...products.map(p => Number(p?.minLeadTimeHours) || 0));
  const days = Math.max(0, ...products.map(p => Number(p?.minLeadTimeDays) || 0));
  const today = getOsloDateTime(now).date;
  const dayDate = new Date(`${today}T00:00:00Z`);
  dayDate.setUTCDate(dayDate.getUTCDate() + Math.ceil(days));
  const hoursDate = getOsloDateTime(new Date(now.getTime() + hours * 3600000)).date;
  return { hours, days, minDate: [dayDate.toISOString().slice(0, 10), hoursDate].sort().at(-1) };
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
