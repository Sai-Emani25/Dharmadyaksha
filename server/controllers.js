import { getBearerToken, signAuthToken, verifyAuthToken } from './auth.js';
import {
  findUser,
  getCasesForUser,
  getDocumentsForUser,
  getEvidenceForUser,
  getLawyersDirectory,
  getStoreMode,
  saveCaseForUser,
  saveDocumentForUser,
  saveEvidenceForUser,
  saveUser,
} from './store.js';

function sanitizeUser(user) {
  return { id: user.id, name: user.name, phone: user.phone || '', email: user.email };
}

function requireUserId(req) {
  const token = getBearerToken(req.headers.authorization);
  if (!token) return null;
  const decoded = verifyAuthToken(token);
  return decoded.userId;
}

function detectLanguageProfile(problem, preferredLanguage) {
  const text = `${problem} ${preferredLanguage || ''}`.toLowerCase();
  const hasHindi = /mera|mujhe|nahi|hai|refund|police|complaint|fir|aaya/.test(text);
  const hasTamil = /enaku|varala|pannunga|illa|case/.test(text);
  const hasKannada = /nange|siglilla|beku|polis|refund/.test(text);
  const hasTelugu = /naaku|ledu|chesaru|refund/.test(text);
  const hasEnglish = /[a-z]{3,}/.test(text);

  let detectedLanguage = preferredLanguage || 'English';
  if (hasHindi && hasEnglish) detectedLanguage = 'Hinglish';
  else if (hasTamil && hasEnglish) detectedLanguage = 'Tanglish';
  else if (hasKannada && hasEnglish) detectedLanguage = 'Kanglish';
  else if (hasTelugu && hasEnglish) detectedLanguage = 'Tenglish';
  else if (hasHindi) detectedLanguage = 'Hindi';
  else if (hasTamil) detectedLanguage = 'Tamil';
  else if (hasKannada) detectedLanguage = 'Kannada';
  else if (hasTelugu) detectedLanguage = 'Telugu';

  return {
    detectedLanguage,
    languageStyle: detectedLanguage.toLowerCase().includes('lish') ? 'code-mixed' : 'pure',
  };
}

