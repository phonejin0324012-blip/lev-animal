import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  AnimalRecord,
  ChatMessageRecord,
  FuneralRecord,
  MeetingParticipantRecord,
  MeetingRoomRecord,
  MeetingSignalRecord,
  MeetingSignalType,
  PatientRecord,
  StaffActivityRecord,
  StaffAuthRecord,
  StaffLockRecord,
  StaffMenu,
  StaffRecord,
  WorkLogRecord,
} from '../types/center';
import {
  generateSafeId,
  LIMITS,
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
  type AnimalGender,
  type AnimalStatus,
  type AssignableRole,
  type FuneralServiceType,
  type FuneralStatus,
  type PatientSeverity,
  type UserRole,
} from '../utils/validators';
import { deriveScryptHex, generateRandomSaltHex } from '../utils/scrypt';

function toMillis(ts: unknown): number {
  if (ts instanceof Timestamp) {
    return ts.toMillis();
  }
  return Date.now();
}

// ---------------- ANIMALS ----------------
export function subscribeAnimals(
  onData: (items: AnimalRecord[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'animals';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items: AnimalRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          name: String(data.name ?? ''),
          species: String(data.species ?? ''),
          gender: (data.gender as AnimalGender) ?? '미상',
          age: String(data.age ?? ''),
          status: (data.status as AnimalStatus) ?? '보호중',
          notes: String(data.notes ?? ''),
          createdAtMs: toMillis(data.createdAt),
          updatedAtMs: toMillis(data.updatedAt),
        };
      });
      onData(items);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    },
  );
}

