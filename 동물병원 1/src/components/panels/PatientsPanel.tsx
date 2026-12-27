import React, { useMemo, useState } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import {
  createPatient,
  deletePatient,
  updatePatientStatus,
} from '../../services/firestoreService';
import type { PatientRecord } from '../../types/center';
import { PATIENT_SEVERITIES, type PatientSeverity } from '../../utils/validators';

interface PatientsPanelProps {
  patients: PatientRecord[];
  loading: boolean;
  operatorName: string;
}

const SEVERITY_STYLE: Record<PatientSeverity, string> = {
  경증: 'text-[#1E5C45] bg-[#E6F0EC]',
  치료중: 'text-[#B45309] bg-amber-50',
  집중치료: 'text-red-700 bg-red-50',
  회복완료: 'text-[#526058] bg-[#EFF3F0]',
};

export const PatientsPanel: React.FC<PatientsPanelProps> = ({
  patients,
  loading,
  operatorName,
}) => {
  const [animalName, setAnimalName] = useState('');
  const [species, setSpecies] = useState('');
  const [symptomReason, setSymptomReason] = useState('');
  const [severity, setSeverity] = useState<PatientSeverity>('치료중');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState('');
  const [filterSeverity, setFilterSeverity] = useState<'전체' | PatientSeverity>('전체');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filteredPatients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return patients.filter((item) => {
      if (filterSeverity !== '전체' && item.severity !== filterSeverity) return false;
      if (!q) return true;
      return (
        item.animalName.toLowerCase().includes(q) ||
        item.species.toLowerCase().includes(q) ||
        item.symptomReason.toLowerCase().includes(q)
      );
    });
  }, [patients, search, filterSeverity]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await createPatient({
        animalName,
        species,
        symptomReason,
        severity,
        recordedBy: operatorName,
      });
      setAnimalName('');
      setSpecies('');
      setSymptomReason('');
      setSeverity('치료중');
    } catch (err) {
      setError(err instanceof Error ? err.message : '환자 등록 중 오류가 발생했습니다.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (patient: PatientRecord, nextSeverity: PatientSeverity) => {
    try {
      await updatePatientStatus(patient.id, {
        animalName: patient.animalName,
        species: patient.species,
        symptomReason: patient.symptomReason,
        severity: nextSeverity,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : '상태 변경 중 오류가 발생했습니다.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deletePatient(id);
      setConfirmDeleteId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : '환자 삭제 중 오류가 발생했습니다.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-[#16211B]">환자현황</h2>
          <p className="text-sm text-[#526058]">
            리브 동물병원에 내원한 동물들이 왜, 어디가 아파서 왔는지 기록하고 관리합니다.
          </p>
        </div>
        <div className="text-sm font-medium text-[#526058] tabular-nums">
          등록 환자 {patients.length}건
        </div>
      </div>

      <form
        onSubmit={handleCreate}
        className="bg-white border border-[#DDE4DF] rounded-xl p-5 space-y-4"
      >
        <div className="text-sm font-bold text-[#16211B]">내원 환자 등록</div>
        {error && (
          <div
            role="alert"
            className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label
              htmlFor="patient-animal-name"
              className="block text-xs font-medium text-[#526058] mb-1"
            >
              동물 이름
            </label>
            <input
              id="patient-animal-name"
              type="text"
              value={animalName}
              onChange={(e) => setAnimalName(e.target.value)}
              placeholder="예: 초코"
              className="w-full px-3 py-2 bg-white border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
            />
          </div>
          <div>
            <label
              htmlFor="patient-species"
              className="block text-xs font-medium text-[#526058] mb-1"
            >
              종류
            </label>
            <input
              id="patient-species"
              type="text"
              value={species}
              onChange={(e) => setSpecies(e.target.value)}
              placeholder="예: 고양이 (코숏)"
              className="w-full px-3 py-2 bg-white border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
            />
          </div>
          <div>
            <label
              htmlFor="patient-severity"
              className="block text-xs font-medium text-[#526058] mb-1"
            >
              진료 상태
            </label>
            <select
              id="patient-severity"
              value={severity}
              onChange={(e) => setSeverity(e.target.value as PatientSeverity)}
              className="w-full px-3 py-2 bg-white border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
            >
              {PATIENT_SEVERITIES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="patient-symptom"
            className="block text-xs font-medium text-[#526058] mb-1"
          >
            내원 사유 및 아픈 부위 / 증상
          </label>
          <textarea
            id="patient-symptom"
            rows={2}
            value={symptomReason}
            onChange={(e) => setSymptomReason(e.target.value)}
            placeholder="어떤 증상으로 어디가 아파서 내원했는지 상세히 입력해 주세요."
            className="w-full px-3 py-2 bg-white border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#1E5C45] text-white text-sm font-semibold rounded-lg hover:bg-[#164634] disabled:opacity-60"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            {saving ? '등록 중...' : '환자 등록'}
          </button>
        </div>
      </form>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EFF3F0] rounded-lg">
          {(['전체', ...PATIENT_SEVERITIES] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilterSeverity(tab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                filterSeverity === tab
                  ? 'bg-white text-[#16211B] shadow-xs'
                  : 'text-[#526058] hover:text-[#16211B]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            className="w-4 h-4 text-[#526058] absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="환자 검색"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="이름, 증상 검색..."
            className="w-full pl-9 pr-3 py-2 bg-white border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
          />
        </div>
      </div>

      <div className="space-y-3">
        {loading ? (
          <div className="bg-white border border-[#DDE4DF] rounded-xl p-6 space-y-3">
            <div className="h-12 bg-[#EFF3F0] rounded animate-pulse" />
            <div className="h-12 bg-[#EFF3F0] rounded animate-pulse" />
          </div>
        ) : filteredPatients.length === 0 ? (
          <div className="bg-white border border-[#DDE4DF] rounded-xl p-10 text-center text-sm text-[#526058]">
            등록된 환자 기록이 없습니다.
          </div>
        ) : (
          filteredPatients.map((patient) => (
            <article
              key={patient.id}
              className="bg-white border border-[#DDE4DF] rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 flex-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-base font-bold text-[#16211B]">{patient.animalName}</span>
                  <span className="text-xs text-[#526058]">{patient.species}</span>
                  <span
                    className={`px-2 py-0.5 text-xs font-medium rounded ${SEVERITY_STYLE[patient.severity]}`}
                  >
                    {patient.severity}
                  </span>
                </div>
                <p className="text-sm text-[#16211B] leading-relaxed">{patient.symptomReason}</p>
                <div className="text-xs text-[#526058] tabular-nums">
                  기록자: {patient.recordedBy} ·{' '}
                  {new Date(patient.createdAtMs).toLocaleString('ko-KR')}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <select
                  aria-label={`${patient.animalName} 진료 상태 변경`}
                  value={patient.severity}
                  onChange={(e) =>
                    handleStatusChange(patient, e.target.value as PatientSeverity)
                  }
                  className="px-2.5 py-1.5 bg-[#F8FAF8] border border-[#DDE4DF] rounded-lg text-xs font-medium text-[#16211B]"
                >
                  {PATIENT_SEVERITIES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>

                {confirmDeleteId === patient.id ? (
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleDelete(patient.id)}
                      className="px-2.5 py-1.5 text-xs font-semibold bg-red-600 text-white rounded-lg hover:bg-red-700"
                    >
                      삭제 확인
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2.5 py-1.5 text-xs font-medium border border-[#DDE4DF] text-[#526058] rounded-lg hover:bg-[#EFF3F0]"
                    >
                      취소
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    aria-label={`${patient.animalName} 환자 삭제`}
                    onClick={() => setConfirmDeleteId(patient.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-red-200 text-red-700 rounded-lg hover:bg-red-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    삭제
                  </button>
                )}
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
};
