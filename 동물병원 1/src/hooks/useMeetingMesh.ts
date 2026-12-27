import { useCallback, useEffect, useRef, useState } from 'react';
import {
  deleteMeetingSignal,
  removeMeetingParticipant,
  sendMeetingSignal,
  subscribeIncomingSignals,
  subscribeMeetingParticipants,
  updateMeetingParticipantState,
  upsertMeetingParticipant,
} from '../services/firestoreService';
import type {
  MeetingParticipantRecord,
  MeetingSessionTicket,
  MeetingSignalRecord,
} from '../types/center';
import { shouldBePolitePeer } from '../utils/meeting';
import { generateSafeId } from '../utils/validators';

export type PeerConnectionHealth = 'connecting' | 'connected' | 'reconnecting' | 'failed';

export interface RemotePeerMedia {
  peerId: string;
  cameraStream: MediaStream | null;
  screenStream: MediaStream | null;
  audioStream: MediaStream | null;
  connectionState: PeerConnectionHealth;
}

interface PeerContext {
  pc: RTCPeerConnection;
  makingOffer: boolean;
  ignoreOffer: boolean;
  isSettingRemoteAnswerPending: boolean;
  pendingIce: RTCIceCandidateInit[];
  audioSender: RTCRtpSender | null;
  cameraSender: RTCRtpSender | null;
  screenSender: RTCRtpSender | null;
  screenAudioSender: RTCRtpSender | null;
  remoteCameraTrackId: string | null;
  remoteScreenTrackId: string | null;
  reconnectTimer: number | null;
  iceRestartAttempts: number;
}

interface SdpSignalPayload {
  sdp: RTCSessionDescriptionInit;
  cameraTrackId: string | null;
  screenTrackId: string | null;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun3.l.google.com:19302' },
    { urls: 'stun:stun4.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ],
  iceCandidatePoolSize: 6,
};

function makeSafePeerId(username: string): string {
  const cleanUser = username.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'user';
  return generateSafeId(`p_${cleanUser}`);
}

export function useMeetingMesh(options: {
  active: boolean;
  ticket: MeetingSessionTicket | null;
}) {
  const { active, ticket } = options;

  const [myPeerId] = useState<string>(() => makeSafePeerId(ticket?.username || 'guest'));
  const [participants, setParticipants] = useState<MeetingParticipantRecord[]>([]);
  const [remoteMediaMap, setRemoteMediaMap] = useState<Record<string, RemotePeerMedia>>({});
  const [localCameraStream, setLocalCameraStream] = useState<MediaStream | null>(null);
  const [localScreenStream, setLocalScreenStream] = useState<MediaStream | null>(null);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [videoEnabled, setVideoEnabled] = useState(false);
  const [screenEnabled, setScreenEnabled] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [speakingPeerIds, setSpeakingPeerIds] = useState<Set<string>>(() => new Set());
  const [mediaNotice, setMediaNotice] = useState<string>('');
  const [overallHealth, setOverallHealth] = useState<'stable' | 'reconnecting' | 'idle'>('idle');
  const [joined, setJoined] = useState(false);

  const peersRef = useRef<Map<string, PeerContext>>(new Map());
  const audioTrackRef = useRef<MediaStreamTrack | null>(null);
  const cameraTrackRef = useRef<MediaStreamTrack | null>(null);
  const screenTrackRef = useRef<MediaStreamTrack | null>(null);
  const screenAudioTrackRef = useRef<MediaStreamTrack | null>(null);
  const audioEnabledRef = useRef(false);
  const videoEnabledRef = useRef(false);
  const screenEnabledRef = useRef(false);
  const handRaisedRef = useRef(false);
  const ticketRef = useRef<MeetingSessionTicket | null>(ticket);
  const audioAnalysersRef = useRef<
    Map<string, { analyser: AnalyserNode; source: MediaStreamAudioSourceNode; data: Uint8Array<ArrayBuffer> }>
  >(new Map());
  const audioCtxRef = useRef<AudioContext | null>(null);

  ticketRef.current = ticket;
  audioEnabledRef.current = audioEnabled;
  videoEnabledRef.current = videoEnabled;
  screenEnabledRef.current = screenEnabled;
  handRaisedRef.current = handRaised;

  const ensureAudioContext = useCallback(() => {
    if (typeof window === 'undefined') return null;
    if (!audioCtxRef.current) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      audioCtxRef.current = new Ctx();
    }
    if (audioCtxRef.current.state === 'suspended') {
      void audioCtxRef.current.resume().catch(() => undefined);
    }
    return audioCtxRef.current;
  }, []);

