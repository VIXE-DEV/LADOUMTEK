export interface HealthStatus {
  status: 'ok';
}

export type AnimalSex = 'FEMALE' | 'MALE';

export interface AnimalRecord {
  id: string;
  earTag: string;
  name: string | null;
  sex: AnimalSex;
  birthDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AnimalInput {
  earTag: string;
  name?: string | null;
  sex: AnimalSex;
  birthDate?: string | null;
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
