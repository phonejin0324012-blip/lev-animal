import React, { useMemo, useState } from 'react';
import { Eye, EyeOff, Lock, Shield, Trash2, Unlock, UserPlus } from 'lucide-react';
import {
  clearStaffLock,
  createStaffAccount,
  deleteStaffAccount,
  updateStaffRole,
} from '../../services/firestoreService';
import type { StaffLockRecord, StaffRecord } from '../../types/center';
import {
  normalizeUsernameInput,
  type AssignableRole,
} from '../../utils/validators';
import { LockModal } from './LockModal';

interface StaffManagementPanelProps {
  adminToken: string;
  superAdminUsername: string;
  staffList: StaffRecord[];
  locks: StaffLockRecord[];
  loading: boolean;
}

export const StaffManagementPanel: React.FC<StaffManagementPanelProps> = ({
  adminToken,
  superAdminUsername,
  staffList,
  locks,
  loading,
}) => {
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<AssignableRole>('staff');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const [updatingRoleId, setUpdatingRoleId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [lockTarget, setLockTarget] = useState<{ username: string; name: string } | null>(null);

  const lockMap = useMemo(
    () => new Map(locks.map((l) => [l.username.toLowerCase(), l])),
    [locks],
  );

  const adminCount = useMemo(
    () => staffList.filter((s) => s.role === 'admin').length,
    [staffList],
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSaving(true);
    try {
      const normalizedId = normalizeUsernameInput(username);
      await createStaffAccount(adminToken, {
        name,
        username: normalizedId,
        password,
        role,
      });
      const roleLabel = role === 'admin' ? '일반 관리자 (동물 등록 가능)' : '직원';
      setSuccessMsg(
        `'${name.trim()}' (${normalizedId}) 계정이 ${roleLabel} 권한으로 등록되었습니다.`,
      );
      setName('');
      setUsername('');
      setPassword('');
      setRole('staff');
    } catch (err) {
      setError(err instanceof Error ? err.message : '계정 등록 중 오류가 발생했습니다.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleRole = async (staff: StaffRecord) => {
    setError('');
    setSuccessMsg('');
    const nextRole: AssignableRole = staff.role === 'admin' ? 'staff' : 'admin';
    setUpdatingRoleId(staff.id);
    try {
      await updateStaffRole(staff.id, staff.username, nextRole);
      setSuccessMsg(
        `'${staff.name}' (${staff.username}) 계정의 권한을 ${
          nextRole === 'admin' ? '일반 관리자(동물 등록 가능)' : '일반 직원'
        }(으)로 변경했습니다.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : '권한 변경 중 오류가 발생했습니다.');
    } finally {
      setUpdatingRoleId(null);
    }
  };

  const handleUnlock = async (staff: StaffRecord) => {
    setError('');
    setSuccessMsg('');
    try {
      await clearStaffLock({
        username: staff.username,
        targetName: staff.name,
        lockedBy: superAdminUsername,
      });
      setSuccessMsg(`'${staff.name}' (${staff.username}) 계정의 오류코드 잠금을 해제했습니다.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : '잠금 해제 중 오류가 발생했습니다.');
    }
  };

  const handleDelete = async (staff: StaffRecord) => {
    setError('');
    setSuccessMsg('');
    try {
      await deleteStaffAccount(staff.id, staff.username);
      setConfirmDeleteId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : '계정 삭제 중 오류가 발생했습니다.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-[#16211B]">직원 및 어드민 관리</h2>
          <p className="text-sm text-[#526058]">
            새 직원 또는 일반 어드민 계정을 추가하거나 기존 직원의 권한을 일반 어드민(동물 등록 가능)으로 부여·회수합니다.
          </p>
        </div>
        <div className="text-sm font-medium text-[#526058] tabular-nums">
          총 {staffList.length}명 (일반 관리자 {adminCount}명)
        </div>
      </div>

      <form
        onSubmit={handleCreate}
        className="bg-white border border-[#DDE4DF] rounded-xl p-5 space-y-4"
      >
        <div className="text-sm font-bold text-[#16211B]">신규 직원 / 일반 어드민 등록</div>

        {error && (
          <div
            role="alert"
            className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700"
          >
            {error}
          </div>
        )}
        {successMsg && (
          <div
            role="status"
            className="p-3 bg-[#E6F0EC] border border-[#1E5C45]/25 rounded-lg text-sm text-[#1E5C45]"
          >
            {successMsg}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label htmlFor="staff-name" className="block text-xs font-medium text-[#526058] mb-1">
              이름
            </label>
            <input
              id="staff-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="예: 김하늘"
              className="w-full px-3 py-2 bg-white border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
            />
          </div>
          <div>
            <label
              htmlFor="staff-username"
              className="block text-xs font-medium text-[#526058] mb-1"
            >
              아이디 (영문 소문자·숫자)
            </label>
            <input
              id="staff-username"
              type="text"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="예: haneul"
              className="w-full px-3 py-2 bg-white border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
            />
          </div>
          <div>
            <label
              htmlFor="staff-password"
              className="block text-xs font-medium text-[#526058] mb-1"
            >
              비밀번호 (4자 이상)
            </label>
            <div className="relative">
              <input
                id="staff-password"
                type={showPassword ? 'text' : 'password'}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="초기 비밀번호 입력"
                className="w-full pl-3 pr-10 py-2 bg-white border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? '비밀번호 숨기기' : '비밀번호 보기'}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#526058] hover:text-[#16211B] rounded"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
          <div>
            <label htmlFor="staff-role" className="block text-xs font-medium text-[#526058] mb-1">
              계정 권한
            </label>
            <select
              id="staff-role"
              value={role}
              onChange={(e) => setRole(e.target.value as AssignableRole)}
              className="w-full px-3 py-2 bg-white border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
            >
              <option value="staff">직원 (열람 전용)</option>
              <option value="admin">일반 어드민 (동물 등록 가능)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <p className="text-xs text-[#526058]">
            일반 어드민 계정은 동물현황에서 <span className="font-semibold text-[#16211B]">신규 동물 등록</span>까지만 가능하며, 수정·삭제 및 계정 관리는 슈퍼 관리자만 가능합니다.
          </p>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 bg-[#1E5C45] text-white text-sm font-semibold rounded-lg hover:bg-[#164634] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-4 h-4" aria-hidden="true" />
            {saving ? '등록 중...' : role === 'admin' ? '어드민 등록' : '직원 등록'}
          </button>
        </div>
      </form>

      <div className="bg-white border border-[#DDE4DF] rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3">
            <div className="h-9 bg-[#EFF3F0] rounded animate-pulse" />
            <div className="h-9 bg-[#EFF3F0] rounded animate-pulse" />
          </div>
        ) : staffList.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#526058]">
            아직 등록된 직원 계정이 없습니다. 위 양식에서 첫 직원을 등록해 보세요.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#DDE4DF] bg-[#F8FAF8] text-xs font-semibold text-[#526058]">
                  <th className="py-3 px-4">이름</th>
                  <th className="py-3 px-4">로그인 아이디</th>
                  <th className="py-3 px-4">권한</th>
                  <th className="py-3 px-4">상태</th>
                  <th className="py-3 px-4">등록일</th>
                  <th className="py-3 px-4 text-right">관리</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDE4DF] text-sm">
                {staffList.map((staff) => {
                  const lock = lockMap.get(staff.username.toLowerCase());
                  const isLocked = Boolean(lock?.locked);
                  const isAdmin = staff.role === 'admin';
                  return (
                    <tr key={staff.id} className="hover:bg-[#F8FAF8]">
                      <td className="py-3 px-4 font-semibold text-[#16211B] whitespace-nowrap">
                        {staff.name}
                      </td>
                      <td className="py-3 px-4 font-mono-num text-[#16211B] whitespace-nowrap">
                        {staff.username}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded ${
                            isAdmin
                              ? 'bg-sky-50 text-sky-700 border border-sky-200'
                              : 'bg-[#EFF3F0] text-[#526058]'
                          }`}
                        >
                          {isAdmin ? '일반 관리자' : '직원'}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {isLocked ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-mono font-semibold bg-red-50 text-red-700 border border-red-200 rounded">
                            잠금: {lock?.errorCode}
                          </span>
                        ) : (
                          <span className="inline-block px-2 py-0.5 text-xs font-medium bg-[#E6F0EC] text-[#1E5C45] rounded">
                            정상
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono-num text-[#526058] whitespace-nowrap">
                        {new Date(staff.createdAtMs).toLocaleDateString('ko-KR')}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {confirmDeleteId === staff.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDelete(staff)}
                              className="px-2.5 py-1 text-xs font-semibold bg-red-600 text-white rounded hover:bg-red-700"
                            >
                              삭제 확인
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2.5 py-1 text-xs font-medium border border-[#DDE4DF] text-[#526058] rounded hover:bg-[#EFF3F0]"
                            >
                              취소
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={updatingRoleId === staff.id}
                              onClick={() => handleToggleRole(staff)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium border rounded transition-colors disabled:opacity-60 ${
                                isAdmin
                                  ? 'border-[#DDE4DF] text-[#526058] hover:bg-[#EFF3F0]'
                                  : 'border-sky-200 text-sky-700 hover:bg-sky-50'
                              }`}
                            >
                              <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                              {updatingRoleId === staff.id
                                ? '변경 중'
                                : isAdmin
                                  ? '직원으로 변경'
                                  : '어드민 부여'}
                            </button>
                            {isLocked ? (
                              <button
                                type="button"
                                onClick={() => handleUnlock(staff)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-[#1E5C45] text-white rounded hover:bg-[#164634]"
                              >
                                <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                                잠금 해제
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  setLockTarget({ username: staff.username, name: staff.name })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium border border-amber-200 text-amber-800 bg-amber-50 rounded hover:bg-amber-100"
                              >
                                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                                오류코드 잠금
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label={`${staff.name} 계정 삭제`}
                              onClick={() => setConfirmDeleteId(staff.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium border border-red-200 text-red-700 rounded hover:bg-red-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              삭제
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {lockTarget && (
        <LockModal
          targetUsername={lockTarget.username}
          targetName={lockTarget.name}
          superAdminUsername={superAdminUsername}
          onClose={() => setLockTarget(null)}
          onSuccess={(msg) => setSuccessMsg(msg)}
        />
      )}
    </div>
  );
};
