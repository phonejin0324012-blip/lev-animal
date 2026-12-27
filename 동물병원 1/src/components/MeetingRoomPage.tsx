import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Hand,
  LogOut,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  RefreshCw,
  ShieldCheck,
  Users,
  Video,
  VideoOff,
  Volume2,
  X,
} from 'lucide-react';
import { useMeetingMesh } from '../hooks/useMeetingMesh';
import {
  endMeetingRoom,
  subscribeMeetingRoom,
  subscribeMyStaffLock,
} from '../services/firestoreService';
import type {
  MeetingParticipantRecord,
  MeetingRoomRecord,
  MeetingSessionTicket,
  StaffLockRecord,
} from '../types/center';
import {
  canControlMeeting,
  formatMeetingDuration,
  getRaisedHandQueue,
  loadMeetingTicket,
  parseMeetingQuery,
  sortMeetingParticipants,
} from '../utils/meeting';
import { getRoleLabel } from '../utils/validators';
import { ErrorLockOverlay } from './ErrorLockOverlay';

interface StreamVideoProps {
  stream: MediaStream | null;
  muted?: boolean;
  mirror?: boolean;
  contain?: boolean;
  className?: string;
}

const StreamVideo: React.FC<StreamVideoProps> = ({
  stream,
  muted = false,
  mirror = false,
  contain = false,
  className = '',
}) => {
  const ref = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    if (stream) {
      void el.play().catch(() => undefined);
    }
  }, [stream]);

  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted={muted}
      className={`${contain ? 'object-contain bg-black' : 'object-cover'} ${
        mirror ? 'scale-x-[-1]' : ''
      } ${className}`}
    />
  );
};

interface RemoteAudioSinkProps {
  stream: MediaStream | null;
  onAutoplayBlocked: () => void;
  unlockSignal: number;
}

const RemoteAudioSink: React.FC<RemoteAudioSinkProps> = ({
  stream,
  onAutoplayBlocked,
  unlockSignal,
}) => {
  const ref = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    if (stream) {
      void el.play().catch(() => {
        onAutoplayBlocked();
      });
    }
  }, [stream, unlockSignal, onAutoplayBlocked]);

  return <audio ref={ref} autoPlay playsInline className="hidden" />;
};

interface MeetingRoomPageProps {
  onExit: () => void;
}