  const registerAudioMonitor = useCallback(
    (peerKey: string, stream: MediaStream | null) => {
      const existing = audioAnalysersRef.current.get(peerKey);
      if (existing) {
        try {
          existing.source.disconnect();
          existing.analyser.disconnect();
        } catch {
          // ignore
        }
        audioAnalysersRef.current.delete(peerKey);
      }
      if (!stream || stream.getAudioTracks().length === 0) return;
      const ctx = ensureAudioContext();
      if (!ctx) return;
      try {
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.7;
        source.connect(analyser);
        const data = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
        audioAnalysersRef.current.set(peerKey, { analyser, source, data });
      } catch {
        // ignore Web Audio errors on restricted devices
      }
    },
    [ensureAudioContext],
  );

  // Lightweight local speaking-level detector (client-only, zero Firestore writes)
  useEffect(() => {
    if (!active) return;
    const interval = window.setInterval(() => {
      const nextSpeaking = new Set<string>();
      audioAnalysersRef.current.forEach(({ analyser, data }, key) => {
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / (data.length || 1);
        if (avg > 18) {
          if (key === myPeerId && !audioEnabledRef.current) return;
          nextSpeaking.add(key);
        }
      });
      setSpeakingPeerIds((prev) => {
        if (prev.size === nextSpeaking.size) {
          let same = true;
          prev.forEach((v) => {
            if (!nextSpeaking.has(v)) same = false;
          });
          if (same) return prev;
        }
        return nextSpeaking;
      });
    }, 180);
    return () => window.clearInterval(interval);
  }, [active, myPeerId]);

  const updateRemoteMedia = useCallback(
    (peerId: string, updater: (prev: RemotePeerMedia) => RemotePeerMedia) => {
      setRemoteMediaMap((prev) => {
        const base: RemotePeerMedia = prev[peerId] ?? {
          peerId,
          cameraStream: null,
          screenStream: null,
          audioStream: null,
          connectionState: 'connecting',
        };
        return { ...prev, [peerId]: updater(base) };
      });
    },
    [],
  );

  const sendSdpOffer = useCallback(
    async (remotePeerId: string, ctx: PeerContext, iceRestart = false) => {
      const currentTicket = ticketRef.current;
      if (!currentTicket) return;
      try {
        ctx.makingOffer = true;
        const offer = await ctx.pc.createOffer({ iceRestart });
        await ctx.pc.setLocalDescription(offer);
        const payload: SdpSignalPayload = {
          sdp: ctx.pc.localDescription!,
          cameraTrackId: cameraTrackRef.current?.id ?? null,
          screenTrackId: screenTrackRef.current?.id ?? null,
        };
        await sendMeetingSignal({
          roomId: currentTicket.roomId,
          fromPeerId: myPeerId,
          toPeerId: remotePeerId,
          type: 'offer',
          payload: JSON.stringify(payload),
        });
      } catch (err) {
        console.warn('Failed to create/send offer:', remotePeerId, err);
      } finally {
        ctx.makingOffer = false;
      }
    },
    [myPeerId],
  );

  const closePeer = useCallback(
    (remotePeerId: string) => {
      const ctx = peersRef.current.get(remotePeerId);
      if (ctx) {
        if (ctx.reconnectTimer !== null) window.clearTimeout(ctx.reconnectTimer);
        ctx.pc.onicecandidate = null;
        ctx.pc.ontrack = null;
        ctx.pc.onnegotiationneeded = null;
        ctx.pc.oniceconnectionstatechange = null;
        ctx.pc.onconnectionstatechange = null;
        ctx.pc.close();
        peersRef.current.delete(remotePeerId);
      }
      registerAudioMonitor(remotePeerId, null);
      setRemoteMediaMap((prev) => {
        if (!(remotePeerId in prev)) return prev;
        const copy = { ...prev };
        delete copy[remotePeerId];
        return copy;
      });
    },
    [registerAudioMonitor],
  );

