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

export const APPLICATION_NAME = 'LADOUMTEK';
