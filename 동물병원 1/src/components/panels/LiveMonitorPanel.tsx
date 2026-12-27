import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  HeartHandshake,
  Lock,
  Maximize2,
  MessageSquare,
  Monitor,
  PawPrint,
  ShieldAlert,
  Stethoscope,
  Unlock,
  Video,
  X,
} from 'lucide-react';
import { clearStaffLock } from '../../services/firestoreService';
import type {
  ScreenSnapshotPayload,
  StaffActivityRecord,
  StaffLockRecord,
  StaffMenu,
  StaffRecord,
} from '../../types/center';
import { LockModal } from './LockModal';

interface LiveMonitorPanelProps {
  superAdminUsername: string;
  staffList: StaffRecord[];
  activities: StaffActivityRecord[];
  locks: StaffLockRecord[];
  loading: boolean;
}

const MENU_META: Record<
  StaffMenu,
  { label: string; icon: React.ComponentType<{ className?: string }> }
> = {
  animals: { label: '동물현황', icon: PawPrint },
  patients: { label: '환자현황', icon: Stethoscope },
  worklogs: { label: '근무일지', icon: BookOpen },
  funerals: { label: '장례관리', icon: HeartHandshake },
  chat: { label: '직원채팅', icon: MessageSquare },
  meeting: { label: '회의', icon: Video },
};

function parseSnapshot(raw: string): ScreenSnapshotPayload | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as ScreenSnapshotPayload;
    if (parsed && typeof parsed === 'object') return parsed;
    return null;
  } catch {
    return null;
  }
}

interface CombinedTarget {
  username: string;
  name: string;
  role: 'admin' | 'staff';
  activity: StaffActivityRecord | null;
  lock: StaffLockRecord | null;
  snapshot: ScreenSnapshotPayload | null;
}

