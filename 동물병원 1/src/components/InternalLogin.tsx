import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Lock } from 'lucide-react';
import { getStaffAuthByUsername } from '../services/firestoreService';
import type { InternalUserSession } from '../types/center';
import { verifyScryptPassword } from '../utils/scrypt';
import {
  ADMIN_USERNAME,
  containsHangul,
  normalizeUsernameInput,
  sanitizePasswordInput,
} from '../utils/validators';

interface InternalLoginProps {
  onLoginSuccess: (session: InternalUserSession) => void;
  onBackToPublic: () => void;
}

const ADMIN_FALLBACK_SALT = '7f3a9c12e4b801d65f2a89c4e1b073d2';
const ADMIN_FALLBACK_HASH =
  '1b3b36a015307ccb976c5e67cbb219afdfb585b392daeeea0e0162a445f9da92b7f8434a949f8f00be7c552f63eeb287e68e7ce0c91a271960cdd823d0f3a03b';

async function postAuthJson(
  url: string,
  payload: Record<string, unknown>,
): Promise<{ status: number; ok: boolean; json: Record<string, unknown> | null }> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 5000);
  try {
    const resp = await fetch(url, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const contentType = resp.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return { status: resp.status, ok: false, json: null };
    }
    const parsed = (await resp.json().catch(() => null)) as Record<string, unknown> | null;
    return { status: resp.status, ok: resp.ok, json: parsed };
  } catch {
    return { status: 0, ok: false, json: null };
  } finally {
    window.clearTimeout(timer);
  }
}

async function verifyPasswordCandidates(
  password: string,
  salt: string,
  expectedHash: string,
): Promise<boolean> {
  const candidates = password === password.trim() ? [password] : [password, password.trim()];
  for (const candidate of candidates) {
    if (await verifyScryptPassword(candidate, salt, expectedHash)) {
      return true;
    }
  }
  return false;
}

