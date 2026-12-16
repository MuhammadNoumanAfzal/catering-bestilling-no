export const PAYMENT_TIMELINE_FIELDS = [
  ['authorizationScheduledAt', 'Scheduled reservation', 'Planlagt reservasjon'],
  ['authorizationExpiresAt', 'Reservation expiry', 'Reservasjonen utløper'],
  ['paymentDueAt', 'Payment deadline', 'Betalingsfrist'],
  ['reminderScheduledAt', 'Payment reminder', 'Betalingspåminnelse'],
  ['cancellationDeadline', 'Unpaid-order deadline', 'Frist for ubetalt ordre'],
  ['captureScheduledAt', 'Scheduled charge', 'Planlagt belastning'],
  ['complaintDeadline', 'Report a problem by', 'Meld fra om problemer innen'],
];

export function formatTimelineDate(value, language = 'en') {
  if (!value || typeof value !== 'string') return null;
  const raw = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(raw)) return null;
  const date = new Date(/(Z|[+-]\d{2}:?\d{2})$/i.test(raw) ? raw : `${raw}Z`);
  if (Number.isNaN(date.getTime())) return null;
  const locale = /^(no|nb|nn)/i.test(language) ? 'nb-NO' : 'en-GB';
  const parts = Object.fromEntries(new Intl.DateTimeFormat(locale, {
    timeZone: 'Europe/Oslo', day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date).map(part => [part.type, part.value]));
  return `${parts.day}.${parts.month}.${parts.year}, ${parts.hour}:${parts.minute}`;
}

export function timelineRows(lifecycle, language) {
  return PAYMENT_TIMELINE_FIELDS.flatMap(([key, en, no]) => {
    const formatted = formatTimelineDate(lifecycle?.[key], language);
    return formatted ? [{ key, label: /^(no|nb|nn)/i.test(language) ? no : en, formatted }] : [];
  });
}