  const createPeerConnection = useCallback(
    (remotePeerId: string): PeerContext => {
      const existing = peersRef.current.get(remotePeerId);
      if (existing) return existing;

      const pc = new RTCPeerConnection(RTC_CONFIG);

      // Fixed transceiver slots so toggling camera/mic/screen uses replaceTrack with zero drop
      const audioTransceiver = pc.addTransceiver('audio', { direction: 'sendrecv' });
      const cameraTransceiver = pc.addTransceiver('video', { direction: 'sendrecv' });
      const screenTransceiver = pc.addTransceiver('video', { direction: 'sendrecv' });
      const screenAudioTransceiver = pc.addTransceiver('audio', { direction: 'sendrecv' });

      const ctx: PeerContext = {
        pc,
        makingOffer: false,
        ignoreOffer: false,
        isSettingRemoteAnswerPending: false,
        pendingIce: [],
        audioSender: audioTransceiver.sender,
        cameraSender: cameraTransceiver.sender,
        screenSender: screenTransceiver.sender,
        screenAudioSender: screenAudioTransceiver.sender,
        remoteCameraTrackId: null,
        remoteScreenTrackId: null,
        reconnectTimer: null,
        iceRestartAttempts: 0,
      };
      peersRef.current.set(remotePeerId, ctx);

      if (audioTrackRef.current) {
        void ctx.audioSender?.replaceTrack(audioTrackRef.current).catch(() => undefined);
      }
      if (cameraTrackRef.current) {
        void ctx.cameraSender?.replaceTrack(cameraTrackRef.current).catch(() => undefined);
      }
      if (screenTrackRef.current) {
        void ctx.screenSender?.replaceTrack(screenTrackRef.current).catch(() => undefined);
      }
      if (screenAudioTrackRef.current) {
        void ctx.screenAudioSender?.replaceTrack(screenAudioTrackRef.current).catch(() => undefined);
      }

      pc.onicecandidate = (ev) => {
        if (!ev.candidate || !ticketRef.current) return;
        void sendMeetingSignal({
          roomId: ticketRef.current.roomId,
          fromPeerId: myPeerId,
          toPeerId: remotePeerId,
          type: 'ice',
          payload: JSON.stringify(ev.candidate.toJSON()),
        });
      };

      pc.onnegotiationneeded = () => {
        if (!shouldBePolitePeer(myPeerId, remotePeerId)) {
          void sendSdpOffer(remotePeerId, ctx, false);
        } else {
          // Request impolite peer to renegotiate so glare is prevented
          if (ticketRef.current) {
            void sendMeetingSignal({
              roomId: ticketRef.current.roomId,
              fromPeerId: myPeerId,
              toPeerId: remotePeerId,
              type: 'renegotiate',
              payload: '{}',
            });
          }
        }
      };

      const classifyAndAttachTracks = () => {
        const receivers = pc.getReceivers();
        let audioTrack: MediaStreamTrack | null = null;
        let camTrack: MediaStreamTrack | null = null;
        let scrTrack: MediaStreamTrack | null = null;

        const audioTracks: MediaStreamTrack[] = [];
        for (const r of receivers) {
          if (!r.track || r.track.readyState === 'ended') continue;
          if (r.track.kind === 'audio') {
            audioTracks.push(r.track);
          } else if (r.track.kind === 'video') {
            if (ctx.remoteScreenTrackId && r.track.id === ctx.remoteScreenTrackId) {
              scrTrack = r.track;
            } else if (ctx.remoteCameraTrackId && r.track.id === ctx.remoteCameraTrackId) {
              camTrack = r.track;
            } else if (!camTrack) {
              camTrack = r.track;
            } else {
              scrTrack = r.track;
            }
          }
        }

        const audioStream = audioTracks.length > 0 ? new MediaStream(audioTracks) : null;
        const cameraStream = camTrack ? new MediaStream([camTrack]) : null;
        const screenStream = scrTrack ? new MediaStream([scrTrack]) : null;
        audioTrack = audioTracks[0] ?? null;

        if (audioTrack && audioStream) {
          registerAudioMonitor(remotePeerId, audioStream);
        }

        updateRemoteMedia(remotePeerId, (prev) => ({
          ...prev,
          audioStream,
          cameraStream,
          screenStream,
        }));
      };

      pc.ontrack = (ev) => {
        ev.track.onunmute = () => classifyAndAttachTracks();
        ev.track.onended = () => classifyAndAttachTracks();
        classifyAndAttachTracks();
      };

      const handleStateChange = () => {
        const state = pc.iceConnectionState;
        if (state === 'connected' || state === 'completed') {
          ctx.iceRestartAttempts = 0;
          if (ctx.reconnectTimer !== null) {
            window.clearTimeout(ctx.reconnectTimer);
            ctx.reconnectTimer = null;
          }
          updateRemoteMedia(remotePeerId, (prev) => ({
            ...prev,
            connectionState: 'connected',
          }));
          classifyAndAttachTracks();
        } else if (state === 'disconnected') {
          updateRemoteMedia(remotePeerId, (prev) => ({
            ...prev,
            connectionState: 'reconnecting',
          }));
          if (ctx.reconnectTimer !== null) window.clearTimeout(ctx.reconnectTimer);
          ctx.reconnectTimer = window.setTimeout(() => {
            if (pc.iceConnectionState === 'disconnected' && ctx.iceRestartAttempts < 3) {
              ctx.iceRestartAttempts += 1;
              if (!shouldBePolitePeer(myPeerId, remotePeerId)) {
                void sendSdpOffer(remotePeerId, ctx, true);
              } else if (ticketRef.current) {
                void sendMeetingSignal({
                  roomId: ticketRef.current.roomId,
                  fromPeerId: myPeerId,
                  toPeerId: remotePeerId,
                  type: 'renegotiate',
                  payload: '{"iceRestart":true}',
                });
              }
            }
          }, 1500);
        } else if (state === 'failed') {
          updateRemoteMedia(remotePeerId, (prev) => ({
            ...prev,
            connectionState: 'reconnecting',
          }));
          if (ctx.iceRestartAttempts < 3) {
            ctx.iceRestartAttempts += 1;
            if (!shouldBePolitePeer(myPeerId, remotePeerId)) {
              void sendSdpOffer(remotePeerId, ctx, true);
            } else if (ticketRef.current) {
              void sendMeetingSignal({
                roomId: ticketRef.current.roomId,
                fromPeerId: myPeerId,
                toPeerId: remotePeerId,
                type: 'renegotiate',
                payload: '{"iceRestart":true}',
              });
            }
          } else {
            updateRemoteMedia(remotePeerId, (prev) => ({
              ...prev,
              connectionState: 'failed',
            }));
          }
        }
      };

      pc.oniceconnectionstatechange = handleStateChange;
      pc.onconnectionstatechange = handleStateChange;

      updateRemoteMedia(remotePeerId, (prev) => ({
        ...prev,
        connectionState: 'connecting',
      }));

      // Deterministic initial offer from impolite peer
      if (!shouldBePolitePeer(myPeerId, remotePeerId)) {
        void sendSdpOffer(remotePeerId, ctx, false);
      }

      return ctx;
    },
    [myPeerId, registerAudioMonitor, sendSdpOffer, updateRemoteMedia],
  );