export const MeetingRoomPage: React.FC<MeetingRoomPageProps> = ({ onExit }) => {
  const [ticket] = useState<MeetingSessionTicket | null>(() => {
    return parseMeetingQuery(window.location.search) || loadMeetingTicket();
  });
  const [room, setRoom] = useState<MeetingRoomRecord | null>(null);
  const [roomLoading, setRoomLoading] = useState(true);
  const [myLock, setMyLock] = useState<StaffLockRecord | null>(null);
  const [showParticipants, setShowParticipants] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true,
  );
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [unlockSignal, setUnlockSignal] = useState(0);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const isHost = ticket ? canControlMeeting(ticket.role) : false;

  useEffect(() => {
    const unsub = subscribeMeetingRoom((nextRoom) => {
      setRoom(nextRoom);
      setRoomLoading(false);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!ticket || isHost) return;
    const unsub = subscribeMyStaffLock(ticket.username, (lock) => {
      setMyLock(lock);
    });
    return () => unsub();
  }, [ticket, isHost]);

  const isMeetingLive =
    Boolean(ticket) &&
    Boolean(room) &&
    room?.status === 'active' &&
    room?.roomId === ticket?.roomId &&
    !myLock?.locked;

  useEffect(() => {
    if (!isMeetingLive) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [isMeetingLive]);

  const mesh = useMeetingMesh({
    active: isMeetingLive,
    ticket: isMeetingLive ? ticket : null,
  });

  const sortedParticipants = useMemo<MeetingParticipantRecord[]>(() => {
    const base = sortMeetingParticipants(mesh.participants, room?.hostUsername || 'dkswlsdn');
    if (!ticket) return base;
    if (base.some((p) => p.peerId === mesh.myPeerId)) return base;
    return [
      {
        peerId: mesh.myPeerId,
        roomId: ticket.roomId,
        username: ticket.username,
        name: ticket.name,
        role: ticket.role,
        audioEnabled: mesh.audioEnabled,
        videoEnabled: mesh.videoEnabled,
        screenEnabled: mesh.screenEnabled,
        handRaised: mesh.handRaised,
        handRaisedAtMs: mesh.handRaised ? nowMs : 0,
        joinedAtMs: nowMs,
        updatedAtMs: nowMs,
      },
      ...base,
    ];
  }, [
    mesh.participants,
    mesh.myPeerId,
    mesh.audioEnabled,
    mesh.videoEnabled,
    mesh.screenEnabled,
    mesh.handRaised,
    room?.hostUsername,
    ticket,
    nowMs,
  ]);

  const raisedHands = useMemo(
    () => getRaisedHandQueue(sortedParticipants),
    [sortedParticipants],
  );

  const activeScreenSharer = useMemo(() => {
    if (mesh.screenEnabled && mesh.localScreenStream) {
      return {
        peerId: mesh.myPeerId,
        name: ticket?.name || '나',
        stream: mesh.localScreenStream,
        isLocal: true,
      };
    }
    for (const p of sortedParticipants) {
      if (p.peerId === mesh.myPeerId) continue;
      const remote = mesh.remoteMediaMap[p.peerId];
      if (p.screenEnabled && remote?.screenStream) {
        return {
          peerId: p.peerId,
          name: p.name,
          stream: remote.screenStream,
          isLocal: false,
        };
      }
    }
    return null;
  }, [
    mesh.screenEnabled,
    mesh.localScreenStream,
    mesh.myPeerId,
    mesh.remoteMediaMap,
    sortedParticipants,
    ticket?.name,
  ]);

  const handleCloseWindow = () => {
    try {
      if (window.opener && !window.opener.closed) {
        window.close();
        return;
      }
    } catch {
      // ignore close errors
    }
    onExit();
  };

  const handleEndMeetingAll = async () => {
    if (!room || !isHost) return;
    try {
      await endMeetingRoom(room);
      setConfirmEnd(false);
    } catch {
      // ignore
    }
  };

  if (myLock?.locked) {
    return <ErrorLockOverlay lock={myLock} />;
  }

  if (!ticket) {
    return (
      <div className="min-h-screen bg-[#101814] text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#16221C] border border-[#263830] rounded-2xl p-7 text-center space-y-4">
          <h1 className="text-xl font-bold">회의 입장 정보가 없습니다</h1>
          <p className="text-sm text-[#B7C7BE] leading-relaxed">
            리브 동물센터 업무시스템의 &lsquo;회의&rsquo; 메뉴에서 입장 버튼을 눌러 접속해 주세요.
          </p>
          <button
            type="button"
            onClick={handleCloseWindow}
            className="px-5 py-2.5 bg-[#1E5C45] text-white text-sm font-semibold rounded-lg hover:bg-[#164634]"
          >
            돌아가기
          </button>
        </div>
      </div>
    );
  }

  if (roomLoading) {
    return (
      <div className="min-h-screen bg-[#101814] text-white flex items-center justify-center p-6">
        <div className="text-sm text-[#B7C7BE]">회의실 연결 정보를 확인하는 중...</div>
      </div>
    );
  }

  if (!room || room.status !== 'active' || room.roomId !== ticket.roomId) {
    return (
      <div className="min-h-screen bg-[#101814] text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#16221C] border border-[#263830] rounded-2xl p-7 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-full bg-[#263830] flex items-center justify-center text-[#B7C7BE]">
            <VideoOff className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-bold">
            {room?.status === 'ended'
              ? '회의가 종료되었습니다'
              : '최고 관리자가 아직 회의를 시작하지 않았습니다'}
          </h1>
          <p className="text-sm text-[#B7C7BE] leading-relaxed">
            {room?.status === 'ended'
              ? '참여해 주셔서 감사합니다. 창을 닫거나 업무시스템으로 돌아갈 수 있습니다.'
              : '최고 관리자가 회의를 시작하면 업무시스템의 회의 메뉴에서 입장할 수 있습니다.'}
          </p>
          <button
            type="button"
            onClick={handleCloseWindow}
            className="px-5 py-2.5 bg-[#1E5C45] text-white text-sm font-semibold rounded-lg hover:bg-[#164634]"
          >
            창 닫기 / 돌아가기
          </button>
        </div>
      </div>
    );
  }

  const gridClass =
    sortedParticipants.length <= 1
      ? 'grid-cols-1 max-w-3xl mx-auto'
      : sortedParticipants.length === 2
        ? 'grid-cols-1 md:grid-cols-2'
        : sortedParticipants.length <= 4
          ? 'grid-cols-1 sm:grid-cols-2'
          : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';

  return (
    <div className="h-screen w-screen bg-[#101814] text-white flex flex-col overflow-hidden">
      {/* Remote Audio Sinks (always active even when cameras are off or screen sharing) */}
      {Object.values(mesh.remoteMediaMap).map((rm) => (
        <RemoteAudioSink
          key={rm.peerId}
          stream={rm.audioStream}
          unlockSignal={unlockSignal}
          onAutoplayBlocked={() => setAutoplayBlocked(true)}
        />
      ))}

      {/* Top Chrome */}
      <header className="h-14 px-4 sm:px-5 bg-[#16221C] border-b border-[#263830] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-red-600/20 border border-red-500/40 text-red-300 text-[11px] font-bold shrink-0">
            LIVE
          </span>
          <h1 className="text-sm sm:text-base font-bold truncate">{room.title}</h1>
          <span className="hidden sm:inline text-xs font-mono text-[#B7C7BE] tabular-nums shrink-0">
            {formatMeetingDuration(room.startedAtMs, nowMs)}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium ${
              mesh.overallHealth === 'reconnecting'
                ? 'bg-amber-500/20 text-amber-200 border border-amber-400/30'
                : 'bg-[#1E5C45]/35 text-emerald-200 border border-[#1E5C45]/60'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            {mesh.overallHealth === 'reconnecting'
              ? '재연결 중'
              : mesh.overallHealth === 'stable'
                ? '실시간 연결 안정'
                : '대기 중'}
          </span>

          <button
            type="button"
            onClick={() => void mesh.reconnectAll()}
            title="연결 다시 안정화"
            aria-label="연결 재시도"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#203028] hover:bg-[#2A3F34] text-xs font-medium text-[#DDE7E1] border border-[#2F453A]"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden md:inline">재연결</span>
          </button>

          <button
            type="button"
            onClick={() => setShowParticipants((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              showParticipants
                ? 'bg-[#1E5C45] border-[#2A7A5C] text-white'
                : 'bg-[#203028] border-[#2F453A] text-[#DDE7E1] hover:bg-[#2A3F34]'
            }`}
          >
            <Users className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="tabular-nums">{sortedParticipants.length}</span>
          </button>
        </div>
      </header>

      {/* Banners (Notice / Autoplay / Raised Hands) */}
      {(autoplayBlocked || mesh.mediaNotice || raisedHands.length > 0) && (
        <div className="px-4 py-2 bg-[#141F1A] border-b border-[#263830] flex flex-wrap items-center justify-between gap-2 shrink-0 text-xs">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            {raisedHands.length > 0 && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200 font-medium">
                <Hand className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  손들기: {raisedHands.map((p) => p.name).join(', ')}
                </span>
              </div>
            )}
            {mesh.mediaNotice && (
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-[#203028] border border-[#2F453A] text-[#DDE7E1]">
                <span>{mesh.mediaNotice}</span>
                <button
                  type="button"
                  aria-label="안내 닫기"
                  onClick={mesh.clearNotice}
                  className="text-[#9AB0A4] hover:text-white"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>

          {autoplayBlocked && (
            <button
              type="button"
              onClick={() => {
                setAutoplayBlocked(false);
                setUnlockSignal((n) => n + 1);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#1E5C45] hover:bg-[#164634] text-white font-semibold rounded"
            >
              <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
              오디오 소리 켜기
            </button>
          )}
        </div>
      )}

      {/* Main Stage + Optional Participants Drawer */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <main className="flex-1 min-w-0 p-3 sm:p-4 flex flex-col gap-3 overflow-y-auto">
          {activeScreenSharer ? (
            <div className="flex-1 flex flex-col lg:flex-row gap-3 min-h-0">
              <div className="flex-1 relative bg-black rounded-xl border border-[#263830] overflow-hidden min-h-[260px]">
                <StreamVideo
                  stream={activeScreenSharer.stream}
                  muted={activeScreenSharer.isLocal}
                  contain={true}
                  className="w-full h-full"
                />
                <div className="absolute top-3 left-3 px-2.5 py-1 rounded bg-black/70 text-white text-xs font-medium inline-flex items-center gap-1.5">
                  <MonitorUp className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                  {activeScreenSharer.name} 화면공유 중
                </div>
              </div>

              <div className="flex lg:flex-col gap-2 overflow-x-auto lg:overflow-y-auto lg:w-56 shrink-0">
                {sortedParticipants.map((p) => {
                  const isMe = p.peerId === mesh.myPeerId;
                  const camStream = isMe
                    ? mesh.localCameraStream
                    : mesh.remoteMediaMap[p.peerId]?.cameraStream ?? null;
                  const speaking = mesh.speakingPeerIds.has(p.peerId);
                  return (
                    <div
                      key={p.peerId}
                      className={`relative w-44 lg:w-full aspect-video rounded-lg overflow-hidden bg-[#16221C] border-2 shrink-0 ${
                        p.handRaised
                          ? 'border-amber-400'
                          : speaking
                            ? 'border-emerald-400'
                            : 'border-[#263830]'
                      }`}
                    >
                      {p.videoEnabled && camStream ? (
                        <StreamVideo
                          stream={camStream}
                          muted={true}
                          mirror={isMe}
                          className="w-full h-full"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <div className="w-10 h-10 rounded-full bg-[#1E5C45]/50 border border-[#2A7A5C] flex items-center justify-center text-sm font-bold">
                            {p.name.slice(0, 2)}
                          </div>
                        </div>
                      )}
                      <div className="absolute bottom-1.5 left-1.5 right-1.5 flex items-center justify-between gap-1 text-[11px] bg-black/60 px-2 py-0.5 rounded">
                        <span className="truncate font-medium">
                          {p.name}
                          {isMe ? ' (나)' : ''}
                        </span>
                        <span className="flex items-center gap-1 shrink-0">
                          {p.handRaised && <Hand className="w-3 h-3 text-amber-400" />}
                          {!p.audioEnabled && <MicOff className="w-3 h-3 text-red-400" />}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className={`grid ${gridClass} gap-3 flex-1 content-center`}>
              {sortedParticipants.map((p) => {
                const isMe = p.peerId === mesh.myPeerId;
                const remote = isMe ? null : mesh.remoteMediaMap[p.peerId];
                const camStream = isMe ? mesh.localCameraStream : remote?.cameraStream ?? null;
                const speaking = mesh.speakingPeerIds.has(p.peerId);
                const isHostUser = p.username.toLowerCase() === room.hostUsername.toLowerCase();

                return (
                  <div
                    key={p.peerId}
                    className={`relative aspect-video rounded-xl overflow-hidden bg-[#16221C] border-2 transition-colors ${
                      p.handRaised
                        ? 'border-amber-400'
                        : speaking
                          ? 'border-emerald-400'
                          : 'border-[#263830]'
                    }`}
                  >
                    {p.videoEnabled && camStream ? (
                      <StreamVideo
                        stream={camStream}
                        muted={true}
                        mirror={isMe}
                        className="w-full h-full"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-[#16221C]">
                        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#1E5C45]/45 border border-[#2A7A5C] flex items-center justify-center text-xl sm:text-2xl font-bold text-white">
                          {p.name.slice(0, 2)}
                        </div>
                        <div className="text-xs text-[#9AB0A4]">
                          {p.audioEnabled ? '오디오 참여 중' : '음소거됨'}
                        </div>
                      </div>
                    )}

                    {/* Top badges */}
                    <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {isHostUser && (
                          <span className="px-2 py-0.5 rounded bg-[#1E5C45]/90 text-[10px] font-bold">
                            최고 관리자
                          </span>
                        )}
                        {p.handRaised && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500 text-[#16211B] text-[10px] font-bold">
                            <Hand className="w-3 h-3" aria-hidden="true" />
                            손들기
                          </span>
                        )}
                      </div>
                      {!isMe && remote && remote.connectionState !== 'connected' && (
                        <span className="px-2 py-0.5 rounded bg-black/65 text-[10px] text-amber-200">
                          {remote.connectionState === 'reconnecting'
                            ? '재연결 중'
                            : remote.connectionState === 'failed'
                              ? '연결 지연'
                              : '연결 중'}
                        </span>
                      )}
                    </div>

                    {/* Bottom Nameplate */}
                    <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
                      <div className="px-2.5 py-1 rounded-md bg-black/65 backdrop-blur-xs text-xs font-medium inline-flex items-center gap-1.5 max-w-[80%]">
                        <span className="truncate">
                          {p.name}
                          {isMe ? ' (나)' : ''}
                        </span>
                        <span className="text-[10px] text-[#B7C7BE] shrink-0">
                          {getRoleLabel(p.role)}
                        </span>
                      </div>

                      <div
                        className={`w-7 h-7 rounded-full flex items-center justify-center ${
                          p.audioEnabled ? 'bg-black/65 text-emerald-300' : 'bg-red-600/85 text-white'
                        }`}
                      >
                        {p.audioEnabled ? (
                          <Mic className="w-3.5 h-3.5" aria-label="마이크 켜짐" />
                        ) : (
                          <MicOff className="w-3.5 h-3.5" aria-label="음소거" />
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </main>

        {/* Mobile Backdrop for Participants Drawer */}
        {showParticipants && (
          <div
            aria-hidden="true"
            onClick={() => setShowParticipants(false)}
            className="fixed inset-0 top-14 bottom-20 bg-black/45 z-30 md:hidden"
          />
        )}

        {/* Side Participants Drawer */}
        {showParticipants && (
          <aside className="w-72 bg-[#16221C] border-l border-[#263830] flex flex-col shrink-0 max-md:fixed max-md:right-0 max-md:top-14 max-md:bottom-20 max-md:w-full max-md:max-w-[320px] max-md:shadow-2xl max-md:z-40">
            <div className="px-4 py-3 border-b border-[#263830] flex items-center justify-between">
              <div className="text-sm font-bold">참여자 ({sortedParticipants.length})</div>
              <button
                type="button"
                aria-label="참여자 목록 닫기"
                onClick={() => setShowParticipants(false)}
                className="p-1 text-[#9AB0A4] hover:text-white rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {sortedParticipants.map((p) => {
                const isMe = p.peerId === mesh.myPeerId;
                const speaking = mesh.speakingPeerIds.has(p.peerId);
                return (
                  <div
                    key={p.peerId}
                    className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 ${
                      p.handRaised
                        ? 'bg-amber-500/15 border-amber-400/40'
                        : 'bg-[#1D2B24] border-[#263830]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold flex items-center gap-1.5">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            speaking ? 'bg-emerald-400' : 'bg-[#526058]'
                          }`}
                        />
                        <span className="truncate">
                          {p.name}
                          {isMe ? ' (나)' : ''}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#9AB0A4] pl-3.5">
                        {getRoleLabel(p.role)}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {p.handRaised && isHost && (
                        <button
                          type="button"
                          onClick={() => void mesh.lowerParticipantHand(p.peerId)}
                          className="px-1.5 py-0.5 text-[10px] font-semibold bg-amber-500 text-[#16211B] rounded hover:bg-amber-400"
                        >
                          손 내림
                        </button>
                      )}
                      {p.handRaised && !isHost && (
                        <Hand className="w-3.5 h-3.5 text-amber-400" aria-label="손들기 중" />
                      )}
                      {p.screenEnabled && (
                        <MonitorUp className="w-3.5 h-3.5 text-emerald-400" aria-label="화면공유 중" />
                      )}
                      {p.videoEnabled ? (
                        <Video className="w-3.5 h-3.5 text-emerald-400" aria-label="카메라 켜짐" />
                      ) : (
                        <VideoOff className="w-3.5 h-3.5 text-[#70857A]" aria-label="카메라 꺼짐" />
                      )}
                      {p.audioEnabled ? (
                        <Mic className="w-3.5 h-3.5 text-emerald-400" aria-label="마이크 켜짐" />
                      ) : (
                        <MicOff className="w-3.5 h-3.5 text-red-400" aria-label="음소거" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>
        )}
      </div>

      {/* Bottom Meeting Controls */}
      <footer className="h-20 px-2 sm:px-6 bg-[#16221C] border-t border-[#263830] flex items-center justify-between gap-1.5 sm:gap-2 shrink-0">
        <div className="hidden md:flex items-center gap-2 text-xs text-[#9AB0A4] min-w-0">
          <span className="truncate font-medium text-[#DDE7E1]">{ticket.name}</span>
          <span>·</span>
          <span>{getRoleLabel(ticket.role)}</span>
        </div>

        <div className="flex items-center justify-center gap-1.5 sm:gap-2.5 flex-1 md:flex-none min-w-0">
          <button
            type="button"
            onClick={() => void mesh.toggleAudio()}
            className={`inline-flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 min-w-[52px] sm:min-w-0 px-2 sm:px-4 py-2 rounded-xl text-[10px] sm:text-xs font-semibold border transition-colors whitespace-nowrap ${
              mesh.audioEnabled
                ? 'bg-[#203028] border-[#2F453A] text-white hover:bg-[#2A3F34]'
                : 'bg-red-600 border-red-500 text-white hover:bg-red-700'
            }`}
          >
            {mesh.audioEnabled ? (
              <Mic className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <MicOff className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span className="sm:hidden">{mesh.audioEnabled ? '음소거' : '마이크'}</span>
            <span className="hidden sm:inline">{mesh.audioEnabled ? '음소거' : '마이크 켜기'}</span>
          </button>

          <button
            type="button"
            onClick={() => void mesh.toggleVideo()}
            className={`inline-flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 min-w-[52px] sm:min-w-0 px-2 sm:px-4 py-2 rounded-xl text-[10px] sm:text-xs font-semibold border transition-colors whitespace-nowrap ${
              mesh.videoEnabled
                ? 'bg-[#1E5C45] border-[#2A7A5C] text-white hover:bg-[#164634]'
                : 'bg-[#203028] border-[#2F453A] text-[#DDE7E1] hover:bg-[#2A3F34]'
            }`}
          >
            {mesh.videoEnabled ? (
              <Video className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <VideoOff className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span className="sm:hidden">화상</span>
            <span className="hidden sm:inline">{mesh.videoEnabled ? '화상 끄기' : '화상 켜기'}</span>
          </button>

          <button
            type="button"
            onClick={() => void mesh.toggleScreenShare()}
            className={`inline-flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 min-w-[52px] sm:min-w-0 px-2 sm:px-4 py-2 rounded-xl text-[10px] sm:text-xs font-semibold border transition-colors whitespace-nowrap ${
              mesh.screenEnabled
                ? 'bg-[#1E5C45] border-[#2A7A5C] text-white hover:bg-[#164634]'
                : 'bg-[#203028] border-[#2F453A] text-[#DDE7E1] hover:bg-[#2A3F34]'
            }`}
          >
            <MonitorUp className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">{mesh.screenEnabled ? '중지' : '공유'}</span>
            <span className="hidden sm:inline">{mesh.screenEnabled ? '공유 중지' : '화면공유'}</span>
          </button>

          <button
            type="button"
            onClick={() => void mesh.toggleHandRaise()}
            className={`inline-flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 min-w-[52px] sm:min-w-0 px-2 sm:px-4 py-2 rounded-xl text-[10px] sm:text-xs font-semibold border transition-colors whitespace-nowrap ${
              mesh.handRaised
                ? 'bg-amber-500 border-amber-400 text-[#16211B] hover:bg-amber-400'
                : 'bg-[#203028] border-[#2F453A] text-[#DDE7E1] hover:bg-[#2A3F34]'
            }`}
          >
            <Hand className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">{mesh.handRaised ? '내리기' : '손들기'}</span>
            <span className="hidden sm:inline">{mesh.handRaised ? '손 내리기' : '손들기'}</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {isHost && !confirmEnd && (
            <button
              type="button"
              onClick={() => setConfirmEnd(true)}
              aria-label="회의 종료"
              className="inline-flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 min-w-[46px] sm:min-w-0 px-2 sm:px-3.5 py-2 rounded-xl bg-red-600/90 hover:bg-red-700 text-white text-[10px] sm:text-xs font-semibold whitespace-nowrap"
            >
              <PhoneOff className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">종료</span>
              <span className="hidden sm:inline">회의 종료</span>
            </button>
          )}
          {isHost && confirmEnd && (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => void handleEndMeetingAll()}
                className="px-2.5 sm:px-3 py-2 bg-red-600 text-white text-[10px] sm:text-xs font-semibold rounded-lg whitespace-nowrap"
              >
                종료 확인
              </button>
              <button
                type="button"
                onClick={() => setConfirmEnd(false)}
                className="px-2 sm:px-2.5 py-2 bg-[#203028] text-[#DDE7E1] text-[10px] sm:text-xs rounded-lg whitespace-nowrap"
              >
                취소
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={handleCloseWindow}
            aria-label="회의실 나가기"
            className="inline-flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 min-w-[46px] sm:min-w-0 px-2 sm:px-3.5 py-2 rounded-xl bg-[#203028] border border-[#2F453A] hover:bg-[#2A3F34] text-[#DDE7E1] text-[10px] sm:text-xs font-semibold whitespace-nowrap"
          >
            <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">나가기</span>
            <span className="hidden sm:inline">나가기</span>
          </button>
        </div>
      </footer>
    </div>
  );
};
