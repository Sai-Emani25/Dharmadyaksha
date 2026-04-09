import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  Archive,
  FileText,
  Globe2,
  Handshake,
  Languages,
  Loader2,
  LogOut,
  MapPin,
  Mic,
  MicOff,
  Scale,
  Shield,
  SquareStack,
  Upload,
  UserRound,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  analyzeLegalProblem,
  generateLegalDocument,
  connectWithJury,
  getCurrentUser,
  getUserCases,
  getDocuments,
  getEvidence,
  getSystemStatus,
  legalChat,
  loginAsDemo,
  loginUser,
  removeToken,
  registerUser,
  saveEvidence as persistEvidence,
  setToken,
  type AnalyzeLegalResponse,
  type AuthUser,
  type CaseRecord,
  type EvidenceRecord,
  type GeneratedDocument,
  type JuryConnectResponse,
  type LegalChatResponse,
} from '@/lib/api';

type Screen = 'login' | 'register' | 'workspace';
type Tab = 'overview' | 'intake' | 'evidence' | 'documents' | 'journey' | 'locker' | 'jury';
type DraftType = 'FIR' | 'NOTICE' | 'COMPLAINT';
type EvidenceItem = EvidenceRecord;
type ConversationMode = 'chat' | 'audio';
type ChatMessage = { id: string; role: 'user' | 'assistant'; content: string; mode: ConversationMode };

declare global {
  interface Window {
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    SpeechRecognition?: new () => SpeechRecognitionLike;
  }
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  start: () => void;
}

const languages = ['Auto Detect', 'English', 'Hindi', 'Hinglish', 'Tamil', 'Tanglish', 'Kannada', 'Kanglish', 'Telugu', 'Tenglish'];