  // Sync local tracks to all active peer connections without dropping audio/video
  const syncLocalTrackToPeers = useCallback(
    async (kind: 'audio' | 'camera' | 'screen' | 'screenAudio', track: MediaStreamTrack | null) => {
      const promises: Promise<void>[] = [];
      peersRef.current.forEach((ctx, remotePeerId) => {
        const sender =
          kind === 'audio'
            ? ctx.audioSender
            : kind === 'camera'
              ? ctx.cameraSender
              : kind === 'screen'
                ? ctx.screenSender
                : ctx.screenAudioSender;
        if (!sender) return;
        promises.push(
          sender
            .replaceTrack(track)
            .then(() => {
              // Trigger lightweight SDP metadata sync so remote knows exact camera vs screen track ID
              if (kind === 'camera' || kind === 'screen') {
                if (!shouldBePolitePeer(myPeerId, remotePeerId)) {
                  void sendSdpOffer(remotePeerId, ctx, false);
                } else if (ticketRef.current) {
                  void sendMeetingSignal({
                    roomId: ticketRef.current.roomId,
                    fromPeerId: myPeerId,
                    toPeerId: remotePeerId,
                    type: 'renegotiate',
                    payload: '{}',
                  });
                }
              }
            })
            .catch(() => undefined),
        );
      });
      await Promise.all(promises);
    },
    [myPeerId, sendSdpOffer],
  );

