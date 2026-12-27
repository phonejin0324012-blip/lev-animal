import React, { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  ExternalLink,
  Hand,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  Radio,
  Users,
  Video,
  VideoOff,
} from 'lucide-react';
import {
  endMeetingRoom,
  startMeetingRoom,
  subscribeMeetingParticipants,
  subscribeMeetingRoom,
} from '../../services/firestoreService';
import type {
  InternalUserSession,
  MeetingParticipantRecord,
  MeetingRoomRecord,
} from '../../types/center';
import {
  buildMeetingPopupUrl,
  canControlMeeting,
  DEFAULT_MEETING_TITLE,
  formatMeetingDuration,
  getRaisedHandQueue,
  saveMeetingTicket,
  sortMeetingParticipants,
  validateMeetingTitle,
} from '../../utils/meeting';
import { getRoleLabel } from '../../utils/validators';

interface MeetingPanelProps {
  session: InternalUserSession;
  onOpenInlineMeeting: (url: string) => void;
}

export const MeetingPanel: React.FC<MeetingPanelProps> = ({
  session,
  onOpenInlineMeeting,
}) => {
  const isHost = canControlMeeting(session.role);
  const [room, setRoom] = useState<MeetingRoomRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [participants, setParticipants] = useState<MeetingParticipantRecord[]>([]);
  const [titleInput, setTitleInput] = useState(DEFAULT_MEETING_TITLE);
  const [starting, setStarting] = useState(false);
  const [ending, setEnding] = useState(false);
  const [error, setError] = useState('');
  const [popupBlockedUrl, setPopupBlockedUrl] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [confirmEnd, setConfirmEnd] = useState(false);

  useEffect(() => {
    const unsub = subscribeMeetingRoom(
      (nextRoom) => {
        setRoom(nextRoom);
        setLoading(false);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      },
    );
    return () => unsub();
  }, []);

  const isActive = room?.status === 'active' && Boolean(room.roomId);

  useEffect(() => {
    if (!isActive || !room?.roomId) {
      setParticipants([]);
      return;
    }
    const unsub = subscribeMeetingParticipants(room.roomId, (list) => {
      setParticipants(list);
    });
    return () => unsub();
  }, [isActive, room?.roomId]);

  useEffect(() => {
    if (!isActive) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [isActive]);

  const sortedParticipants = useMemo(
    () => sortMeetingParticipants(participants, room?.hostUsername || 'dkswlsdn'),
    [participants, room?.hostUsername],
  );
  const raisedHands = useMemo(() => getRaisedHandQueue(participants), [participants]);

  const openMeetingPopup = (targetRoomId: string) => {
    const ticket = {
      roomId: targetRoomId,
      username: session.username,
      name: session.name,
      role: session.role,
    };
    saveMeetingTicket(ticket);
    const url = buildMeetingPopupUrl(ticket);
    setPopupBlockedUrl(null);

    const popup = window.open(
      url,
      'live_center_meeting',
      'popup=yes,width=1280,height=800,left=120,top=80,resizable=yes,scrollbars=yes',
    );
    if (!popup) {
      setPopupBlockedUrl(url);
    } else {
      try {
        popup.focus();
      } catch {
        // ignore focus errors
      }
    }
  };

  const handleStartMeeting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isHost) return;
    setError('');
    const validationErr = validateMeetingTitle(titleInput);
    if (validationErr) {
      setError(validationErr);
      return;
    }
    setStarting(true);
    try {
      const roomId = await startMeetingRoom({
        title: titleInput,
        hostUsername: session.username,
        hostName: session.name,
      });
      openMeetingPopup(roomId);
    } catch (err) {
      setError(err instanceof Error ? err.message : '회의를 시작하는 중 오류가 발생했습니다.');
    } finally {
      setStarting(false);
    }
  };

  const handleJoinMeeting = () => {
    if (!isActive || !room?.roomId) return;
    setError('');
    openMeetingPopup(room.roomId);
  };

  const handleEndMeeting = async () => {
    if (!isHost || !room) return;
    setError('');
    setEnding(true);
    try {
      await endMeetingRoom(room);
      setConfirmEnd(false);
      setPopupBlockedUrl(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : '회의 종료 중 오류가 발생했습니다.');
    } finally {
      setEnding(false);
    }
  };

  const currentPopupUrl =
    isActive && room?.roomId
      ? buildMeetingPopupUrl({
          roomId: room.roomId,
          username: session.username,
          name: session.name,
          role: session.role,
        })
      : '';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-[#16211B]">화상 · 오디오 회의</h2>
          <p className="text-sm text-[#526058]">
            {isHost
              ? '최고 관리자가 회의를 시작하면 모든 직원이 팝업 새 창으로 실시간 접속할 수 있습니다.'
              : '최고 관리자가 회의를 시작하면 활성화되는 입장 버튼으로 새 창 회의실에 참여할 수 있습니다.'}
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold shrink-0">
          {isActive ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E6F0EC] text-[#1E5C45] border border-[#1E5C45]/20">
              <Radio className="w-3.5 h-3.5" aria-hidden="true" />
              회의 진행 중
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EFF3F0] text-[#526058]">
              대기 중
            </span>
          )}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {popupBlockedUrl && (
        <div
          role="status"
          className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-amber-900"
        >
          <div>
            브라우저가 팝업 새 창을 차단했습니다. 아래 버튼으로 새 탭 또는 현재 창에서 바로 입장할 수 있습니다.
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={popupBlockedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-amber-300 text-amber-900 rounded-lg text-xs font-semibold hover:bg-amber-100 whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              새 탭에서 열기
            </a>
            <button
              type="button"
              onClick={() => onOpenInlineMeeting(popupBlockedUrl)}
              className="px-3.5 py-2 bg-[#1E5C45] text-white rounded-lg text-xs font-semibold hover:bg-[#164634] whitespace-nowrap"
            >
              현재 창에서 열기
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-[#DDE4DF] rounded-xl p-8 space-y-3">
          <div className="h-6 w-48 bg-[#EFF3F0] rounded animate-pulse" />
          <div className="h-12 w-full bg-[#EFF3F0] rounded animate-pulse" />
        </div>
      ) : isActive && room ? (
        <div className="bg-white border border-[#1E5C45]/30 rounded-xl p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <div className="text-xs font-semibold text-[#1E5C45]">
                현재 진행 중인 회의 · 주최: {room.hostName}
              </div>
              <h3 className="text-xl font-bold text-[#16211B] break-words">{room.title}</h3>
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#526058] pt-1">
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  경과 시간 {formatMeetingDuration(room.startedAtMs, nowMs)}
                </span>
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Users className="w-3.5 h-3.5" aria-hidden="true" />
                  현재 참여 {participants.length}명
                </span>
                {raisedHands.length > 0 && (
                  <span className="inline-flex items-center gap-1.5 text-amber-700 font-semibold">
                    <Hand className="w-3.5 h-3.5" aria-hidden="true" />
                    손들기 {raisedHands.length}명
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleJoinMeeting}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1E5C45] text-white text-sm font-semibold rounded-lg hover:bg-[#164634] transition-colors whitespace-nowrap"
              >
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
                회의실 입장 (새 창)
              </button>

              {isHost && !confirmEnd && (
                <button
                  type="button"
                  onClick={() => setConfirmEnd(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-red-200 text-red-700 bg-red-50 text-sm font-semibold rounded-lg hover:bg-red-100 transition-colors whitespace-nowrap"
                >
                  <PhoneOff className="w-4 h-4" aria-hidden="true" />
                  회의 종료
                </button>
              )}

              {isHost && confirmEnd && (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={ending}
                    onClick={handleEndMeeting}
                    className="px-3.5 py-2.5 bg-red-600 text-white text-xs font-semibold rounded-lg hover:bg-red-700 disabled:opacity-60"
                  >
                    {ending ? '종료 중...' : '전체 종료 확인'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmEnd(false)}
                    className="px-3 py-2.5 border border-[#DDE4DF] text-[#526058] text-xs font-medium rounded-lg hover:bg-[#EFF3F0]"
                  >
                    취소
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-[#DDE4DF] space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold text-[#526058]">
                실시간 참여자 현황 ({sortedParticipants.length}명)
              </div>
              {currentPopupUrl && (
                <a
                  href={currentPopupUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    saveMeetingTicket({
                      roomId: room.roomId,
                      username: session.username,
                      name: session.name,
                      role: session.role,
                    })
                  }
                  className="text-xs font-medium text-[#1E5C45] hover:underline inline-flex items-center gap-1"
                >
                  새 탭으로 직접 열기
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              )}
            </div>

            {sortedParticipants.length === 0 ? (
              <div className="p-5 bg-[#F8FAF8] border border-[#DDE4DF] rounded-lg text-center text-sm text-[#526058]">
                아직 회의실에 입장한 참여자가 없습니다. 위 버튼으로 새 창 회의실에 입장해 주세요.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {sortedParticipants.map((p) => (
                  <div
                    key={p.peerId}
                    className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg border text-sm ${
                      p.handRaised
                        ? 'bg-amber-50 border-amber-200'
                        : 'bg-[#F8FAF8] border-[#DDE4DF]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[#16211B] truncate flex items-center gap-1.5">
                        <span className="truncate">{p.name}</span>
                        {p.username.toLowerCase() === room.hostUsername.toLowerCase() && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#E6F0EC] text-[#1E5C45] shrink-0">
                            호스트
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#526058]">{getRoleLabel(p.role)}</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 text-[#526058]">
                      {p.handRaised && (
                        <Hand className="w-4 h-4 text-amber-600" aria-label="손들기 중" />
                      )}
                      {p.screenEnabled && (
                        <MonitorUp className="w-4 h-4 text-[#1E5C45]" aria-label="화면공유 중" />
                      )}
                      {p.videoEnabled ? (
                        <Video className="w-4 h-4 text-[#1E5C45]" aria-label="카메라 켜짐" />
                      ) : (
                        <VideoOff className="w-4 h-4 text-gray-400" aria-label="카메라 꺼짐" />
                      )}
                      {p.audioEnabled ? (
                        <Mic className="w-4 h-4 text-[#1E5C45]" aria-label="마이크 켜짐" />
                      ) : (
                        <MicOff className="w-4 h-4 text-red-500" aria-label="음소거" />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : isHost ? (
        <form
          onSubmit={handleStartMeeting}
          className="bg-white border border-[#DDE4DF] rounded-xl p-6 space-y-5"
        >
          <div className="space-y-1">
            <h3 className="text-base font-bold text-[#16211B]">새 회의 시작</h3>
            <p className="text-sm text-[#526058]">
              회의 제목을 입력하고 시작 버튼을 누르면 회의실이 새 팝업 창으로 열리며, 모든 직원의 회의 메뉴에서 입장이 활성화됩니다.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
            <div className="flex-1">
              <label
                htmlFor="meeting-title-input"
                className="block text-xs font-medium text-[#526058] mb-1.5"
              >
                회의 제목
              </label>
              <input
                id="meeting-title-input"
                type="text"
                maxLength={80}
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                placeholder="예: 리브 동물센터 정기 회의"
                className="w-full px-3.5 py-2.5 bg-white border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
              />
            </div>

            <button
              type="submit"
              disabled={starting}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-[#1E5C45] text-white text-sm font-semibold rounded-lg hover:bg-[#164634] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              <Video className="w-4 h-4" aria-hidden="true" />
              {starting ? '회의 시작 중...' : '회의 시작'}
            </button>
          </div>
        </form>
      ) : (
        <div className="bg-white border border-[#DDE4DF] rounded-xl p-8 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-full bg-[#EFF3F0] flex items-center justify-center text-[#526058]">
            <VideoOff className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-base font-bold text-[#16211B]">현재 진행 중인 회의가 없습니다</h3>
            <p className="text-sm text-[#526058] leading-relaxed">
              최고 관리자가 회의를 시작하면 이 화면이 실시간으로 활성화되어 새 팝업 창으로 바로 입장할 수 있습니다.
            </p>
          </div>
          <button
            type="button"
            disabled
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#EFF3F0] text-[#526058] text-sm font-semibold rounded-lg cursor-not-allowed"
          >
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
            회의 시작 대기 중
          </button>
        </div>
      )}

      <div className="bg-white border border-[#DDE4DF] rounded-xl p-5">
        <div className="text-sm font-bold text-[#16211B] mb-3">회의실 지원 기능</div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs text-[#526058]">
          <div className="flex items-center gap-2 p-2.5 bg-[#F8FAF8] rounded-lg border border-[#DDE4DF]">
            <MonitorUp className="w-4 h-4 text-[#1E5C45] shrink-0" aria-hidden="true" />
            <span className="font-medium text-[#16211B]">화면공유</span>
          </div>
          <div className="flex items-center gap-2 p-2.5 bg-[#F8FAF8] rounded-lg border border-[#DDE4DF]">
            <Video className="w-4 h-4 text-[#1E5C45] shrink-0" aria-hidden="true" />
            <span className="font-medium text-[#16211B]">화상켜기</span>
          </div>
          <div className="flex items-center gap-2 p-2.5 bg-[#F8FAF8] rounded-lg border border-[#DDE4DF]">
            <Mic className="w-4 h-4 text-[#1E5C45] shrink-0" aria-hidden="true" />
            <span className="font-medium text-[#16211B]">오디오회의</span>
          </div>
          <div className="flex items-center gap-2 p-2.5 bg-[#F8FAF8] rounded-lg border border-[#DDE4DF]">
            <MicOff className="w-4 h-4 text-[#1E5C45] shrink-0" aria-hidden="true" />
            <span className="font-medium text-[#16211B]">음소거</span>
          </div>
          <div className="flex items-center gap-2 p-2.5 bg-[#F8FAF8] rounded-lg border border-[#DDE4DF]">
            <Hand className="w-4 h-4 text-[#1E5C45] shrink-0" aria-hidden="true" />
            <span className="font-medium text-[#16211B]">손들기</span>
          </div>
        </div>
      </div>
    </div>
  );
};
