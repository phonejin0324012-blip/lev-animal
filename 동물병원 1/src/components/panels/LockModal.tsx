import React, { useState } from 'react';
import { Lock, X } from 'lucide-react';
import { ERROR_CODE_PRESETS } from '../../utils/validators';
import { setStaffLock } from '../../services/firestoreService';

interface LockModalProps {
  targetUsername: string;
  targetName: string;
  superAdminUsername: string;
  onClose: () => void;
  onSuccess?: (message: string) => void;
}

export const LockModal: React.FC<LockModalProps> = ({
  targetUsername,
  targetName,
  superAdminUsername,
  onClose,
  onSuccess,
}) => {
  const [errorCode, setErrorCode] = useState<string>(ERROR_CODE_PRESETS[0].code);
  const [errorMessage, setErrorMessage] = useState<string>(ERROR_CODE_PRESETS[0].message);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await setStaffLock({
        username: targetUsername,
        targetName,
        errorCode,
        errorMessage,
        lockedBy: superAdminUsername,
      });
      onSuccess?.(`'${targetName}' (${targetUsername}) 계정에 오류코드 ${errorCode.trim()} 잠금을 적용했습니다.`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '잠금 설정 중 오류가 발생했습니다.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lock-modal-title"
    >
      <div className="bg-white border border-[#DDE4DF] rounded-2xl max-w-md w-full p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-red-700">
            <Lock className="w-4 h-4" aria-hidden="true" />
            <h3 id="lock-modal-title" className="text-lg font-bold text-[#16211B]">
              직원 오류코드 잠금
            </h3>
          </div>
          <button
            type="button"
            aria-label="잠금 창 닫기"
            onClick={onClose}
            className="p-1.5 text-[#526058] hover:text-[#16211B] rounded-lg hover:bg-[#EFF3F0]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[#526058] leading-relaxed">
          <span className="font-semibold text-[#16211B]">{targetName}</span> ({targetUsername})
          계정 화면에 즉시 오류코드 잠금창을 띄웁니다. 슈퍼 관리자가 해제하기 전까지 아무 작업도 할 수 없습니다.
        </p>

        {error && (
          <div
            role="alert"
            className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <div className="space-y-1.5">
          <div className="text-xs font-medium text-[#526058]">빠른 오류코드 선택</div>
          <div className="flex flex-wrap gap-1.5">
            {ERROR_CODE_PRESETS.map((preset) => (
              <button
                key={preset.code}
                type="button"
                onClick={() => {
                  setErrorCode(preset.code);
                  setErrorMessage(preset.message);
                }}
                className={`px-2.5 py-1 rounded text-xs font-mono border transition-colors ${
                  errorCode === preset.code
                    ? 'bg-red-600 text-white border-red-600'
                    : 'bg-[#F8FAF8] text-[#16211B] border-[#DDE4DF] hover:bg-[#EFF3F0]'
                }`}
              >
                {preset.code}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label htmlFor="lock-code" className="block text-xs font-medium text-[#526058] mb-1">
              오류코드
            </label>
            <input
              id="lock-code"
              type="text"
              value={errorCode}
              onChange={(e) => setErrorCode(e.target.value)}
              placeholder="예: ERR-503"
              className="w-full px-3 py-2 border border-[#DDE4DF] rounded-lg text-sm font-mono focus:outline-none focus:border-red-600"
            />
          </div>

          <div>
            <label htmlFor="lock-message" className="block text-xs font-medium text-[#526058] mb-1">
              화면에 표시할 안내 문구
            </label>
            <textarea
              id="lock-message"
              rows={3}
              value={errorMessage}
              onChange={(e) => setErrorMessage(e.target.value)}
              className="w-full px-3 py-2 border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-red-600"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-[#DDE4DF] text-sm font-medium text-[#526058] rounded-lg hover:bg-[#EFF3F0]"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 bg-red-600 text-white text-sm font-semibold rounded-lg hover:bg-red-700 disabled:opacity-60"
            >
              {saving ? '적용 중...' : '오류코드 잠금 실행'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
