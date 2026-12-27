import React, { useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { createAnimal, deleteAnimal, updateAnimal } from '../../services/firestoreService';
import type { AnimalRecord } from '../../types/center';
import {
  ANIMAL_GENDERS,
  ANIMAL_STATUSES,
  type AnimalGender,
  type AnimalStatus,
} from '../../utils/validators';

interface AnimalsPanelActivityPatch {
  searchText?: string;
  activeFilter?: string;
  draftSummary?: string;
}

interface AnimalsPanelProps {
  animals: AnimalRecord[];
  loading: boolean;
  canCreate: boolean;
  canEditDelete: boolean;
  onActivity?: (action: string, patch?: AnimalsPanelActivityPatch) => void;
}

const STATUS_BADGE_CLASS: Record<AnimalStatus, string> = {
  보호중: 'text-[#1E5C45] bg-[#E6F0EC]',
  치료중: 'text-[#B45309] bg-amber-50',
  입양대기: 'text-sky-700 bg-sky-50',
  입양완료: 'text-[#526058] bg-[#EFF3F0]',
};

export const AnimalsPanel: React.FC<AnimalsPanelProps> = ({
  animals,
  loading,
  canCreate,
  canEditDelete,
  onActivity,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'전체' | AnimalStatus>('전체');

  // Create form state
  const [name, setName] = useState('');
  const [species, setSpecies] = useState('');
  const [gender, setGender] = useState<AnimalGender>('암컷');
  const [age, setAge] = useState('');
  const [status, setStatus] = useState<AnimalStatus>('보호중');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Edit modal state
  const [editingAnimal, setEditingAnimal] = useState<AnimalRecord | null>(null);
  const [editName, setEditName] = useState('');
  const [editSpecies, setEditSpecies] = useState('');
  const [editGender, setEditGender] = useState<AnimalGender>('암컷');
  const [editAge, setEditAge] = useState('');
  const [editStatus, setEditStatus] = useState<AnimalStatus>('보호중');
  const [editNotes, setEditNotes] = useState('');
  const [editError, setEditError] = useState('');
  const [updating, setUpdating] = useState(false);

  // Delete confirmation state
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filteredAnimals = useMemo(() => {
    const q = search.trim().toLowerCase();
    return animals.filter((item) => {
      if (statusFilter !== '전체' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.species.toLowerCase().includes(q) ||
        item.notes.toLowerCase().includes(q)
      );
    });
  }, [animals, search, statusFilter]);

  useEffect(() => {
    if (!onActivity) return;
    const draftParts = [
      name.trim() ? `이름:${name.trim()}` : '',
      species.trim() ? `종류:${species.trim()}` : '',
      age.trim() ? `나이:${age.trim()}` : '',
      notes.trim() ? `메모 입력 중` : '',
    ].filter(Boolean);
    const draftSummary = draftParts.length > 0 ? draftParts.join(' · ') : '';
    const hasFilterOrDraft = search.trim() !== '' || statusFilter !== '전체' || draftSummary !== '';
    if (!hasFilterOrDraft) return;
    const timer = window.setTimeout(() => {
      onActivity(
        draftSummary
          ? '동물 등록 정보 입력 중'
          : search.trim()
            ? `동물 검색: ${search.trim()}`
            : `동물 필터: ${statusFilter}`,
        {
          searchText: search.trim(),
          activeFilter: statusFilter,
          draftSummary,
        },
      );
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [name, species, age, notes, search, statusFilter, onActivity]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCreate) return;
    setFormError('');
    setSaving(true);
    try {
      const createdName = name.trim();
      await createAnimal({ name, species, gender, age, status, notes });
      onActivity?.(`신규 동물 등록 완료 (${createdName})`, {
        searchText: search.trim(),
        activeFilter: statusFilter,
        draftSummary: '',
      });
      setName('');
      setSpecies('');
      setGender('암컷');
      setAge('');
      setStatus('보호중');
      setNotes('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '동물 등록 중 오류가 발생했습니다.');
    } finally {
      setSaving(false);
    }
  };

  const openEditModal = (animal: AnimalRecord) => {
    if (!canEditDelete) return;
    setEditingAnimal(animal);
    setEditName(animal.name);
    setEditSpecies(animal.species);
    setEditGender(animal.gender);
    setEditAge(animal.age);
    setEditStatus(animal.status);
    setEditNotes(animal.notes);
    setEditError('');
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAnimal || !canEditDelete) return;
    setEditError('');
    setUpdating(true);
    try {
      await updateAnimal(editingAnimal.id, {
        name: editName,
        species: editSpecies,
        gender: editGender,
        age: editAge,
        status: editStatus,
        notes: editNotes,
      });
      setEditingAnimal(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : '동물 정보 수정에 실패했습니다.');
    } finally {
      setUpdating(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!canEditDelete) return;
    try {
      await deleteAnimal(id);
      setConfirmDeleteId(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '삭제 중 오류가 발생했습니다.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#16211B]">
            {canEditDelete ? '동물 관리' : '동물현황'}
          </h2>
          <p className="text-sm text-[#526058]">
            {canEditDelete
              ? '현재 센터에 들어온 동물의 이름, 종류, 성별, 나이를 등록·수정·삭제할 수 있습니다.'
              : canCreate
                ? '일반 관리자 권한으로 신규 동물 등록과 현황 열람이 가능합니다. (수정·삭제는 슈퍼 관리자 전용)'
                : '현재 리브 동물센터에서 보호 및 관리 중인 동물 목록과 상세 정보입니다.'}
          </p>
        </div>
        <div className="text-sm font-medium text-[#526058] tabular-nums">
          총 {animals.length}마리 등록
        </div>
      </div>

      {canCreate && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-[#DDE4DF] rounded-xl p-5 space-y-4"
        >
          <div className="text-sm font-bold text-[#16211B]">신규 동물 등록</div>
          {formError && (
            <div
              role="alert"
              className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700"
            >
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label htmlFor="animal-name" className="block text-xs font-medium text-[#526058] mb-1">
                동물 이름
              </label>
              <input
                id="animal-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="예: 보리"
                className="w-full px-3 py-2 bg-white border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
              />
            </div>
            <div>
              <label
                htmlFor="animal-species"
                className="block text-xs font-medium text-[#526058] mb-1"
              >
                종류
              </label>
              <input
                id="animal-species"
                type="text"
                value={species}
                onChange={(e) => setSpecies(e.target.value)}
                placeholder="예: 강아지 (말티즈)"
                className="w-full px-3 py-2 bg-white border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
              />
            </div>
            <div>
              <label
                htmlFor="animal-gender"
                className="block text-xs font-medium text-[#526058] mb-1"
              >
                성별
              </label>
              <select
                id="animal-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value as AnimalGender)}
                className="w-full px-3 py-2 bg-white border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
              >
                {ANIMAL_GENDERS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="animal-age" className="block text-xs font-medium text-[#526058] mb-1">
                나이
              </label>
              <input
                id="animal-age"
                type="text"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="예: 3살"
                className="w-full px-3 py-2 bg-white border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
              />
            </div>
            <div>
              <label
                htmlFor="animal-status"
                className="block text-xs font-medium text-[#526058] mb-1"
              >
                보호 상태
              </label>
              <select
                id="animal-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as AnimalStatus)}
                className="w-full px-3 py-2 bg-white border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
              >
                {ANIMAL_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
            <div className="flex-1">
              <label htmlFor="animal-notes" className="block text-xs font-medium text-[#526058] mb-1">
                특이사항 / 메모 (선택)
              </label>
              <input
                id="animal-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="접종 여부, 성격, 식이 안내 등"
                className="w-full px-3 py-2 bg-white border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 bg-[#1E5C45] text-white text-sm font-semibold rounded-lg hover:bg-[#164634] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              {saving ? '등록 중...' : '동물 등록'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Status Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EFF3F0] rounded-lg">
          {(['전체', ...ANIMAL_STATUSES] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                statusFilter === tab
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
            aria-label="동물 검색"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="이름, 종류 검색..."
            className="w-full pl-9 pr-3 py-2 bg-white border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
          />
        </div>
      </div>

      {/* Table / List */}
      <div className="bg-white border border-[#DDE4DF] rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3">
            <div className="h-9 bg-[#EFF3F0] rounded animate-pulse" />
            <div className="h-9 bg-[#EFF3F0] rounded animate-pulse" />
            <div className="h-9 bg-[#EFF3F0] rounded animate-pulse" />
          </div>
        ) : filteredAnimals.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#526058]">
            {animals.length === 0
              ? '현재 등록된 동물이 없습니다. 위 입력 양식에서 첫 동물을 등록해 보세요.'
              : '검색 조건에 일치하는 동물이 없습니다.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#DDE4DF] bg-[#F8FAF8] text-xs font-semibold text-[#526058]">
                  <th className="py-3 px-4">이름</th>
                  <th className="py-3 px-4">종류</th>
                  <th className="py-3 px-4">성별</th>
                  <th className="py-3 px-4">나이</th>
                  <th className="py-3 px-4">상태</th>
                  <th className="py-3 px-4">메모</th>
                  {canEditDelete && <th className="py-3 px-4 text-right">관리</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDE4DF] text-sm">
                {filteredAnimals.map((animal) => (
                  <tr key={animal.id} className="hover:bg-[#F8FAF8] transition-colors">
                    <td className="py-3 px-4 font-semibold text-[#16211B] whitespace-nowrap">
                      {animal.name}
                    </td>
                    <td className="py-3 px-4 text-[#16211B] whitespace-nowrap">{animal.species}</td>
                    <td className="py-3 px-4 text-[#526058] whitespace-nowrap">{animal.gender}</td>
                    <td className="py-3 px-4 text-[#526058] tabular-nums whitespace-nowrap">
                      {animal.age}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 text-xs font-medium rounded ${STATUS_BADGE_CLASS[animal.status]}`}
                      >
                        {animal.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-[#526058] max-w-xs truncate">
                      {animal.notes || '-'}
                    </td>
                    {canEditDelete && (
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {confirmDeleteId === animal.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDelete(animal.id)}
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
                              aria-label={`${animal.name} 수정`}
                              onClick={() => openEditModal(animal)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium border border-[#DDE4DF] text-[#16211B] rounded hover:bg-[#EFF3F0]"
                            >
                              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                              수정
                            </button>
                            <button
                              type="button"
                              aria-label={`${animal.name} 삭제`}
                              onClick={() => setConfirmDeleteId(animal.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium border border-red-200 text-red-700 rounded hover:bg-red-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              삭제
                            </button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {editingAnimal && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-animal-title"
        >
          <div className="bg-white border border-[#DDE4DF] rounded-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 id="edit-animal-title" className="text-lg font-bold text-[#16211B]">
                동물 정보 수정
              </h3>
              <button
                type="button"
                aria-label="수정 창 닫기"
                onClick={() => setEditingAnimal(null)}
                className="p-1.5 text-[#526058] hover:text-[#16211B] rounded-lg hover:bg-[#EFF3F0]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editError && (
              <div
                role="alert"
                className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700"
              >
                {editError}
              </div>
            )}

            <form onSubmit={handleUpdate} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="edit-animal-name"
                    className="block text-xs font-medium text-[#526058] mb-1"
                  >
                    동물 이름
                  </label>
                  <input
                    id="edit-animal-name"
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-3 py-2 border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="edit-animal-species"
                    className="block text-xs font-medium text-[#526058] mb-1"
                  >
                    종류
                  </label>
                  <input
                    id="edit-animal-species"
                    type="text"
                    value={editSpecies}
                    onChange={(e) => setEditSpecies(e.target.value)}
                    className="w-full px-3 py-2 border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="edit-animal-gender"
                    className="block text-xs font-medium text-[#526058] mb-1"
                  >
                    성별
                  </label>
                  <select
                    id="edit-animal-gender"
                    value={editGender}
                    onChange={(e) => setEditGender(e.target.value as AnimalGender)}
                    className="w-full px-3 py-2 border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
                  >
                    {ANIMAL_GENDERS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="edit-animal-age"
                    className="block text-xs font-medium text-[#526058] mb-1"
                  >
                    나이
                  </label>
                  <input
                    id="edit-animal-age"
                    type="text"
                    value={editAge}
                    onChange={(e) => setEditAge(e.target.value)}
                    className="w-full px-3 py-2 border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="edit-animal-status"
                  className="block text-xs font-medium text-[#526058] mb-1"
                >
                  보호 상태
                </label>
                <select
                  id="edit-animal-status"
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as AnimalStatus)}
                  className="w-full px-3 py-2 border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
                >
                  {ANIMAL_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="edit-animal-notes"
                  className="block text-xs font-medium text-[#526058] mb-1"
                >
                  특이사항 / 메모
                </label>
                <textarea
                  id="edit-animal-notes"
                  rows={2}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingAnimal(null)}
                  className="px-4 py-2 border border-[#DDE4DF] text-sm font-medium text-[#526058] rounded-lg hover:bg-[#EFF3F0]"
                >
                  취소
                </button>
                <button
                  type="submit"
                  disabled={updating}
                  className="px-4 py-2 bg-[#1E5C45] text-white text-sm font-semibold rounded-lg hover:bg-[#164634] disabled:opacity-60"
                >
                  {updating ? '저장 중...' : '변경사항 저장'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
