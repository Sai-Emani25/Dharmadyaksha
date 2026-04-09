import { createClient } from '@supabase/supabase-js';

const usersByPhone = new Map();
const usersByEmail = new Map();
const casesByUserId = new Map();
const documentsByUserId = new Map();
const evidenceByUserId = new Map();
const lawyersDirectory = [];

const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey =
  process.env.SUPABASE_PUBLISHABLE_DEFAULT_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY;

const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

function hasSupabase() {
  return Boolean(supabase);
}

function normalizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    password: row.password_hash ?? row.password,
    createdAt: row.created_at ? new Date(row.created_at).getTime() : row.createdAt,
  };
}

function normalizeCase(row) {
  return {
    id: row.id,
    title: row.title,
    summary: row.summary,
    strength: row.strength_score ?? row.strength,
    language: row.language,
    status: row.status,
    updatedAt: row.updated_at ? new Date(row.updated_at).getTime() : row.updatedAt,
    nextStep: row.next_step ?? row.nextStep,
  };
}

function normalizeDocument(row) {
  return {
    id: row.id,
    title: row.title,
    document: row.content ?? row.document,
    type: row.type,
    createdAt: row.created_at ? new Date(row.created_at).getTime() : row.createdAt,
  };
}

function normalizeEvidence(row) {
  return {
    id: row.id,
    name: row.name,
    summary: row.summary,
    sha256: row.sha256,
    md5Placeholder: row.md5_placeholder ?? row.md5Placeholder,
    certificate: row.certificate,
    createdAt: row.created_at ? new Date(row.created_at).getTime() : row.createdAt,
  };
}

function normalizeLawyer(row) {
  return {
    id: row.id,
    name: row.name,
    city: row.city,
    state: row.state,
    court: row.court,
    languages: row.languages ?? [],
    specialties: row.specialties ?? [],
    yearsExperience: row.years_experience ?? row.yearsExperience ?? 0,
    barRegistration: row.bar_registration ?? row.barRegistration ?? '',
    contactEmail: row.contact_email ?? row.contactEmail ?? '',
    contactPhone: row.contact_phone ?? row.contactPhone ?? '',
    profileUrl: row.profile_url ?? row.profileUrl ?? '',
    verified: row.verified ?? true,
  };
}

export function getStoreMode() {
  return hasSupabase() ? 'supabase' : 'memory';
}

export async function findUser(filter) {
  if (hasSupabase()) {
    if (filter.email) {
      const { data, error } = await supabase.from('users').select('*').eq('email', filter.email).maybeSingle();
      if (error) throw error;
      return normalizeUser(data);
    }
    if (filter.phone) {
      const { data, error } = await supabase.from('users').select('*').eq('phone', filter.phone).maybeSingle();
      if (error) throw error;
      return normalizeUser(data);
    }
    if (filter.id) {
      const { data, error } = await supabase.from('users').select('*').eq('id', filter.id).maybeSingle();
      if (error) throw error;
      return normalizeUser(data);
    }
  }

  if (filter.email) return usersByEmail.get(filter.email) ?? null;
  if (filter.phone) return usersByPhone.get(filter.phone) ?? null;
  if (filter.id) {
    for (const user of usersByEmail.values()) {
      if (user.id === filter.id) return user;
    }
    for (const user of usersByPhone.values()) {
      if (user.id === filter.id) return user;
    }
  }
  return null;
}

export async function saveUser(user) {
  if (hasSupabase()) {
    const payload = {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      password_hash: user.password,
      created_at: new Date(user.createdAt).toISOString(),
    };
    const { data, error } = await supabase.from('users').upsert(payload).select('*').single();
    if (error) throw error;
    return normalizeUser(data);
  }

  if (user.phone) usersByPhone.set(user.phone, user);
  if (user.email) usersByEmail.set(user.email, user);
  return user;
}

export async function getCasesForUser(userId) {
  if (hasSupabase()) {
    const { data, error } = await supabase
      .from('cases')
      .select('*')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false });
    if (error) throw error;
    return (data ?? []).map(normalizeCase);
  }
  return casesByUserId.get(userId) ?? [];
}

export async function saveCaseForUser(userId, record) {
  if (hasSupabase()) {
    const payload = {
      id: record.id,
      user_id: userId,
      title: record.title,
      summary: record.summary,
      strength_score: record.strength,
      language: record.language,
      status: record.status,
      next_step: record.nextStep,
      updated_at: new Date(record.updatedAt ?? Date.now()).toISOString(),
    };
    const { data, error } = await supabase.from('cases').upsert(payload).select('*').single();
    if (error) throw error;
    return normalizeCase(data);
  }

  const existingCases = casesByUserId.get(userId) ?? [];
  const nextCases = [record, ...existingCases.filter((item) => item.id !== record.id)].slice(0, 20);
  casesByUserId.set(userId, nextCases);
  return record;
}

export async function getDocumentsForUser(userId) {
  if (hasSupabase()) {
    const { data, error } = await supabase
      .from('documents')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []).map(normalizeDocument);
  }
  return documentsByUserId.get(userId) ?? [];
}

export async function saveDocumentForUser(userId, document) {
  if (hasSupabase()) {
    const payload = {
      id: document.id,
      user_id: userId,
      title: document.title,
      content: document.document,
      type: document.type,
      created_at: new Date(document.createdAt ?? Date.now()).toISOString(),
    };
    const { data, error } = await supabase.from('documents').upsert(payload).select('*').single();
    if (error) throw error;
    return normalizeDocument(data);
  }

  const existingDocuments = documentsByUserId.get(userId) ?? [];
  const nextDocuments = [document, ...existingDocuments];
  documentsByUserId.set(userId, nextDocuments);
  return document;
}

export async function getEvidenceForUser(userId) {
  if (hasSupabase()) {
    const { data, error } = await supabase
      .from('evidence')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []).map(normalizeEvidence);
  }
  return evidenceByUserId.get(userId) ?? [];
}

export async function saveEvidenceForUser(userId, item) {
  if (hasSupabase()) {
    const payload = {
      id: item.id,
      user_id: userId,
      name: item.name,
      summary: item.summary,
      sha256: item.sha256,
      md5_placeholder: item.md5Placeholder,
      certificate: item.certificate,
      created_at: new Date(item.createdAt ?? Date.now()).toISOString(),
    };
    const { data, error } = await supabase.from('evidence').upsert(payload).select('*').single();
    if (error) throw error;
    return normalizeEvidence(data);
  }

  const existingEvidence = evidenceByUserId.get(userId) ?? [];
  const nextEvidence = [item, ...existingEvidence];
  evidenceByUserId.set(userId, nextEvidence);
  return item;
}

export async function getLawyersDirectory() {
  if (hasSupabase()) {
    const { data, error } = await supabase
      .from('lawyers')
      .select('*')
      .eq('verified', true)
      .order('years_experience', { ascending: false });
    if (error) throw error;
    return (data ?? []).map(normalizeLawyer);
  }

  return lawyersDirectory;
}
