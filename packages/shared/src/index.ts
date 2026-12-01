export interface HealthStatus {
  status: 'ok';
}

export type AnimalSex = 'FEMALE' | 'MALE';

export interface AnimalAncestorRecord {
  id: string;
  earTag: string;
  name: string | null;
  sex: AnimalSex;
  birthDate: string | null;
  generation: 1 | 2 | 3;
  relationship: 'FATHER' | 'MOTHER';
  childId: string;
}

export interface AnimalRecord {
  id: string;
  earTag: string;
  name: string | null;
  sex: AnimalSex;
  birthDate: string | null;
  createdAt: string;
  updatedAt: string;
  sheepfoldId?: string | null;
  fatherId?: string | null;
  motherId?: string | null;
  pedigree: AnimalAncestorRecord[];
  permissions?: {
    canEdit: boolean;
    canTransfer: boolean;
    canViewReplacedPhotos: boolean;
  };
}

export interface AnimalTransferRecord {
  id: string;
  fromSheepfoldId: string | null;
  fromSheepfoldName: string | null;
  toSheepfoldId: string;
  toSheepfoldName: string;
  performedByAccountId: string;
  createdAt: string;
}

export interface SheepfoldDraftRecord {
  id: string;
  sheepfoldId: string;
  authorAccountId: string;
  name: string;
  address: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  moderatorAccountId: string | null;
  moderatedAt: string | null;
  moderationReason: string | null;
  createdAt: string;
}

export type SheepfoldRole =
  'SHEEPFOLD_ADMIN' | 'SHEEPFOLD_MANAGER' | 'VETERINARIAN';

export interface SheepfoldRoleRecord {
  id: string;
  accountId: string;
  username: string;
  name: string;
  firstNames: string;
  role: SheepfoldRole;
  createdAt: string;
}

export interface SheepfoldAccountCandidate {
  id: string;
  username: string;
  name: string;
  firstNames: string;
}

export interface AnimalPhotoRecord {
  id: string;
  animalId: string;
  earTag: string;
  status: 'ACTIVE' | 'REPLACED';
  caption: string | null;
  isPrimary: boolean;
  importerAccountId: string;
  mimeType: string;
  storagePath: string;
  url: string;
  createdAt: string;
}

export type SheepfoldStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface SheepfoldRecord {
  id: string;
  name: string;
  address: string;
  ownerAccountId: string;
  duplicateWarning?: boolean;
  status: SheepfoldStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AnimalInput {
  earTag: string;
  name?: string | null;
  sex: AnimalSex;
  birthDate?: string | null;
  sheepfoldId?: string | null;
  fatherId?: string | null;
  motherId?: string | null;
}

export type AccountStatus = 'PENDING_EMAIL' | 'ACTIVE' | 'SUSPENDED';

export type BreederStatus = 'NON_BREEDER' | 'PROFESSIONAL' | 'AMATEUR';

export type AccountRole =
  | 'USER_GENERIC'
  | 'ADMIN_TECHNICAL'
  | 'ADMIN_LEVEL_1'
  | 'ADMIN_LEVEL_2'
  | 'ADMIN_LEVEL_3'
  | 'SHEEPFOLD_ADMIN'
  | 'SHEEPFOLD_MANAGER'
  | 'VETERINARIAN';

export type SessionType = 'GENERIC' | 'SUBSCRIBER' | 'ADMINISTRATOR';
export type SessionClient = 'WEB' | 'MOBILE';

export interface RegisterAccountInput {
  username: string;
  password: string;
  name: string;
  firstNames: string;
  address: string;
  phone: string;
  email: string;
  professionalSituation: string;
  breederStatus: BreederStatus;
}

export interface AccountProfile {
  id: string;
  username: string;
  name: string;
  firstNames: string;
  email: string;
  status: AccountStatus;
  breederStatus: BreederStatus;
  roles: AccountRole[];
}

export interface SessionInfo {
  type: SessionType;
  client: SessionClient;
  expiresAt: string;
  account: AccountProfile | null;
}

export interface MobileSessionResponse {
  sessionToken: string;
  session: SessionInfo;
}

export type PublicPostStatus = 'PENDING' | 'PUBLISHED' | 'REJECTED';

export interface PublicPost {
  id: string;
  content: string;
  status: PublicPostStatus;
  createdAt: string;
  author: {
    username: string;
  };
}

export const APPLICATION_NAME = 'LADOUMTEK';
