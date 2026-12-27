export type UserRole = 'superadmin' | 'admin' | 'staff';
export type AssignableRole = 'staff' | 'admin';
export type AnimalGender = '암컷' | '수컷' | '미상';
export type AnimalStatus = '보호중' | '치료중' | '입양대기' | '입양완료';
export type PatientSeverity = '경증' | '치료중' | '집중치료' | '회복완료';
export type FuneralServiceType = '기본장례' | '추모예식' | '수목장' | '봉안당';
export type FuneralStatus = '예약접수' | '진행중' | '안치완료';

export const ASSIGNABLE_ROLES: readonly AssignableRole[] = ['staff', 'admin'];
export const ANIMAL_GENDERS: readonly AnimalGender[] = ['암컷', '수컷', '미상'];
export const ANIMAL_STATUSES: readonly AnimalStatus[] = ['보호중', '치료중', '입양대기', '입양완료'];
export const PATIENT_SEVERITIES: readonly PatientSeverity[] = ['경증', '치료중', '집중치료', '회복완료'];
export const FUNERAL_SERVICE_TYPES: readonly FuneralServiceType[] = ['기본장례', '추모예식', '수목장', '봉안당'];
export const FUNERAL_STATUSES: readonly FuneralStatus[] = ['예약접수', '진행중', '안치완료'];

export const ERROR_CODE_PRESETS = [
  { code: 'ERR-503', message: '시스템 점검 중입니다. 슈퍼 관리자 해제 시까지 대기해 주세요.' },
  { code: 'SYS-403', message: '보안 정책에 따라 계정 접근이 일시 제한되었습니다.' },
  { code: 'AUTH-423', message: '계정 확인이 필요합니다. 관리자에게 문의해 주세요.' },
  { code: 'DB-LOCK-01', message: '데이터 보호를 위해 현재 화면이 일시 잠금 처리되었습니다.' },
] as const;

export function getRoleLabel(role: UserRole): string {
  if (role === 'superadmin') return '슈퍼 관리자';
  if (role === 'admin') return '일반 관리자';
  return '직원';
}

export function canCreateAnimal(role: UserRole): boolean {
  return role === 'superadmin' || role === 'admin';
}

export function canEditDeleteAnimal(role: UserRole): boolean {
  return role === 'superadmin';
}

export function canManageAccountsAndLocks(role: UserRole): boolean {
  return role === 'superadmin';
}

export const LIMITS = {
  ANIMAL_NAME_MAX: 60,
  SPECIES_MAX: 40,
  AGE_MAX: 30,
  NOTES_MAX: 500,
  STAFF_NAME_MAX: 50,
  USERNAME_MIN: 2,
  USERNAME_MAX: 40,
  SYMPTOM_MAX: 600,
  WORK_CONTENT_MAX: 2000,
  SPECIAL_NOTES_MAX: 1000,
  GUARDIAN_NAME_MAX: 50,
  SCHEDULED_AT_MAX: 40,
  CHAT_TEXT_MAX: 1000,
  FILE_NAME_MAX: 200,
  FILE_URL_MAX: 300,
  FILE_SIZE_MAX: 10485760,
} as const;

export const PATTERNS = {
  DOC_ID: /^[a-zA-Z0-9_\-]+$/,
  USERNAME: /^[a-zA-Z0-9_\-\.]+$/,
  ISO_DATE: /^\d{4}-\d{2}-\d{2}$/,
  CHAT_FILE_URL: /^\/api\/chat\/files\/[a-zA-Z0-9_\-\.]+$/,
} as const;

export const ADMIN_USERNAME = 'dkswlsdn';

export function normalizeUsernameInput(raw: string): string {
  return raw.replace(/[\u200B-\u200D\uFEFF]/g, '').trim().toLowerCase();
}

export function sanitizePasswordInput(raw: string): string {
  return raw.replace(/[\u200B-\u200D\uFEFF]/g, '');
}

export function containsHangul(raw: string): boolean {
  return /[\u3131-\u318E\uAC00-\uD7A3]/.test(raw);
}

export function generateSafeId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'doc';
  const rand = Math.random().toString(36).slice(2, 8);
  return `${cleanPrefix}_${Date.now()}_${rand}`;
}

export function validateAnimalInput(input: {
  name: string;
  species: string;
  gender: string;
  age: string;
  status: string;
  notes: string;
}): string | null {
  const name = input.name.trim();
  const species = input.species.trim();
  const age = input.age.trim();
  const notes = input.notes.trim();

  if (!name || name.length > LIMITS.ANIMAL_NAME_MAX) {
    return '동물 이름은 1자 이상 60자 이하로 입력해 주세요.';
  }
  if (!species || species.length > LIMITS.SPECIES_MAX) {
    return '동물 종류는 1자 이상 40자 이하로 입력해 주세요.';
  }
  if (!ANIMAL_GENDERS.includes(input.gender as AnimalGender)) {
    return '올바른 성별을 선택해 주세요.';
  }
  if (!age || age.length > LIMITS.AGE_MAX) {
    return '나이는 1자 이상 30자 이하로 입력해 주세요.';
  }
  if (!ANIMAL_STATUSES.includes(input.status as AnimalStatus)) {
    return '올바른 보호 상태를 선택해 주세요.';
  }
  if (notes.length > LIMITS.NOTES_MAX) {
    return '메모는 500자 이하로 입력해 주세요.';
  }
  return null;
}

