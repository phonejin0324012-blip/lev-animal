import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  createFuneral,
  deleteFuneral,
  updateFuneral,
} from '../../services/firestoreService';
import type { FuneralRecord } from '../../types/center';
import {
  FUNERAL_SERVICE_TYPES,
  FUNERAL_STATUSES,
  type FuneralServiceType,
  type FuneralStatus,
} from '../../utils/validators';

interface FuneralsPanelProps {
  funerals: FuneralRecord[];
  loading: boolean;
  operatorName: string;
}

const STATUS_STYLE: Record<FuneralStatus, string> = {
  예약접수: 'text-[#B45309] bg-amber-50',
  진행중: 'text-sky-700 bg-sky-50',
  안치완료: 'text-[#1E5C45] bg-[#E6F0EC]',
};

export const FuneralsPanel: React.FC<FuneralsPanelProps> = ({
  funerals,
  loading,
  operatorName,
}) => {
  const [animalName, setAnimalName] = useState('');
  const [species, setSpecies] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [serviceType, setServiceType] = useState<FuneralServiceType>('기본장례');
  const [status, setStatus] = useState<FuneralStatus>('예약접수');
  const [memo, setMemo] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await createFuneral({
        animalName,
        species,
        guardianName,
        scheduledAt,
        serviceType,
        status,
        memo,
        registeredBy: operatorName,
      });
      setAnimalName('');
      setSpecies('');
      setGuardianName('');
      setScheduledAt('');
      setServiceType('기본장례');
      setStatus('예약접수');
      setMemo('');
    } catch (err) {
      setError(err instanceof Error ? err.message : '장례 정보 등록 중 오류가 발생했습니다.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (record: FuneralRecord, nextStatus: FuneralStatus) => {
    try {
      await updateFuneral(record.id, {
        animalName: record.animalName,
        species: record.species,
        guardianName: record.guardianName,
        scheduledAt: record.scheduledAt,
        serviceType: record.serviceType,
        status: nextStatus,
        memo: record.memo,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : '진행 상태 변경 중 오류가 발생했습니다.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteFuneral(id);
      setConfirmDeleteId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : '삭제 중 오류가 발생했습니다.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-[#16211B]">장례관리</h2>
          <p className="text-sm text-[#526058]">
            장례를 진행할 동물 정보와 보호자, 일정, 장례 유형을 등록하고 진행 현황을 확인합니다.
          </p>
        </div>
        <div className="text-sm font-medium text-[#526058] tabular-nums">
          등록 건수 {funerals.length}건
        </div>
      </div>

      <form
        onSubmit={handleCreate}
        className="bg-white border border-[#DDE4DF] rounded-xl p-5 space-y-4"
      >
        <div className="text-sm font-bold text-[#16211B]">장례 대상 동물 등록</div>
        {error && (
          <div
            role="alert"
            className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label
              htmlFor="funeral-animal"
              className="block text-xs font-medium text-[#526058] mb-1"
            >
              동물 이름
            </label>
            <input
              id="funeral-animal"
              type="text"
              value={animalName}
              onChange={(e) => setAnimalName(e.target.value)}
              placeholder="예: 해피"
              className="w-full px-3 py-2 bg-white border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
            />
          </div>
          <div>
            <label
              htmlFor="funeral-species"
              className="block text-xs font-medium text-[#526058] mb-1"
            >
              종류
            </label>
            <input
              id="funeral-species"
              type="text"
              value={species}
              onChange={(e) => setSpecies(e.target.value)}
              placeholder="예: 강아지 (푸들)"
              className="w-full px-3 py-2 bg-white border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
            />
          </div>
          <div>
            <label
              htmlFor="funeral-guardian"
              className="block text-xs font-medium text-[#526058] mb-1"
            >
              보호자 성함
            </label>
            <input
              id="funeral-guardian"
              type="text"
              value={guardianName}
              onChange={(e) => setGuardianName(e.target.value)}
              placeholder="예: 이민수"
              className="w-full px-3 py-2 bg-white border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
            />
          </div>
          <div>
            <label
              htmlFor="funeral-schedule"
              className="block text-xs font-medium text-[#526058] mb-1"
            >
              장례 일시
            </label>
            <input
              id="funeral-schedule"
              type="text"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              placeholder="예: 2026-12-19 14:00"
              className="w-full px-3 py-2 bg-white border border-[#DDE4DF] rounded-lg text-sm font-mono-num focus:outline-none focus:border-[#1E5C45]"
            />
          </div>
          <div>
            <label htmlFor="funeral-type" className="block text-xs font-medium text-[#526058] mb-1">
              장례 유형
            </label>
            <select
              id="funeral-type"
              value={serviceType}
              onChange={(e) => setServiceType(e.target.value as FuneralServiceType)}
              className="w-full px-3 py-2 bg-white border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
            >
              {FUNERAL_SERVICE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="funeral-status"
              className="block text-xs font-medium text-[#526058] mb-1"
            >
              진행 상태
            </label>
            <select
              id="funeral-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as FuneralStatus)}
              className="w-full px-3 py-2 bg-white border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
            >
              {FUNERAL_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
          <div className="flex-1">
            <label htmlFor="funeral-memo" className="block text-xs font-medium text-[#526058] mb-1">
              추모 메모 / 요청사항 (선택)
            </label>
            <input
              id="funeral-memo"
              type="text"
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              placeholder="헌화 요청, 유골함 종류 등"
              className="w-full px-3 py-2 bg-white border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 bg-[#1E5C45] text-white text-sm font-semibold rounded-lg hover:bg-[#164634] disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            {saving ? '등록 중...' : '장례 등록'}
          </button>
        </div>
      </form>

      <div className="bg-white border border-[#DDE4DF] rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3">
            <div className="h-10 bg-[#EFF3F0] rounded animate-pulse" />
            <div className="h-10 bg-[#EFF3F0] rounded animate-pulse" />
          </div>
        ) : funerals.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#526058]">
            등록된 장례 일정이 없습니다. 위 양식에서 장례 대상 동물을 등록해 주세요.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#DDE4DF] bg-[#F8FAF8] text-xs font-semibold text-[#526058]">
                  <th className="py-3 px-4">동물 이름</th>
                  <th className="py-3 px-4">종류</th>
                  <th className="py-3 px-4">보호자</th>
                  <th className="py-3 px-4">장례 일시</th>
                  <th className="py-3 px-4">장례 유형</th>
                  <th className="py-3 px-4">진행 상태</th>
                  <th className="py-3 px-4">메모</th>
                  <th className="py-3 px-4 text-right">관리</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDE4DF] text-sm">
                {funerals.map((item) => (
                  <tr key={item.id} className="hover:bg-[#F8FAF8]">
                    <td className="py-3 px-4 font-semibold text-[#16211B] whitespace-nowrap">
                      {item.animalName}
                    </td>
                    <td className="py-3 px-4 text-[#16211B] whitespace-nowrap">{item.species}</td>
                    <td className="py-3 px-4 text-[#16211B] whitespace-nowrap">
                      {item.guardianName}
                    </td>
                    <td className="py-3 px-4 font-mono-num text-[#526058] whitespace-nowrap">
                      {item.scheduledAt}
                    </td>
                    <td className="py-3 px-4 text-[#526058] whitespace-nowrap">
                      {item.serviceType}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <select
                        aria-label={`${item.animalName} 장례 상태 변경`}
                        value={item.status}
                        onChange={(e) =>
                          handleStatusChange(item, e.target.value as FuneralStatus)
                        }
                        className={`px-2 py-1 text-xs font-medium rounded border border-[#DDE4DF] ${STATUS_STYLE[item.status]}`}
                      >
                        {FUNERAL_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 text-[#526058] max-w-xs truncate">
                      {item.memo || '-'}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {confirmDeleteId === item.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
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
                        <button
                          type="button"
                          aria-label={`${item.animalName} 장례 기록 삭제`}
                          onClick={() => setConfirmDeleteId(item.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium border border-red-200 text-red-700 rounded hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          삭제
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