function inferLegalResponse(problem, pincode, preferredLanguage) {
  const normalizedProblem = problem.toLowerCase();
  const intakeProfile = detectLanguageProfile(problem, preferredLanguage);
  const pin = pincode?.trim() || 'your local area';

  let laws = ['BNS Section 318 (Cheating)', 'Consumer Protection Act 2019'];
  let rights = ['Right to seek redress for service deficiency', 'Right to file a written complaint with supporting evidence'];
  let legalReasoning = [
    'The facts indicate a dispute involving digital proof, payments, or communication records.',
    'A structured complaint with preserved evidence materially improves follow-up and admissibility.',
  ];
  let recommendedActions = [
    'Preserve receipts, screenshots, and message history.',
    'Send a formal notice or complaint.',
    'Escalate to the correct authority if there is no response.',
  ];
  let nextStep = 'Prepare a formal complaint and preserve all digital proof.';
  let strengthScore = 75;
  let title = 'Complaint regarding deficient service or refund dispute';
  let currentStage = 'Pre-filing review';
  let scamRisk = 'Low';
  let scamSummary = 'The issue looks actionable with documentary support.';
  let warnings = ['Keep all original screenshots and payment references.'];

  if (normalizedProblem.includes('fir') || normalizedProblem.includes('police')) {
    laws = ['BNSS Section 173 (Information in cognizable cases)', 'BNS Section 316 (Criminal breach of trust)'];
    rights = ['Right to report a cognizable offence', 'Right to escalate non-registration to senior police officers'];
    legalReasoning = [
      'The facts indicate a possible criminal complaint or refusal to register an FIR.',
      'A written chronology and evidence list improve police escalation and magistrate remedies.',
    ];
    recommendedActions = [
      'Generate the FIR draft with dates, names, places, and digital proof references.',
      'Submit it to the nearest police station and ask for acknowledgement.',
      'Escalate to the SSP or magistrate if the complaint is refused.',
    ];
    nextStep = 'File the FIR draft with the nearest police station and preserve submission proof.';
    strengthScore = 90;
    title = 'Complaint regarding refusal to register FIR';
    currentStage = 'Police filing stage';
    scamRisk = 'Medium';
    scamSummary = 'Possible criminal elements require formal escalation.';
    warnings = ['Record officer details during submission.', 'Do not alter the original files or chat logs.'];
  } else if (normalizedProblem.includes('cyber') || normalizedProblem.includes('fraud') || normalizedProblem.includes('scam')) {
    laws = ['Information Technology Act 2000', 'BNS Section 318 (Cheating)', 'BNS Section 336 (Forgery)'];
    rights = ['Right to report cyber fraud quickly', 'Right to preserve bank and platform complaint references'];
    legalReasoning = [
      'The facts indicate dishonest inducement or suspicious online behavior.',
      'Time-sensitive reporting improves recovery and traceability.',
    ];
    recommendedActions = [
      'Report the incident on the cybercrime portal immediately.',
      'Notify the bank or UPI provider and request urgent intervention.',
      'Prepare a complaint packet with screenshots, IDs, timestamps, and receipts.',
    ];
    nextStep = 'Escalate immediately through cybercrime reporting and banking channels.';
    strengthScore = 85;
    title = 'Complaint regarding cyber fraud and dishonest inducement';
    currentStage = 'Cybercrime escalation';
    scamRisk = 'High';
    scamSummary = 'The issue contains high-risk scam indicators.';
    warnings = ['Stop further communication with the suspected fraudster.', 'Capture all transaction IDs before links expire.'];
  }

  return {
    success: true,
    intake: {
      detectedLanguage: intakeProfile.detectedLanguage,
      languageStyle: intakeProfile.languageStyle,
      translatedEnglish: `Structured legal summary: ${problem.trim()}`,
      userLanguageResponse:
        intakeProfile.detectedLanguage === 'Hinglish'
          ? 'Aapki baat samajh li gayi hai aur usko legal format me convert kiya gaya hai.'
          : intakeProfile.detectedLanguage === 'Tanglish'
            ? 'Ungal issue legal format-ku convert panniyachu, next steps ready irukku.'
            : intakeProfile.detectedLanguage === 'Kanglish'
              ? 'Nimma issue legal format-ge convert aagide, next steps ready ive.'
              : 'Your issue has been converted into a legal-ready format.',
      regionalResponse:
        intakeProfile.detectedLanguage === 'Hindi' || intakeProfile.detectedLanguage === 'Hinglish'
          ? 'Aapka mudda kanooni roop me tayyar hai.'
          : intakeProfile.detectedLanguage === 'Tamil' || intakeProfile.detectedLanguage === 'Tanglish'
            ? 'Ungal prachanai legal format-il tayaraga ulladhu.'
            : intakeProfile.detectedLanguage === 'Kannada' || intakeProfile.detectedLanguage === 'Kanglish'
              ? 'Nimma samasya kanoonina roopadalli siddhavide.'
              : 'Regional support response prepared.',
    },
    law: {
      laws,
      legalReasoning,
      strength: `${strengthScore}%`,
      strengthScore,
      next_step: nextStep,
      recommendedActions,
      rights,
    },
    local_support: {
      police: `Central Police Station, ${pin}`,
      court: 'District Civil Court',
      legalAid: `District Legal Services Authority help desk, ${pin}`,
      eDaakhil: 'https://edaakhil.nic.in/',
    },
    fir_template: { title },
    navigator: { currentStage, nextSteps: recommendedActions },
    journey: [
      { id: 'intake', label: 'Issue captured', status: 'done', detail: 'Complaint recorded in multilingual form.' },
      { id: 'evidence', label: 'Evidence preparation', status: 'current', detail: 'Upload screenshots, chats, receipts, and references.' },
      { id: 'draft', label: 'Notice or FIR draft', status: 'upcoming', detail: 'Generate the legal filing document.' },
      { id: 'followup', label: 'Submission and follow-up', status: 'upcoming', detail: 'Submit to police, grievance forum, or court and track updates.' },
    ],
    similar_cases: [
      { title: 'Refund dispute after online purchase', status: 'Won', timeline: '45 days', evidenceUsed: ['UPI receipt', 'chat screenshots', 'email trail'], relevance: 'Consumer dispute with digital payment proof and delayed refund.' },
      { title: 'Cyber fraud through fake support number', status: 'Ongoing', timeline: '21 days', evidenceUsed: ['call logs', 'bank statement', 'screen recording'], relevance: 'Fraud complaint needing immediate bank and police coordination.' },
      { title: 'Police refusal followed by SSP escalation', status: 'Won', timeline: '14 days', evidenceUsed: ['written complaint', 'submission acknowledgement', 'witness note'], relevance: 'Useful where FIR filing is refused or delayed.' },
    ],
    scam_detection: { risk: scamRisk, summary: scamSummary, warnings },
    draft_options: [
      { type: 'NOTICE', title: 'Legal Notice', useCase: 'Use before formal litigation or complaint filing.' },
      { type: 'COMPLAINT', title: 'Consumer Complaint', useCase: 'Use for e-Daakhil or grievance escalation.' },
      { type: 'FIR', title: 'FIR Draft', useCase: 'Use where criminal facts or police filing are involved.' },
    ],
  };
}

