import React, { useEffect, useRef, useState } from 'react';
import { Download, FileText, Paperclip, Send, X } from 'lucide-react';
import { sendChatMessage, uploadChatFile } from '../../services/firestoreService';
import type { ChatMessageRecord, InternalUserSession } from '../../types/center';
import { formatFileSize, getRoleLabel } from '../../utils/validators';

interface StaffChatPanelProps {
  messages: ChatMessageRecord[];
  loading: boolean;
  session: InternalUserSession;
}

export const StaffChatPanel: React.FC<StaffChatPanelProps> = ({
  messages,
  loading,
  session,
}) => {
  const [text, setText] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    const file = e.target.files?.[0] ?? null;
    if (file && file.size > 8 * 1024 * 1024) {
      setError('첨부 파일은 최대 8MB까지 전송할 수 있습니다.');
      e.target.value = '';
      return;
    }
    setSelectedFile(file);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!text.trim() && !selectedFile) {
      setError('보낼 메시지 또는 첨부 파일을 선택해 주세요.');
      return;
    }

    setSending(true);
    try {
      let fileMeta = {
        fileName: '',
        fileUrl: '',
        fileSize: 0,
        fileMimeType: '',
      };

      if (selectedFile) {
        fileMeta = await uploadChatFile(session.token, selectedFile);
      }

      await sendChatMessage({
        senderName: session.name,
        senderUsername: session.username,
        senderRole: session.role,
        text: text.trim(),
        fileName: fileMeta.fileName,
        fileUrl: fileMeta.fileUrl,
        fileSize: fileMeta.fileSize,
        fileMimeType: fileMeta.fileMimeType,
      });

      setText('');
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '메시지 전송 중 오류가 발생했습니다.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-[#16211B]">직원채팅</h2>
        <p className="text-sm text-[#526058]">
          리브 동물센터 직원 간 실시간 업무 연락 및 진료·행정 파일을 주고받는 공간입니다.
        </p>
      </div>

      <div className="bg-white border border-[#DDE4DF] rounded-xl flex flex-col h-[540px]">
        {/* Message Feed */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {loading ? (
            <div className="space-y-3">
              <div className="h-12 w-2/3 bg-[#EFF3F0] rounded-lg animate-pulse" />
              <div className="h-12 w-1/2 bg-[#EFF3F0] rounded-lg animate-pulse ml-auto" />
            </div>
          ) : messages.length === 0 ? (
            <div className="h-full flex items-center justify-center text-sm text-[#526058]">
              아직 대화 내역이 없습니다. 첫 메시지나 파일을 전송해 보세요.
            </div>
          ) : (
            messages.map((msg) => {
              const isMine = msg.senderUsername === session.username;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                >
                  <div className="flex items-center gap-1.5 text-xs text-[#526058] mb-1">
                    <span className="font-semibold text-[#16211B]">{msg.senderName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{getRoleLabel(msg.senderRole)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num">
                      {new Date(msg.createdAtMs).toLocaleTimeString('ko-KR', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>

                  <div
                    className={`max-w-[85%] sm:max-w-[70%] rounded-xl px-4 py-2.5 text-sm space-y-2 ${
                      isMine
                        ? 'bg-[#1E5C45] text-white'
                        : 'bg-[#EFF3F0] text-[#16211B] border border-[#DDE4DF]'
                    }`}
                  >
                    {msg.text && <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>}

                    {msg.fileUrl && (
                      <a
                        href={msg.fileUrl}
                        download={msg.fileName || 'attachment'}
                        className={`flex items-center justify-between gap-3 px-3 py-2 rounded-lg border text-xs transition-colors ${
                          isMine
                            ? 'bg-white/15 border-white/25 text-white hover:bg-white/25'
                            : 'bg-white border-[#DDE4DF] text-[#16211B] hover:bg-[#F8FAF8]'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span className="truncate font-medium">{msg.fileName}</span>
                        </span>
                        <span className="flex items-center gap-1.5 shrink-0 font-mono-num opacity-85">
                          <span>{formatFileSize(msg.fileSize)}</span>
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        </span>
                      </a>
                    )}
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {/* Composer */}
        <form
          onSubmit={handleSend}
          className="border-t border-[#DDE4DF] p-3 sm:p-4 bg-[#F8FAF8] rounded-b-xl space-y-2.5"
        >
          {error && (
            <div
              role="alert"
              className="p-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700"
            >
              {error}
            </div>
          )}

          {selectedFile && (
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 bg-white border border-[#DDE4DF] rounded-lg text-xs">
              <span className="flex items-center gap-2 truncate text-[#16211B]">
                <FileText className="w-3.5 h-3.5 text-[#1E5C45] shrink-0" aria-hidden="true" />
                <span className="truncate font-medium">{selectedFile.name}</span>
                <span className="font-mono-num text-[#526058]">
                  ({formatFileSize(selectedFile.size)})
                </span>
              </span>
              <button
                type="button"
                aria-label="첨부 파일 제거"
                onClick={() => {
                  setSelectedFile(null);
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                className="p-1 text-[#526058] hover:text-[#16211B]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              id="chat-file-input"
              type="file"
              aria-label="채팅 파일 첨부"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="파일 첨부"
              className="inline-flex items-center justify-center w-10 h-10 bg-white border border-[#DDE4DF] rounded-lg text-[#526058] hover:text-[#16211B] hover:bg-[#EFF3F0] shrink-0"
            >
              <Paperclip className="w-4 h-4" aria-hidden="true" />
            </button>

            <input
              type="text"
              aria-label="채팅 메시지 입력"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="메시지를 입력하세요..."
              className="flex-1 px-3.5 py-2.5 bg-white border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
            />

            <button
              type="submit"
              disabled={sending}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#1E5C45] text-white text-sm font-semibold rounded-lg hover:bg-[#164634] disabled:opacity-60 shrink-0 whitespace-nowrap"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              {sending ? '전송 중' : '전송'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