export function validateStaffInput(input: {
  name: string;
  username: string;
  password: string;
}): string | null {
  const name = input.name.trim();
  const username = normalizeUsernameInput(input.username);
  if (!name || name.length > LIMITS.STAFF_NAME_MAX) {
    return '직원 이름은 1자 이상 50자 이하로 입력해 주세요.';
  }
  if (
    username.length < LIMITS.USERNAME_MIN ||
    username.length > LIMITS.USERNAME_MAX ||
    !PATTERNS.USERNAME.test(username)
  ) {
    return '아이디는 2~40자의 영문, 숫자, _, -, . 만 사용할 수 있습니다.';
  }
  if (username === ADMIN_USERNAME) {
    return '관리자 아이디는 직원 계정으로 중복 등록할 수 없습니다.';
  }
  const password = sanitizePasswordInput(input.password);
  if (!password || password.length < 4 || password.length > 100) {
    return '비밀번호는 4자 이상 100자 이하로 입력해 주세요.';
  }
  return null;
}

export function validatePatientInput(input: {
  animalName: string;
  species: string;
  symptomReason: string;
  severity: string;
}): string | null {
  if (!input.animalName.trim() || input.animalName.trim().length > LIMITS.ANIMAL_NAME_MAX) {
    return '환자 동물 이름을 입력해 주세요.';
  }
  if (!input.species.trim() || input.species.trim().length > LIMITS.SPECIES_MAX) {
    return '동물 종류를 입력해 주세요.';
  }
  if (!input.symptomReason.trim() || input.symptomReason.trim().length > LIMITS.SYMPTOM_MAX) {
    return '내원 사유 및 증상은 1자 이상 600자 이하로 입력해 주세요.';
  }
  if (!PATIENT_SEVERITIES.includes(input.severity as PatientSeverity)) {
    return '올바른 진료 상태를 선택해 주세요.';
  }
  return null;
}

export function validateWorkLogInput(input: {
  logDate: string;
  workContent: string;
  specialNotes: string;
}): string | null {
  if (!PATTERNS.ISO_DATE.test(input.logDate.trim())) {
    return '날짜는 YYYY-MM-DD 형식으로 선택해 주세요.';
  }
  if (!input.workContent.trim() || input.workContent.trim().length > LIMITS.WORK_CONTENT_MAX) {
    return '근무내용은 1자 이상 2000자 이하로 입력해 주세요.';
  }
  if (input.specialNotes.trim().length > LIMITS.SPECIAL_NOTES_MAX) {
    return '특이사항은 1000자 이하로 입력해 주세요.';
  }
  return null;
}

export function validateFuneralInput(input: {
  animalName: string;
  species: string;
  guardianName: string;
  scheduledAt: string;
  serviceType: string;
  status: string;
  memo: string;
}): string | null {
  if (!input.animalName.trim() || input.animalName.trim().length > LIMITS.ANIMAL_NAME_MAX) {
    return '동물 이름을 입력해 주세요.';
  }
  if (!input.species.trim() || input.species.trim().length > LIMITS.SPECIES_MAX) {
    return '동물 종류를 입력해 주세요.';
  }
  if (!input.guardianName.trim() || input.guardianName.trim().length > LIMITS.GUARDIAN_NAME_MAX) {
    return '보호자 성함을 입력해 주세요.';
  }
  if (!input.scheduledAt.trim() || input.scheduledAt.trim().length > LIMITS.SCHEDULED_AT_MAX) {
    return '장례 일시를 입력해 주세요.';
  }
  if (!FUNERAL_SERVICE_TYPES.includes(input.serviceType as FuneralServiceType)) {
    return '올바른 장례 서비스 유형을 선택해 주세요.';
  }
  if (!FUNERAL_STATUSES.includes(input.status as FuneralStatus)) {
    return '올바른 진행 상태를 선택해 주세요.';
  }
  if (input.memo.trim().length > LIMITS.NOTES_MAX) {
    return '추모 메모는 500자 이하로 입력해 주세요.';
  }
  return null;
}

export function validateChatPayload(input: {
  text: string;
  fileUrl: string;
}): string | null {
  const text = input.text.trim();
  const fileUrl = input.fileUrl.trim();
  if (!text && !fileUrl) {
    return '메시지 또는 파일을 입력해 주세요.';
  }
  if (text.length > LIMITS.CHAT_TEXT_MAX) {
    return '메시지는 1000자 이하로 입력해 주세요.';
  }
  if (fileUrl && (fileUrl.length > LIMITS.FILE_URL_MAX || !PATTERNS.CHAT_FILE_URL.test(fileUrl))) {
    return '유효하지 않은 파일 경로입니다.';
  }
  return null;
}

export function validateLockInput(input: {
  username: string;
  errorCode: string;
  errorMessage: string;
}): string | null {
  const username = normalizeUsernameInput(input.username);
  if (username === ADMIN_USERNAME) {
    return '슈퍼 관리자 계정은 잠금할 수 없습니다.';
  }
  const code = input.errorCode.trim();
  const msg = input.errorMessage.trim();
  if (!code || code.length > 40) {
    return '오류코드는 1자 이상 40자 이하로 입력해 주세요.';
  }
  if (!msg || msg.length > 300) {
    return '안내 메시지는 1자 이상 300자 이하로 입력해 주세요.';
  }
  return null;
}

export function truncateSnapshotJson(jsonStr: string, maxLen = 4000): string {
  if (jsonStr.length <= maxLen) return jsonStr;
  return JSON.stringify({
    menuLabel: '화면 상태',
    draftSummary: '화면 정보가 길어 일부 생략되었습니다.',
    timestampMs: Date.now(),
  }).slice(0, maxLen);
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
