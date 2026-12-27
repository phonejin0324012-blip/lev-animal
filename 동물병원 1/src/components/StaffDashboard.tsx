import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  HeartHandshake,
  Home,
  LogOut,
  Menu,
  MessageSquare,
  PawPrint,
  Stethoscope,
  Video,
  X,
} from 'lucide-react';
import {
  subscribeAnimals,
  subscribeChatMessages,
  subscribeFunerals,
  subscribeMeetingRoom,
  subscribeMyStaffLock,
  subscribePatients,
  subscribeWorkLogs,
  upsertStaffActivity,
} from '../services/firestoreService';
import type {
  AnimalRecord,
  ChatMessageRecord,
  FuneralRecord,
  InternalUserSession,
  PatientRecord,
  ScreenSnapshotPayload,
  StaffLockRecord,
  StaffMenu,
  WorkLogRecord,
} from '../types/center';
import { ErrorLockOverlay } from './ErrorLockOverlay';
import { AnimalsPanel } from './panels/AnimalsPanel';
import { FuneralsPanel } from './panels/FuneralsPanel';
import { MeetingPanel } from './panels/MeetingPanel';
import { PatientsPanel } from './panels/PatientsPanel';
import { StaffChatPanel } from './panels/StaffChatPanel';
import { WorkLogsPanel } from './panels/WorkLogsPanel';
import { getStaffMenuPath } from '../utils/routes';
import { canCreateAnimal } from '../utils/validators';

interface StaffDashboardProps {
  session: InternalUserSession;
  activeMenu: StaffMenu;
  onMenuChange: (menu: StaffMenu) => void;
  onOpenInlineMeeting: (url: string) => void;
  onLogout: () => void;
  onBackToPublic: () => void;
}

const STAFF_MENUS: {
  key: StaffMenu;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: 'animals', label: '동물현황', icon: PawPrint },
  { key: 'patients', label: '환자현황', icon: Stethoscope },
  { key: 'worklogs', label: '근무일지', icon: BookOpen },
  { key: 'funerals', label: '장례관리', icon: HeartHandshake },
  { key: 'chat', label: '직원채팅', icon: MessageSquare },
  { key: 'meeting', label: '회의', icon: Video },
];