  // Track overall connection health banner
  useEffect(() => {
    const entries = Object.values(remoteMediaMap);
    if (entries.length === 0) {
      setOverallHealth('idle');
      return;
    }
    if (entries.some((e) => e.connectionState === 'reconnecting' || e.connectionState === 'failed')) {
      setOverallHealth('reconnecting');
    } else {
      setOverallHealth('stable');
    }
  }, [remoteMediaMap]);

  // Handle incoming Firestore signaling messages (Perfect Negotiation)
  const handleIncomingSignal = useCallback(
    async (signal: MeetingSignalRecord) => {
      void deleteMeetingSignal(signal.id);
      if (signal.fromPeerId === myPeerId) return;

      const ctx = createPeerConnection(signal.fromPeerId);
      const polite = shouldBePolitePeer(myPeerId, signal.fromPeerId);

      try {
        if (signal.type === 'renegotiate') {
          if (!polite) {
            let iceRestart = false;
            try {
              const parsed = JSON.parse(signal.payload) as { iceRestart?: boolean };
              iceRestart = Boolean(parsed.iceRestart);
            } catch {
              // ignore
            }
            await sendSdpOffer(signal.fromPeerId, ctx, iceRestart);
          }
          return;
        }

        if (signal.type === 'ice') {
          const candidate = JSON.parse(signal.payload) as RTCIceCandidateInit;
          if (ctx.pc.remoteDescription && ctx.pc.remoteDescription.type) {
            await ctx.pc.addIceCandidate(candidate).catch(() => undefined);
          } else {
            ctx.pendingIce.push(candidate);
          }
          return;
        }

        if (signal.type === 'offer' || signal.type === 'answer') {
          const data = JSON.parse(signal.payload) as SdpSignalPayload;
          if (data.cameraTrackId !== undefined) {
            ctx.remoteCameraTrackId = data.cameraTrackId;
          }
          if (data.screenTrackId !== undefined) {
            ctx.remoteScreenTrackId = data.screenTrackId;
          }

          const description = data.sdp;
          const readyForOffer =
            !ctx.makingOffer &&
            (ctx.pc.signalingState === 'stable' || ctx.isSettingRemoteAnswerPending);
          const offerCollision = description.type === 'offer' && !readyForOffer;

          ctx.ignoreOffer = !polite && offerCollision;
          if (ctx.ignoreOffer) return;

          ctx.isSettingRemoteAnswerPending = description.type === 'answer';
          await ctx.pc.setRemoteDescription(description);
          ctx.isSettingRemoteAnswerPending = false;

          // Flush buffered ICE candidates immediately after remoteDescription is set
          while (ctx.pendingIce.length > 0) {
            const c = ctx.pendingIce.shift()!;
            await ctx.pc.addIceCandidate(c).catch(() => undefined);
          }

          if (description.type === 'offer') {
            const answer = await ctx.pc.createAnswer();
            await ctx.pc.setLocalDescription(answer);
            const replyPayload: SdpSignalPayload = {
              sdp: ctx.pc.localDescription!,
              cameraTrackId: cameraTrackRef.current?.id ?? null,
              screenTrackId: screenTrackRef.current?.id ?? null,
            };
            if (ticketRef.current) {
              await sendMeetingSignal({
                roomId: ticketRef.current.roomId,
                fromPeerId: myPeerId,
                toPeerId: signal.fromPeerId,
                type: 'answer',
                payload: JSON.stringify(replyPayload),
              });
            }
          }
        }
      } catch (err) {
        ctx.isSettingRemoteAnswerPending = false;
        console.warn('WebRTC signaling error:', signal.type, err);
      }
    },
    [createPeerConnection, myPeerId, sendSdpOffer],
  );

