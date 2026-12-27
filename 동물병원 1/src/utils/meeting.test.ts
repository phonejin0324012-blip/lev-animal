import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMeetingPopupUrl,
  canControlMeeting,
  formatMeetingDuration,
  getRaisedHandQueue,
  parseMeetingQuery,
  shouldBePolitePeer,
  sortMeetingParticipants,
  validateMeetingTitle,
} from './meeting';
import type { MeetingParticipantRecord } from '../types/center';

function makeParticipant(overrides: Partial<MeetingParticipantRecord>): MeetingParticipantRecord {
  return {
    peerId: 'p1',
    roomId: 'room_1',
    username: 'user1',
    name: '김하늘',
    role: 'staff',
    audioEnabled: true,
    videoEnabled: false,
    screenEnabled: false,
    handRaised: false,
    handRaisedAtMs: 0,
    joinedAtMs: 1000,
    updatedAtMs: 1000,
    ...overrides,
  };
}

test('validateMeetingTitle enforces non-empty and max length', () => {
  assert.equal(validateMeetingTitle('주간 정기 회의'), null);
  assert.notEqual(validateMeetingTitle('   '), null);
  assert.notEqual(validateMeetingTitle('가'.repeat(81)), null);
});

test('canControlMeeting only grants start/end authority to superadmin', () => {
  assert.equal(canControlMeeting('superadmin'), true);
  assert.equal(canControlMeeting('admin'), false);
  assert.equal(canControlMeeting('staff'), false);
});

test('shouldBePolitePeer breaks offer glare symmetrically', () => {
  assert.equal(shouldBePolitePeer('peer_a', 'peer_b'), true);
  assert.equal(shouldBePolitePeer('peer_b', 'peer_a'), false);
});

test('sortMeetingParticipants puts screen sharers, host, and raised hands first', () => {
  const list = [
    makeParticipant({ peerId: 's1', username: 'staff1', name: '다영', handRaised: false }),
    makeParticipant({ peerId: 's2', username: 'staff2', name: '나래', handRaised: true, handRaisedAtMs: 200 }),
    makeParticipant({ peerId: 'h1', username: 'dkswlsdn', name: '안진우', role: 'superadmin' }),
    makeParticipant({ peerId: 's3', username: 'staff3', name: '가람', screenEnabled: true }),
  ];
  const sorted = sortMeetingParticipants(list, 'dkswlsdn');
  assert.deepEqual(sorted.map((p) => p.peerId), ['s3', 'h1', 's2', 's1']);
});

test('getRaisedHandQueue orders raised hands FIFO', () => {
  const list = [
    makeParticipant({ peerId: 'a', handRaised: true, handRaisedAtMs: 500 }),
    makeParticipant({ peerId: 'b', handRaised: false, handRaisedAtMs: 100 }),
    makeParticipant({ peerId: 'c', handRaised: true, handRaisedAtMs: 200 }),
  ];
  assert.deepEqual(getRaisedHandQueue(list).map((p) => p.peerId), ['c', 'a']);
});

test('formatMeetingDuration formats mm:ss and hh:mm:ss accurately', () => {
  assert.equal(formatMeetingDuration(1000, 1000 + 65000), '01:05');
  assert.equal(formatMeetingDuration(1000, 1000 + 3661000), '01:01:01');
  assert.equal(formatMeetingDuration(5000, 1000), '00:00');
});

test('buildMeetingPopupUrl and parseMeetingQuery round-trip safely and reject bad IDs', () => {
  const url = buildMeetingPopupUrl({
    roomId: 'meeting_123_abc',
    username: 'dkswlsdn',
    name: '안진우 (슈퍼 관리자)',
    role: 'superadmin',
  });
  const search = url.slice(url.indexOf('?'));
  assert.deepEqual(parseMeetingQuery(search), {
    roomId: 'meeting_123_abc',
    username: 'dkswlsdn',
    name: '안진우 (슈퍼 관리자)',
    role: 'superadmin',
  });
  assert.equal(parseMeetingQuery('?room=../bad&user=a&name=b'), null);
  assert.equal(parseMeetingQuery('?room=ok&user=bad user!&name=b'), null);
});
