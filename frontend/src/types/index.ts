export type Role = 'STUDENT' | 'ADMIN';

export type ProficiencyLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'EXPERT';
export type PriorityLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export interface User {
  id: string;
  name: string;
  email: string;
  department: string;
  semester: number;
  rollNumber: string;
  bio?: string | null;
  role: Role;
  credits?: number;
  createdAt: string;
}

export interface Skill {
  id: string;
  name: string;
  category: string;
  description?: string | null;
  createdAt: string;
  _count?: {
    offeredBy: number;
    wantedBy: number;
  };
}

export interface OfferedSkill {
  id: string;
  userId: string;
  skillId: string;
  proficiency: ProficiencyLevel;
  description?: string | null;
  createdAt: string;
  skill: Skill;
}

export interface WantedSkill {
  id: string;
  userId: string;
  skillId: string;
  priority: PriorityLevel;
  notes?: string | null;
  createdAt: string;
  skill: Skill;
}

export interface UserProfile extends User {
  updatedAt?: string;
  offeredSkills: OfferedSkill[];
  wantedSkills: WantedSkill[];
}

export type ExchangeStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CANCELED';

/** Administrator identity. The profile fields are filled in by the admin
 *  during first-run onboarding, not by the provisioning script. */
export interface AdminProfile {
  id: string;
  name: string;
  email: string;
  department: string;
  designation: string | null;
  officeLocation: string | null;
  phone: string | null;
  bio: string | null;
  rollNumber: string;
  createdAt: string;
  adminOnboardedAt: string | null;
  onboarded: boolean;
}

export interface AdminSkill extends Skill {
  _count: { offeredBy: number; wantedBy: number };
}

export interface ExchangeParty {
  id: string;
  name: string;
  email: string;
  department: string;
  semester: number;
  rollNumber: string;
}

export interface AdminExchange {
  id: string;
  message: string;
  status: ExchangeStatus;
  createdAt: string;
  updatedAt: string;
  sender: ExchangeParty;
  receiver: ExchangeParty;
  offeredSkill: OfferedSkill | null;
  wantedSkill: WantedSkill;
}

export interface AuthResponse {
  success: boolean;
  message?: string;
  token?: string;
  user?: User;
  error?: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  department: string;
  semester: number;
  rollNumber: string;
}
