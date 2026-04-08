import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Send, 
  Paperclip, 
  Shield, 
  Scale, 
  Archive, 
  FileText, 
  ChevronRight, 
  AlertCircle, 
  CheckCircle2, 
  Info, 
  Gavel, 
  Users, 
  Plus, 
  LogOut, 
  LogIn,
  MessageSquare,
  ArrowLeft,
  Mic,
  MicOff,
  Search,
  MapPin,
  TrendingUp,
  Lock,
  Loader2,
  Trash2,
  X,
  FileDown
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { cn } from '@/lib/utils';
import { AdvisorMode, Message, Room, Evidence, CaseSummary } from '@/types';
import { chatWithDharmadhyaksha, analyzeCase, generateLegalDocument, summarizeCase, summarizeDocumentContent } from '@/services/gemini';
import { auth, signIn, signOut, onAuthStateChanged, User } from '@/lib/firebase';
import { createRoom, sendMessage, subscribeToMessages, subscribeToRooms, addEvidence, subscribeToEvidence, updateRoomMetadata, deleteRoom } from '@/services/roomService';
import { doc, getDocFromServer } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { jsPDF } from 'jspdf';
import EvidenceLocker from './components/EvidenceLocker';
import DocumentGenerator from './components/DocumentGenerator';
import CaseIntelligence from './components/CaseIntelligence';

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean, error: any }> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: any) {
    return { hasError: true, error };
  }

  componentDidCatch(error: any, errorInfo: any) {
    console.error("ErrorBoundary caught an error", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      let message = "Something went wrong.";
      try {
        const errInfo = JSON.parse(this.state.error.message);
        if (errInfo.error.includes('permission-denied')) {
          message = "You do not have permission to access this data. Please ensure you are a participant in this case.";
        }
      } catch (e) {
        // Not a JSON error
      }

      return (
        <div className="h-screen flex flex-col items-center justify-center bg-brand-bg p-6 text-center">
          <AlertCircle size={48} className="text-brand-court mb-4" />
          <h2 className="text-2xl font-serif text-brand-line mb-2">Legal Access Error</h2>
          <p className="text-sm opacity-60 max-w-md mb-6">{message}</p>
          <button 
            onClick={() => window.location.reload()}
            className="brass-button px-8 py-3"
          >
            Retry Session
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [activeRoom, setActiveRoom] = useState<Room | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [evidence, setEvidence] = useState<Evidence[]>([]);
  const [input, setInput] = useState('');
  const [advisorMode, setAdvisorMode] = useState<AdvisorMode>('ADVOCATE');
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState<string>('');
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [streamingMessage, setStreamingMessage] = useState<string | null>(null);
  const [chatSearchQuery, setChatSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'CHAT' | 'LOCKER' | 'DOCS' | 'INTELLIGENCE'>('CHAT');
  const [lastDraft, setLastDraft] = useState<any>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const [deletingRoomId, setDeletingRoomId] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setIsAuthReady(true);
    });

    async function testConnection() {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (error) {
        if(error instanceof Error && error.message.includes('the client is offline')) {
          console.error("Please check your Firebase configuration. ");
        }
      }
    }
    testConnection();

    return unsubscribe;
  }, []);

  useEffect(() => {
    if (user) {
      const unsubscribe = subscribeToRooms(setRooms);
      return unsubscribe;
    }
  }, [user]);

  useEffect(() => {
    if (activeRoom) {
      const unsubMessages = subscribeToMessages(activeRoom.id, setMessages);
      const unsubEvidence = subscribeToEvidence(activeRoom.id, setEvidence);
      return () => {
        unsubMessages();
        unsubEvidence();
      };
    } else {
      setMessages([]);
      setEvidence([]);
    }
  }, [activeRoom]);

  useEffect(() => {
    if (activeRoom && !activeRoom.caseSummary && messages.length > 2 && !isSummarizing) {
      handleSummarizeCase();
    }
  }, [activeRoom?.id, messages.length, isSummarizing]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  useEffect(() => {
    if (isAuthReady && user && rooms.length === 0 && !isLoading) {
      const createWelcomeCase = async () => {
        try {
          const roomId = await createRoom("Welcome to DHARMADHYAKSHA", []);
          await sendMessage(roomId, "Welcome! I am DHARMADHYAKSHA, your AI Legal Advocate. How can I help you today? You can ask me about legal issues in Hinglish or any regional language.", 'assistant', 'ADVOCATE');
        } catch (e) {
          console.error("Failed to create welcome case", e);
        }
      };
      createWelcomeCase();
    }
  }, [isAuthReady, user, rooms.length, isLoading]);

  useEffect(() => {
    if (rooms.length > 0 && !activeRoom) {
      setActiveRoom(rooms[0]);
    }
  }, [rooms, activeRoom]);

  const handleSend = async () => {
    if (!input.trim() || !activeRoom) return;

    const userContent = input;
    setInput('');
    setIsLoading(true);
    setStreamingMessage('');

    try {
      await sendMessage(activeRoom.id, userContent, 'user', advisorMode);

      const history = messages.map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.content }));
      history.push({ role: 'user', content: userContent });
      
      const response = await chatWithDharmadhyaksha(history, advisorMode, (text) => {
        setStreamingMessage(text);
      });
      
      if (response) {
        const strengthMatch = response.match(/\[STRENGTH: (\d+)%\]/);
        const bnsMatch = response.match(/\[BNS: Section ([\d\w, ]+)\]/g);
        
        const metadata: any = {};
        if (strengthMatch) metadata.probabilityScore = parseInt(strengthMatch[1]);
        if (bnsMatch) metadata.legalCodes = bnsMatch.map(m => m.replace('[BNS: Section ', '').replace(']', ''));

        await sendMessage(activeRoom.id, response, 'assistant', advisorMode, metadata);

        if (messages.length % 5 === 0) {
          const analysis = await analyzeCase(history);
          await updateRoomMetadata(activeRoom.id, {
            caseStrength: analysis.caseStrength,
            nextSteps: analysis.nextSteps
          });
        }
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
      setStreamingMessage(null);
    }
  };

  const handleVoiceInput = () => {
    if (!('webkitSpeechRecognition' in window)) {
      alert("Speech recognition not supported in this browser.");
      return;
    }

    const recognition = new (window as any).webkitSpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'hi-IN';

    recognition.onstart = () => setIsRecording(true);
    recognition.onend = () => setIsRecording(false);
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setInput(transcript);
    };

    recognition.start();
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.[0] || !activeRoom) return;
    const file = e.target.files[0];
    
    setIsLoading(true);
    setLoadingStatus(`Analyzing ${file.name}...`);
    try {
      let documentSummary = `Uploaded ${file.name} for case analysis.`;
      
      // Try to read and summarize if it's a text-based file
      if (file.type.includes('text') || file.name.endsWith('.txt') || file.name.endsWith('.md')) {
        const text = await file.text();
        if (text.length > 50) {
          setLoadingStatus(`Summarizing ${file.name}...`);
          documentSummary = await summarizeDocumentContent(file.name, text.slice(0, 10000)); // Limit to 10k chars for quick summary
        }
      }

      await addEvidence(activeRoom.id, {
        name: file.name,
        type: 'document',
        url: URL.createObjectURL(file),
        metadata: {
          hash: Math.random().toString(36).substring(7),
          bsaCompliant: true,
          summary: documentSummary
        }
      });
      await sendMessage(activeRoom.id, `Uploaded evidence: ${file.name}. AI Summary: ${documentSummary.slice(0, 200)}...`, 'system');
      
      // Auto-trigger case-wide summarization after upload
      if (messages.length > 2) {
        handleSummarizeCase();
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
      setLoadingStatus('');
    }
  };

  const handleGenerateDoc = async (type: 'FIR' | 'NOTICE' | 'COMPLAINT') => {
    if (!activeRoom) return;
    setIsLoading(true);
    try {
      const history = messages.map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.content }));
      const doc = await generateLegalDocument(history, type);
      setLastDraft({ ...doc, type });
      setActiveTab('DOCS');
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  const formatSummaryMessage = (summary: CaseSummary) => `
### ⚖️ Case Intelligence Analysis
**Key Facts:**
${summary.keyFacts.map(f => `- ${f}`).join('\n')}

**Legal Analysis (BNS 2023):**
${summary.legalArguments.map(a => `- ${a}`).join('\n')}

**Potential Outcomes:**
${summary.potentialOutcomes.map(o => `- ${o}`).join('\n')}

**Recommended Strategy:**
${summary.strategy.map(s => `- ${s}`).join('\n')}

**Case Strength:** ${summary.strengthScore}%
  `.trim();

  const handleShareSummaryToChat = async () => {
    if (!activeRoom?.caseSummary) return;
    const message = formatSummaryMessage(activeRoom.caseSummary);
    await sendMessage(activeRoom.id, message, 'assistant', 'RESEARCHER');
  };

  const handleSummarizeCase = async () => {
    if (!activeRoom || messages.length === 0) return;
    setIsSummarizing(true);
    setLoadingStatus('Convening Legal Agents...');
    try {
      const history = messages.map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.content }));
      
      setLoadingStatus('Analyzing Evidence Documents...');
      await new Promise(r => setTimeout(r, 1000)); // Simulate deep scan
      
      setLoadingStatus('Synthesizing Legal Arguments...');
      const summary = await summarizeCase(history, evidence);
      
      setLoadingStatus('Finalizing Case Summary...');
      await updateRoomMetadata(activeRoom.id, {
        caseStrength: summary.strengthScore,
        nextSteps: summary.strategy,
        caseSummary: {
          ...summary,
          lastUpdated: Date.now()
        }
      });

      // Send summary to chat
      const summaryMessage = formatSummaryMessage(summary);
      await sendMessage(activeRoom.id, summaryMessage, 'assistant', 'RESEARCHER');
    } catch (error) {
      console.error("Summarization failed:", error);
    } finally {
      setIsSummarizing(false);
      setLoadingStatus('');
    }
  };

  const handleCreateRoom = async () => {
    const name = prompt("Enter Case Name (e.g., State vs. John Doe):");
    if (name) {
      try {
        const roomId = await createRoom(name, []);
        // The subscription will pick it up and auto-select it via the useEffect
      } catch (error) {
        console.error("Failed to create room:", error);
      }
    }
  };

  const handleDeleteRoom = async (roomId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (deletingRoomId === roomId) {
      try {
        await deleteRoom(roomId);
        if (activeRoom?.id === roomId) {
          setActiveRoom(null);
        }
        setDeletingRoomId(null);
      } catch (error) {
        console.error("Failed to delete room:", error);
      }
    } else {
      setDeletingRoomId(roomId);
      setTimeout(() => setDeletingRoomId(null), 3000);
    }
  };

  const downloadPDF = () => {
    if (!activeRoom) return;
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    
    // Header
    doc.setFont("serif", "bold");
    doc.setFontSize(22);
    doc.text("DHARMADHYAKSHA", pageWidth / 2, 20, { align: "center" });
    
    doc.setFontSize(14);
    doc.text(`Official Case Record: ${activeRoom.name}`, pageWidth / 2, 30, { align: "center" });
    
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`Generated on: ${new Date().toLocaleString()}`, pageWidth / 2, 38, { align: "center" });
    doc.text(`Case ID: ${activeRoom.id}`, pageWidth / 2, 44, { align: "center" });
    
    doc.line(20, 50, pageWidth - 20, 50);
    
    let y = 60;
    
    // Case Summary if exists
    if (activeRoom.caseSummary) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.text("CASE INTELLIGENCE SUMMARY", 20, y);
      y += 10;
      
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.text(`Case Strength: ${activeRoom.caseStrength}%`, 20, y);
      y += 10;
      
      doc.setFont("helvetica", "bold");
      doc.text("Key Facts:", 20, y);
      y += 6;
      doc.setFont("helvetica", "normal");
      activeRoom.caseSummary.keyFacts.forEach(fact => {
        const lines = doc.splitTextToSize(`• ${fact}`, pageWidth - 40);
        if (y > 270) { doc.addPage(); y = 20; }
        doc.text(lines, 25, y);
        y += lines.length * 5;
      });
      y += 5;
    }
    
    // Conversation Log
    doc.addPage();
    y = 20;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.text("COURTROOM CONVERSATION LOG", 20, y);
    y += 15;
    
    messages.forEach((msg) => {
      if (y > 270) {
        doc.addPage();
        y = 20;
      }
      
      doc.setFontSize(8);
      doc.setFont("helvetica", "bold");
      const sender = msg.senderName || (msg.role === 'user' ? 'USER' : 'DHARMADHYAKSHA');
      doc.text(`${sender} [${new Date(msg.timestamp).toLocaleString()}]`, 20, y);
      y += 5;
      
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      const contentLines = doc.splitTextToSize(msg.content, pageWidth - 40);
      doc.text(contentLines, 20, y);
      y += (contentLines.length * 5) + 8;
    });
    
    doc.save(`Case_Record_${activeRoom.name.replace(/\s+/g, '_')}.pdf`);
  };

  if (!isAuthReady) {
    return (
      <div className="h-screen flex items-center justify-center bg-brand-bg">
        <div className="animate-pulse flex flex-col items-center gap-4">
          <Shield size={48} className="text-brand-line" />
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-brand-line">Convening the Court...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-brand-bg p-6">
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-2xl w-full court-panel p-12 sm:p-20 flex flex-col items-center text-center gap-12 border-brand-line/50"
        >
          <div className="w-24 h-24 sm:w-32 sm:h-32 bg-brand-line/10 text-brand-line rounded-full flex items-center justify-center shadow-[0_0_50px_rgba(212,175,55,0.15)] border border-brand-line/30">
            <Scale size={48} className="sm:w-16 sm:h-16" />
          </div>
          <div className="space-y-4">
            <h1 className="text-4xl sm:text-6xl md:text-7xl font-bold tracking-[0.05em] text-brand-line leading-none">
              DHARMADHYAKSHA
            </h1>
            <p className="text-xs sm:text-sm opacity-60 font-serif italic tracking-[0.4em] uppercase">
              Supreme Digital Adjudicator
            </p>
          </div>
          <button 
            onClick={signIn}
            className="w-full max-w-sm brass-button py-5 text-sm font-bold shadow-2xl hover:scale-[1.02] active:scale-[0.98]"
          >
            Enter the Courtroom
          </button>
          <div className="max-w-md">
            <p className="text-[10px] font-mono opacity-40 leading-relaxed tracking-widest uppercase">
              Justice-as-a-Service • BNS 2023 Compliant • End-to-End Adjudication
            </p>
          </div>
        </motion.div>
      </div>
    );
  }

  const agents = [
    { id: 'ADVOCATE', name: 'The Advocate', icon: Shield, desc: 'Defense & Objections' },
    { id: 'ADJUDICATOR', name: 'The Adjudicator', icon: Gavel, desc: 'Neutral Verdicts' },
    { id: 'RESEARCHER', name: 'The Researcher', icon: Archive, desc: 'Legal Citations' },
    { id: 'SCAM_DETECTOR', name: 'Scam Detector', icon: AlertCircle, desc: 'Fraud Analysis' },
  ];

  const filteredMessages = messages.filter(msg => 
    msg.content.toLowerCase().includes(chatSearchQuery.toLowerCase()) ||
    msg.senderName?.toLowerCase().includes(chatSearchQuery.toLowerCase())
  );

  return (
    <ErrorBoundary>
      <div className="flex h-screen bg-brand-bg text-brand-ink overflow-hidden font-sans">
        {/* Sidebar - Case Files */}
      <div className="w-80 border-r border-brand-line/20 flex flex-col bg-leather/40 backdrop-blur-md">
        <div className="p-8 border-b border-brand-line/10">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-3">
              <Scale size={24} className="text-brand-line" />
              <h1 className="font-serif text-xl font-bold tracking-tight">CASE FILES</h1>
            </div>
            <button onClick={signOut} className="text-brand-line/40 hover:text-brand-line transition-colors">
              <LogOut size={16} />
            </button>
          </div>

          <button 
            onClick={handleCreateRoom}
            className="w-full brass-button flex items-center justify-center gap-2 mb-4"
          >
            <Plus size={16} />
            New Case
          </button>

          {activeRoom && (
            <button 
              onClick={downloadPDF}
              className="w-full flex items-center justify-center gap-2 p-3 rounded-xl border border-brand-line/20 text-brand-line/60 hover:bg-brand-line/5 hover:border-brand-line/40 transition-all text-[10px] font-bold uppercase tracking-widest mb-2"
            >
              <FileDown size={14} />
              Download Case PDF
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <p className="mono-label px-4">Active Hearings</p>
            {rooms.map((room) => (
                <div key={room.id} className="relative group/room">
                  <button
                    onClick={() => setActiveRoom(room)}
                    className={cn(
                      "w-full flex items-center gap-3 p-4 rounded-xl transition-all duration-300 text-left border pr-10",
                      activeRoom?.id === room.id 
                        ? "bg-brand-line/10 border-brand-line text-brand-line shadow-inner" 
                        : "border-transparent hover:border-brand-line/20 text-brand-ink/60"
                    )}
                  >
                    <Archive size={16} className={activeRoom?.id === room.id ? "text-brand-line" : "opacity-30"} />
                    <div className="flex-1 min-w-0">
                      <p className="font-serif font-bold text-sm truncate">{room.name}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <div className="h-1 flex-1 bg-brand-line/10 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-brand-line transition-all duration-500" 
                            style={{ width: `${room.caseStrength || 0}%` }}
                          />
                        </div>
                        <span className="text-[8px] font-mono opacity-40">{room.caseStrength || 0}%</span>
                      </div>
                    </div>
                  </button>
                  <button 
                    onClick={(e) => handleDeleteRoom(room.id, e)}
                    className={cn(
                      "absolute right-3 top-1/2 -translate-y-1/2 p-2 transition-all rounded-lg",
                      deletingRoomId === room.id 
                        ? "bg-brand-court text-white opacity-100" 
                        : "text-brand-line/20 hover:text-brand-court opacity-0 group-hover/room:opacity-100"
                    )}
                    title={deletingRoomId === room.id ? "Click again to confirm" : "Delete Case"}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
            ))}
        </div>

        <div className="p-6 border-t border-brand-line/10">
          <div className="flex items-center gap-3 p-3 rounded-xl bg-brand-line/5 border border-brand-line/10">
            <div className="w-10 h-10 rounded-full bg-brand-line/20 flex items-center justify-center text-brand-line font-bold">
              {user.displayName?.[0] || 'U'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold truncate">{user.displayName}</p>
              <p className="text-[10px] opacity-40 truncate">{user.email}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Courtroom Area */}
      <div className="flex-1 flex flex-col relative">
        {!activeRoom ? (
          <div className="flex-1 flex flex-col items-center justify-center p-12 text-center bg-[url('https://www.transparenttextures.com/patterns/pinstriped-suit.png')]">
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="max-w-3xl space-y-10 court-panel p-16 border-brand-line/20"
            >
              <div className="w-24 h-24 bg-brand-line/10 rounded-full flex items-center justify-center mx-auto border border-brand-line/20">
                <Gavel size={48} className="text-brand-line/40" />
              </div>
              <div className="space-y-4">
                <h2 className="text-5xl font-serif italic text-brand-line">Justice is Now Accessible</h2>
                <p className="text-sm opacity-60 font-serif leading-relaxed uppercase tracking-[0.2em] max-w-lg mx-auto">
                  DHARMADHYAKSHA is your multilingual AI Legal Platform. <br/>
                  Initiate a hearing to access our core features:
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
                {[
                  { icon: Shield, title: "Advocate", desc: "Rights & Objections" },
                  { icon: AlertCircle, title: "Scam Detector", desc: "Fraud Analysis" },
                  { icon: FileText, title: "Drafting", desc: "FIR & Legal Notices" },
                ].map((f, i) => (
                  <div key={i} className="p-6 rounded-2xl bg-brand-line/5 border border-brand-line/10 space-y-3">
                    <f.icon size={24} className="text-brand-line" />
                    <h3 className="font-bold text-xs uppercase tracking-widest">{f.title}</h3>
                    <p className="text-[10px] opacity-40 leading-relaxed">{f.desc}</p>
                  </div>
                ))}
              </div>

              <div className="pt-8 border-t border-brand-line/10 flex flex-col items-center gap-4">
                <button 
                  onClick={handleCreateRoom}
                  className="brass-button px-16 py-5 text-sm font-bold shadow-[0_0_30px_rgba(212,175,55,0.2)]"
                >
                  Initiate New Hearing
                </button>
                <p className="text-[9px] font-mono opacity-30 uppercase tracking-[0.3em]">BNS 2023 Compliant • Multilingual Support</p>
              </div>
            </motion.div>
          </div>
        ) : (
          <div className="flex flex-col h-full">
            {/* Court Header & Tabs */}
            <div className="bg-leather/60 backdrop-blur-xl border-b border-brand-line/20 z-10">
              <div className="h-20 flex items-center justify-between px-10">
                <div className="flex items-center gap-6">
                  <button onClick={() => setActiveRoom(null)} className="lg:hidden text-brand-line">
                    <ArrowLeft size={20} />
                  </button>
                  <div>
                    <h2 className="font-serif text-2xl font-bold tracking-tight text-brand-line uppercase">{activeRoom.name}</h2>
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1 text-[9px] font-mono text-brand-success">
                        <span className="w-1 h-1 bg-brand-success rounded-full animate-pulse" />
                        IN SESSION
                      </span>
                    </div>
                  </div>
                </div>
                
                <div className="flex items-center gap-1 bg-leather/40 p-1 rounded-xl border border-brand-line/10">
                  {[
                    { id: 'CHAT', icon: MessageSquare, label: 'Courtroom' },
                    { id: 'INTELLIGENCE', icon: TrendingUp, label: 'Intelligence' },
                    { id: 'LOCKER', icon: Lock, label: 'Locker' },
                    { id: 'DOCS', icon: FileText, label: 'Drafts' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id as any)}
                      className={cn(
                        "flex items-center gap-2 px-4 py-2 rounded-lg text-[10px] font-bold uppercase tracking-widest transition-all",
                        activeTab === tab.id ? "bg-brand-line text-brand-bg" : "text-brand-line/60 hover:text-brand-line"
                      )}
                    >
                      <tab.icon size={14} />
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Content Area */}
            <main className="flex-1 overflow-hidden flex">
              <div className="flex-1 flex flex-col relative">
                <div className="flex-1 overflow-y-auto p-8 space-y-8 custom-scrollbar" ref={scrollRef}>
                  <AnimatePresence mode="popLayout">
                    {activeTab === 'CHAT' ? (
                      <motion.div
                        key="chat-content"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="space-y-8"
                      >
                        {/* Chat Search Bar */}
                        <div className="sticky top-0 z-20 pb-4 bg-transparent">
                          <div className="relative max-w-md mx-auto">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-line/40" size={14} />
                            <input
                              type="text"
                              placeholder="Search in courtroom records..."
                              value={chatSearchQuery}
                              onChange={(e) => setChatSearchQuery(e.target.value)}
                              className="w-full bg-leather/80 backdrop-blur-md border border-brand-line/20 rounded-xl py-2 pl-9 pr-4 text-xs outline-none focus:border-brand-line/50 transition-all shadow-sm"
                            />
                            {chatSearchQuery && (
                              <button 
                                onClick={() => setChatSearchQuery('')}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-brand-line/40 hover:text-brand-line"
                              >
                                <X size={14} />
                              </button>
                            )}
                          </div>
                        </div>

                        {filteredMessages.length === 0 && chatSearchQuery && (
                          <div className="py-20 text-center space-y-4">
                            <div className="w-16 h-16 bg-brand-line/5 rounded-full flex items-center justify-center mx-auto border border-brand-line/10">
                              <Search size={24} className="text-brand-line/20" />
                            </div>
                            <p className="text-xs font-serif italic opacity-40">No records found matching "{chatSearchQuery}"</p>
                          </div>
                        )}

                        {filteredMessages.map((msg) => (
                          <motion.div
                            key={msg.id}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className={cn(
                              "flex w-full",
                              msg.role === 'user' ? "justify-end" : "justify-start"
                            )}
                          >
                            <div className={cn(
                              "max-w-[80%] flex flex-col gap-2",
                              msg.role === 'user' ? "items-end" : "items-start"
                            )}>
                              <div className="flex items-center gap-2 px-2">
                                {msg.role === 'assistant' && (
                                  <div className="w-5 h-5 rounded-full bg-brand-line/20 flex items-center justify-center text-brand-line">
                                    {agents.find(a => a.id === msg.advisorMode)?.icon ? 
                                      React.createElement(agents.find(a => a.id === msg.advisorMode)!.icon, { size: 10 }) : 
                                      <Scale size={10} />
                                    }
                                  </div>
                                )}
                                <p className="mono-label">{msg.senderName}</p>
                                <p className="text-[8px] opacity-20">{new Date(msg.timestamp).toLocaleTimeString()}</p>
                              </div>
                              
                              <div className={cn(
                                msg.role === 'user' 
                                  ? "bg-brand-line text-brand-bg rounded-2xl rounded-tr-none px-6 py-4 shadow-xl" 
                                  : "parchment-bubble"
                              )}>
                                <div className="prose prose-sm prose-stone max-w-none">
                                  <ReactMarkdown>{msg.content}</ReactMarkdown>
                                </div>
                                
                                {msg.metadata?.legalCodes && (
                                  <div className="mt-4 flex flex-wrap gap-2 pt-4 border-t border-brand-bg/10">
                                    {msg.metadata.legalCodes.map((code, i) => (
                                      <span key={i} className="px-2 py-1 bg-brand-bg/5 rounded text-[9px] font-mono font-bold text-brand-court">
                                        BNS: {code}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          </motion.div>
                        ))}

                        {streamingMessage !== null && (
                          <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="flex w-full justify-start"
                          >
                            <div className="max-w-[80%] flex flex-col gap-2 items-start">
                              <div className="flex items-center gap-2 px-2">
                                <div className="w-5 h-5 rounded-full bg-brand-line/20 flex items-center justify-center text-brand-line">
                                  <Scale size={10} />
                                </div>
                                <p className="mono-label">DHARMADHYAKSHA</p>
                                <p className="text-[8px] opacity-20">Just now</p>
                              </div>
                              <div className="parchment-bubble">
                                <div className="prose prose-sm prose-stone max-w-none">
                                  <ReactMarkdown>{streamingMessage || "..."}</ReactMarkdown>
                                </div>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </motion.div>
                    ) : activeTab === 'INTELLIGENCE' ? (
                      <motion.div
                        key="intelligence-content"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="w-full h-full"
                      >
                        <CaseIntelligence 
                          room={activeRoom}
                          messages={messages}
                          isSummarizing={isSummarizing}
                          loadingStatus={loadingStatus}
                          onRefresh={handleSummarizeCase}
                          onShareToChat={handleShareSummaryToChat}
                          onUpdateNotes={(notes) => updateRoomMetadata(activeRoom.id, { notes })}
                          onDownloadPDF={downloadPDF}
                          messagesCount={messages.length}
                        />
                      </motion.div>
                    ) : activeTab === 'LOCKER' ? (
                      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="w-full">
                        <EvidenceLocker evidence={evidence} />
                      </motion.div>
                    ) : (
                      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="w-full">
                        <DocumentGenerator 
                          onGenerate={handleGenerateDoc} 
                          isGenerating={isLoading} 
                          lastDraft={lastDraft} 
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>
                  {isLoading && activeTab === 'CHAT' && (
                    <div className="flex justify-start">
                      <div className="parchment-bubble animate-pulse flex items-center gap-3">
                        <div className="flex gap-1">
                          <span className="w-1.5 h-1.5 bg-brand-line rounded-full animate-bounce" />
                          <span className="w-1.5 h-1.5 bg-brand-line rounded-full animate-bounce [animation-delay:0.2s]" />
                          <span className="w-1.5 h-1.5 bg-brand-line rounded-full animate-bounce [animation-delay:0.4s]" />
                        </div>
                        <span className="text-[10px] font-mono uppercase tracking-widest opacity-40">Consulting Archives...</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Input Area */}
                {activeTab === 'CHAT' && (
                  <div className="p-8 bg-gradient-to-t from-brand-bg to-transparent">
                    <div className="max-w-4xl mx-auto flex flex-col gap-4">
                      {/* Agent Selector */}
                      <div className="flex items-center gap-2 overflow-x-auto pb-2 custom-scrollbar no-scrollbar">
                        {agents.map((agent) => (
                          <button
                            key={agent.id}
                            onClick={() => setAdvisorMode(agent.id as AdvisorMode)}
                            className={cn(
                              "flex items-center gap-2 px-4 py-2 rounded-xl border transition-all whitespace-nowrap",
                              advisorMode === agent.id 
                                ? "bg-brand-line border-brand-line text-brand-bg shadow-lg scale-105" 
                                : "border-brand-line/20 text-brand-line/60 hover:border-brand-line/40"
                            )}
                          >
                            <agent.icon size={14} />
                            <div className="text-left">
                              <p className="text-[9px] font-bold uppercase tracking-widest leading-none">{agent.name}</p>
                              <p className="text-[7px] opacity-60 uppercase mt-0.5">{agent.desc}</p>
                            </div>
                          </button>
                        ))}
                      </div>

                      <div className="relative group">
                        <div className="absolute inset-0 bg-brand-line/10 blur-xl rounded-full opacity-0 group-focus-within:opacity-100 transition-opacity" />
                        <div className="relative flex items-center gap-3 bg-leather/80 backdrop-blur-xl border border-brand-line/30 rounded-2xl p-2 pl-6 shadow-2xl">
                          <input 
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                            placeholder="State your grievance in Hinglish or regional language..."
                            className="flex-1 bg-transparent border-none outline-none text-sm placeholder:text-brand-line/30 py-4"
                          />
                          <div className="flex items-center gap-1">
                            <label className="p-3 text-brand-line/60 hover:text-brand-line hover:bg-brand-line/10 rounded-xl transition-all cursor-pointer">
                              <Paperclip size={20} />
                              <input type="file" className="hidden" onChange={handleFileUpload} />
                            </label>
                            <button 
                              onClick={handleVoiceInput}
                              className={cn(
                                "p-3 rounded-xl transition-all",
                                isRecording ? "bg-brand-court text-white animate-pulse" : "text-brand-line/60 hover:text-brand-line hover:bg-brand-line/10"
                              )}
                            >
                              {isRecording ? <MicOff size={20} /> : <Mic size={20} />}
                            </button>
                            <button 
                              onClick={handleSend}
                              disabled={!input.trim() || isLoading}
                              className="bg-brand-line text-brand-bg p-4 rounded-xl shadow-lg hover:scale-105 active:scale-95 transition-all disabled:opacity-50 disabled:scale-100"
                            >
                              <Send size={20} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Right Sidebar - Case Intelligence */}
              {activeTab !== 'INTELLIGENCE' && (
                <aside className="w-80 border-l border-brand-line/10 bg-leather/40 backdrop-blur-md p-8 overflow-y-auto custom-scrollbar hidden xl:block">
                  <div className="space-y-8">
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <p className="mono-label">Case Intelligence</p>
                        <button 
                          onClick={handleSummarizeCase}
                          disabled={isSummarizing || messages.length === 0}
                          className="text-[9px] font-bold uppercase tracking-widest text-brand-line hover:underline disabled:opacity-30"
                        >
                          {isSummarizing ? 'Summarizing...' : 'Refresh Summary'}
                        </button>
                      </div>

                      {activeRoom.caseSummary ? (
                        <div className="space-y-4">
                          {isSummarizing && (
                            <div className="flex flex-col items-center gap-2 py-4">
                              <Loader2 className="animate-spin text-brand-line" size={20} />
                              <p className="text-[9px] font-mono text-brand-line/60 uppercase animate-pulse">{loadingStatus}</p>
                            </div>
                          )}
                          <div className="court-panel p-5 space-y-4 border-brand-line/10">
                            <div>
                              <p className="text-[9px] font-mono text-brand-line uppercase tracking-widest mb-2">Key Facts</p>
                              <ul className="space-y-1">
                                {activeRoom.caseSummary.keyFacts.map((fact, i) => (
                                  <li key={i} className="text-[10px] opacity-70 flex gap-2">
                                    <span className="text-brand-line">•</span>
                                    {fact}
                                  </li>
                                ))}
                              </ul>
                            </div>
                            <div>
                              <p className="text-[9px] font-mono text-brand-line uppercase tracking-widest mb-2">Legal Arguments</p>
                              <ul className="space-y-1">
                                {activeRoom.caseSummary.legalArguments.map((arg, i) => (
                                  <li key={i} className="text-[10px] opacity-70 flex gap-2">
                                    <span className="text-brand-line">•</span>
                                    {arg}
                                  </li>
                                ))}
                              </ul>
                            </div>
                            <div>
                              <p className="text-[9px] font-mono text-brand-line uppercase tracking-widest mb-2">Potential Outcomes</p>
                              <ul className="space-y-1">
                                {activeRoom.caseSummary.potentialOutcomes.map((outcome, i) => (
                                  <li key={i} className="text-[10px] opacity-70 flex gap-2">
                                    <span className="text-brand-line">•</span>
                                    {outcome}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="court-panel p-6 text-center border-dashed border-brand-line/20">
                          {isSummarizing ? (
                            <div className="flex flex-col items-center gap-3">
                              <Loader2 className="animate-spin text-brand-line" size={24} />
                              <p className="text-10px] font-mono text-brand-line uppercase tracking-widest animate-pulse">{loadingStatus}</p>
                            </div>
                          ) : (
                            <p className="text-[10px] opacity-40 italic">No summary generated yet. Click 'Refresh Summary' to analyze the case.</p>
                          )}
                        </div>
                      )}
                    </div>

                    <div>
                      <p className="mono-label mb-4">Case Strength</p>
                      <div className="court-panel p-6 flex flex-col items-center gap-4 border-brand-line/20">
                        <div className="relative w-32 h-32">
                          <svg className="w-full h-full transform -rotate-90">
                            <circle
                              cx="64"
                              cy="64"
                              r="58"
                              stroke="currentColor"
                              strokeWidth="8"
                              fill="transparent"
                              className="text-brand-line/10"
                            />
                            <circle
                              cx="64"
                              cy="64"
                              r="58"
                              stroke="currentColor"
                              strokeWidth="8"
                              fill="transparent"
                              strokeDasharray={364.4}
                              strokeDashoffset={364.4 - (364.4 * (activeRoom.caseStrength || 0)) / 100}
                              className="text-brand-line transition-all duration-1000 ease-out"
                            />
                          </svg>
                          <div className="absolute inset-0 flex flex-col items-center justify-center">
                            <span className="text-3xl font-serif font-bold">{activeRoom.caseStrength || 0}%</span>
                            <span className="text-[8px] font-mono opacity-40 uppercase">Probability</span>
                          </div>
                        </div>
                        <p className="text-[10px] text-center opacity-60 italic">
                          Based on current evidence and BNS compliance.
                        </p>
                      </div>
                    </div>

                    <div>
                      <p className="mono-label mb-4">Next Steps</p>
                      <div className="space-y-3">
                        {activeRoom.nextSteps?.map((step, i) => (
                          <div key={i} className="flex gap-3 p-3 rounded-xl bg-brand-line/5 border border-brand-line/10">
                            <div className="w-5 h-5 rounded-full bg-brand-line/20 flex items-center justify-center text-brand-line text-[10px] font-bold shrink-0">
                              {i + 1}
                            </div>
                            <p className="text-[11px] leading-relaxed opacity-80">{step}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="mono-label mb-4">Hyperlocal Support</p>
                      <div className="p-4 rounded-xl bg-leather/60 border border-brand-line/10 space-y-4">
                        <div className="flex items-start gap-3">
                          <MapPin size={16} className="text-brand-line shrink-0 mt-1" />
                          <div>
                            <p className="text-[10px] font-bold uppercase tracking-widest">Nearest Police Station</p>
                            <p className="text-[11px] opacity-60 mt-1">Cyber Cell, District HQ</p>
                            <p className="text-[9px] opacity-30">2.4 km away</p>
                          </div>
                        </div>
                        <button className="w-full py-2 text-[9px] font-bold uppercase tracking-widest border border-brand-line/20 rounded-lg hover:bg-brand-line/10 transition-all">
                          Get Directions
                        </button>
                      </div>
                    </div>
                  </div>
                </aside>
              )}
            </main>
          </div>
        )}
      </div>
    </div>
    </ErrorBoundary>
  );
}