export const StaffDashboard: React.FC<StaffDashboardProps> = ({
  session,
  activeMenu,
  onMenuChange,
  onOpenInlineMeeting,
  onLogout,
  onBackToPublic,
}) => {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [meetingActive, setMeetingActive] = useState(false);

  const [animals, setAnimals] = useState<AnimalRecord[]>([]);
  const [animalsLoading, setAnimalsLoading] = useState(true);
  const [patients, setPatients] = useState<PatientRecord[]>([]);
  const [patientsLoading, setPatientsLoading] = useState(true);
  const [workLogs, setWorkLogs] = useState<WorkLogRecord[]>([]);
  const [workLogsLoading, setWorkLogsLoading] = useState(true);
  const [funerals, setFunerals] = useState<FuneralRecord[]>([]);
  const [funeralsLoading, setFuneralsLoading] = useState(true);
  const [messages, setMessages] = useState<ChatMessageRecord[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(true);
  const [myLock, setMyLock] = useState<StaffLockRecord | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const recentActionsRef = useRef<string[]>([]);
  const lastSignatureRef = useRef<string>('');
  const isRegularAdmin = session.role === 'admin';
  const assignableRole: 'admin' | 'staff' = isRegularAdmin ? 'admin' : 'staff';
  const roleLabel = isRegularAdmin ? '일반 관리자 · 동물등록 가능' : '직원';
  const isLocked = Boolean(myLock?.locked);

  useEffect(() => {
    const unsubs = [
      subscribeAnimals(
        (items) => {
          setAnimals(items);
          setAnimalsLoading(false);
        },
        (err) => setSyncError(err.message),
      ),
      subscribePatients(
        (items) => {
          setPatients(items);
          setPatientsLoading(false);
        },
        (err) => setSyncError(err.message),
      ),
      subscribeWorkLogs(
        (items) => {
          setWorkLogs(items);
          setWorkLogsLoading(false);
        },
        (err) => setSyncError(err.message),
      ),
      subscribeFunerals(
        (items) => {
          setFunerals(items);
          setFuneralsLoading(false);
        },
        (err) => setSyncError(err.message),
      ),
      subscribeChatMessages(
        (items) => {
          setMessages(items);
          setMessagesLoading(false);
        },
        (err) => setSyncError(err.message),
      ),
      subscribeMyStaffLock(
        session.username,
        (lock) => {
          setMyLock(lock);
        },
        (err) => setSyncError(err.message),
      ),
      subscribeMeetingRoom((room) => {
        setMeetingActive(room?.status === 'active');
      }),
    ];
    return () => {
      unsubs.forEach((u) => u());
    };
  }, [session.username]);

  const activeLabel = STAFF_MENUS.find((m) => m.key === activeMenu)?.label ?? '동물현황';

  const publishActivity = useCallback(
    (
      action: string,
      statusOverride?: 'online' | 'offline' | 'locked',
      patch?: { searchText?: string; activeFilter?: string; draftSummary?: string },
    ) => {
      const nextStatus = statusOverride ?? (myLock?.locked ? 'locked' : 'online');
      const timeTag = new Date().toLocaleTimeString('ko-KR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      const entry = `[${timeTag}] ${action}`;
      if (recentActionsRef.current[0] !== entry) {
        recentActionsRef.current = [entry, ...recentActionsRef.current].slice(0, 6);
      }

      let itemCount = 0;
      let itemsPreview: ScreenSnapshotPayload['itemsPreview'] = [];
      if (activeMenu === 'animals') {
        itemCount = animals.length;
        itemsPreview = animals.slice(0, 3).map((a) => ({
          primary: a.name,
          secondary: `${a.species} · ${a.gender} · ${a.age}`,
          badge: a.status,
        }));
      } else if (activeMenu === 'patients') {
        itemCount = patients.length;
        itemsPreview = patients.slice(0, 3).map((p) => ({
          primary: p.animalName,
          secondary: p.symptomReason.slice(0, 30),
          badge: p.severity,
        }));
      } else if (activeMenu === 'worklogs') {
        itemCount = workLogs.length;
        itemsPreview = workLogs.slice(0, 3).map((w) => ({
          primary: w.logDate,
          secondary: w.workContent.slice(0, 30),
          badge: w.authorName,
        }));
      } else if (activeMenu === 'funerals') {
        itemCount = funerals.length;
        itemsPreview = funerals.slice(0, 3).map((f) => ({
          primary: f.animalName,
          secondary: `${f.guardianName} · ${f.scheduledAt}`,
          badge: f.status,
        }));
      } else if (activeMenu === 'chat') {
        itemCount = messages.length;
        itemsPreview = messages.slice(-3).map((m) => ({
          primary: m.senderName,
          secondary: (m.text || m.fileName || '').slice(0, 30),
        }));
      }

      const payload: ScreenSnapshotPayload = {
        menuLabel: activeLabel,
        path: getStaffMenuPath(activeMenu),
        viewport:
          typeof window !== 'undefined' ? `${window.innerWidth}×${window.innerHeight}` : '1280×720',
        searchText: patch?.searchText,
        activeFilter: patch?.activeFilter,
        draftSummary: patch?.draftSummary,
        itemCount,
        itemsPreview,
        recentActions: recentActionsRef.current,
        timestampMs: Date.now(),
      };

      const signature = JSON.stringify({
        status: nextStatus,
        menu: activeMenu,
        action,
        search: patch?.searchText ?? '',
        filter: patch?.activeFilter ?? '',
        draft: patch?.draftSummary ?? '',
        count: itemCount,
      });
      if (!statusOverride && signature === lastSignatureRef.current) return;
      lastSignatureRef.current = signature;

      void upsertStaffActivity({
        username: session.username,
        name: session.name,
        role: assignableRole,
        status: nextStatus,
        currentMenu: activeMenu,
        currentPath: getStaffMenuPath(activeMenu),
        lastAction: action,
        screenSnapshot: JSON.stringify(payload),
      });
    },
    [
      activeLabel,
      activeMenu,
      animals,
      assignableRole,
      funerals,
      messages,
      myLock?.locked,
      patients,
      session.name,
      session.username,
      workLogs,
    ],
  );

  useEffect(() => {
    publishActivity(`${activeLabel} 화면 열람 중`);
  }, [activeMenu, activeLabel, publishActivity, isLocked]);

  const handleLogoutClick = () => {
    void upsertStaffActivity({
      username: session.username,
      name: session.name,
      role: assignableRole,
      status: 'offline',
      currentMenu: activeMenu,
      currentPath: getStaffMenuPath(activeMenu),
      lastAction: '로그아웃됨',
      screenSnapshot: JSON.stringify({
        menuLabel: activeLabel,
        path: getStaffMenuPath(activeMenu),
        draftSummary: '',
        timestampMs: Date.now(),
      }),
    });
    onLogout();
  };

  const selectMenu = (menu: StaffMenu) => {
    if (isLocked) return;
    onMenuChange(menu);
    setMobileNavOpen(false);
  };

  const handleMenuLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, menu: StaffMenu) => {
    if (isLocked) {
      e.preventDefault();
      return;
    }
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    selectMenu(menu);
  };

  return (
    <>
      {isLocked && myLock && <ErrorLockOverlay lock={myLock} />}
      <div
        inert={isLocked}
        aria-hidden={isLocked}
        className={`min-h-screen bg-[#F8FAF8] flex flex-col lg:flex-row ${
          isLocked ? 'pointer-events-none select-none overflow-hidden h-screen' : ''
        }`}
      >
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-white border-r border-[#DDE4DF] shrink-0">
        <div className="h-16 px-5 flex items-center border-b border-[#DDE4DF]">
          <span className="text-base font-bold text-[#16211B] whitespace-nowrap">
            리브 동물센터 업무시스템
          </span>
        </div>

        <div className="px-5 py-4 border-b border-[#DDE4DF] bg-[#F8FAF8]">
          <div className="text-xs text-[#526058]">{roleLabel}</div>
          <div className="text-base font-bold text-[#16211B] mt-0.5">{session.name}</div>
        </div>

        <nav aria-label="직원 메뉴" className="flex-1 p-3 space-y-1">
          {STAFF_MENUS.map((item) => {
            const Icon = item.icon;
            const active = activeMenu === item.key;
            return (
              <a
                key={item.key}
                href={getStaffMenuPath(item.key)}
                onClick={(e) => handleMenuLinkClick(e, item.key)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#E6F0EC] text-[#1E5C45] font-semibold'
                    : 'text-[#526058] hover:bg-[#EFF3F0] hover:text-[#16211B]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="flex-1">{item.label}</span>
                {item.key === 'meeting' && meetingActive && (
                  <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-[#1E5C45] text-white">
                    진행중
                  </span>
                )}
              </a>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#DDE4DF]">
          <button
            type="button"
            onClick={onBackToPublic}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 border border-[#DDE4DF] rounded-lg text-xs font-medium text-[#16211B] hover:bg-[#EFF3F0]"
          >
            <Home className="w-3.5 h-3.5" aria-hidden="true" />
            홈페이지로 이동
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-[#DDE4DF] px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="메뉴 열기"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 border border-[#DDE4DF] rounded-lg text-[#16211B]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-[#526058] truncate">
              <span className="font-semibold text-[#1E5C45]">{session.name}</span>
              <span className="mx-1.5">/</span>
              <span className="font-semibold text-[#16211B]">{activeLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline text-sm font-semibold text-[#16211B] whitespace-nowrap">
              {session.name}
            </span>
            <button
              type="button"
              onClick={handleLogoutClick}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#DDE4DF] rounded-lg text-xs sm:text-sm font-medium text-[#16211B] hover:bg-[#EFF3F0] whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              로그아웃
            </button>
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-black/40"
              onClick={() => setMobileNavOpen(false)}
              aria-hidden="true"
            />
            <div className="relative w-72 max-w-[80vw] bg-white h-full flex flex-col border-r border-[#DDE4DF] z-10">
              <div className="h-16 px-4 flex items-center justify-between border-b border-[#DDE4DF]">
                <span className="font-bold text-sm text-[#16211B]">리브 동물센터 업무시스템</span>
                <button
                  type="button"
                  aria-label="메뉴 닫기"
                  onClick={() => setMobileNavOpen(false)}
                  className="p-2 text-[#526058]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="px-4 py-3 border-b border-[#DDE4DF] bg-[#F8FAF8]">
                <div className="text-xs text-[#526058]">{roleLabel}</div>
                <div className="text-sm font-bold text-[#16211B]">{session.name}</div>
              </div>
              <nav className="flex-1 p-3 space-y-1">
                {STAFF_MENUS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <a
                      key={item.key}
                      href={getStaffMenuPath(item.key)}
                      onClick={(e) => handleMenuLinkClick(e, item.key)}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium ${
                        activeMenu === item.key
                          ? 'bg-[#E6F0EC] text-[#1E5C45] font-semibold'
                          : 'text-[#526058] hover:bg-[#EFF3F0]'
                      }`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                      <span>{item.label}</span>
                    </a>
                  );
                })}
              </nav>
              <div className="p-4 border-t border-[#DDE4DF]">
                <button
                  type="button"
                  onClick={onBackToPublic}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 border border-[#DDE4DF] rounded-lg text-sm text-[#16211B]"
                >
                  <Home className="w-4 h-4" aria-hidden="true" />
                  홈페이지로 이동
                </button>
              </div>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          {syncError && (
            <div
              role="alert"
              className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700"
            >
              데이터 동기화 중 오류가 발생했습니다: {syncError}
            </div>
          )}

          {activeMenu === 'animals' && (
            <AnimalsPanel
              animals={animals}
              loading={animalsLoading}
              canCreate={canCreateAnimal(session.role)}
              canEditDelete={false}
              onActivity={(action, patch) => publishActivity(action, undefined, patch)}
            />
          )}
          {activeMenu === 'patients' && (
            <PatientsPanel
              patients={patients}
              loading={patientsLoading}
              operatorName={session.name}
            />
          )}
          {activeMenu === 'worklogs' && (
            <WorkLogsPanel
              logs={workLogs}
              loading={workLogsLoading}
              authorName={session.name}
              authorUsername={session.username}
            />
          )}
          {activeMenu === 'funerals' && (
            <FuneralsPanel
              funerals={funerals}
              loading={funeralsLoading}
              operatorName={session.name}
            />
          )}
          {activeMenu === 'chat' && (
            <StaffChatPanel messages={messages} loading={messagesLoading} session={session} />
          )}
          {activeMenu === 'meeting' && (
            <MeetingPanel session={session} onOpenInlineMeeting={onOpenInlineMeeting} />
          )}
        </main>
      </div>
    </div>
    </>
  );
};