export const InternalLogin: React.FC<InternalLoginProps> = ({
  onLoginSuccess,
  onBackToPublic,
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const normalizedId = normalizeUsernameInput(username);
    const cleanPassword = sanitizePasswordInput(password);
    if (!normalizedId || !cleanPassword) {
      setError('아이디와 비밀번호를 모두 입력해 주세요.');
      return;
    }

    if (containsHangul(normalizedId)) {
      setError(
        '아이디에 한글이 입력되었습니다. 한/영 키를 전환해 영문·숫자 아이디를 입력해 주세요.',
      );
      return;
    }

    setSubmitting(true);
    try {
      if (normalizedId === ADMIN_USERNAME) {
        const res = await postAuthJson('/api/auth/admin-login', {
          username: normalizedId,
          password: cleanPassword,
        });

        const userObj = res.json?.user as
          | { username?: string; name?: string; role?: string }
          | undefined;
        if (res.ok && typeof res.json?.token === 'string' && userObj?.username) {
          onLoginSuccess({
            token: res.json.token,
            username: userObj.username,
            name: userObj.name || '안진우 (슈퍼 관리자)',
            role: 'superadmin',
          });
          return;
        }

        // Authoritative 4xx JSON error from backend (e.g., 401 wrong password)
        if (res.json && res.status >= 400 && res.status < 500) {
          setError(
            typeof res.json.error === 'string'
              ? res.json.error
              : '슈퍼 관리자 아이디 또는 비밀번호가 일치하지 않습니다.',
          );
          return;
        }

        // Fallback when /api/* returns HTML cookie redirect, 404/405 static, or 5xx/network error
        const validFallback = await verifyPasswordCandidates(
          cleanPassword,
          ADMIN_FALLBACK_SALT,
          ADMIN_FALLBACK_HASH,
        );
        if (!validFallback) {
          setError('슈퍼 관리자 아이디 또는 비밀번호가 일치하지 않습니다.');
          return;
        }

        onLoginSuccess({
          token: `local_superadmin_${Date.now()}`,
          username: ADMIN_USERNAME,
          name: '안진우 (슈퍼 관리자)',
          role: 'superadmin',
        });
        return;
      }

      // Staff login lookup in Firestore staff_auth/{username}
      const staffAuth = await getStaffAuthByUsername(username);
      if (!staffAuth) {
        setError('등록되지 않은 아이디이거나 비밀번호가 일치하지 않습니다.');
        return;
      }

      const verifyRes = await postAuthJson('/api/auth/staff-verify', {
        username: staffAuth.username,
        name: staffAuth.name,
        role: staffAuth.role,
        password: cleanPassword,
        passwordHash: staffAuth.passwordHash,
        salt: staffAuth.salt,
      });

      const staffUserObj = verifyRes.json?.user as
        | { username?: string; name?: string; role?: string }
        | undefined;
      if (verifyRes.ok && typeof verifyRes.json?.token === 'string' && staffUserObj?.username) {
        onLoginSuccess({
          token: verifyRes.json.token,
          username: staffUserObj.username,
          name: staffUserObj.name || staffAuth.name,
          role: staffUserObj.role === 'admin' ? 'admin' : staffAuth.role,
        });
        return;
      }

      // Authoritative 4xx JSON error from backend (e.g., 401 wrong password)
      if (verifyRes.json && verifyRes.status >= 400 && verifyRes.status < 500) {
        setError(
          typeof verifyRes.json.error === 'string'
            ? verifyRes.json.error
            : '아이디 또는 비밀번호가 일치하지 않습니다.',
        );
        return;
      }

      // Fallback when /api/* returns HTML cookie redirect, 404/405 static, or 5xx/network error
      const validStaffFallback = await verifyPasswordCandidates(
        cleanPassword,
        staffAuth.salt,
        staffAuth.passwordHash,
      );
      if (!validStaffFallback) {
        setError('직원 아이디 또는 비밀번호가 일치하지 않습니다.');
        return;
      }

      onLoginSuccess({
        token: `local_staff_${Date.now()}`,
        username: staffAuth.username,
        name: staffAuth.name,
        role: staffAuth.role,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : '로그인 처리 중 오류가 발생했습니다.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAF8] flex flex-col justify-between p-4 sm:p-6">
      <div className="max-w-md w-full mx-auto pt-4">
        <button
          type="button"
          onClick={onBackToPublic}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#526058] hover:text-[#16211B] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          홈페이지로 돌아가기
        </button>
      </div>

      <div className="max-w-md w-full mx-auto my-8 bg-white border border-[#DDE4DF] rounded-2xl p-6 sm:p-8">
        <div className="flex items-center gap-2 text-[#1E5C45] mb-3">
          <Lock className="w-4 h-4" aria-hidden="true" />
          <span className="text-xs font-semibold">내부 직원·관리자 전용</span>
        </div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#16211B] mb-2">
          리브 동물센터 - 업무시스템
        </h1>
        <p className="text-sm text-[#526058] mb-6 leading-relaxed">
          관리자 또는 등록된 직원 계정으로 로그인하여 보호 동물, 진료 환자, 근무일지,
          장례 관리 및 직원 채팅을 이용할 수 있습니다.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div
              role="alert"
              className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 leading-relaxed"
            >
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="login-username"
              className="block text-sm font-medium text-[#16211B] mb-1.5"
            >
              아이디
            </label>
            <input
              id="login-username"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="영문·숫자 아이디 입력"
              className="w-full px-3.5 py-2.5 bg-white border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-sm font-medium text-[#16211B] mb-1.5"
            >
              비밀번호
            </label>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="비밀번호 입력 (한/영 상태 확인)"
                className="w-full pl-3.5 pr-11 py-2.5 bg-white border border-[#DDE4DF] rounded-lg text-sm focus:outline-none focus:border-[#1E5C45]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? '비밀번호 숨기기' : '비밀번호 보기'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#526058] hover:text-[#16211B] rounded"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 px-4 bg-[#1E5C45] text-white text-sm font-semibold rounded-lg hover:bg-[#164634] disabled:opacity-60 transition-colors"
          >
            {submitting ? '로그인 확인 중...' : '로그인'}
          </button>
        </form>
      </div>

      <div className="text-center text-xs text-[#526058] pb-4">
        주식회사 리브 동물센터 · 대표 안진우 · 부대표 배서윤
      </div>
    </div>
  );
};