  // Join meeting room, subscribe to participants & signals, and cleanup on leave/unload
  useEffect(() => {
    if (!active || !ticket) {
      setJoined(false);
      return;
    }

    let cancelled = false;

    const initJoin = async () => {
      // Attempt microphone acquisition gracefully (allow join as listener if blocked/missing)
      let initialAudio = false;
      if (navigator.mediaDevices?.getUserMedia) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
            video: false,
          });
          if (cancelled) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          const track = stream.getAudioTracks()[0] ?? null;
          if (track) {
            audioTrackRef.current = track;
            initialAudio = true;
            setAudioEnabled(true);
            registerAudioMonitor(myPeerId, stream);
          }
        } catch {
          setMediaNotice(
            '마이크 권한이 없거나 장치가 감지되지 않아 듣기 전용 모드로 입장했습니다. 하단 버튼으로 다시 시도할 수 있습니다.',
          );
        }
      }

      if (cancelled) return;
      await upsertMeetingParticipant({
        peerId: myPeerId,
        roomId: ticket.roomId,
        username: ticket.username,
        name: ticket.name,
        role: ticket.role,
        audioEnabled: initialAudio,
        videoEnabled: false,
        screenEnabled: false,
        handRaised: false,
        handRaisedAtMs: 0,
      });
      setJoined(true);
    };

    void initJoin();

    const unsubParticipants = subscribeMeetingParticipants(ticket.roomId, (list) => {
      setParticipants(list);
      const activeIds = new Set(list.map((p) => p.peerId));
      // Close disconnected peers
      peersRef.current.forEach((_ctx, pid) => {
        if (!activeIds.has(pid)) {
          closePeer(pid);
        }
      });
      // Connect to all active remote peers
      for (const p of list) {
        if (p.peerId === myPeerId) continue;
        createPeerConnection(p.peerId);
      }
    });

    const unsubSignals = subscribeIncomingSignals(ticket.roomId, myPeerId, (sig) => {
      void handleIncomingSignal(sig);
    });

    const handlePageHide = () => {
      void removeMeetingParticipant(myPeerId);
    };
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handlePageHide);

    return () => {
      cancelled = true;
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handlePageHide);
      unsubParticipants();
      unsubSignals();
      void removeMeetingParticipant(myPeerId);

      // Cleanly close all peers & stop local tracks
      const peerIds = Array.from(peersRef.current.keys());
      peerIds.forEach((pid) => closePeer(pid));

      audioTrackRef.current?.stop();
      audioTrackRef.current = null;
      cameraTrackRef.current?.stop();
      cameraTrackRef.current = null;
      screenTrackRef.current?.stop();
      screenTrackRef.current = null;
      screenAudioTrackRef.current?.stop();
      screenAudioTrackRef.current = null;
      setLocalCameraStream(null);
      setLocalScreenStream(null);
      setAudioEnabled(false);
      setVideoEnabled(false);
      setScreenEnabled(false);
      setHandRaised(false);
      setJoined(false);
      registerAudioMonitor(myPeerId, null);
    };
  }, [
    active,
    ticket?.roomId,
    ticket?.username,
    ticket?.name,
    ticket?.role,
    myPeerId,
    closePeer,
    createPeerConnection,
    handleIncomingSignal,
    registerAudioMonitor,
  ]);

  const toggleAudio = useCallback(async () => {
    setMediaNotice('');
    if (!audioTrackRef.current) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video: false,
        });
        const track = stream.getAudioTracks()[0] ?? null;
        if (!track) return;
        audioTrackRef.current = track;
        track.enabled = true;
        setAudioEnabled(true);
        registerAudioMonitor(myPeerId, stream);
        await syncLocalTrackToPeers('audio', track);
        await updateMeetingParticipantState(myPeerId, { audioEnabled: true });
      } catch {
        setMediaNotice('마이크를 사용할 수 없습니다. 브라우저의 마이크 권한을 확인해 주세요.');
      }
      return;
    }
    const next = !audioEnabledRef.current;
    audioTrackRef.current.enabled = next;
    setAudioEnabled(next);
    await updateMeetingParticipantState(myPeerId, { audioEnabled: next });
  }, [myPeerId, registerAudioMonitor, syncLocalTrackToPeers]);

  const toggleVideo = useCallback(async () => {
    setMediaNotice('');
    if (videoEnabledRef.current) {
      cameraTrackRef.current?.stop();
      cameraTrackRef.current = null;
      setLocalCameraStream(null);
      setVideoEnabled(false);
      await syncLocalTrackToPeers('camera', null);
      await updateMeetingParticipantState(myPeerId, { videoEnabled: false });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          frameRate: { ideal: 30 },
        },
        audio: false,
      });
      const track = stream.getVideoTracks()[0] ?? null;
      if (!track) return;
      cameraTrackRef.current = track;
      setLocalCameraStream(stream);
      setVideoEnabled(true);
      await syncLocalTrackToPeers('camera', track);
      await updateMeetingParticipantState(myPeerId, { videoEnabled: true });
    } catch {
      setMediaNotice('카메라를 켤 수 없습니다. 브라우저 카메라 권한 또는 연결 상태를 확인해 주세요.');
    }
  }, [myPeerId, syncLocalTrackToPeers]);

  const stopScreenShare = useCallback(async () => {
    screenTrackRef.current?.stop();
    screenTrackRef.current = null;
    screenAudioTrackRef.current?.stop();
    screenAudioTrackRef.current = null;
    setLocalScreenStream(null);
    setScreenEnabled(false);
    await syncLocalTrackToPeers('screen', null);
    await syncLocalTrackToPeers('screenAudio', null);
    await updateMeetingParticipantState(myPeerId, { screenEnabled: false });
  }, [myPeerId, syncLocalTrackToPeers]);

  const toggleScreenShare = useCallback(async () => {
    setMediaNotice('');
    if (screenEnabledRef.current) {
      await stopScreenShare();
      return;
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setMediaNotice('이 브라우저에서는 화면공유를 지원하지 않습니다.');
      return;
    }
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getDisplayMedia({
          video: { frameRate: { ideal: 30 } },
          audio: true,
        });
      } catch {
        stream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: false,
        });
      }
      const vTrack = stream.getVideoTracks()[0] ?? null;
      if (!vTrack) return;
      const aTrack = stream.getAudioTracks()[0] ?? null;

      vTrack.onended = () => {
        void stopScreenShare();
      };

      screenTrackRef.current = vTrack;
      screenAudioTrackRef.current = aTrack;
      setLocalScreenStream(stream);
      setScreenEnabled(true);
      await syncLocalTrackToPeers('screen', vTrack);
      if (aTrack) {
        await syncLocalTrackToPeers('screenAudio', aTrack);
      }
      await updateMeetingParticipantState(myPeerId, { screenEnabled: true });
    } catch {
      setMediaNotice('화면공유가 취소되었거나 권한이 허용되지 않았습니다.');
    }
  }, [myPeerId, stopScreenShare, syncLocalTrackToPeers]);

  const toggleHandRaise = useCallback(async () => {
    const next = !handRaisedRef.current;
    setHandRaised(next);
    await updateMeetingParticipantState(myPeerId, {
      handRaised: next,
      handRaisedAtMs: next ? Date.now() : 0,
    });
  }, [myPeerId]);

  const lowerParticipantHand = useCallback(async (targetPeerId: string) => {
    if (targetPeerId === myPeerId) {
      setHandRaised(false);
    }
    await updateMeetingParticipantState(targetPeerId, {
      handRaised: false,
      handRaisedAtMs: 0,
    });
  }, [myPeerId]);

  const reconnectAll = useCallback(async () => {
    setMediaNotice('모든 참여자와의 연결을 다시 안정화하는 중입니다...');
    const entries = Array.from(peersRef.current.entries());
    for (const [remotePeerId, ctx] of entries) {
      ctx.iceRestartAttempts = 0;
      if (!shouldBePolitePeer(myPeerId, remotePeerId)) {
        await sendSdpOffer(remotePeerId, ctx, true);
      } else if (ticketRef.current) {
        await sendMeetingSignal({
          roomId: ticketRef.current.roomId,
          fromPeerId: myPeerId,
          toPeerId: remotePeerId,
          type: 'renegotiate',
          payload: '{"iceRestart":true}',
        });
      }
    }
    window.setTimeout(() => setMediaNotice(''), 2500);
  }, [myPeerId, sendSdpOffer]);

  return {
    myPeerId,
    joined,
    participants,
    remoteMediaMap,
    localCameraStream,
    localScreenStream,
    audioEnabled,
    videoEnabled,
    screenEnabled,
    handRaised,
    speakingPeerIds,
    mediaNotice,
    overallHealth,
    toggleAudio,
    toggleVideo,
    toggleScreenShare,
    toggleHandRaise,
    lowerParticipantHand,
    reconnectAll,
    clearNotice: () => setMediaNotice(''),
  };
}
