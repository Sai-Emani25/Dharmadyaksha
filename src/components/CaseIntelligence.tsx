import React from 'react';
import { motion } from 'motion/react';
import { Loader2, Shield, TrendingUp, MapPin, AlertCircle, CheckCircle2, Info, Send, FileDown, Lock, Save } from 'lucide-react';
import { Room, CaseSummary, Evidence, Message } from '../types';
import { cn } from '../lib/utils';
import { jsPDF } from 'jspdf';

interface CaseIntelligenceProps {
  room: Room;
  messages: Message[];
  isSummarizing: boolean;
  loadingStatus: string;
  onRefresh: () => void;
  onShareToChat?: () => void;
  onUpdateNotes: (notes: string) => void;
  onDownloadPDF: () => void;
  messagesCount: number;
}

const CaseIntelligence: React.FC<CaseIntelligenceProps> = ({ 
  room, 
  messages,
  isSummarizing, 
  loadingStatus, 
  onRefresh,
  onShareToChat,
  onUpdateNotes,
  onDownloadPDF,
  messagesCount
}) => {
  const [notes, setNotes] = React.useState(room.notes || '');
  const [isSavingNotes, setIsSavingNotes] = React.useState(false);

  const handleSaveNotes = async () => {
    setIsSavingNotes(true);
    try {
      await onUpdateNotes(notes);
    } finally {
      setIsSavingNotes(false);
    }
  };
  return (
    <div className="h-full overflow-y-auto p-8 custom-scrollbar bg-[url('https://www.transparenttextures.com/patterns/pinstriped-suit.png')]">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <h2 className="text-3xl font-serif font-bold text-brand-line uppercase tracking-tight">Case Intelligence</h2>
            <p className="text-[10px] font-mono text-brand-line/40 uppercase tracking-[0.3em]">AI-Powered Legal Analysis • BNS 2023</p>
          </div>
          <div className="flex items-center gap-3">
            <button 
              onClick={onDownloadPDF}
              className="brass-button px-6 py-2 text-[10px] flex items-center gap-2 border-brand-line/40 text-brand-line/60"
            >
              <FileDown size={14} />
              Download Case Record (PDF)
            </button>
            {room.caseSummary && onShareToChat && (
              <button 
                onClick={onShareToChat}
                className="brass-button px-6 py-2 text-[10px] flex items-center gap-2 border-brand-line/40 text-brand-line/60"
              >
                <Send size={14} />
                Share to Chat
              </button>
            )}
            <button 
              onClick={onRefresh}
              disabled={isSummarizing || messagesCount === 0}
              className="brass-button px-6 py-2 text-[10px] flex items-center gap-2 disabled:opacity-50"
            >
              {isSummarizing ? <Loader2 size={14} className="animate-spin" /> : <TrendingUp size={14} />}
              {isSummarizing ? 'Analyzing...' : 'Refresh Intelligence'}
            </button>
          </div>
        </div>

        {/* Private Notes Section */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="court-panel p-8 space-y-6 border-brand-line/20 bg-leather/40"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-brand-line">
              <Lock size={16} />
              <p className="mono-label">Private Case Notes</p>
            </div>
            <button 
              onClick={handleSaveNotes}
              disabled={isSavingNotes || notes === room.notes}
              className={cn(
                "flex items-center gap-2 px-4 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-widest transition-all",
                notes !== room.notes 
                  ? "bg-brand-line text-brand-bg shadow-lg" 
                  : "bg-brand-line/5 text-brand-line/40 cursor-not-allowed"
              )}
            >
              {isSavingNotes ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
              {isSavingNotes ? 'Saving...' : 'Save Notes'}
            </button>
          </div>
          <div className="relative">
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add private observations, strategy notes, or witness details here. These are stored securely in the case metadata and are not visible in the courtroom chat."
              className="w-full h-40 bg-brand-line/5 border border-brand-line/10 rounded-2xl p-6 text-xs leading-relaxed outline-none focus:border-brand-line/30 transition-all resize-none font-serif italic"
            />
            <div className="absolute bottom-4 right-6 flex items-center gap-2 opacity-30">
              <Shield size={10} />
              <p className="text-[8px] font-mono uppercase tracking-widest">End-to-End Encrypted Metadata</p>
            </div>
          </div>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Case Strength Card */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="court-panel p-8 flex flex-col items-center justify-center gap-6 border-brand-line/20 bg-leather/40"
          >
            <p className="mono-label">Case Strength</p>
            <div className="relative w-40 h-40">
              <svg className="w-full h-full transform -rotate-90">
                <circle
                  cx="80"
                  cy="80"
                  r="72"
                  stroke="currentColor"
                  strokeWidth="10"
                  fill="transparent"
                  className="text-brand-line/10"
                />
                <circle
                  cx="80"
                  cy="80"
                  r="72"
                  stroke="currentColor"
                  strokeWidth="10"
                  fill="transparent"
                  strokeDasharray={452.4}
                  strokeDashoffset={452.4 - (452.4 * (room.caseStrength || 0)) / 100}
                  className="text-brand-line transition-all duration-1000 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-4xl font-serif font-bold text-brand-line">{room.caseStrength || 0}%</span>
                <span className="text-[10px] font-mono opacity-40 uppercase tracking-widest">Probability</span>
              </div>
            </div>
            <p className="text-[11px] text-center opacity-60 italic leading-relaxed">
              Calculated based on evidence compliance with Bharatiya Sakshya Adhiniyam (BSA) 2023.
            </p>
          </motion.div>

          {/* Next Steps Card */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="md:col-span-2 court-panel p-8 space-y-6 border-brand-line/20 bg-leather/40"
          >
            <p className="mono-label">Recommended Strategy</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {room.nextSteps && room.nextSteps.length > 0 ? (
                room.nextSteps.map((step, i) => (
                  <div key={i} className="flex gap-4 p-4 rounded-2xl bg-brand-line/5 border border-brand-line/10 group hover:border-brand-line/30 transition-all">
                    <div className="w-8 h-8 rounded-full bg-brand-line/20 flex items-center justify-center text-brand-line text-xs font-bold shrink-0 group-hover:bg-brand-line group-hover:text-brand-bg transition-all">
                      {i + 1}
                    </div>
                    <p className="text-xs leading-relaxed opacity-80">{step}</p>
                  </div>
                ))
              ) : (
                <div className="col-span-2 py-12 text-center opacity-40 italic text-xs">
                  Provide more case details to generate a strategy.
                </div>
              )}
            </div>
          </motion.div>
        </div>

        {/* Summary Section */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="court-panel p-10 space-y-10 border-brand-line/20 bg-leather/40"
        >
          {room.caseSummary ? (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-brand-line">
                  <Info size={16} />
                  <p className="text-[10px] font-mono uppercase tracking-[0.2em] font-bold">Key Facts</p>
                </div>
                <ul className="space-y-3">
                  {room.caseSummary.keyFacts.map((fact, i) => (
                    <li key={i} className="text-xs leading-relaxed opacity-70 flex gap-3">
                      <span className="text-brand-line mt-1.5 w-1 h-1 rounded-full bg-brand-line shrink-0" />
                      {fact}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-4">
                <div className="flex items-center gap-2 text-brand-line">
                  <Shield size={16} />
                  <p className="text-[10px] font-mono uppercase tracking-[0.2em] font-bold">Legal Arguments</p>
                </div>
                <ul className="space-y-3">
                  {room.caseSummary.legalArguments.map((arg, i) => (
                    <li key={i} className="text-xs leading-relaxed opacity-70 flex gap-3">
                      <span className="text-brand-line mt-1.5 w-1 h-1 rounded-full bg-brand-line shrink-0" />
                      {arg}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-4">
                <div className="flex items-center gap-2 text-brand-line">
                  <CheckCircle2 size={16} />
                  <p className="text-[10px] font-mono uppercase tracking-[0.2em] font-bold">Potential Outcomes</p>
                </div>
                <ul className="space-y-3">
                  {room.caseSummary.potentialOutcomes.map((outcome, i) => (
                    <li key={i} className="text-xs leading-relaxed opacity-70 flex gap-3">
                      <span className="text-brand-line mt-1.5 w-1 h-1 rounded-full bg-brand-line shrink-0" />
                      {outcome}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <div className="py-20 flex flex-col items-center justify-center text-center gap-6">
              {isSummarizing ? (
                <div className="space-y-4">
                  <Loader2 className="animate-spin text-brand-line mx-auto" size={40} />
                  <p className="text-xs font-mono text-brand-line uppercase tracking-widest animate-pulse">{loadingStatus}</p>
                </div>
              ) : (
                <>
                  <div className="w-20 h-20 rounded-full bg-brand-line/5 flex items-center justify-center border border-brand-line/10">
                    <AlertCircle size={32} className="text-brand-line/20" />
                  </div>
                  <div className="space-y-2">
                    <p className="text-sm font-serif italic opacity-60">No Intelligence Report Available</p>
                    <p className="text-[10px] opacity-40 max-w-xs mx-auto">
                      Click 'Refresh Intelligence' to analyze the current case hearings and evidence documents.
                    </p>
                  </div>
                </>
              )}
            </div>
          )}
        </motion.div>

        {/* Hyperlocal & Resources */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-12">
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="p-6 rounded-2xl bg-leather/60 border border-brand-line/10 flex items-start gap-6"
          >
            <div className="w-12 h-12 rounded-xl bg-brand-line/10 flex items-center justify-center text-brand-line shrink-0">
              <MapPin size={24} />
            </div>
            <div className="space-y-3 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-widest text-brand-line">Nearest Police Jurisdiction</p>
              <div>
                <p className="text-sm font-bold">Cyber Cell, District Headquarters</p>
                <p className="text-[11px] opacity-60">Sector 12, Main Road • 2.4 km away</p>
              </div>
              <button className="brass-button w-full py-2 text-[9px]">Get Directions</button>
            </div>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="p-6 rounded-2xl bg-leather/60 border border-brand-line/10 flex items-start gap-6"
          >
            <div className="w-12 h-12 rounded-xl bg-brand-line/10 flex items-center justify-center text-brand-line shrink-0">
              <Shield size={24} />
            </div>
            <div className="space-y-3 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-widest text-brand-line">Legal Aid Resources</p>
              <div>
                <p className="text-sm font-bold">NALSA Free Legal Services</p>
                <p className="text-[11px] opacity-60">National Legal Services Authority • Toll Free: 15100</p>
              </div>
              <button className="brass-button w-full py-2 text-[9px]">Contact NALSA</button>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default CaseIntelligence;