export const LiveMonitorPanel: React.FC<LiveMonitorPanelProps> = ({
  superAdminUsername,
  staffList,
  activities,
  locks,
  loading,
}) => {
  const [selectedUsername, setSelectedUsername] = useState<string | null>(null);
  const [lockTarget, setLockTarget] = useState<{ username: string; name: string } | null>(null);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const combinedList = useMemo<CombinedTarget[]>(() => {
    const activityMap = new Map(activities.map((a) => [a.username.toLowerCase(), a]));
    const lockMap = new Map(locks.map((l) => [l.username.toLowerCase(), l]));
    const seen = new Set<string>();
    const rows: CombinedTarget[] = [];

    for (const s of staffList) {
      const key = s.username.toLowerCase();
      seen.add(key);
      const act = activityMap.get(key) ?? null;
      const lock = lockMap.get(key) ?? null;
      rows.push({
        username: s.username,
        name: s.name,
        role: s.role,
        activity: act,
        lock,
        snapshot: act ? parseSnapshot(act.screenSnapshot) : null,
      });
    }

    for (const act of activities) {
      const key = act.username.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const lock = lockMap.get(key) ?? null;
      rows.push({
        username: act.username,
        name: act.name,
        role: act.role,
        activity: act,
        lock,
        snapshot: parseSnapshot(act.screenSnapshot),
      });
    }

    return rows.sort((a, b) => {
      const aOnline = a.activity?.status === 'online' ? 1 : 0;
      const bOnline = b.activity?.status === 'online' ? 1 : 0;
      if (aOnline !== bOnline) return bOnline - aOnline;
      return (b.activity?.updatedAtMs ?? 0) - (a.activity?.updatedAtMs ?? 0);
    });
  }, [staffList, activities, locks]);

  const selectedTarget = useMemo(
    () => combinedList.find((t) => t.username === selectedUsername) ?? null,
    [combinedList, selectedUsername],
  );

  const onlineCount = combinedList.filter(
    (t) => t.activity?.status === 'online' && !t.lock?.locked,
  ).length;
  const lockedCount = combinedList.filter((t) => t.lock?.locked).length;

  const handleUnlock = async (target: CombinedTarget) => {
    setError('');
    setFeedback('');
    try {
      await clearStaffLock({
        username: target.username,
        targetName: target.name,
        lockedBy: superAdminUsername,
      });
      setFeedback(`'${target.name}' (${target.username}) 계정의 오류코드 잠금을 해제했습니다.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : '잠금 해제 중 오류가 발생했습니다.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-[#16211B]">실시간 화면 모니터링</h2>
          <p className="text-sm text-[#526058]">
            직원 및 일반 관리자의 현재 화면·작업 내역을 실시간으로 확인하고, 필요 시 오류코드로 화면을 즉시 잠금·해제합니다.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs font-medium tabular-nums">
          <span className="px-2.5 py-1 rounded-md bg-[#E6F0EC] text-[#1E5C45]">
            접속 중 {onlineCount}명
          </span>
          <span className="px-2.5 py-1 rounded-md bg-red-50 text-red-700">
            잠금 중 {lockedCount}명
          </span>
        </div>
      </div>

      {error && (
        <div role="alert" className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}
      {feedback && (
        <div role="status" className="p-3 bg-[#E6F0EC] border border-[#1E5C45]/25 rounded-lg text-sm text-[#1E5C45]">
          {feedback}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-64 bg-white border border-[#DDE4DF] rounded-xl animate-pulse" />
          <div className="h-64 bg-white border border-[#DDE4DF] rounded-xl animate-pulse" />
        </div>
      ) : combinedList.length === 0 ? (
        <div className="bg-white border border-[#DDE4DF] rounded-xl p-10 text-center text-sm text-[#526058]">
          등록된 직원 또는 일반 관리자 계정이 없습니다.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {combinedList.map((target) => {
            const isLocked = Boolean(target.lock?.locked);
            const isOnline = target.activity?.status === 'online';
            const menuKey: StaffMenu = target.activity?.currentMenu ?? 'animals';
            const menuLabel = target.snapshot?.menuLabel ?? MENU_META[menuKey].label;
            const path = target.activity?.currentPath ?? `/staff/${menuKey}`;

            return (
              <div
                key={target.username}
                className="bg-white border border-[#DDE4DF] rounded-xl overflow-hidden flex flex-col"
              >
                {/* Card Header */}
                <div className="px-4 py-3 border-b border-[#DDE4DF] flex items-center justify-between gap-2 bg-[#F8FAF8]">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          isLocked ? 'bg-red-600' : isOnline ? 'bg-[#1E5C45]' : 'bg-gray-300'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="font-bold text-sm text-[#16211B] truncate">
                        {target.name}
                      </span>
                      <span className="text-xs font-mono text-[#526058]">{target.username}</span>
                      <span
                        className={`px-1.5 py-0.5 text-[11px] font-medium rounded ${
                          target.role === 'admin'
                            ? 'bg-sky-50 text-sky-700'
                            : 'bg-[#EFF3F0] text-[#526058]'
                        }`}
                      >
                        {target.role === 'admin' ? '일반 관리자' : '직원'}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded shrink-0 ${
                      isLocked
                        ? 'bg-red-100 text-red-700'
                        : isOnline
                          ? 'bg-[#E6F0EC] text-[#1E5C45]'
                          : 'bg-[#EFF3F0] text-[#526058]'
                    }`}
                  >
                    {isLocked
                      ? `잠금 (${target.lock?.errorCode})`
                      : isOnline
                        ? '실시간 접속'
                        : '오프라인'}
                  </span>
                </div>

                {/* Live Mini Screen Mirror */}
                <div className="relative flex-1 p-4 bg-[#F1F5F2] min-h-[180px] flex flex-col justify-between gap-3">
                  <div className="bg-white border border-[#DDE4DF] rounded-lg overflow-hidden shadow-xs">
                    <div className="h-7 px-2.5 bg-[#EFF3F0] border-b border-[#DDE4DF] flex items-center justify-between text-[11px] text-[#526058]">
                      <span className="font-mono truncate">{path}</span>
                      <span className="font-semibold text-[#16211B] shrink-0">{menuLabel}</span>
                    </div>
                    <div className="p-3 space-y-2 text-xs">
                      {target.activity ? (
                        <>
                          <div className="flex items-center justify-between text-[#526058]">
                            <span>현재 동작</span>
                            <span className="font-medium text-[#16211B] truncate max-w-[65%]">
                              {target.activity.lastAction || `${menuLabel} 열람 중`}
                            </span>
                          </div>
                          {target.snapshot?.searchText && (
                            <div className="text-[11px] text-[#526058] bg-[#F8FAF8] px-2 py-1 rounded border border-[#DDE4DF]">
                              검색어: <span className="text-[#16211B]">{target.snapshot.searchText}</span>
                            </div>
                          )}
                          {target.snapshot?.draftSummary && (
                            <div className="text-[11px] text-[#1E5C45] bg-[#E6F0EC] px-2 py-1 rounded">
                              입력 중: {target.snapshot.draftSummary}
                            </div>
                          )}
                          {target.snapshot?.itemsPreview && target.snapshot.itemsPreview.length > 0 && (
                            <div className="divide-y divide-[#DDE4DF] border border-[#DDE4DF] rounded">
                              {target.snapshot.itemsPreview.slice(0, 2).map((row, idx) => (
                                <div key={idx} className="px-2 py-1.5 flex items-center justify-between gap-2">
                                  <span className="font-medium text-[#16211B] truncate">{row.primary}</span>
                                  <span className="text-[11px] text-[#526058] truncate">{row.secondary}</span>
                                </div>
                              ))}
                            </div>
                          )}
                          <div className="text-[10px] text-[#526058] font-mono text-right">
                            최근 갱신: {new Date(target.activity.updatedAtMs).toLocaleTimeString('ko-KR')}
                          </div>
                        </>
                      ) : (
                        <div className="py-6 text-center text-[#526058]">
                          아직 로그인 활동 기록이 없습니다.
                        </div>
                      )}
                    </div>
                  </div>

                  {isLocked && (
                    <div className="absolute inset-0 bg-[#16211B]/80 backdrop-blur-[1px] flex flex-col items-center justify-center p-4 text-center text-white">
                      <ShieldAlert className="w-6 h-6 text-red-400 mb-1.5" aria-hidden="true" />
                      <div className="text-xs font-mono font-bold text-red-300">
                        {target.lock?.errorCode}
                      </div>
                      <div className="text-xs mt-1 max-w-[260px] leading-relaxed">
                        {target.lock?.errorMessage}
                      </div>
                    </div>
                  )}
                </div>

                {/* Action Footer */}
                <div className="px-4 py-3 border-t border-[#DDE4DF] bg-white flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedUsername(target.username)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#DDE4DF] text-[#16211B] rounded-lg hover:bg-[#EFF3F0]"
                  >
                    <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                    화면 크게 보기
                  </button>

                  {isLocked ? (
                    <button
                      type="button"
                      onClick={() => handleUnlock(target)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#1E5C45] text-white rounded-lg hover:bg-[#164634]"
                    >
                      <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                      잠금 해제
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        setLockTarget({ username: target.username, name: target.name })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-red-200 text-red-700 rounded-lg hover:bg-red-50"
                    >
                      <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      오류코드 잠금
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Enlarged Real-Time Screen Mirror Modal */}
      {selectedTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="live-modal-title"
        >
          <div className="bg-white border border-[#DDE4DF] rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#DDE4DF] flex items-center justify-between gap-4 bg-[#F8FAF8]">
              <div className="flex items-center gap-2 min-w-0">
                <Monitor className="w-4 h-4 text-[#1E5C45] shrink-0" aria-hidden="true" />
                <h3 id="live-modal-title" className="font-bold text-sm sm:text-base text-[#16211B] truncate">
                  {selectedTarget.name} ({selectedTarget.username}) 실시간 화면
                </h3>
                <span className="text-xs font-mono text-[#526058] hidden sm:inline">
                  {selectedTarget.activity?.currentPath ?? '/staff/animals'}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {selectedTarget.lock?.locked ? (
                  <button
                    type="button"
                    onClick={() => handleUnlock(selectedTarget)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-[#1E5C45] text-white rounded-lg hover:bg-[#164634]"
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    잠금 해제
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      setLockTarget({
                        username: selectedTarget.username,
                        name: selectedTarget.name,
                      })
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-red-600 text-white rounded-lg hover:bg-red-700"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    오류코드 잠금
                  </button>
                )}
                <button
                  type="button"
                  aria-label="실시간 화면 닫기"
                  onClick={() => setSelectedUsername(null)}
                  className="p-1.5 text-[#526058] hover:text-[#16211B] rounded-lg hover:bg-[#EFF3F0]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="relative flex-1 overflow-y-auto bg-[#F8FAF8] flex flex-col sm:flex-row min-h-[420px]">
              {/* Mirrored Employee Sidebar */}
              <div className="w-full sm:w-48 bg-white border-b sm:border-b-0 sm:border-r border-[#DDE4DF] p-3 space-y-1 shrink-0">
                <div className="px-2 pb-2 mb-2 border-b border-[#DDE4DF]">
                  <div className="text-[11px] text-[#526058]">
                    {selectedTarget.role === 'admin' ? '일반 관리자' : '직원'}
                  </div>
                  <div className="text-sm font-bold text-[#16211B]">{selectedTarget.name}</div>
                </div>
                {(Object.keys(MENU_META) as StaffMenu[]).map((mKey) => {
                  const Icon = MENU_META[mKey].icon;
                  const active = (selectedTarget.activity?.currentMenu ?? 'animals') === mKey;
                  return (
                    <div
                      key={mKey}
                      className={`flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium ${
                        active
                          ? 'bg-[#E6F0EC] text-[#1E5C45] font-semibold'
                          : 'text-[#526058]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{MENU_META[mKey].label}</span>
                    </div>
                  );
                })}
              </div>

              {/* Mirrored Active Workspace */}
              <div className="flex-1 p-5 space-y-4">
                {selectedTarget.activity ? (
                  <>
                    <div className="bg-white border border-[#DDE4DF] rounded-xl p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-base font-bold text-[#16211B]">
                          {selectedTarget.snapshot?.menuLabel ??
                            MENU_META[selectedTarget.activity.currentMenu].label}
                        </div>
                        <span className="text-xs font-mono text-[#526058]">
                          해상도 {selectedTarget.snapshot?.viewport || '미확인'}
                        </span>
                      </div>
                      <div className="text-sm text-[#1E5C45] font-medium">
                        최근 동작: {selectedTarget.activity.lastAction}
                      </div>
                      <div className="flex flex-wrap gap-3 text-xs text-[#526058]">
                        <span>항목 수: {selectedTarget.snapshot?.itemCount ?? 0}건</span>
                        {selectedTarget.snapshot?.activeFilter && (
                          <span>필터: {selectedTarget.snapshot.activeFilter}</span>
                        )}
                        {selectedTarget.snapshot?.searchText && (
                          <span>검색어: {selectedTarget.snapshot.searchText}</span>
                        )}
                        <span>
                          갱신: {new Date(selectedTarget.activity.updatedAtMs).toLocaleString('ko-KR')}
                        </span>
                      </div>
                    </div>

                    {selectedTarget.snapshot?.draftSummary && (
                      <div className="bg-[#E6F0EC] border border-[#1E5C45]/25 rounded-xl p-4 text-sm text-[#16211B]">
                        <div className="text-xs font-semibold text-[#1E5C45] mb-1">
                          현재 입력·작성 중인 내용
                        </div>
                        {selectedTarget.snapshot.draftSummary}
                      </div>
                    )}

                    {selectedTarget.snapshot?.itemsPreview &&
                      selectedTarget.snapshot.itemsPreview.length > 0 && (
                        <div className="bg-white border border-[#DDE4DF] rounded-xl overflow-hidden">
                          <div className="px-4 py-2.5 border-b border-[#DDE4DF] bg-[#F8FAF8] text-xs font-semibold text-[#526058]">
                            현재 화면에 표시 중인 항목 미리보기
                          </div>
                          <div className="divide-y divide-[#DDE4DF]">
                            {selectedTarget.snapshot.itemsPreview.map((item, i) => (
                              <div
                                key={i}
                                className="px-4 py-2.5 flex items-center justify-between gap-3 text-sm"
                              >
                                <span className="font-semibold text-[#16211B] truncate">
                                  {item.primary}
                                </span>
                                <span className="text-xs text-[#526058] truncate">
                                  {item.secondary}
                                </span>
                                {item.badge && (
                                  <span className="px-2 py-0.5 text-[11px] rounded bg-[#EFF3F0] text-[#16211B] shrink-0">
                                    {item.badge}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                    {selectedTarget.snapshot?.recentActions &&
                      selectedTarget.snapshot.recentActions.length > 0 && (
                        <div className="bg-white border border-[#DDE4DF] rounded-xl p-4 space-y-2">
                          <div className="text-xs font-semibold text-[#526058]">최근 활동 기록</div>
                          <ul className="space-y-1 text-xs text-[#16211B]">
                            {selectedTarget.snapshot.recentActions.map((act, idx) => (
                              <li key={idx} className="font-mono">
                                • {act}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                  </>
                ) : (
                  <div className="h-full flex items-center justify-center text-sm text-[#526058]">
                    이 계정은 아직 업무시스템에 접속하지 않았습니다.
                  </div>
                )}
              </div>

              {selectedTarget.lock?.locked && (
                <div className="absolute inset-0 bg-[#16211B]/85 flex flex-col items-center justify-center p-6 text-center text-white">
                  <ShieldAlert className="w-10 h-10 text-red-400 mb-3" aria-hidden="true" />
                  <div className="px-3 py-1 rounded bg-red-600/30 border border-red-400/50 text-sm font-mono font-bold text-red-200 mb-2">
                    오류코드: {selectedTarget.lock.errorCode}
                  </div>
                  <p className="text-sm max-w-md leading-relaxed">
                    {selectedTarget.lock.errorMessage}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {lockTarget && (
        <LockModal
          targetUsername={lockTarget.username}
          targetName={lockTarget.name}
          superAdminUsername={superAdminUsername}
          onClose={() => setLockTarget(null)}
          onSuccess={(msg) => setFeedback(msg)}
        />
      )}
    </div>
  );
};
