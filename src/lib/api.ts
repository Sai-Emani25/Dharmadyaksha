const TOKEN_KEY = 'token';

export interface AuthUser {
  id: string;
  name: string;
  phone?: string;
  email: string;
}

export interface AuthResponse {
  success: boolean;
  token: string;
  user: AuthUser;
  message?: string;
}

export interface GoogleAuthPayload {
  email: string;
  name: string;
  googleId: string;
}

export interface RegisterPayload {
  email: string;
  name: string;
  phone: string;
}

export interface LoginPayload {
  phone: string;
}

export interface AnalyzeLegalPayload {
  problem: string;
  pincode: string;
  preferredLanguage?: string;
}

export interface LegalChatPayload {
  message: string;
  pincode: string;
  preferredLanguage?: string;
}

export interface SimilarCase {
  title: string;
  status: 'Won' | 'Lost' | 'Ongoing';
  timeline: string;
  evidenceUsed: string[];
  relevance: string;
}

export interface JourneyStep {
  id: string;
  label: string;
  status: 'done' | 'current' | 'upcoming';
  detail: string;
}

export interface LegalDraftOption {
  type: 'FIR' | 'NOTICE' | 'COMPLAINT';
  title: string;
  useCase: string;
}

export interface AnalyzeLegalResponse {
  success: boolean;
  intake: {
    detectedLanguage: string;
    languageStyle: 'pure' | 'code-mixed';
    translatedEnglish: string;
    userLanguageResponse: string;
    regionalResponse: string;
  };
  law: {
    laws: string[];
    legalReasoning: string[];
    strength: string;
    strengthScore: number;
    next_step: string;
    recommendedActions: string[];
    rights: string[];
  };
  local_support: {
    police: string;
    court: string;
    legalAid: string;
    eDaakhil: string;
  };
  fir_template: {
    title: string;
  };
  navigator: {
    currentStage: string;
    nextSteps: string[];
  };
  journey: JourneyStep[];
  similar_cases: SimilarCase[];
  scam_detection: {
    risk: 'Low' | 'Medium' | 'High';
    summary: string;
    warnings: string[];
  };
  draft_options: LegalDraftOption[];
}

export interface GenerateDocumentPayload {
  type: 'FIR' | 'NOTICE' | 'COMPLAINT';
  problem: string;
  userDetails: {
    name: string;
    phone?: string;
    email: string;
    pincode?: string;
  };
}

export interface GeneratedDocument {
  success: boolean;
  id?: string;
  title: string;
  document: string;
  type?: 'FIR' | 'NOTICE' | 'COMPLAINT';
  createdAt?: number;
}

export interface CaseRecord {
  id?: string;
  title?: string;
  summary?: string;
  strength?: number;
  language?: string;
  status?: string;
  updatedAt?: number;
  nextStep?: string;
}

export interface EvidenceRecord {
  id: string;
  name: string;
  summary: string;
  sha256: string;
  md5Placeholder: string;
  certificate: string;
  createdAt?: number;
}

export interface SystemStatus {
  success: boolean;
  store: 'memory' | 'supabase';
}

export interface LegalChatResponse {
  success: boolean;
  reply: string;
  analysis: AnalyzeLegalResponse;
}

export interface JuryLawyer {
  id: string;
  name: string;
  city?: string;
  state?: string;
  court?: string;
  languages: string[];
  specialties: string[];
  yearsExperience: number;
  barRegistration?: string;
  contactEmail?: string;
  contactPhone?: string;
  profileUrl?: string;
  verified: boolean;
  matchScore: number;
}

export interface JuryConnectResponse {
  success: boolean;
  basedOnCases: number;
  specialties: string[];
  lawyers: JuryLawyer[];
  message: string;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getToken();
  const headers = new Headers(init?.headers);

  if (!headers.has('Content-Type') && init?.body) {
    headers.set('Content-Type', 'application/json');
  }

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(path, {
    ...init,
    headers,
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      data && typeof data === 'object' && 'message' in data && typeof data.message === 'string'
        ? data.message
        : `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  return data as T;
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function removeToken() {
  localStorage.removeItem(TOKEN_KEY);
}

export async function registerUser(payload: RegisterPayload) {
  return request<AuthResponse>('/api/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function loginUser(payload: LoginPayload) {
  return request<AuthResponse>('/api/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function loginAsDemo() {
  return request<AuthResponse>('/api/auth/demo', {
    method: 'POST',
  });
}

export async function getCurrentUser() {
  const token = getToken();
  if (!token) return null;

  const response = await request<{ success: boolean; user: AuthUser }>('/api/auth/me', {
    method: 'GET',
  });

  return response.user;
}

export async function getUserCases() {
  return request<CaseRecord[]>('/api/cases', {
    method: 'GET',
  });
}

export async function analyzeLegalProblem(payload: AnalyzeLegalPayload) {
  return request<AnalyzeLegalResponse>('/api/legal/analyze', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function legalChat(payload: LegalChatPayload) {
  return request<LegalChatResponse>('/api/legal/chat', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function generateLegalDocument(payload: GenerateDocumentPayload) {
  return request<GeneratedDocument>('/api/legal/document', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function getDocuments() {
  return request<GeneratedDocument[]>('/api/documents', {
    method: 'GET',
  });
}

export async function getEvidence() {
  return request<EvidenceRecord[]>('/api/evidence', {
    method: 'GET',
  });
}

export async function saveEvidence(payload: EvidenceRecord) {
  return request<EvidenceRecord & { success: boolean }>('/api/evidence', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function getSystemStatus() {
  return request<SystemStatus>('/api/system/status', {
    method: 'GET',
  });
}

export async function connectWithJury(payload: {
  preferredLanguage?: string;
  pincode?: string;
  latestAnalysis?: AnalyzeLegalResponse | null;
}) {
  return request<JuryConnectResponse>('/api/jury/connect', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