function buildAssistantMessage(response) {
  const lines = [
    `Detected language: ${response.intake.detectedLanguage} (${response.intake.languageStyle})`,
    `Structured legal English: ${response.intake.translatedEnglish}`,
    `User-facing response: ${response.intake.userLanguageResponse}`,
    `Relevant law: ${response.law.laws.join(', ')}`,
    `Case strength: ${response.law.strength}`,
    `Next step: ${response.law.next_step}`,
    `Nearest support: ${response.local_support.police}`,
  ];

  return lines.join('\n\n');
}

function lawyerKeywordsFromContext(cases, analysis) {
  const pool = [
    ...cases.flatMap((item) => [item.title, item.summary, item.status, item.nextStep, item.language].filter(Boolean)),
    ...(analysis ? [...analysis.law.laws, ...analysis.law.rights, ...analysis.law.recommendedActions] : []),
  ]
    .join(' ')
    .toLowerCase();

  const specialties = new Set();
  if (/consumer|refund|service|complaint/.test(pool)) specialties.add('Consumer Law');
  if (/fir|police|criminal|bnss|bns/.test(pool)) specialties.add('Criminal Law');
  if (/cyber|fraud|upi|scam|it act/.test(pool)) specialties.add('Cybercrime');
  if (/notice|contract|agreement/.test(pool)) specialties.add('Civil Disputes');
  if (/constitutional|rights/.test(pool)) specialties.add('Constitutional Law');
  return [...specialties];
}

function scoreLawyer(lawyer, specialties, language, pincode) {
  let score = 0;
  const lowerLanguage = (language || '').toLowerCase();
  const languages = (lawyer.languages ?? []).map((item) => String(item).toLowerCase());
  const expertise = (lawyer.specialties ?? []).map((item) => String(item).toLowerCase());

  for (const specialty of specialties) {
    if (expertise.includes(specialty.toLowerCase())) score += 4;
  }

  if (lowerLanguage && languages.some((item) => item.includes(lowerLanguage) || lowerLanguage.includes(item))) score += 2;
  if (pincode && lawyer.city) score += 1;
  score += Math.min(3, Math.floor((lawyer.yearsExperience || 0) / 5));

  return score;
}

export async function register(req, res) {
  try {
    const { name, email, phone } = req.body ?? {};
    if (!name || !email || !phone) {
      return res.status(400).json({ success: false, message: 'Name, email, and phone are required.' });
    }

    const existingUser = (await findUser({ phone })) ?? (await findUser({ email }));
    const user =
      existingUser
        ? await saveUser({
            ...existingUser,
            name,
            email,
            phone,
          })
        : await saveUser({
            id: crypto.randomUUID(),
            name,
            email,
            phone,
            password: '',
            createdAt: Date.now(),
          });

    return res.status(200).json({
      success: true,
      message: existingUser ? 'Welcome back.' : 'Profile created successfully.',
      token: signAuthToken(user.id),
      user: sanitizeUser(user),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error instanceof Error ? error.message : 'Access failed' });
  }
}

