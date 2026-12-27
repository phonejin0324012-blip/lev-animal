import type {
  MeetingParticipantRecord,
  MeetingSessionTicket,
} from '../types/center';
import type { UserRole } from './validators';

export const DEFAULT_MEETING_TITLE = '리브 동물센터 정기 회의';
export const MEETING_TITLE_MAX = 80;
export const MEETING_POPUP_PATH = '/meeting';
export const MEETING_SESSION_STORAGE_KEY = 'live_center_meeting_ticket';

export function validateMeetingTitle(raw: string): string | null {
  const title = raw.trim();
  if (!title) return '회의 제목을 입력해 주세요.';
  if (title.length > MEETING_TITLE_MAX) {
    return `회의 제목은 ${MEETING_TITLE_MAX}자 이하로 입력해 주세요.`;
  }
  return null;
}

export function canControlMeeting(role: UserRole): boolean {
  return role === 'superadmin';
}

/**
 * Deterministic Perfect Negotiation tie-breaker.
 * Returns true if the local peer should yield (be polite) on simultaneous offer collisions.
 */
export function shouldBePolitePeer(myPeerId: string, remotePeerId: string): boolean {
  return myPeerId.localeCompare(remotePeerId) < 0;
}

export function sortMeetingParticipants(
  participants: MeetingParticipantRecord[],
  hostUsername: string,
): MeetingParticipantRecord[] {
  const normalizedHost = hostUsername.toLowerCase();
  return [...participants].sort((a, b) => {
    if (a.screenEnabled !== b.screenEnabled) return a.screenEnabled ? -1 : 1;
    const aIsHost = a.username.toLowerCase() === normalizedHost;
    const bIsHost = b.username.toLowerCase() === normalizedHost;
    if (aIsHost !== bIsHost) return aIsHost ? -1 : 1;
    if (a.handRaised !== b.handRaised) return a.handRaised ? -1 : 1;
    if (a.handRaised && b.handRaised && a.handRaisedAtMs !== b.handRaisedAtMs) {
      return a.handRaisedAtMs - b.handRaisedAtMs;
    }
    return a.name.localeCompare(b.name, 'ko');
  });
}

export function getRaisedHandQueue(
  participants: MeetingParticipantRecord[],
): MeetingParticipantRecord[] {
  return participants
    .filter((p) => p.handRaised)
    .sort((a, b) => a.handRaisedAtMs - b.handRaisedAtMs);
}

export function formatMeetingDuration(startedAtMs: number, nowMs = Date.now()): string {
  const totalSec = Math.max(0, Math.floor((nowMs - startedAtMs) / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  return `${pad(mins)}:${pad(secs)}`;
}

export function buildMeetingPopupUrl(ticket: MeetingSessionTicket): string {
  const params = new URLSearchParams({
    room: ticket.roomId,
    user: ticket.username,
    name: ticket.name,
    role: ticket.role,
  });
  return `${MEETING_POPUP_PATH}?${params.toString()}`;
}

export function parseMeetingQuery(search: string): MeetingSessionTicket | null {
  const params = new URLSearchParams(search);
  const roomId = (params.get('room') || '').trim();
  const username = (params.get('user') || '').trim();
  const name = (params.get('name') || '').trim();
  const rawRole = (params.get('role') || 'staff').trim();
  if (!roomId || !username || !name) return null;
  if (!/^[a-zA-Z0-9_\-]+$/.test(roomId)) return null;
  if (!/^[a-zA-Z0-9_\-\.]+$/.test(username)) return null;
  const role: UserRole =
    rawRole === 'superadmin' || rawRole === 'admin' ? rawRole : 'staff';
  return {
    roomId: roomId.slice(0, 128),
    username: username.slice(0, 40),
    name: name.slice(0, 50),
    role,
  };
}

export function saveMeetingTicket(ticket: MeetingSessionTicket): void {
  const serialized = JSON.stringify(ticket);
  try {
    sessionStorage.setItem(MEETING_SESSION_STORAGE_KEY, serialized);
  } catch {
    // ignore storage errors
  }
  try {
    localStorage.setItem(MEETING_SESSION_STORAGE_KEY, serialized);
  } catch {
    // ignore storage errors
  }
}

export function loadMeetingTicket(): MeetingSessionTicket | null {
  try {
    const raw =
      sessionStorage.getItem(MEETING_SESSION_STORAGE_KEY) ||
      localStorage.getItem(MEETING_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<MeetingSessionTicket>;
    if (
      typeof parsed.roomId !== 'string' ||
      typeof parsed.username !== 'string' ||
      typeof parsed.name !== 'string'
    ) {
      return null;
    }
    const role: UserRole =
      parsed.role === 'superadmin' || parsed.role === 'admin' ? parsed.role : 'staff';
    return {
      roomId: parsed.roomId,
      username: parsed.username,
      name: parsed.name,
      role,
    };
  } catch {
    return null;
  }
}
