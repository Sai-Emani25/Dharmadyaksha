export type AdvisorMode = 'ADVOCATE' | 'ADJUDICATOR' | 'RESEARCHER' | 'SCAM_DETECTOR';

export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  senderId?: string;
  senderName?: string;
  advisorMode?: AdvisorMode;
  timestamp: number;
  isObjection?: boolean;
  metadata?: {
    legalCodes?: string[];
    probabilityScore?: number; // 0-100
    evidenceChecklist?: string[];
    draft?: string;
    draftType?: 'FIR' | 'NOTICE' | 'COMPLAINT';
    bsaCertificate?: string;
    agentConsulted?: AdvisorMode;
    detectedLanguage?: string;
    isScam?: boolean;
    scamReason?: string;
  };
}

export interface CaseSummary {
  keyFacts: string[];
  legalArguments: string[];
  potentialOutcomes: string[];
  strategy: string[];
  strengthScore: number;
  lastUpdated: number;
}

export interface Room {
  id: string;
  name: string;
  participants: string[];
  createdAt: number;
  status: 'active' | 'resolved' | 'archived';
  caseStrength?: number;
  nextSteps?: string[];
  caseSummary?: CaseSummary;
  notes?: string;
  location?: {
    lat: number;
    lng: number;
    address: string;
  };
}

export interface Evidence {
  id: string;
  roomId: string;
  type: 'photo' | 'screenshot' | 'chat' | 'document' | 'receipt';
  url: string;
  timestamp: number;
  name: string;
  tags?: string[];
  metadata?: {
    deviceMake?: string;
    deviceModel?: string;
    imei?: string;
    hash?: string;
    summary?: string;
    bsaCompliant?: boolean;
  };
}

export interface LegalDocument {
  id: string;
  roomId: string;
  type: 'FIR' | 'NOTICE' | 'COMPLAINT';
  content: string;
  createdAt: number;
  status: 'draft' | 'final';
}
