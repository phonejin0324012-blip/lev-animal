import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canCreateAnimal,
  canEditDeleteAnimal,
  canManageAccountsAndLocks,
  containsHangul,
  formatFileSize,
  generateSafeId,
  getRoleLabel,
  normalizeUsernameInput,
  PATTERNS,
  sanitizePasswordInput,
  truncateSnapshotJson,
  validateAnimalInput,
  validateChatPayload,
  validateFuneralInput,
  validateLockInput,
  validatePatientInput,
  validateStaffInput,
  validateWorkLogInput,
} from './validators';

test('generateSafeId produces Firestore-rule compliant IDs', () => {
  const id = generateSafeId('animal');
  assert.equal(PATTERNS.DOC_ID.test(id), true);
  assert.equal(id.length <= 128, true);
});

test('validateAnimalInput accepts valid record and rejects empty/oversized inputs', () => {
  assert.equal(
    validateAnimalInput({
      name: '보리',
      species: '강아지 (말티즈)',
      gender: '암컷',
      age: '3살',
      status: '보호중',
      notes: '건강 양호',
    }),
    null,
  );
  assert.notEqual(
    validateAnimalInput({
      name: '',
      species: '강아지',
      gender: '암컷',
      age: '3살',
      status: '보호중',
      notes: '',
    }),
    null,
  );
  assert.notEqual(
    validateAnimalInput({
      name: '보리',
      species: '강아지',
      gender: '기타',
      age: '3살',
      status: '보호중',
      notes: '',
    }),
    null,
  );
});

test('validateStaffInput blocks reserved admin username (case-insensitive) and invalid characters', () => {
  assert.equal(
    validateStaffInput({ name: '김하늘', username: 'haneul_01', password: 'password123' }),
    null,
  );
  assert.notEqual(
    validateStaffInput({ name: '관리자', username: 'dkswlsdn', password: 'password123' }),
    null,
  );
  assert.notEqual(
    validateStaffInput({ name: '관리자', username: 'Dkswlsdn', password: 'password123' }),
    null,
  );
  assert.notEqual(
    validateStaffInput({ name: '홍길동', username: '한글아이디', password: 'password123' }),
    null,
  );
});

test('normalizeUsernameInput, sanitizePasswordInput, and containsHangul handle common input quirks', () => {
  assert.equal(normalizeUsernameInput('  Dkswlsdn\u200B '), 'dkswlsdn');
  assert.equal(sanitizePasswordInput('park0229^^\uFEFF'), 'park0229^^');
  assert.equal(containsHangul('안진우'), true);
  assert.equal(containsHangul('dkswlsdn'), false);
});

test('validateWorkLogInput requires YYYY-MM-DD and non-empty workContent', () => {
  assert.equal(
    validateWorkLogInput({
      logDate: '2026-12-18',
      workContent: '오전 보호실 소독 및 급여 완료',
      specialNotes: '보리 식욕 양호',
    }),
    null,
  );
  assert.notEqual(
    validateWorkLogInput({
      logDate: '2026/12/18',
      workContent: '내용',
      specialNotes: '',
    }),
    null,
  );
});

test('validatePatientInput and validateFuneralInput validate required fields and enums', () => {
  assert.equal(
    validatePatientInput({
      animalName: '초코',
      species: '고양이',
      symptomReason: '우측 앞다리 파행 및 식욕 저하로 내원',
      severity: '치료중',
    }),
    null,
  );
  assert.equal(
    validateFuneralInput({
      animalName: '해피',
      species: '강아지',
      guardianName: '이민수',
      scheduledAt: '2026-12-19 14:00',
      serviceType: '추모예식',
      status: '예약접수',
      memo: '국화 헌화 요청',
    }),
    null,
  );
});

test('validateChatPayload blocks javascript: URLs and empty messages', () => {
  assert.equal(validateChatPayload({ text: '안녕하세요', fileUrl: '' }), null);
  assert.equal(
    validateChatPayload({ text: '', fileUrl: '/api/chat/files/12345_abc.pdf' }),
    null,
  );
  assert.notEqual(validateChatPayload({ text: '', fileUrl: '' }), null);
  assert.notEqual(
    validateChatPayload({ text: '악성 링크', fileUrl: 'javascript:alert(1)' }),
    null,
  );
});

test('formatFileSize formats bytes accurately', () => {
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(2048), '2.0 KB');
  assert.equal(formatFileSize(1572864), '1.5 MB');
});

test('RBAC permission helpers enforce superadmin, regular admin, and staff boundaries', () => {
  assert.equal(getRoleLabel('superadmin'), '슈퍼 관리자');
  assert.equal(getRoleLabel('admin'), '일반 관리자');
  assert.equal(getRoleLabel('staff'), '직원');

  assert.equal(canCreateAnimal('superadmin'), true);
  assert.equal(canCreateAnimal('admin'), true);
  assert.equal(canCreateAnimal('staff'), false);

  assert.equal(canEditDeleteAnimal('superadmin'), true);
  assert.equal(canEditDeleteAnimal('admin'), false);
  assert.equal(canEditDeleteAnimal('staff'), false);

  assert.equal(canManageAccountsAndLocks('superadmin'), true);
  assert.equal(canManageAccountsAndLocks('admin'), false);
  assert.equal(canManageAccountsAndLocks('staff'), false);
});

test('validateLockInput prevents locking superadmin and validates code/message', () => {
  assert.equal(
    validateLockInput({
      username: 'staff01',
      errorCode: 'ERR-503',
      errorMessage: '점검 중입니다.',
    }),
    null,
  );
  assert.notEqual(
    validateLockInput({
      username: 'dkswlsdn',
      errorCode: 'ERR-503',
      errorMessage: '슈퍼 관리자 잠금 시도',
    }),
    null,
  );
  assert.notEqual(
    validateLockInput({
      username: 'staff01',
      errorCode: '',
      errorMessage: '점검 중입니다.',
    }),
    null,
  );
  assert.notEqual(
    validateLockInput({
      username: 'staff01',
      errorCode: 'ERR-503',
      errorMessage: '   ',
    }),
    null,
  );
});

test('truncateSnapshotJson respects byte/char cap', () => {
  const shortStr = '{"menuLabel":"동물현황"}';
  assert.equal(truncateSnapshotJson(shortStr, 100), shortStr);
  const longStr = JSON.stringify({ data: 'x'.repeat(500) });
  assert.equal(truncateSnapshotJson(longStr, 200).length <= 200, true);
});
