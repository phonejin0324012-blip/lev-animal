import React, { useState } from 'react';
import { Eye, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  createWorkLog,
  deleteWorkLog,
  updateWorkLog,
} from '../../services/firestoreService';
import type { WorkLogRecord } from '../../types/center';

interface WorkLogsPanelProps {
  logs: WorkLogRecord[];
  loading: boolean;
  authorName: string;
  authorUsername: string;
}

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const WorkLogsPanel: React.FC<WorkLogsPanelProps> = ({
  logs,
  loading,
  authorName,
  authorUsername,
}) => {
  const [logDate, setLogDate] = useState(getTodayDateString());
  const [workContent, setWorkContent] = useState('');
  const [specialNotes, setSpecialNotes] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const [viewingLog, setViewingLog] = useState<WorkLogRecord | null>(null);
  const [editingLog, setEditingLog] = useState<WorkLogRecord | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editSpecialNotes, setEditSpecialNotes] = useState('');
  const [editError, setEditError] = useState('');
  const [updating, setUpdating] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await createWorkLog({
        logDate,
        workContent,
        specialNotes,
        authorName,
        authorUsername,
      });
      setWorkContent('');
      setSpecialNotes('');
    } catch (err) {
      setError(err instanceof Error ? err.message : '근무일지 등록 중 오류가 발생했습니다.');
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (log: WorkLogRecord) => {
    setEditingLog(log);
    setEditDate(log.logDate);
    setEditContent(log.workContent);
    setEditSpecialNotes(log.specialNotes);
    setEditError('');
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLog) return;
    setEditError('');
    setUpdating(true);
    try {
      await updateWorkLog(editingLog.id, {
        logDate: editDate,
        workContent: editContent,
        specialNotes: editSpecialNotes,
      });
      setEditingLog(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : '근무일지 수정 중 오류가 발생했습니다.');
    } finally {
      setUpdating(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteWorkLog(id);
      setConfirmDeleteId(null);
      if (viewingLog?.id === id) setViewingLog(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : '근무일지 삭제 중 오류가 발생했습니다.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-[#16211B]">근무일지</h2>
          <p className="text-sm text-[#526058]">
            날짜, 근무내용, 특이사항을 기록하여 근무일지를 등록하고 열람·수정·삭제할 수 있습니다.
          </p>
        </div>
        <div className="text-sm font-medium text-[#526058] tabular-nums">
          작성 일지 {logs.length}건
        </div>
      </div>

      <form
        onSubmit={handleCreate}
        className="bg-white border border-[#DDE4DF] rounded-xl p-5 space-y-4"
      >
        <div className="text-sm font-bold text-[#16211B]">근무일지 작성</div>
        {error && (
          <div
            role="alert"
            className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label htmlFor="worklog-date" className="block text-xs font-medium text-[#526058] mb-1">
              날짜
            </label>
            <input
              id="worklog-date"
              type="date"
              value={logDate}
              onChange={(e) => setLogDate(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-[#DDE4DF] rounded-lg text-sm font-mono-num focus:outline-none focus:border-[#1E5C45]"
            />
          </div>
          <div className="sm:col-span-3">
            <label
              htmlFor="worklog-special"
              className="block text-xs font-medium text-[#526058] mb-1"
            >
              특이사항 (선택)
            </label>
            <input
              id="worklog-special"
              type="text"
              value={specialNotes}
              onChange={(e) => setSpecialNotes(e.target.value)}
              placeholder="보호 동물 특이 증상, 비품 부족, 인수인계 사항 등"
              className="w-full px-3 py-2 bg-white border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="worklog-content"
            className="block text-xs font-medium text-[#526058] mb-1"
          >
            근무내용
          </label>
          <textarea
            id="worklog-content"
            rows={3}
            value={workContent}
            onChange={(e) => setWorkContent(e.target.value)}
            placeholder="오늘 진행한 급여, 청소, 진료 보조, 보호소 점검 내용 등을 기록해 주세요."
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
            {saving ? '등록 중...' : '근무일지 등록'}
          </button>
        </div>
      </form>

      {/* Work logs list */}
      <div className="space-y-3">
        {loading ? (
          <div className="bg-white border border-[#DDE4DF] rounded-xl p-6 space-y-3">
            <div className="h-12 bg-[#EFF3F0] rounded animate-pulse" />
            <div className="h-12 bg-[#EFF3F0] rounded animate-pulse" />
          </div>
        ) : logs.length === 0 ? (
          <div className="bg-white border border-[#DDE4DF] rounded-xl p-10 text-center text-sm text-[#526058]">
            등록된 근무일지가 없습니다. 첫 근무일지를 작성해 보세요.
          </div>
        ) : (
          logs.map((log) => (
            <article
              key={log.id}
              className="bg-white border border-[#DDE4DF] rounded-xl p-5 flex flex-col md:flex-row md:items-start justify-between gap-4"
            >
              <div className="space-y-1.5 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#526058]">
                  <span className="font-mono-num font-semibold text-[#1E5C45]">
                    {log.logDate}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-[#16211B]">작성자: {log.authorName}</span>
                </div>
                <p className="text-sm text-[#16211B] whitespace-pre-line leading-relaxed">
                  {log.workContent}
                </p>
                {log.specialNotes && (
                  <div className="text-xs text-[#B45309] bg-amber-50/70 border border-amber-200/70 rounded-lg px-3 py-1.5 inline-block mt-1">
                    특이사항: {log.specialNotes}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  aria-label={`${log.logDate} 근무일지 열람`}
                  onClick={() => setViewingLog(log)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-[#DDE4DF] text-[#16211B] rounded-lg hover:bg-[#EFF3F0]"
                >
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  열람
                </button>
                <button
                  type="button"
                  aria-label={`${log.logDate} 근무일지 수정`}
                  onClick={() => openEdit(log)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-[#DDE4DF] text-[#16211B] rounded-lg hover:bg-[#EFF3F0]"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  수정
                </button>

                {confirmDeleteId === log.id ? (
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleDelete(log.id)}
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
                    aria-label={`${log.logDate} 근무일지 삭제`}
                    onClick={() => setConfirmDeleteId(log.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-red-200 text-red-700 rounded-lg hover:bg-red-50"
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

      {/* View Detail Modal */}
      {viewingLog && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="view-worklog-title"
        >
          <div className="bg-white border border-[#DDE4DF] rounded-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#DDE4DF] pb-3">
              <div>
                <div className="text-xs font-mono-num text-[#1E5C45] font-semibold">
                  {viewingLog.logDate}
                </div>
                <h3 id="view-worklog-title" className="text-lg font-bold text-[#16211B]">
                  근무일지 상세 열람
                </h3>
              </div>
              <button
                type="button"
                aria-label="열람 창 닫기"
                onClick={() => setViewingLog(null)}
                className="p-1.5 text-[#526058] hover:text-[#16211B] rounded-lg hover:bg-[#EFF3F0]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <div>
                <div className="text-xs font-medium text-[#526058] mb-1">작성자</div>
                <div className="font-semibold text-[#16211B]">{viewingLog.authorName}</div>
              </div>
              <div>
                <div className="text-xs font-medium text-[#526058] mb-1">근무내용</div>
                <div className="p-3 bg-[#F8FAF8] border border-[#DDE4DF] rounded-lg whitespace-pre-line leading-relaxed text-[#16211B]">
                  {viewingLog.workContent}
                </div>
              </div>
              <div>
                <div className="text-xs font-medium text-[#526058] mb-1">특이사항</div>
                <div className="p-3 bg-[#F8FAF8] border border-[#DDE4DF] rounded-lg text-[#16211B]">
                  {viewingLog.specialNotes || '특이사항 없음'}
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setViewingLog(null)}
                className="px-4 py-2 bg-[#1E5C45] text-white text-sm font-medium rounded-lg hover:bg-[#164634]"
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editingLog && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-worklog-title"
        >
          <div className="bg-white border border-[#DDE4DF] rounded-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 id="edit-worklog-title" className="text-lg font-bold text-[#16211B]">
                근무일지 수정
              </h3>
              <button
                type="button"
                aria-label="수정 창 닫기"
                onClick={() => setEditingLog(null)}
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
              <div>
                <label
                  htmlFor="edit-worklog-date"
                  className="block text-xs font-medium text-[#526058] mb-1"
                >
                  날짜
                </label>
                <input
                  id="edit-worklog-date"
                  type="date"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="w-full px-3 py-2 border border-[#DDE4DF] rounded-lg text-sm font-mono-num focus:outline-none focus:border-[#1E5C45]"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-worklog-content"
                  className="block text-xs font-medium text-[#526058] mb-1"
                >
                  근무내용
                </label>
                <textarea
                  id="edit-worklog-content"
                  rows={4}
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  className="w-full px-3 py-2 border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-worklog-special"
                  className="block text-xs font-medium text-[#526058] mb-1"
                >
                  특이사항
                </label>
                <input
                  id="edit-worklog-special"
                  type="text"
                  value={editSpecialNotes}
                  onChange={(e) => setEditSpecialNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingLog(null)}
                  className="px-4 py-2 border border-[#DDE4DF] text-sm font-medium text-[#526058] rounded-lg hover:bg-[#EFF3F0]"
                >
                  취소
                </button>
                <button
                  type="submit"
                  disabled={updating}
                  className="px-4 py-2 bg-[#1E5C45] text-white text-sm font-semibold rounded-lg hover:bg-[#164634] disabled:opacity-60"
                >
                  {updating ? '저장 중...' : '수정 저장'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
