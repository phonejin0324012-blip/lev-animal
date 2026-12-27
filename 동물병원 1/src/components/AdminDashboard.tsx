import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  HeartHandshake,
  Home,
  LogOut,
  Menu,
  MessageSquare,
  Monitor,
  PawPrint,
  Stethoscope,
  Users,
  Video,
  X,
} from 'lucide-react';
import {
  subscribeAnimals,
  subscribeChatMessages,
  subscribeFunerals,
  subscribeMeetingRoom,
  subscribePatients,
  subscribeStaff,
  subscribeStaffActivities,
  subscribeStaffLocks,
  subscribeWorkLogs,
} from '../services/firestoreService';
import type {
  AdminMenu,
  AnimalRecord,
  ChatMessageRecord,
  FuneralRecord,
  InternalUserSession,
  PatientRecord,
  StaffActivityRecord,
  StaffLockRecord,
  StaffRecord,
  WorkLogRecord,
} from '../types/center';
import { AnimalsPanel } from './panels/AnimalsPanel';
import { FuneralsPanel } from './panels/FuneralsPanel';
import { LiveMonitorPanel } from './panels/LiveMonitorPanel';
import { MeetingPanel } from './panels/MeetingPanel';
import { PatientsPanel } from './panels/PatientsPanel';
import { StaffChatPanel } from './panels/StaffChatPanel';
import { StaffManagementPanel } from './panels/StaffManagementPanel';
import { WorkLogsPanel } from './panels/WorkLogsPanel';
import { getAdminMenuPath } from '../utils/routes';

interface AdminDashboardProps {
  session: InternalUserSession;
  activeMenu: AdminMenu;
  onMenuChange: (menu: AdminMenu) => void;
  onOpenInlineMeeting: (url: string) => void;
  onLogout: () => void;
  onBackToPublic: () => void;
}

const ADMIN_MENUS: { key: AdminMenu; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: 'animals', label: '동물 관리', icon: PawPrint },
  { key: 'staff', label: '직원 및 어드민 관리', icon: Users },
  { key: 'monitor', label: '실시간 화면 모니터링', icon: Monitor },
  { key: 'patients', label: '환자현황', icon: Stethoscope },
  { key: 'worklogs', label: '근무일지', icon: BookOpen },
  { key: 'funerals', label: '장례관리', icon: HeartHandshake },
  { key: 'chat', label: '직원채팅', icon: MessageSquare },
  { key: 'meeting', label: '회의', icon: Video },
];

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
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
  const [staffList, setStaffList] = useState<StaffRecord[]>([]);
  const [staffLoading, setStaffLoading] = useState(true);
  const [activities, setActivities] = useState<StaffActivityRecord[]>([]);
  const [activitiesLoading, setActivitiesLoading] = useState(true);
  const [locks, setLocks] = useState<StaffLockRecord[]>([]);
  const [patients, setPatients] = useState<PatientRecord[]>([]);
  const [patientsLoading, setPatientsLoading] = useState(true);
  const [workLogs, setWorkLogs] = useState<WorkLogRecord[]>([]);
  const [workLogsLoading, setWorkLogsLoading] = useState(true);
  const [funerals, setFunerals] = useState<FuneralRecord[]>([]);
  const [funeralsLoading, setFuneralsLoading] = useState(true);
  const [messages, setMessages] = useState<ChatMessageRecord[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);

  useEffect(() => {
    const unsubs = [
      subscribeAnimals(
        (items) => {
          setAnimals(items);
          setAnimalsLoading(false);
        },
        (err) => setSyncError(err.message),
      ),
      subscribeStaff(
        (items) => {
          setStaffList(items);
          setStaffLoading(false);
        },
        (err) => setSyncError(err.message),
      ),
      subscribeStaffActivities(
        (items) => {
          setActivities(items);
          setActivitiesLoading(false);
        },
        (err) => setSyncError(err.message),
      ),
      subscribeStaffLocks(
        (items) => {
          setLocks(items);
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
      subscribeMeetingRoom((room) => {
        setMeetingActive(room?.status === 'active');
      }),
    ];
    return () => {
      unsubs.forEach((u) => u());
    };
  }, []);

  const activeLabel = ADMIN_MENUS.find((m) => m.key === activeMenu)?.label ?? '동물 관리';

  const selectMenu = (menu: AdminMenu) => {
    onMenuChange(menu);
    setMobileNavOpen(false);
  };

  const handleMenuLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, menu: AdminMenu) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    selectMenu(menu);
  };

  return (
    <div className="min-h-screen bg-[#F8FAF8] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-white border-r border-[#DDE4DF] shrink-0">
        <div className="h-16 px-5 flex items-center border-b border-[#DDE4DF]">
          <span className="text-base font-bold text-[#16211B] whitespace-nowrap">
            리브 동물센터 업무시스템
          </span>
        </div>

        <nav aria-label="슈퍼 관리자 메뉴" className="flex-1 p-3 space-y-1">
          {ADMIN_MENUS.map((item) => {
            const Icon = item.icon;
            const active = activeMenu === item.key;
            return (
              <a
                key={item.key}
                href={getAdminMenuPath(item.key)}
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

        <div className="p-4 border-t border-[#DDE4DF] space-y-2 text-xs text-[#526058]">
          <div className="font-semibold text-[#16211B]">{session.name}</div>
          <div>아이디: {session.username}</div>
          <button
            type="button"
            onClick={onBackToPublic}
            className="w-full mt-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 border border-[#DDE4DF] rounded-lg text-[#16211B] hover:bg-[#EFF3F0]"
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
              <span className="font-semibold text-[#1E5C45]">슈퍼 관리자</span>
              <span className="mx-1.5">/</span>
              <span className="font-semibold text-[#16211B]">{activeLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline text-sm font-medium text-[#16211B] whitespace-nowrap">
              {session.name}
            </span>
            <button
              type="button"
              onClick={onLogout}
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
              <nav className="flex-1 p-3 space-y-1">
                {ADMIN_MENUS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <a
                      key={item.key}
                      href={getAdminMenuPath(item.key)}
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
              canCreate={true}
              canEditDelete={true}
            />
          )}
          {activeMenu === 'staff' && (
            <StaffManagementPanel
              adminToken={session.token}
              superAdminUsername={session.username}
              staffList={staffList}
              locks={locks}
              loading={staffLoading}
            />
          )}
          {activeMenu === 'monitor' && (
            <LiveMonitorPanel
              superAdminUsername={session.username}
              staffList={staffList}
              activities={activities}
              locks={locks}
              loading={staffLoading || activitiesLoading}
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
  );
};