export default function App() {
  const [screen, setScreen] = useState<Screen>('login');
  const [tab, setTab] = useState<Tab>('overview');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [cases, setCases] = useState<CaseRecord[]>([]);
  const [analysis, setAnalysis] = useState<AnalyzeLegalResponse | null>(null);
  const [documents, setDocuments] = useState<GeneratedDocument[]>([]);
  const [evidence, setEvidence] = useState<EvidenceItem[]>([]);
  const [storeMode, setStoreMode] = useState<'memory' | 'supabase'>('memory');
  const [details, setDetails] = useState({ name: '', email: '', phone: '' });
  const [login, setLogin] = useState({ phone: '' });
  const [problem, setProblem] = useState('');
  const [pincode, setPincode] = useState('');
  const [language, setLanguage] = useState('Auto Detect');
  const [draftType, setDraftType] = useState<DraftType>('FIR');
  const [conversationMode, setConversationMode] = useState<ConversationMode>('chat');
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [juryMatches, setJuryMatches] = useState<JuryConnectResponse | null>(null);
  const [connectingJury, setConnectingJury] = useState(false);
  const [booting, setBooting] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const currentUser = await getCurrentUser();
        if (!active || !currentUser) {
          setScreen('login');
          return;
        }
        setUser(currentUser);
        setScreen('workspace');
        const [caseRows, documentRows, evidenceRows, status] = await Promise.all([
          getUserCases(),
          getDocuments(),
          getEvidence(),
          getSystemStatus(),
        ]);
        setCases(caseRows);
        setDocuments(documentRows);
        setEvidence(evidenceRows);
        setStoreMode(status.store);
      } catch {
        removeToken();
        if (active) setScreen('login');
      } finally {
        if (active) setBooting(false);
      }
    })();
    return () => { active = false; };
  }, []);

  const welcome = useMemo(
    () =>
      user
        ? `Welcome back, ${user.name}. This workspace covers multilingual intake, code-mixed analysis, document drafting, evidence certification, scam detection, next-step navigation, and case tracking.`
        : 'Multilingual AI-powered justice platform for Bharat.',
    [user],
  );

  async function refreshCases() {
    try { setCases(await getUserCases()); } catch {}
  }

  async function refreshWorkspaceData() {
    try {
      const [caseRows, documentRows, evidenceRows, status] = await Promise.all([
        getUserCases(),
        getDocuments(),
        getEvidence(),
        getSystemStatus(),
      ]);
      setCases(caseRows);
      setDocuments(documentRows);
      setEvidence(evidenceRows);
      setStoreMode(status.store);
    } catch {}
  }

  async function continueAsDemo() {
    setSubmitting(true);
    setError(null);
    try {
      const result = await loginAsDemo();
      setToken(result.token);
      setUser(result.user);
      setScreen('workspace');
      setTab('overview');
      await refreshWorkspaceData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function submitDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const result = await registerUser(details);
      setToken(result.token);
      setUser(result.user);
      setScreen('workspace');
      setTab('overview');
      await refreshWorkspaceData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Access failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function submitPhoneLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const result = await loginUser(login);
      setToken(result.token);
      setUser(result.user);
      setScreen('workspace');
      setTab('overview');
      await refreshWorkspaceData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function runAnalysis(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAnalyzing(true);
    setError(null);
    try {
      const result = await analyzeLegalProblem({
        problem,
        pincode,
        preferredLanguage: language === 'Auto Detect' ? undefined : language,
      });
      setAnalysis(result);
      setTab('overview');
      await refreshCases();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  }

  async function sendConversation(messageText?: string) {
    const message = (messageText ?? chatInput).trim();
    if (!message) return;

    setAnalyzing(true);
    setError(null);

    const userMessage: ChatMessage = {
      id: `${Date.now()}-user`,
      role: 'user',
      content: message,
      mode: conversationMode,
    };

    setMessages((prev) => [...prev, userMessage]);
    setChatInput('');
    setProblem(message);

    try {
      const result: LegalChatResponse = await legalChat({
        message,
        pincode,
        preferredLanguage: language === 'Auto Detect' ? undefined : language,
      });

      setAnalysis(result.analysis);
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-assistant`,
          role: 'assistant',
          content: result.reply,
          mode: conversationMode,
        },
      ]);
      await refreshCases();
      setTab('overview');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Conversation failed.');
    } finally {
      setAnalyzing(false);
    }
  }

  async function createDraft() {
    if (!user || !problem.trim()) return;
    setGenerating(true);
    setError(null);
    try {
      const draft = await generateLegalDocument({
        type: draftType,
        problem,
        userDetails: { name: user.name, phone: user.phone, email: user.email, pincode },
      });
      setDocuments((prev) => [draft, ...prev]);
      await refreshWorkspaceData();
      setTab('documents');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Document generation failed.');
    } finally {
      setGenerating(false);
    }
  }

  async function handleConnectWithJury() {
    setConnectingJury(true);
    setError(null);
    try {
      const response = await connectWithJury({
        preferredLanguage: language === 'Auto Detect' ? undefined : language,
        pincode,
        latestAnalysis: analysis,
      });
      setJuryMatches(response);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Jury connection failed.');
    } finally {
      setConnectingJury(false);
    }
  }

  async function uploadEvidence(event: ChangeEvent<HTMLInputElement>) {
    const files = event.target.files;
    if (!files?.length) return;
    const uploaded = await Promise.all(Array.from(files).map(async (file) => {
      const hash = await sha256(file);
      return {
        id: `${Date.now()}-${file.name}`,
        name: file.name,
        summary: summarizeEvidence(file.name),
        sha256: hash,
        md5Placeholder: hash.slice(0, 32),
        certificate: `Section 63(4) BSA certificate draft prepared for ${file.name}.`,
      };
    }));
    const saved = await Promise.all(uploaded.map((item) => persistEvidence(item)));
    setEvidence((prev) => [...saved, ...prev]);
    event.target.value = '';
    setTab('evidence');
  }

  function startVoice() {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      setError('Voice input is not supported in this browser.');
      return;
    }
    const recognition = new Recognition();
    recognition.lang = language.includes('Hindi') || language.includes('Hinglish') ? 'hi-IN' : 'en-IN';
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onstart = () => setRecording(true);
    recognition.onend = () => setRecording(false);
    recognition.onresult = async (event) => {
      const transcript = event.results[0]?.[0]?.transcript ?? '';
      setProblem((prev) => `${prev} ${transcript}`.trim());
      setChatInput(transcript);
      if (conversationMode === 'audio') {
        await sendConversation(transcript);
      }
    };
    recognition.start();
  }

  async function logout() {
    removeToken();
    setUser(null);
    setCases([]);
    setAnalysis(null);
    setDocuments([]);
    setEvidence([]);
    setStoreMode('memory');
    setProblem('');
    setChatInput('');
    setMessages([]);
    setJuryMatches(null);
    setPincode('');
    setLanguage('Auto Detect');
    setScreen('login');
  }

  if (booting) return <Shell><div className="court-panel p-10 text-center"><Scale className="mx-auto mb-3 text-brand-line" size={40} /><p className="mono-label">Loading legal workspace</p></div></Shell>;

  return (
    <Shell>
      <header className="hero-shell overflow-hidden">
        <div className="relative z-10 flex flex-col gap-8 p-6 sm:p-8 lg:flex-row lg:items-end lg:justify-between lg:p-10">
          <div className="max-w-4xl space-y-4">
            <p className="mono-label">Justice-as-a-Service for Bharat</p>
            <h1 className="text-4xl font-bold tracking-[0.06em] text-brand-line sm:text-5xl">Dharmadhyaksha</h1>
            <p className="max-w-3xl text-sm leading-7 text-brand-ink/70">{welcome}</p>
          </div>
          {user ? <div className="flex items-center gap-3 rounded-2xl border border-brand-line/20 bg-black/15 px-4 py-3"><div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-line/10 text-brand-line"><UserRound size={18} /></div><div><p className="text-sm font-semibold">{user.name}</p><p className="text-xs text-brand-ink/55">{user.email}</p></div></div> : null}
        </div>
      </header>

      {error ? <div className="rounded-2xl border border-brand-court/30 bg-brand-court/10 px-4 py-3 text-sm">{error}</div> : null}

      {!user ? (
        <section className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="court-panel p-6 sm:p-8">
            <p className="mono-label mb-4">Citizen Access</p>
            <h2 className="mb-3 text-3xl font-semibold text-brand-line">
              {screen === 'register' ? 'Create your workspace access' : 'Sign in to your legal workspace'}
            </h2>
            <p className="mb-8 text-sm leading-7 text-brand-ink/70">
              {screen === 'register'
                ? 'Create a simple local profile with your details. You can return later using just your phone number.'
                : 'Sign in with your phone number, or use the demo workspace instantly.'}
            </p>
            {screen === 'login' ? (
              <div className="space-y-6">
                <button className="brass-button w-full justify-center" disabled={submitting} onClick={continueAsDemo} type="button">
                  {submitting ? 'Opening demo...' : 'Continue as Demo User'}
                </button>
                <form className="space-y-4" onSubmit={submitPhoneLogin}>
                  <Input label="Phone Number" value={login.phone} onChange={(value) => setLogin({ phone: value })} />
                  <button className="secondary-button w-full justify-center" disabled={submitting} type="submit">
                    {submitting ? 'Signing in...' : 'Sign In'}
                  </button>
                </form>
                <button
                  className="text-sm text-brand-line/80 hover:text-brand-line"
                  onClick={() => {
                    setError(null);
                    setScreen('register');
                  }}
                  type="button"
                >
                  Need an account? Sign up here.
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                <form className="space-y-4" onSubmit={submitDetails}>
                  <Input label="Name" value={details.name} onChange={(value) => setDetails((prev) => ({ ...prev, name: value }))} />
                  <Input label="Email" type="email" value={details.email} onChange={(value) => setDetails((prev) => ({ ...prev, email: value }))} />
                  <Input label="Phone Number" value={details.phone} onChange={(value) => setDetails((prev) => ({ ...prev, phone: value }))} />
                  <button className="secondary-button w-full justify-center" disabled={submitting} type="submit">
                    {submitting ? 'Creating account...' : 'Sign Up'}
                  </button>
                </form>
                <button
                  className="text-sm text-brand-line/80 hover:text-brand-line"
                  onClick={() => {
                    setError(null);
                    setScreen('login');
                  }}
                  type="button"
                >
                  Already have an account? Sign in here.
                </button>
              </div>
            )}
          </div>

          <div className="court-panel p-6 sm:p-8">
            <p className="mono-label mb-4">Core Features</p>
            <Feature text="Understands English, Hindi, and code-mixed speech such as Hinglish, Tanglish, and Kanglish." icon={Languages} />
            <Feature text="Generates legal notices, consumer complaints, and FIR drafts." icon={FileText} />
            <Feature text="Supports evidence certification, case strength scoring, journey tracking, and hyperlocal support." icon={Shield} />
          </div>
        </section>
      ) : (
        <section className="grid gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
          <aside className="court-panel p-5 sm:p-6">
            <p className="mono-label mb-4">Workspace</p>
            <h2 className="mb-6 text-2xl font-semibold text-brand-line">Legal Control Center</h2>
            <div className="space-y-2">
              {tabs.map((item) => <button key={item.id} className={cn('workspace-tab', tab === item.id && 'workspace-tab-active')} onClick={() => setTab(item.id)} type="button"><item.icon size={16} /> <span>{item.label}</span></button>)}
            </div>
            <div className="mt-8 grid gap-3">
              <Metric label="Case Strength" value={`${analysis?.law.strengthScore ?? 0}%`} />
              <Metric label="Locker Items" value={`${cases.length + documents.length + evidence.length}`} />
            </div>
            <button className="secondary-button mt-8 w-full justify-center" onClick={logout} type="button"><LogOut size={16} /> Logout</button>
          </aside>

          <div className="grid gap-6 content-stage">
            {tab === 'overview' ? (
              <>
                <div className="summary-grid overview-summary-grid">
                  <Summary icon={AlertTriangle} label="Scam Risk" value={analysis?.scam_detection.risk ?? 'Not assessed'} />
                  <Summary icon={FileText} label="Drafts" value={`${documents.length} ready`} />
                  <Summary icon={Archive} label="Evidence" value={`${evidence.length} stored`} />
                  <Summary icon={Shield} label="Storage" value={storeMode} />
                </div>
                <div className="grid gap-6 overview-primary-grid">
                  <Panel title="AI Legal Intelligence Engine" subtitle="Multilingual and code-mixed legal interpretation">
                    {analysis ? (
                      <div className="space-y-3">
                        <Card label="Detected Language" value={`${analysis.intake.detectedLanguage} (${analysis.intake.languageStyle})`} />
                        <Card label="Structured English" value={analysis.intake.translatedEnglish} />
                        <Card label="User-Language Response" value={analysis.intake.userLanguageResponse} />
                        <Card label="Regional Support Response" value={analysis.intake.regionalResponse} />
                        <ListCard label="Applicable Laws" items={analysis.law.laws} />
                        <ListCard label="Legal Reasoning" items={analysis.law.legalReasoning} />
                        <ListCard label="Rights" items={analysis.law.rights} />
                      </div>
                    ) : <Empty compact text="Run legal intake to see mapped laws, rights, and multilingual outputs." />}
                  </Panel>
                  <div className="grid gap-6 overview-side-grid">
                    <Panel title="Case Probability Analyzer" subtitle="Strength and recommendation">
                      {analysis ? <><p className="text-5xl font-semibold text-brand-line">{analysis.law.strengthScore}%</p><p className="mt-3 text-sm text-brand-ink/65">{analysis.law.next_step}</p></> : <Empty compact text="Case strength appears after analysis." />}
                    </Panel>
                    <Panel title="Scam Detection" subtitle="Fraud risk and warnings">
                      {analysis ? <><p className="text-2xl font-semibold text-brand-line">{analysis.scam_detection.risk} Risk</p><p className="mt-2 text-sm text-brand-ink/70">{analysis.scam_detection.summary}</p><ListCard label="Warnings" items={analysis.scam_detection.warnings} /></> : <Empty compact text="Scam detection appears after analysis." />}
                    </Panel>
                  </div>
                </div>
                <div className="grid gap-6 overview-secondary-grid">
                  <Panel title="Similar Case Explorer" subtitle="Past patterns and outcomes">
                    {analysis ? analysis.similar_cases.map((item) => <div className="info-card mb-3 last:mb-0" key={item.title}><div className="flex items-center justify-between gap-3"><p className="font-semibold">{item.title}</p><span className="status-chip">{item.status}</span></div><p className="mt-2 text-sm text-brand-ink/65">{item.relevance}</p><p className="mt-2 text-xs text-brand-ink/50">Timeline: {item.timeline}</p><p className="mt-1 text-xs text-brand-ink/50">Evidence: {item.evidenceUsed.join(', ')}</p></div>) : <Empty compact text="Similar cases appear after intake." />}
                  </Panel>
                  <Panel title="Hyperlocal Support" subtitle="Nearest filing and aid options">
                    {analysis ? <div className="space-y-3"><Card label="Police Station" value={analysis.local_support.police} /><Card label="Court" value={analysis.local_support.court} /><Card label="Legal Aid" value={analysis.local_support.legalAid} /><Card label="e-Daakhil" value={analysis.local_support.eDaakhil} /></div> : <Empty compact text="Hyperlocal support appears after pincode-based intake." />}
                  </Panel>
                </div>
              </>
            ) : null}

            {tab === 'intake' ? (
              <div className="intake-stage-shell">
                <Panel title="Multilingual + Code-Mixed Intake" subtitle="Type or speak naturally in English, Hindi, Hinglish, Tanglish, Kanglish, and more">
                  <div className="intake-mode-switch mb-5 flex gap-2 rounded-2xl border border-brand-line/15 bg-black/10 p-2">
                    <button className={cn('mode-toggle', conversationMode === 'chat' && 'mode-toggle-active')} onClick={() => setConversationMode('chat')} type="button">Chat</button>
                    <button className={cn('mode-toggle', conversationMode === 'audio' && 'mode-toggle-active')} onClick={() => setConversationMode('audio')} type="button">Audio</button>
                  </div>

                  <div className="intake-main-grid">
                    <form className="intake-form-shell space-y-5" onSubmit={runAnalysis}>
                      <div className="intake-form-grid">
                        <Select label="Preferred Language" value={language} options={languages} onChange={setLanguage} />
                        <Input label="Pincode" value={pincode} onChange={setPincode} />
                      </div>
                      <Textarea label="Problem Statement" value={problem} onChange={setProblem} rows={7} />
                      <div className="intake-actions flex flex-wrap gap-3">
                        <button className="brass-button justify-center" disabled={analyzing} type="submit">{analyzing ? 'Analyzing...' : 'Analyze Legal Options'}</button>
                        <button className="secondary-button" onClick={startVoice} type="button">{recording ? <MicOff size={16} /> : <Mic size={16} />}{recording ? 'Listening...' : 'Voice to Legal'}</button>
                      </div>
                    </form>

                    <div className="conversation-side space-y-4">
                      <div className="conversation-header flex items-center justify-between gap-3">
                        <p className="mono-label">Conversation Surface</p>
                        <span className="status-chip">{conversationMode === 'chat' ? 'Chat mode' : 'Audio mode'}</span>
                      </div>
                      <div className="chat-shell">
                        {messages.length ? messages.map((message) => (
                          <div className={cn('chat-bubble', message.role === 'assistant' ? 'chat-bubble-assistant' : 'chat-bubble-user')} key={message.id}>
                            <p className="mono-label mb-2">{message.role === 'assistant' ? 'Dharmadhyaksha' : 'Citizen'}</p>
                            <p className="whitespace-pre-wrap text-sm leading-7">{message.content}</p>
                          </div>
                        )) : <Empty text="Start a legal conversation in chat or audio mode. The assistant will convert it into legal reasoning and next steps." />}
                      </div>
                      <div className="conversation-composer flex flex-col gap-3">
                        <Textarea label={conversationMode === 'chat' ? 'Chat Message' : 'Audio Transcript Draft'} value={chatInput} onChange={setChatInput} rows={4} />
                        <div className="conversation-actions flex flex-wrap gap-3">
                          <button className="brass-button justify-center" disabled={analyzing || !chatInput.trim()} onClick={() => sendConversation()} type="button">
                            {analyzing ? <Loader2 className="animate-spin" size={14} /> : null}
                            Send Conversation
                          </button>
                          <button className="secondary-button" onClick={startVoice} type="button">
                            {recording ? <MicOff size={16} /> : <Mic size={16} />}
                            {conversationMode === 'audio' ? 'Capture Audio Reply' : 'Use Microphone'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </Panel>
              </div>
            ) : null}

            {tab === 'evidence' ? (
              <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
                <Panel title="Digital Evidence Engine" subtitle="Upload chats, screenshots, receipts, and supporting proof">
                  <label className="upload-shell"><Upload size={18} /><span>Upload Evidence Files</span><input className="hidden" multiple onChange={uploadEvidence} type="file" /></label>
                  <p className="mt-4 text-sm text-brand-ink/60">Each file is summarized and assigned a SHA-256 hash, MD5 placeholder, and BSA-style certificate note.</p>
                </Panel>
                <Panel title="Evidence Locker" subtitle="BSA-compliant preparation">
                  {evidence.length ? evidence.map((item) => <div className="info-card mb-3 last:mb-0" key={item.id}><p className="font-semibold">{item.name}</p><p className="mt-2 text-sm text-brand-ink/65">{item.summary}</p><p className="mt-2 text-xs text-brand-ink/50">SHA-256: {item.sha256}</p><p className="mt-1 text-xs text-brand-ink/50">MD5 placeholder: {item.md5Placeholder}</p><p className="mt-2 text-xs text-brand-line/80">{item.certificate}</p></div>) : <Empty text="No evidence uploaded yet." />}
                </Panel>
              </div>
            ) : null}

            {tab === 'documents' ? (
              <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
                <Panel title="Legal Document Generator" subtitle="Generate FIR drafts, legal notices, and consumer complaints">
                  <Select label="Document Type" value={draftType} options={['FIR', 'NOTICE', 'COMPLAINT']} onChange={(value) => setDraftType(value as DraftType)} />
                  <button className="brass-button mt-5 justify-center" disabled={generating || !problem.trim()} onClick={createDraft} type="button">{generating ? 'Generating...' : 'Generate Legal Draft'}</button>
                  {analysis ? <div className="mt-6">{analysis.draft_options.map((item) => <div className="info-card mb-3 last:mb-0" key={item.type}><div className="flex items-center justify-between"><p className="font-semibold">{item.title}</p><span className="status-chip">{item.type}</span></div><p className="mt-2 text-sm text-brand-ink/65">{item.useCase}</p></div>)}</div> : null}
                </Panel>
                <Panel title="Generated Drafts" subtitle="Saved in case locker">
                  {documents.length ? documents.map((draft, index) => <div className="info-card mb-3 last:mb-0" key={`${draft.title}-${index}`}><p className="font-semibold text-brand-line">{draft.title}</p><pre className="mt-3 whitespace-pre-wrap text-sm leading-7 text-brand-ink/75">{draft.document}</pre></div>) : <Empty text="No drafts generated yet." />}
                </Panel>
              </div>
            ) : null}

            {tab === 'journey' ? (
              <div className="grid gap-6 lg:grid-cols-2">
                <Panel title="Legal Journey Tracker" subtitle="Stages and follow-up">
                  {analysis ? analysis.journey.map((step) => <div className="timeline-step" key={step.id}><div className={cn('timeline-dot', step.status === 'done' && 'timeline-dot-done', step.status === 'current' && 'timeline-dot-current')} /><div><div className="flex items-center gap-2"><p className="font-semibold">{step.label}</p><span className="status-chip">{step.status}</span></div><p className="mt-2 text-sm text-brand-ink/65">{step.detail}</p></div></div>) : <Empty text="Journey tracking appears after intake." />}
                </Panel>
                <Panel title="Next-Step Navigator" subtitle="Execution path">
                  {analysis ? <div className="space-y-3"><Card label="Immediate Next Step" value={analysis.law.next_step} /><ListCard label="Action Sequence" items={analysis.navigator.nextSteps} /></div> : <Empty text="Navigator appears after intake." />}
                </Panel>
              </div>
            ) : null}

            {tab === 'locker' ? (
              <div className="grid gap-6 lg:grid-cols-2">
                <Panel title="Digital Case Locker" subtitle="Stored drafts, evidence, and case records">
                  <div className="space-y-3">
                    <Card label="Evidence Files" value={`${evidence.length} stored`} />
                    <Card label="Generated Drafts" value={`${documents.length} stored`} />
                    <Card label="Tracked Cases" value={`${cases.length} recorded`} />
                  </div>
                </Panel>
                <Panel title="Legal Journey Archive" subtitle="Recent case files">
                  {cases.length ? cases.map((item, index) => <div className="info-card mb-3 last:mb-0" key={`${item.id ?? item.title ?? 'case'}-${index}`}><div className="flex items-center justify-between gap-3"><p className="font-semibold">{item.title ?? `Case ${index + 1}`}</p><span className="status-chip">{item.status ?? 'Tracked'}</span></div><p className="mt-2 text-sm text-brand-ink/65">{item.summary ?? 'No summary available.'}</p><p className="mt-2 text-xs text-brand-ink/50">Language: {item.language ?? 'N/A'} | Strength: {item.strength ?? 0}% | Next: {item.nextStep ?? 'Awaiting'}</p></div>) : <Empty text="No case records yet." />}
                </Panel>
              </div>
            ) : null}

            {tab === 'jury' ? (
              <div className="content-single">
                <Panel title="Connect with Jury" subtitle="Find verified lawyers aligned with the user’s existing cases">
                <div className="flex flex-wrap items-center gap-3">
                  <button className="brass-button justify-center" disabled={connectingJury} onClick={handleConnectWithJury} type="button">
                    {connectingJury ? <Loader2 className="animate-spin" size={14} /> : <Handshake size={14} />}
                    Connect with Jury
                  </button>
                  <span className="text-sm text-brand-ink/55">
                    Matches are based on stored cases, latest analysis, language preference, and configured lawyer specialties.
                  </span>
                </div>
                {juryMatches ? (
                  <div className="mt-6 space-y-4">
                    <div className="info-card">
                      <p className="mono-label mb-2">Match Summary</p>
                      <p className="text-sm leading-7 text-brand-ink/75">{juryMatches.message}</p>
                      <p className="mt-2 text-xs text-brand-ink/50">
                        Based on {juryMatches.basedOnCases} stored case(s). Specialty match: {juryMatches.specialties.length ? juryMatches.specialties.join(', ') : 'No inferred specialty yet'}.
                      </p>
                    </div>
                    {juryMatches.lawyers.length ? juryMatches.lawyers.map((lawyer) => (
                      <div className="info-card" key={lawyer.id}>
                        <div className="flex items-center justify-between gap-3">
                          <p className="font-semibold text-brand-line">{lawyer.name}</p>
                          <span className="status-chip">Match {lawyer.matchScore}</span>
                        </div>
                        <p className="mt-2 text-sm text-brand-ink/65">
                          {lawyer.court || 'Court profile pending'} | {lawyer.city || 'City unavailable'}{lawyer.state ? `, ${lawyer.state}` : ''}
                        </p>
                        <p className="mt-2 text-sm text-brand-ink/65">
                          Specialties: {lawyer.specialties.join(', ') || 'Not listed'}
                        </p>
                        <p className="mt-1 text-sm text-brand-ink/65">
                          Languages: {lawyer.languages.join(', ') || 'Not listed'}
                        </p>
                        <p className="mt-2 text-xs text-brand-ink/50">
                          {lawyer.yearsExperience} years experience | Bar: {lawyer.barRegistration || 'N/A'}
                        </p>
                        <p className="mt-2 text-xs text-brand-ink/50">
                          {lawyer.contactEmail || 'No email'} | {lawyer.contactPhone || 'No phone'}
                        </p>
                      </div>
                    )) : null}
                  </div>
                ) : (
                  <div className="mt-6">
                    <Empty text="No jury search has been run yet. Seed the lawyers table to show real sample matches immediately." />
                  </div>
                )}
              </Panel>
              </div>
            ) : null}
          </div>
        </section>
      )}
    </Shell>
  );
}

const tabs: { id: Tab; label: string; icon: typeof Scale }[] = [
  { id: 'overview', label: 'Overview', icon: Scale },
  { id: 'intake', label: 'Multilingual Intake', icon: Languages },
  { id: 'evidence', label: 'Evidence Engine', icon: Upload },
  { id: 'documents', label: 'Documents', icon: FileText },
  { id: 'journey', label: 'Journey Tracker', icon: MapPin },
  { id: 'locker', label: 'Case Locker', icon: SquareStack },
  { id: 'jury', label: 'Connect with Jury', icon: Handshake },
];

function Shell({ children }: { children: React.ReactNode }) { return <div className="min-h-screen bg-brand-bg px-4 py-6 text-brand-ink sm:px-6 lg:px-8"><div className="mx-auto flex max-w-7xl flex-col gap-6">{children}</div></div>; }
function Input({ label, value, onChange, type = 'text' }: { label: string; value: string; onChange: (v: string) => void; type?: string }) { return <label className="field-shell"><span className="field-label">{label}</span><input className="field-input" onChange={(e) => onChange(e.target.value)} type={type} value={value} /></label>; }
function Select({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (v: string) => void }) { return <label className="field-shell"><span className="field-label">{label}</span><select className="field-input" onChange={(e) => onChange(e.target.value)} value={value}>{options.map((option) => <option key={option} value={option}>{option}</option>)}</select></label>; }
function Textarea({ label, value, onChange, rows }: { label: string; value: string; onChange: (v: string) => void; rows: number }) { return <label className="field-shell"><span className="field-label">{label}</span><textarea className="field-input min-h-40 resize-y" onChange={(e) => onChange(e.target.value)} rows={rows} value={value} /></label>; }
function Panel({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) { return <div className="court-panel panel-shell p-6 sm:p-8"><p className="mono-label mb-3">{title}</p><h3 className="mb-3 text-2xl font-semibold text-brand-line">{subtitle}</h3><div className="panel-body">{children}</div></div>; }
function Summary({ icon: Icon, label, value }: { icon: typeof Scale; label: string; value: string }) { return <div className="rounded-3xl border border-brand-line/15 bg-black/15 p-5"><div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-line/10 text-brand-line"><Icon size={18} /></div><p className="mono-label mb-2">{label}</p><p className="text-lg font-semibold">{value}</p></div>; }
function Feature({ text, icon: Icon }: { text: string; icon: typeof Scale }) { return <div className="info-card mb-3 flex items-center gap-3 last:mb-0"><div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-line/10 text-brand-line"><Icon size={16} /></div><p className="text-sm text-brand-ink/70">{text}</p></div>; }
function Metric({ label, value }: { label: string; value: string }) { return <div className="metric-tile"><p className="mono-label mb-2">{label}</p><p className="text-3xl font-semibold text-brand-line">{value}</p></div>; }
function Card({ label, value }: { label: string; value: string }) { return <div className="info-card"><p className="mono-label mb-2">{label}</p><p className="text-sm leading-7 text-brand-ink/75">{value}</p></div>; }
function ListCard({ label, items }: { label: string; items: string[] }) { return <div className="info-card"><p className="mono-label mb-2">{label}</p><div className="space-y-2">{items.map((item, index) => <div className="flex gap-2 text-sm leading-7 text-brand-ink/75" key={`${label}-${index}`}><span className="text-brand-line">•</span><span>{item}</span></div>)}</div></div>; }
function Empty({ text, compact = false }: { text: string; compact?: boolean }) { return <div className={cn('empty-state', compact && 'empty-state-compact')}><p className="text-center text-sm leading-7 text-brand-ink/60">{text}</p></div>; }

async function sha256(file: File) {
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function summarizeEvidence(name: string) {
  const ext = name.split('.').pop()?.toLowerCase() || '';
  if (['png', 'jpg', 'jpeg', 'webp'].includes(ext)) return 'Screenshot or visual evidence preserved for chronology and proof.';
  if (['pdf', 'doc', 'docx'].includes(ext)) return 'Document evidence preserved for legal submission and reference.';
  if (['csv', 'xls', 'xlsx'].includes(ext)) return 'Transaction record preserved for monetary proof and timeline tracking.';
  return 'Digital evidence preserved for certification and case use.';
}
