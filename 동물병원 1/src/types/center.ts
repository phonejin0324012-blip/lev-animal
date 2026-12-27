import type {
  AnimalGender,
  AnimalStatus,
  AssignableRole,
  FuneralServiceType,
  FuneralStatus,
  PatientSeverity,
  UserRole,
} from '../utils/validators';

export type PublicPage = 'home' | 'protection' | 'hospital' | 'funeral' | 'about';

export type StaffMenu = 'animals' | 'patients' | 'worklogs' | 'funerals' | 'chat' | 'meeting';
export type AdminMenu = 'animals' | 'staff' | 'monitor' | 'patients' | 'worklogs' | 'funerals' | 'chat' | 'meeting';

export interface InternalUserSession {
  token: string;
  username: string;
  name: string;
  role: UserRole;
}

export interface AnimalRecord {
  id: string;
  name: string;
  species: string;
  gender: AnimalGender;
  age: string;
  status: AnimalStatus;
  notes: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface StaffRecord {
  id: string;
  name: string;
  username: string;
  role: AssignableRole;
  createdAtMs: number;
}

export interface StaffAuthRecord {
  username: string;
  staffId: string;
  name: string;
  role: AssignableRole;
  passwordHash: string;
  salt: string;
}

export interface ScreenSnapshotPayload {
  menuLabel: string;
  path: string;
  itemCount: number;
  activeFilter?: string;
  searchText?: string;
  draftSummary?: string;
  viewport?: string;
  timestampMs: number;
  itemsPreview?: { primary: string; secondary: string; badge?: string }[];
  recentActions?: string[];
}

export interface StaffActivityRecord {
  username: string;
  name: string;
  role: AssignableRole;
  status: 'online' | 'offline' | 'locked';
  currentMenu: StaffMenu;
  currentPath: string;
  lastAction: string;
  screenSnapshot: string;
  updatedAtMs: number;
}

export interface StaffLockRecord {
  username: string;
  targetName: string;
  locked: boolean;
  errorCode: string;
  errorMessage: string;
  lockedBy: string;
  updatedAtMs: number;
}

export interface PatientRecord {
  id: string;
  animalName: string;
  species: string;
  symptomReason: string;
  severity: PatientSeverity;
  recordedBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface WorkLogRecord {
  id: string;
  logDate: string;
  workContent: string;
  specialNotes: string;
  authorName: string;
  authorUsername: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface FuneralRecord {
  id: string;
  animalName: string;
  species: string;
  guardianName: string;
  scheduledAt: string;
  serviceType: FuneralServiceType;
  status: FuneralStatus;
  memo: string;
  registeredBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ChatMessageRecord {
  id: string;
  senderName: string;
  senderUsername: string;
  senderRole: UserRole;
  text: string;
  fileName: string;
  fileUrl: string;
  fileSize: number;
  fileMimeType: string;
  createdAtMs: number;
}

export type MeetingSignalType = 'offer' | 'answer' | 'ice' | 'renegotiate';

export interface MeetingRoomRecord {
  id: string;
  roomId: string;
  title: string;
  status: 'active' | 'ended';
  hostUsername: string;
  hostName: string;
  startedAtMs: number;
  updatedAtMs: number;
}

export interface MeetingParticipantRecord {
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
  joinedAtMs: number;
  updatedAtMs: number;
}

export interface MeetingSignalRecord {
  id: string;
  roomId: string;
  fromPeerId: string;
  toPeerId: string;
  type: MeetingSignalType;
  payload: string;
  createdAtMs: number;
}

export interface MeetingSessionTicket {
  roomId: string;
  username: string;
  name: string;
  role: UserRole;
}