export async function login(req, res) {
  try {
    const { phone } = req.body ?? {};
    if (!phone) return res.status(400).json({ success: false, message: 'Phone number is required.' });

    const user = await findUser({ phone });
    if (!user) {
      return res.status(404).json({ success: false, message: 'No profile found for that phone number. Add your details first.' });
    }

    return res.status(200).json({ success: true, token: signAuthToken(user.id), user: sanitizeUser(user) });
  } catch (error) {
    return res.status(500).json({ success: false, message: error instanceof Error ? error.message : 'Login failed' });
  }
}

export async function loginAsDemo(req, res) {
  try {
    const demoProfile = {
      name: 'Demo Citizen',
      email: 'demo@dharmadyaksha.local',
      phone: '9999999999',
    };
    const existingUser = await findUser({ email: demoProfile.email });
    const user =
      existingUser ??
      (await saveUser({
        id: 'demo-user',
        name: demoProfile.name,
        email: demoProfile.email,
        phone: demoProfile.phone,
        password: '',
        createdAt: Date.now(),
      }));

    return res.status(200).json({ success: true, token: signAuthToken(user.id), user: sanitizeUser(user) });
  } catch (error) {
    return res.status(500).json({ success: false, message: error instanceof Error ? error.message : 'Demo login failed' });
  }
}

export async function getMe(req, res) {
  try {
    const userId = requireUserId(req);
    if (!userId) return res.status(401).json({ success: false, message: 'Missing token' });
    const user = await findUser({ id: userId });
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    return res.status(200).json({ success: true, user: sanitizeUser(user) });
  } catch {
    return res.status(401).json({ success: false, message: 'Invalid token' });
  }
}

export async function analyzeLegalProblem(req, res) {
  try {
    const { problem = '', pincode = '', preferredLanguage = '' } = req.body;
    if (!problem.trim()) return res.status(400).json({ success: false, message: 'Problem description is required.' });
    const response = inferLegalResponse(problem, pincode, preferredLanguage);
    try {
      const userId = requireUserId(req);
      if (userId) {
        await saveCaseForUser(userId, {
          id: crypto.randomUUID(),
          title: response.fir_template.title,
          summary: response.law.next_step,
          strength: response.law.strengthScore,
          language: response.intake.detectedLanguage,
          status: response.navigator.currentStage,
          updatedAt: Date.now(),
          nextStep: response.navigator.nextSteps[0],
        });
      }
    } catch {}
    return res.status(200).json(response);
  } catch (error) {
    return res.status(500).json({ success: false, message: error instanceof Error ? error.message : 'Analysis failed' });
  }
}

export async function legalChat(req, res) {
  try {
    const { message = '', pincode = '', preferredLanguage = '' } = req.body;
    if (!message.trim()) {
      return res.status(400).json({ success: false, message: 'Message is required.' });
    }

    const analysis = inferLegalResponse(message, pincode, preferredLanguage);
    const assistantMessage = buildAssistantMessage(analysis);

    try {
      const userId = requireUserId(req);
      if (userId) {
        await saveCaseForUser(userId, {
          id: crypto.randomUUID(),
          title: analysis.fir_template.title,
          summary: analysis.law.next_step,
          strength: analysis.law.strengthScore,
          language: analysis.intake.detectedLanguage,
          status: analysis.navigator.currentStage,
          updatedAt: Date.now(),
          nextStep: analysis.navigator.nextSteps[0],
        });
      }
    } catch {}

    return res.status(200).json({
      success: true,
      reply: assistantMessage,
      analysis,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error instanceof Error ? error.message : 'Chat failed' });
  }
}

export async function getCases(req, res) {
  try {
    const userId = requireUserId(req);
    if (!userId) return res.status(401).json([]);
    return res.status(200).json(await getCasesForUser(userId));
  } catch {
    return res.status(200).json([]);
  }
}

export async function getDocuments(req, res) {
  try {
    const userId = requireUserId(req);
    if (!userId) return res.status(401).json([]);
    return res.status(200).json(await getDocumentsForUser(userId));
  } catch {
    return res.status(200).json([]);
  }
}

