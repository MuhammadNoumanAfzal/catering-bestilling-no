import test from 'node:test';
import assert from 'node:assert/strict';
import {formatTimelineDate, timelineRows} from './paymentTimeline.js';

test('timeline omits null and malformed milestones', () => {
  const rows = timelineRows({paymentDueAt: null, captureScheduledAt: 'invalid', complaintDeadline: '2027-01-12T12:30:00Z'}, 'en');
  assert.deepEqual(rows, [{key: 'complaintDeadline', label: 'Report a problem by', formatted: '12.01.2027, 13:30'}]);
});

test('Norway timezone respects daylight saving and labels follow active language', () => {
  assert.equal(formatTimelineDate('2027-07-12T12:30:00Z', 'en'), '12.07.2027, 14:30');
  assert.equal(timelineRows({paymentDueAt: '2027-01-12T12:30:00Z'}, 'nb')[0].label, 'Betalingsfrist');
  assert.equal(timelineRows({paymentDueAt: '2027-01-12T12:30:00Z'}, 'en')[0].label, 'Payment deadline');
});
