import React, { useEffect } from 'react';
import { ShieldAlert } from 'lucide-react';
import type { StaffLockRecord } from '../types/center';

interface ErrorLockOverlayProps {
  lock: StaffLockRecord;
}

export const ErrorLockOverlay: React.FC<ErrorLockOverlayProps> = ({ lock }) => {
  useEffect(() => {
    const blockKeys = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('keydown', blockKeys, true);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', blockKeys, true);
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="lock-error-title"
      aria-describedby="lock-error-desc"
      className="fixed inset-0 z-[100] bg-[#16211B]/95 backdrop-blur-sm flex items-center justify-center p-4 select-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="max-w-md w-full bg-white border border-red-200 rounded-2xl p-7 text-center shadow-2xl space-y-5">
        <div className="w-14 h-14 mx-auto rounded-full bg-red-50 border border-red-200 flex items-center justify-center text-red-600">
          <ShieldAlert className="w-7 h-7" aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-red-50 border border-red-200 text-xs font-mono font-bold text-red-700 tracking-wide">
            오류코드: {lock.errorCode}
          </div>
          <h1 id="lock-error-title" className="text-xl font-bold text-[#16211B]">
            시스템 이용이 일시 제한되었습니다
          </h1>
          <p id="lock-error-desc" className="text-sm text-[#526058] leading-relaxed">
            {lock.errorMessage}
          </p>
        </div>

        <div className="bg-[#F8FAF8] border border-[#DDE4DF] rounded-xl p-4 text-xs text-[#526058] space-y-1 text-left">
          <div className="flex justify-between gap-2">
            <span>대상 계정</span>
            <span className="font-mono font-semibold text-[#16211B]">{lock.username}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span>제한 시각</span>
            <span className="font-mono text-[#16211B]">
              {new Date(lock.updatedAtMs).toLocaleString('ko-KR')}
            </span>
          </div>
        </div>

        <p className="text-xs text-red-700 font-medium leading-relaxed">
          슈퍼 관리자가 잠금을 해제할 때까지 모든 화면과 기능 사용이 중단됩니다.
        </p>
      </div>
    </div>
  );
};