export async function saveDocument(req, res) {
  try {
    const userId = requireUserId(req);
    if (!userId) return res.status(401).json({ success: false, message: 'Missing token' });
    const { type, problem, userDetails } = req.body;
    if (!problem || !userDetails?.name) return res.status(400).json({ success: false, message: 'Problem and user details are required.' });
    const subject = problem.toUpperCase();
    const salutation = type === 'FIR' ? 'TO: SHO, Local Police Station' : 'TO: Concerned Authority';
    const preface = type === 'NOTICE' ? 'This legal notice is issued regarding the following grievance:' : type === 'COMPLAINT' ? 'This formal complaint is submitted regarding the following facts:' : 'This FIR draft is submitted regarding the following incident:';
    const document = {
      id: crypto.randomUUID(),
      title: `${type || 'COMPLAINT'}_Draft`,
      document:
        `${salutation}\nFROM: ${userDetails.name}\nPHONE: ${userDetails.phone || 'N/A'}\nEMAIL: ${userDetails.email || 'N/A'}\nPINCODE: ${userDetails.pincode || 'N/A'}\n\nSUBJECT: ${type || 'COMPLAINT'} REGARDING ${subject}\n\nRespected Sir/Madam,\n${preface}\n\n${problem}\n\nThe applicant requests lawful action, acknowledgement, and appropriate follow-up as per applicable law.\n\nSincerely,\n${userDetails.name}`,
      type,
      createdAt: Date.now(),
    };
    const saved = await saveDocumentForUser(userId, document);
    return res.status(200).json({ success: true, ...saved });
  } catch (error) {
    return res.status(500).json({ success: false, message: error instanceof Error ? error.message : 'Document generation failed' });
  }
}

export async function getEvidence(req, res) {
  try {
    const userId = requireUserId(req);
    if (!userId) return res.status(401).json([]);
    return res.status(200).json(await getEvidenceForUser(userId));
  } catch {
    return res.status(200).json([]);
  }
}

export async function saveEvidence(req, res) {
  try {
    const userId = requireUserId(req);
    if (!userId) return res.status(401).json({ success: false, message: 'Missing token' });
    const item = {
      id: req.body.id || crypto.randomUUID(),
      name: req.body.name,
      summary: req.body.summary,
      sha256: req.body.sha256,
      md5Placeholder: req.body.md5Placeholder,
      certificate: req.body.certificate,
      createdAt: req.body.createdAt || Date.now(),
    };
    if (!item.name || !item.sha256) return res.status(400).json({ success: false, message: 'Incomplete evidence metadata.' });
    const saved = await saveEvidenceForUser(userId, item);
    return res.status(200).json({ success: true, ...saved });
  } catch (error) {
    return res.status(500).json({ success: false, message: error instanceof Error ? error.message : 'Evidence save failed' });
  }
}

export async function getSystemStatus(req, res) {
  return res.status(200).json({ success: true, store: getStoreMode() });
}

export async function connectWithJury(req, res) {
  try {
    const userId = requireUserId(req);
    if (!userId) return res.status(401).json({ success: false, message: 'Missing token' });

    const [cases, lawyers] = await Promise.all([
      getCasesForUser(userId),
      getLawyersDirectory(),
    ]);

    const { preferredLanguage = '', pincode = '', latestAnalysis = null } = req.body ?? {};
    const specialties = lawyerKeywordsFromContext(cases, latestAnalysis);

    const matched = lawyers
      .map((lawyer) => ({
        ...lawyer,
        matchScore: scoreLawyer(lawyer, specialties, preferredLanguage, pincode),
      }))
      .filter((lawyer) => lawyer.matchScore > 0)
      .sort((a, b) => b.matchScore - a.matchScore || (b.yearsExperience || 0) - (a.yearsExperience || 0))
      .slice(0, 6);

    return res.status(200).json({
      success: true,
      basedOnCases: cases.length,
      specialties,
      lawyers: matched,
      message:
        matched.length > 0
          ? 'Matched verified lawyers from the configured jury directory.'
          : 'No verified lawyer match found yet. Populate the lawyers table with real profiles to enable actual jury matching.',
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error instanceof Error ? error.message : 'Jury connection failed' });
  }
}