export async function createAnimal(input: {
  name: string;
  species: string;
  gender: AnimalGender;
  age: string;
  status: AnimalStatus;
  notes: string;
}): Promise<string> {
  const errMsg = validateAnimalInput(input);
  if (errMsg) throw new Error(errMsg);

  const id = generateSafeId('animal');
  const path = `animals/${id}`;
  try {
    await setDoc(doc(db, 'animals', id), {
      id,
      name: input.name.trim().slice(0, LIMITS.ANIMAL_NAME_MAX),
      species: input.species.trim().slice(0, LIMITS.SPECIES_MAX),
      gender: input.gender,
      age: input.age.trim().slice(0, LIMITS.AGE_MAX),
      status: input.status,
      notes: input.notes.trim().slice(0, LIMITS.NOTES_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateAnimal(
  id: string,
  input: {
    name: string;
    species: string;
    gender: AnimalGender;
    age: string;
    status: AnimalStatus;
    notes: string;
  },
): Promise<void> {
  const errMsg = validateAnimalInput(input);
  if (errMsg) throw new Error(errMsg);

  const path = `animals/${id}`;
  try {
    await updateDoc(doc(db, 'animals', id), {
      name: input.name.trim().slice(0, LIMITS.ANIMAL_NAME_MAX),
      species: input.species.trim().slice(0, LIMITS.SPECIES_MAX),
      gender: input.gender,
      age: input.age.trim().slice(0, LIMITS.AGE_MAX),
      status: input.status,
      notes: input.notes.trim().slice(0, LIMITS.NOTES_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteAnimal(id: string): Promise<void> {
  const path = `animals/${id}`;
  try {
    await deleteDoc(doc(db, 'animals', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------------- STAFF & CREDENTIALS ----------------
export function subscribeStaff(
  onData: (items: StaffRecord[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'staff';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items: StaffRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          name: String(data.name ?? ''),
          username: String(data.username ?? ''),
          role: data.role === 'admin' ? 'admin' : 'staff',
          createdAtMs: toMillis(data.createdAt),
        };
      });
      onData(items);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    },
  );
}

export async function getStaffAuthByUsername(username: string): Promise<StaffAuthRecord | null> {
  const exact = username.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
  if (
    !exact ||
    exact.length < LIMITS.USERNAME_MIN ||
    exact.length > LIMITS.USERNAME_MAX ||
    !PATTERNS.USERNAME.test(exact)
  ) {
    return null;
  }

  const candidates = exact === exact.toLowerCase() ? [exact] : [exact, exact.toLowerCase()];
  for (const candidate of candidates) {
    const path = `staff_auth/${candidate}`;
    try {
      const snap = await getDoc(doc(db, 'staff_auth', candidate));
      if (snap.exists()) {
        const data = snap.data();
        return {
          username: String(data.username),
          staffId: String(data.staffId),
          name: String(data.name),
          role: data.role === 'admin' ? 'admin' : 'staff',
          passwordHash: String(data.passwordHash),
          salt: String(data.salt),
        };
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, path);
    }
  }
  return null;
}

export async function createStaffAccount(
  adminToken: string,
  input: { name: string; username: string; password: string; role?: AssignableRole },
): Promise<string> {
  const errMsg = validateStaffInput(input);
  if (errMsg) throw new Error(errMsg);

  const username = normalizeUsernameInput(input.username);
  const name = input.name.trim().slice(0, LIMITS.STAFF_NAME_MAX);
  const cleanPassword = sanitizePasswordInput(input.password);
  const role: AssignableRole = input.role === 'admin' ? 'admin' : 'staff';

  // Check duplicate username first
  const existing = await getStaffAuthByUsername(username);
  if (existing) {
    throw new Error('이미 사용 중인 아이디입니다.');
  }

  let salt = '';
  let passwordHash = '';

  if (!adminToken.startsWith('local_admin_') && !adminToken.startsWith('local_superadmin_')) {
    try {
      const hashResp = await fetch('/api/auth/hash-password', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ password: cleanPassword }),
      });
      const contentType = hashResp.headers.get('content-type') || '';
      if (hashResp.ok && contentType.includes('application/json')) {
        const parsed = (await hashResp.json().catch(() => null)) as {
          salt?: string;
          passwordHash?: string;
        } | null;
        if (parsed?.salt && parsed?.passwordHash) {
          salt = parsed.salt;
          passwordHash = parsed.passwordHash;
        }
      } else if (hashResp.status === 400 && contentType.includes('application/json')) {
        const errBody = await hashResp.json().catch(() => ({}));
        throw new Error(errBody.error || '비밀번호 형식이 올바르지 않습니다.');
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes('비밀번호 형식')) {
        throw err;
      }
    }
  }

  if (!salt || !passwordHash) {
    salt = generateRandomSaltHex(16);
    passwordHash = await deriveScryptHex(cleanPassword, salt, 64);
  }

  const staffId = generateSafeId('staff');
  try {
    await setDoc(doc(db, 'staff', staffId), {
      id: staffId,
      name,
      username,
      role,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `staff/${staffId}`);
  }

  try {
    await setDoc(doc(db, 'staff_auth', username), {
      username,
      staffId,
      name,
      role,
      passwordHash,
      salt,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    await deleteDoc(doc(db, 'staff', staffId)).catch(() => undefined);
    handleFirestoreError(err, OperationType.CREATE, `staff_auth/${username}`);
  }

  return staffId;
}

export async function updateStaffRole(
  staffId: string,
  username: string,
  nextRole: AssignableRole,
): Promise<void> {
  const role: AssignableRole = nextRole === 'admin' ? 'admin' : 'staff';
  try {
    await updateDoc(doc(db, 'staff', staffId), { role });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `staff/${staffId}`);
  }
  try {
    await updateDoc(doc(db, 'staff_auth', username), { role });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `staff_auth/${username}`);
  }
}

export async function deleteStaffAccount(staffId: string, username: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'staff', staffId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `staff/${staffId}`);
  }
  try {
    await deleteDoc(doc(db, 'staff_auth', username));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `staff_auth/${username}`);
  }
  await deleteDoc(doc(db, 'staff_activity', username)).catch(() => undefined);
  await deleteDoc(doc(db, 'staff_locks', username)).catch(() => undefined);
}

// ---------------- STAFF ACTIVITY (LIVE MONITOR) ----------------
export function subscribeStaffActivities(
  onData: (items: StaffActivityRecord[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'staff_activity';
  const q = query(collection(db, path), orderBy('updatedAt', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items: StaffActivityRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          username: String(data.username ?? d.id),
          name: String(data.name ?? ''),
          role: data.role === 'admin' ? 'admin' : 'staff',
          status:
            data.status === 'locked'
              ? 'locked'
              : data.status === 'offline'
                ? 'offline'
                : 'online',
          currentMenu: (['animals', 'patients', 'worklogs', 'funerals', 'chat', 'meeting'].includes(
            String(data.currentMenu),
          )
            ? data.currentMenu
            : 'animals') as StaffMenu,
          currentPath: String(data.currentPath ?? '/staff/animals'),
          lastAction: String(data.lastAction ?? ''),
          screenSnapshot: String(data.screenSnapshot ?? ''),
          updatedAtMs: toMillis(data.updatedAt),
        };
      });
      onData(items);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    },
  );
}

export async function upsertStaffActivity(input: {
  username: string;
  name: string;
  role: AssignableRole;
  status: 'online' | 'offline' | 'locked';
  currentMenu: StaffMenu;
  currentPath: string;
  lastAction: string;
  screenSnapshot: string;
}): Promise<void> {
  const username = normalizeUsernameInput(input.username);
  if (!username || !PATTERNS.USERNAME.test(username)) return;
  const path = `staff_activity/${username}`;
  try {
    await setDoc(doc(db, 'staff_activity', username), {
      username,
      name: input.name.trim().slice(0, LIMITS.STAFF_NAME_MAX) || username,
      role: input.role === 'admin' ? 'admin' : 'staff',
      status: input.status,
      currentMenu: input.currentMenu,
      currentPath: input.currentPath.slice(0, 120),
      lastAction: input.lastAction.slice(0, 200),
      screenSnapshot: truncateSnapshotJson(input.screenSnapshot, 4000),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    // Do not crash employee UI if activity heartbeat hits transient network error
    console.warn('Activity update skipped:', path, err);
  }
}

// ---------------- STAFF LOCKS (REMOTE ERROR-CODE LOCKOUT) ----------------
export function subscribeStaffLocks(
  onData: (items: StaffLockRecord[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'staff_locks';
  const q = query(collection(db, path), orderBy('updatedAt', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items: StaffLockRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          username: String(data.username ?? d.id),
          targetName: String(data.targetName ?? ''),
          locked: Boolean(data.locked),
          errorCode: String(data.errorCode ?? 'ERR-503'),
          errorMessage: String(data.errorMessage ?? ''),
          lockedBy: String(data.lockedBy ?? ''),
          updatedAtMs: toMillis(data.updatedAt),
        };
      });
      onData(items);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    },
  );
}

export function subscribeMyStaffLock(
  username: string,
  onData: (lock: StaffLockRecord | null) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const normalized = normalizeUsernameInput(username);
  const path = `staff_locks/${normalized}`;
  return onSnapshot(
    doc(db, 'staff_locks', normalized),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data();
      onData({
        username: String(data.username ?? normalized),
        targetName: String(data.targetName ?? ''),
        locked: Boolean(data.locked),
        errorCode: String(data.errorCode ?? 'ERR-503'),
        errorMessage: String(data.errorMessage ?? ''),
        lockedBy: String(data.lockedBy ?? ''),
        updatedAtMs: toMillis(data.updatedAt),
      });
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    },
  );
}

export async function setStaffLock(input: {
  username: string;
  targetName: string;
  errorCode: string;
  errorMessage: string;
  lockedBy: string;
}): Promise<void> {
  const errMsg = validateLockInput(input);
  if (errMsg) throw new Error(errMsg);

  const username = normalizeUsernameInput(input.username);
  const path = `staff_locks/${username}`;
  try {
    await setDoc(doc(db, 'staff_locks', username), {
      username,
      targetName: input.targetName.trim().slice(0, LIMITS.STAFF_NAME_MAX) || username,
      locked: true,
      errorCode: input.errorCode.trim().slice(0, 40),
      errorMessage: input.errorMessage.trim().slice(0, 300),
      lockedBy: input.lockedBy.trim().slice(0, 40) || 'dkswlsdn',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function clearStaffLock(input: {
  username: string;
  targetName: string;
  lockedBy: string;
}): Promise<void> {
  const username = normalizeUsernameInput(input.username);
  const path = `staff_locks/${username}`;
  try {
    await setDoc(doc(db, 'staff_locks', username), {
      username,
      targetName: input.targetName.trim().slice(0, LIMITS.STAFF_NAME_MAX) || username,
      locked: false,
      errorCode: 'CLEARED',
      errorMessage: '슈퍼 관리자가 잠금을 해제했습니다.',
      lockedBy: input.lockedBy.trim().slice(0, 40) || 'dkswlsdn',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// ---------------- PATIENTS ----------------
export function subscribePatients(
  onData: (items: PatientRecord[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'patients';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items: PatientRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          animalName: String(data.animalName ?? ''),
          species: String(data.species ?? ''),
          symptomReason: String(data.symptomReason ?? ''),
          severity: (data.severity as PatientSeverity) ?? '치료중',
          recordedBy: String(data.recordedBy ?? ''),
          createdAtMs: toMillis(data.createdAt),
          updatedAtMs: toMillis(data.updatedAt),
        };
      });
      onData(items);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    },
  );
}

export async function createPatient(input: {
  animalName: string;
  species: string;
  symptomReason: string;
  severity: PatientSeverity;
  recordedBy: string;
}): Promise<string> {
  const errMsg = validatePatientInput(input);
  if (errMsg) throw new Error(errMsg);

  const id = generateSafeId('patient');
  const path = `patients/${id}`;
  try {
    await setDoc(doc(db, 'patients', id), {
      id,
      animalName: input.animalName.trim().slice(0, LIMITS.ANIMAL_NAME_MAX),
      species: input.species.trim().slice(0, LIMITS.SPECIES_MAX),
      symptomReason: input.symptomReason.trim().slice(0, LIMITS.SYMPTOM_MAX),
      severity: input.severity,
      recordedBy: input.recordedBy.trim().slice(0, LIMITS.STAFF_NAME_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updatePatientStatus(
  id: string,
  input: {
    animalName: string;
    species: string;
    symptomReason: string;
    severity: PatientSeverity;
  },
): Promise<void> {
  const errMsg = validatePatientInput(input);
  if (errMsg) throw new Error(errMsg);

  const path = `patients/${id}`;
  try {
    await updateDoc(doc(db, 'patients', id), {
      animalName: input.animalName.trim().slice(0, LIMITS.ANIMAL_NAME_MAX),
      species: input.species.trim().slice(0, LIMITS.SPECIES_MAX),
      symptomReason: input.symptomReason.trim().slice(0, LIMITS.SYMPTOM_MAX),
      severity: input.severity,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deletePatient(id: string): Promise<void> {
  const path = `patients/${id}`;
  try {
    await deleteDoc(doc(db, 'patients', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------------- WORK LOGS ----------------
export function subscribeWorkLogs(
  onData: (items: WorkLogRecord[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'work_logs';
  const q = query(collection(db, path), orderBy('logDate', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items: WorkLogRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          logDate: String(data.logDate ?? ''),
          workContent: String(data.workContent ?? ''),
          specialNotes: String(data.specialNotes ?? ''),
          authorName: String(data.authorName ?? ''),
          authorUsername: String(data.authorUsername ?? ''),
          createdAtMs: toMillis(data.createdAt),
          updatedAtMs: toMillis(data.updatedAt),
        };
      });
      onData(items);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    },
  );
}

export async function createWorkLog(input: {
  logDate: string;
  workContent: string;
  specialNotes: string;
  authorName: string;
  authorUsername: string;
}): Promise<string> {
  const errMsg = validateWorkLogInput(input);
  if (errMsg) throw new Error(errMsg);

  const id = generateSafeId('worklog');
  const path = `work_logs/${id}`;
  try {
    await setDoc(doc(db, 'work_logs', id), {
      id,
      logDate: input.logDate.trim(),
      workContent: input.workContent.trim().slice(0, LIMITS.WORK_CONTENT_MAX),
      specialNotes: input.specialNotes.trim().slice(0, LIMITS.SPECIAL_NOTES_MAX),
      authorName: input.authorName.trim().slice(0, LIMITS.STAFF_NAME_MAX),
      authorUsername: input.authorUsername.trim().slice(0, LIMITS.USERNAME_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateWorkLog(
  id: string,
  input: {
    logDate: string;
    workContent: string;
    specialNotes: string;
  },
): Promise<void> {
  const errMsg = validateWorkLogInput(input);
  if (errMsg) throw new Error(errMsg);

  const path = `work_logs/${id}`;
  try {
    await updateDoc(doc(db, 'work_logs', id), {
      logDate: input.logDate.trim(),
      workContent: input.workContent.trim().slice(0, LIMITS.WORK_CONTENT_MAX),
      specialNotes: input.specialNotes.trim().slice(0, LIMITS.SPECIAL_NOTES_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteWorkLog(id: string): Promise<void> {
  const path = `work_logs/${id}`;
  try {
    await deleteDoc(doc(db, 'work_logs', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------------- FUNERALS ----------------
export function subscribeFunerals(
  onData: (items: FuneralRecord[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'funerals';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items: FuneralRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          animalName: String(data.animalName ?? ''),
          species: String(data.species ?? ''),
          guardianName: String(data.guardianName ?? ''),
          scheduledAt: String(data.scheduledAt ?? ''),
          serviceType: (data.serviceType as FuneralServiceType) ?? '기본장례',
          status: (data.status as FuneralStatus) ?? '예약접수',
          memo: String(data.memo ?? ''),
          registeredBy: String(data.registeredBy ?? ''),
          createdAtMs: toMillis(data.createdAt),
          updatedAtMs: toMillis(data.updatedAt),
        };
      });
      onData(items);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    },
  );
}

export async function createFuneral(input: {
  animalName: string;
  species: string;
  guardianName: string;
  scheduledAt: string;
  serviceType: FuneralServiceType;
  status: FuneralStatus;
  memo: string;
  registeredBy: string;
}): Promise<string> {
  const errMsg = validateFuneralInput(input);
  if (errMsg) throw new Error(errMsg);

  const id = generateSafeId('funeral');
  const path = `funerals/${id}`;
  try {
    await setDoc(doc(db, 'funerals', id), {
      id,
      animalName: input.animalName.trim().slice(0, LIMITS.ANIMAL_NAME_MAX),
      species: input.species.trim().slice(0, LIMITS.SPECIES_MAX),
      guardianName: input.guardianName.trim().slice(0, LIMITS.GUARDIAN_NAME_MAX),
      scheduledAt: input.scheduledAt.trim().slice(0, LIMITS.SCHEDULED_AT_MAX),
      serviceType: input.serviceType,
      status: input.status,
      memo: input.memo.trim().slice(0, LIMITS.NOTES_MAX),
      registeredBy: input.registeredBy.trim().slice(0, LIMITS.STAFF_NAME_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateFuneral(
  id: string,
  input: {
    animalName: string;
    species: string;
    guardianName: string;
    scheduledAt: string;
    serviceType: FuneralServiceType;
    status: FuneralStatus;
    memo: string;
  },
): Promise<void> {
  const errMsg = validateFuneralInput(input);
  if (errMsg) throw new Error(errMsg);

  const path = `funerals/${id}`;
  try {
    await updateDoc(doc(db, 'funerals', id), {
      animalName: input.animalName.trim().slice(0, LIMITS.ANIMAL_NAME_MAX),
      species: input.species.trim().slice(0, LIMITS.SPECIES_MAX),
      guardianName: input.guardianName.trim().slice(0, LIMITS.GUARDIAN_NAME_MAX),
      scheduledAt: input.scheduledAt.trim().slice(0, LIMITS.SCHEDULED_AT_MAX),
      serviceType: input.serviceType,
      status: input.status,
      memo: input.memo.trim().slice(0, LIMITS.NOTES_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteFuneral(id: string): Promise<void> {
  const path = `funerals/${id}`;
  try {
    await deleteDoc(doc(db, 'funerals', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------------- STAFF CHAT ----------------
export function subscribeChatMessages(
  onData: (items: ChatMessageRecord[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = 'chat_messages';
  const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items: ChatMessageRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          senderName: String(data.senderName ?? ''),
          senderUsername: String(data.senderUsername ?? ''),
          senderRole:
            data.senderRole === 'superadmin'
              ? 'superadmin'
              : data.senderRole === 'admin'
                ? 'admin'
                : 'staff',
          text: String(data.text ?? ''),
          fileName: String(data.fileName ?? ''),
          fileUrl: String(data.fileUrl ?? ''),
          fileSize: Number(data.fileSize ?? 0),
          fileMimeType: String(data.fileMimeType ?? ''),
          createdAtMs: toMillis(data.createdAt),
        };
      });
      onData(items);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    },
  );
}

export async function uploadChatFile(
  token: string,
  file: File,
): Promise<{ fileName: string; fileUrl: string; fileSize: number; fileMimeType: string }> {
  if (file.size > 8 * 1024 * 1024) {
    throw new Error('파일 크기는 최대 8MB까지 업로드할 수 있습니다.');
  }

  const base64Data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('파일을 읽을 수 없습니다.'));
    reader.readAsDataURL(file);
  });

  const resp = await fetch('/api/chat/upload', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      fileName: file.name,
      mimeType: file.type || 'application/octet-stream',
      base64Data,
    }),
  });

  const contentType = resp.headers.get('content-type') || '';
  if (!resp.ok || !contentType.includes('application/json')) {
    const errBody = contentType.includes('application/json')
      ? await resp.json().catch(() => ({}))
      : {};
    throw new Error(
      errBody.error ||
        '파일 업로드 서버 응답을 확인할 수 없습니다. 새 창으로 열거나 잠시 후 다시 시도해 주세요.',
    );
  }

  return (await resp.json()) as {
    fileName: string;
    fileUrl: string;
    fileSize: number;
    fileMimeType: string;
  };
}

export async function sendChatMessage(input: {
  senderName: string;
  senderUsername: string;
  senderRole: UserRole;
  text: string;
  fileName: string;
  fileUrl: string;
  fileSize: number;
  fileMimeType: string;
}): Promise<string> {
  const errMsg = validateChatPayload({ text: input.text, fileUrl: input.fileUrl });
  if (errMsg) throw new Error(errMsg);

  const id = generateSafeId('msg');
  const path = `chat_messages/${id}`;
  try {
    await setDoc(doc(db, 'chat_messages', id), {
      id,
      senderName: input.senderName.trim().slice(0, LIMITS.STAFF_NAME_MAX),
      senderUsername: input.senderUsername.trim().slice(0, LIMITS.USERNAME_MAX),
      senderRole: input.senderRole,
      text: input.text.trim().slice(0, LIMITS.CHAT_TEXT_MAX),
      fileName: input.fileName.trim().slice(0, LIMITS.FILE_NAME_MAX),
      fileUrl: input.fileUrl.trim().slice(0, LIMITS.FILE_URL_MAX),
      fileSize: Math.max(0, Math.min(LIMITS.FILE_SIZE_MAX, Number(input.fileSize) || 0)),
      fileMimeType: input.fileMimeType.trim().slice(0, 120),
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// ---------------- REAL-TIME MEETINGS (WEBRTC SIGNALING) ----------------
const CURRENT_MEETING_DOC_ID = 'current';

export function subscribeMeetingRoom(
  onData: (room: MeetingRoomRecord | null) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = `meetings/${CURRENT_MEETING_DOC_ID}`;
  return onSnapshot(
    doc(db, 'meetings', CURRENT_MEETING_DOC_ID),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data();
      onData({
        id: String(data.id ?? snap.id),
        roomId: String(data.roomId ?? ''),
        title: String(data.title ?? '리브 동물센터 정기 회의'),
        status: data.status === 'active' ? 'active' : 'ended',
        hostUsername: String(data.hostUsername ?? ''),
        hostName: String(data.hostName ?? ''),
        startedAtMs: toMillis(data.startedAt),
        updatedAtMs: toMillis(data.updatedAt),
      });
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    },
  );
}

async function cleanupOldMeetingSubcollections(): Promise<void> {
  try {
    const [pSnap, sSnap] = await Promise.all([
      getDocs(query(collection(db, 'meetings', CURRENT_MEETING_DOC_ID, 'participants'), limit(100))),
      getDocs(query(collection(db, 'meetings', CURRENT_MEETING_DOC_ID, 'signals'), limit(200))),
    ]);
    await Promise.all([
      ...pSnap.docs.map((d) => deleteDoc(d.ref).catch(() => undefined)),
      ...sSnap.docs.map((d) => deleteDoc(d.ref).catch(() => undefined)),
    ]);
  } catch {
    // Non-fatal cleanup
  }
}

export async function startMeetingRoom(input: {
  title: string;
  hostUsername: string;
  hostName: string;
}): Promise<string> {
  const cleanTitle = input.title.trim().slice(0, 80) || '리브 동물센터 정기 회의';
  const roomId = generateSafeId('meeting');
  const path = `meetings/${CURRENT_MEETING_DOC_ID}`;

  await cleanupOldMeetingSubcollections();

  try {
    await setDoc(doc(db, 'meetings', CURRENT_MEETING_DOC_ID), {
      id: CURRENT_MEETING_DOC_ID,
      roomId,
      title: cleanTitle,
      status: 'active',
      hostUsername: normalizeUsernameInput(input.hostUsername) || 'dkswlsdn',
      hostName: input.hostName.trim().slice(0, LIMITS.STAFF_NAME_MAX) || '최고 관리자',
      startedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return roomId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function endMeetingRoom(room: MeetingRoomRecord): Promise<void> {
  const path = `meetings/${CURRENT_MEETING_DOC_ID}`;
  try {
    await setDoc(doc(db, 'meetings', CURRENT_MEETING_DOC_ID), {
      id: CURRENT_MEETING_DOC_ID,
      roomId: room.roomId,
      title: room.title.slice(0, 80),
      status: 'ended',
      hostUsername: room.hostUsername,
      hostName: room.hostName,
      startedAt: Timestamp.fromMillis(room.startedAtMs || Date.now()),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeMeetingParticipants(
  activeRoomId: string | null,
  onData: (participants: MeetingParticipantRecord[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  if (!activeRoomId) {
    onData([]);
    return () => undefined;
  }
  const path = `meetings/${CURRENT_MEETING_DOC_ID}/participants`;
  const q = query(collection(db, 'meetings', CURRENT_MEETING_DOC_ID, 'participants'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items: MeetingParticipantRecord[] = [];
      for (const d of snap.docs) {
        const data = d.data();
        if (String(data.roomId ?? '') !== activeRoomId) continue;
        items.push({
          peerId: String(data.peerId ?? d.id),
          roomId: String(data.roomId ?? ''),
          username: String(data.username ?? ''),
          name: String(data.name ?? ''),
          role:
            data.role === 'superadmin'
              ? 'superadmin'
              : data.role === 'admin'
                ? 'admin'
                : 'staff',
          audioEnabled: Boolean(data.audioEnabled),
          videoEnabled: Boolean(data.videoEnabled),
          screenEnabled: Boolean(data.screenEnabled),
          handRaised: Boolean(data.handRaised),
          handRaisedAtMs: Number(data.handRaisedAtMs ?? 0),
          joinedAtMs: toMillis(data.joinedAt),
          updatedAtMs: toMillis(data.updatedAt),
        });
      }
      onData(items);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    },
  );
}

export async function upsertMeetingParticipant(input: {
  peerId: string;
  roomId: string;
  username: string;
  name: string;
  role: UserRole;
  audioEnabled: boolean;
  videoEnabled: boolean;
  screenEnabled: boolean;
  handRaised: boolean;
  handRaisedAtMs: number;
}): Promise<void> {
  const path = `meetings/${CURRENT_MEETING_DOC_ID}/participants/${input.peerId}`;
  try {
    await setDoc(doc(db, 'meetings', CURRENT_MEETING_DOC_ID, 'participants', input.peerId), {
      peerId: input.peerId,
      roomId: input.roomId,
      username: normalizeUsernameInput(input.username) || input.username,
      name: input.name.trim().slice(0, LIMITS.STAFF_NAME_MAX) || input.username,
      role: input.role,
      audioEnabled: input.audioEnabled,
      videoEnabled: input.videoEnabled,
      screenEnabled: input.screenEnabled,
      handRaised: input.handRaised,
      handRaisedAtMs: Math.max(0, Math.floor(input.handRaisedAtMs)),
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateMeetingParticipantState(
  peerId: string,
  patch: Partial<{
    audioEnabled: boolean;
    videoEnabled: boolean;
    screenEnabled: boolean;
    handRaised: boolean;
    handRaisedAtMs: number;
  }>,
): Promise<void> {
  const path = `meetings/${CURRENT_MEETING_DOC_ID}/participants/${peerId}`;
  try {
    await updateDoc(doc(db, 'meetings', CURRENT_MEETING_DOC_ID, 'participants', peerId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    // Non-fatal if doc already deleted on leave/end
    console.warn('Meeting participant update skipped:', path, err);
  }
}

export async function removeMeetingParticipant(peerId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'meetings', CURRENT_MEETING_DOC_ID, 'participants', peerId));
  } catch {
    // Ignore cleanup errors on unload
  }
}

export function subscribeIncomingSignals(
  activeRoomId: string,
  myPeerId: string,
  onSignal: (signal: MeetingSignalRecord) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = `meetings/${CURRENT_MEETING_DOC_ID}/signals`;
  const q = query(
    collection(db, 'meetings', CURRENT_MEETING_DOC_ID, 'signals'),
    where('toPeerId', '==', myPeerId),
    limit(200),
  );
  const seen = new Set<string>();
  return onSnapshot(
    q,
    (snap) => {
      for (const change of snap.docChanges()) {
        if (change.type !== 'added') continue;
        const data = change.doc.data();
        const sigId = String(data.id ?? change.doc.id);
        if (seen.has(sigId)) continue;
        if (String(data.roomId ?? '') !== activeRoomId) continue;
        seen.add(sigId);
        onSignal({
          id: sigId,
          roomId: String(data.roomId),
          fromPeerId: String(data.fromPeerId),
          toPeerId: String(data.toPeerId),
          type: String(data.type) as MeetingSignalType,
          payload: String(data.payload ?? ''),
          createdAtMs: toMillis(data.createdAt),
        });
      }
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    },
  );
}

export async function sendMeetingSignal(input: {
  roomId: string;
  fromPeerId: string;
  toPeerId: string;
  type: MeetingSignalType;
  payload: string;
}): Promise<void> {
  if (input.payload.length > 16000) {
    console.warn('WebRTC signal payload exceeded 16KB cap, skipped:', input.type);
    return;
  }
  const id = generateSafeId('sig');
  try {
    await setDoc(doc(db, 'meetings', CURRENT_MEETING_DOC_ID, 'signals', id), {
      id,
      roomId: input.roomId,
      fromPeerId: input.fromPeerId,
      toPeerId: input.toPeerId,
      type: input.type,
      payload: input.payload,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Meeting signal send skipped:', err);
  }
}

export async function deleteMeetingSignal(signalId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'meetings', CURRENT_MEETING_DOC_ID, 'signals', signalId));
  } catch {
    // Ignore already-deleted signals
  }
}
