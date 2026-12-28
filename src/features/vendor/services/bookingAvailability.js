function toMinutes(value) {
  if (!value) return null;
  const match = String(value).trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i);
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const meridiem = match[3]?.toUpperCase();
  if (meridiem === "PM" && hours < 12) hours += 12;
  if (meridiem === "AM" && hours === 12) hours = 0;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export function hasBookableSlot(slots, time = "") {
  const timeMin = toMinutes(time);
  return Array.isArray(slots) && slots.some((slot) => {
    if (slot.isFullyBooked || Number(slot.remainingCapacity ?? 9999) <= 0) return false;
    if (!time) return true;
    const startMin = toMinutes(slot.start);
    const endMin = toMinutes(slot.end);
    if (timeMin !== null && startMin !== null && endMin !== null) {
      return timeMin >= startMin && timeMin <= endMin;
    }
    return time >= slot.start && time <= slot.end;
  });
}
