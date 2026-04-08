import React, { useState } from 'react';
import { Shield, FileText, Trash2, ExternalLink, CheckCircle2, Tag, Plus, X, Search, AlertTriangle } from 'lucide-react';
import { Evidence } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { updateEvidence } from '../services/roomService';
import { cn } from '../lib/utils';

interface EvidenceLockerProps {
  evidence: Evidence[];
  onDelete?: (id: string) => void;
}

export default function EvidenceLocker({ evidence, onDelete }: EvidenceLockerProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchIn, setSearchIn] = useState<('name' | 'tags' | 'summary')[]>(['name', 'tags', 'summary']);
  const [tagInput, setTagInput] = useState<{ [key: string]: string }>({});

  const handleAddTag = async (evidenceId: string, currentTags: string[] = [], tagToAdd?: string) => {
    const newTag = tagToAdd || tagInput[evidenceId]?.trim();
    if (!newTag) return;
    
    const tags = Array.isArray(currentTags) ? currentTags : [];
    if (tags.includes(newTag)) {
      setTagInput({ ...tagInput, [evidenceId]: '' });
      return;
    }

    const updatedTags = [...tags, newTag];
    try {
      await updateEvidence(evidenceId, { tags: updatedTags });
      setTagInput({ ...tagInput, [evidenceId]: '' });
    } catch (error) {
      console.error("Failed to add tag:", error);
    }
  };

  const handleRemoveTag = async (evidenceId: string, tagToRemove: string, currentTags: string[]) => {
    const updatedTags = currentTags.filter(t => t !== tagToRemove);
    try {
      await updateEvidence(evidenceId, { tags: updatedTags });
    } catch (error) {
      console.error("Failed to remove tag:", error);
    }
  };

  const filteredEvidence = evidence.filter(item => {
    const searchLower = searchQuery.toLowerCase();
    const matchesName = searchIn.includes('name') && item.name.toLowerCase().includes(searchLower);
    const matchesTags = searchIn.includes('tags') && item.tags?.some(tag => tag.toLowerCase().includes(searchLower));
    const matchesSummary = searchIn.includes('summary') && item.metadata?.summary?.toLowerCase().includes(searchLower);
    
    return matchesName || matchesTags || matchesSummary || item.type.toLowerCase().includes(searchLower);
  });

  const toggleSearchIn = (field: 'name' | 'tags' | 'summary') => {
    setSearchIn(prev => 
      prev.includes(field) 
        ? prev.filter(f => f !== field) 
        : [...prev, field]
    );
  };

  const SUGGESTED_TAGS = ['receipt', 'screenshot', 'witness statement', 'FIR copy', 'legal notice', 'bank statement', 'chat log'];

  const highlightText = (text: string, query: string) => {
    if (!query.trim()) return text;
    const parts = text.split(new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'));
    return (
      <span>
        {parts.map((part, i) => 
          part.toLowerCase() === query.toLowerCase() ? (
            <mark key={i} className="bg-brand-line/30 text-brand-line rounded-sm px-0.5">{part}</mark>
          ) : (
            part
          )
        )}
      </span>
    );
  };

  const isDuplicate = (item: Evidence) => {
    return evidence.some(other => 
      other.id !== item.id && 
      (other.name === item.name || (other.metadata?.hash && other.metadata?.hash === item.metadata?.hash))
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h2 className="font-serif text-2xl font-bold text-brand-line">Digital Case Locker</h2>
        <div className="flex items-center gap-4">
          <div className="flex flex-col gap-2">
            <div className="relative group">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-line/40 group-focus-within:text-brand-line transition-colors" size={14} />
              <input
                type="text"
                placeholder="Search by name, tags, or summary..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-leather/40 border border-brand-line/20 rounded-xl py-2 pl-9 pr-10 text-xs outline-none focus:border-brand-line/50 transition-all w-72"
              />
              {searchQuery && (
                <button 
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-brand-line/40 hover:text-brand-line transition-colors"
                >
                  <X size={14} />
                </button>
              )}
            </div>
            <div className="flex items-center justify-between">
              <div className="flex gap-2">
                <p className="text-[8px] font-mono text-brand-line/40 uppercase">Search In:</p>
                {[
                  { id: 'name', label: 'Name' },
                  { id: 'tags', label: 'Tags' },
                  { id: 'summary', label: 'Summary' }
                ].map(filter => (
                  <button
                    key={filter.id}
                    onClick={() => toggleSearchIn(filter.id as any)}
                    className={cn(
                      "px-2 py-0.5 rounded-full text-[9px] font-mono uppercase tracking-widest border transition-all",
                      searchIn.includes(filter.id as any)
                        ? "bg-brand-line/20 border-brand-line text-brand-line"
                        : "border-brand-line/10 text-brand-line/40 hover:border-brand-line/30"
                    )}
                  >
                    {filter.label}
                  </button>
                ))}
              </div>
              {searchQuery && (
                <p className="text-[9px] font-mono text-brand-line/40 uppercase">
                  {filteredEvidence.length} {filteredEvidence.length === 1 ? 'result' : 'results'}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 text-[10px] font-mono text-brand-line/60 uppercase tracking-widest">
            <Shield size={12} />
            BSA Compliant Storage
          </div>
        </div>
      </div>

      {filteredEvidence.length === 0 ? (
        <div className="p-12 border-2 border-dashed border-brand-line/20 rounded-3xl flex flex-col items-center justify-center text-center gap-4">
          <FileText size={48} className="text-brand-line/20" />
          <p className="font-serif italic opacity-40">
            {searchQuery ? "No evidence matches your search." : "No evidence uploaded yet. Secure your case files here."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredEvidence.map((item) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-leather/60 border border-brand-line/20 rounded-2xl p-5 flex flex-col gap-4 group hover:border-brand-line/50 transition-all"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-brand-line/10 rounded-lg flex items-center justify-center text-brand-line relative">
                    <FileText size={20} />
                    {isDuplicate(item) && (
                      <div className="absolute -top-1 -right-1 bg-brand-court text-white rounded-full p-0.5 shadow-lg border border-brand-bg" title="Potential Duplicate Detected">
                        <AlertTriangle size={8} />
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-serif font-bold text-sm truncate max-w-[150px]">
                        {searchIn.includes('name') ? highlightText(item.name, searchQuery) : item.name}
                      </p>
                      {isDuplicate(item) && (
                        <span className="text-[7px] font-mono bg-brand-court/10 text-brand-court px-1 rounded uppercase tracking-tighter">Duplicate</span>
                      )}
                    </div>
                    <p className="text-[9px] font-mono opacity-40 uppercase">{item.type}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {item.metadata?.bsaCompliant && (
                    <CheckCircle2 size={14} className="text-brand-success" />
                  )}
                  <button className="text-brand-line/40 hover:text-brand-line">
                    <ExternalLink size={14} />
                  </button>
                </div>
              </div>

              {item.metadata?.summary && (
                <p className="text-[11px] opacity-60 line-clamp-4 italic">
                  "{searchIn.includes('summary') ? highlightText(item.metadata.summary, searchQuery) : item.metadata.summary}"
                </p>
              )}

              {/* Tags Section */}
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-1.5 min-h-[24px]">
                    <AnimatePresence mode="popLayout">
                      {item.tags?.map((tag) => (
                        <motion.span
                          key={tag}
                          layout
                          initial={{ opacity: 0, scale: 0.8 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.8 }}
                          className="flex items-center gap-1.5 px-2.5 py-1 bg-brand-line/10 border border-brand-line/20 rounded-full text-[10px] font-mono text-brand-line shadow-sm"
                        >
                          <Tag size={10} className={cn(searchIn.includes('tags') && tag.toLowerCase().includes(searchQuery.toLowerCase()) && searchQuery ? "text-brand-line" : "text-brand-line/60")} />
                          {searchIn.includes('tags') ? highlightText(tag, searchQuery) : tag}
                          <button 
                            onClick={() => handleRemoveTag(item.id, tag, item.tags || [])}
                            className="hover:text-brand-court transition-colors p-0.5 hover:bg-brand-line/10 rounded-full"
                          >
                            <X size={10} />
                          </button>
                        </motion.span>
                      ))}
                    </AnimatePresence>
                  </div>
                  
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <Plus size={12} className="absolute left-0 top-1/2 -translate-y-1/2 text-brand-line/30" />
                        <input
                          type="text"
                          placeholder="Add custom tag..."
                          value={tagInput[item.id] || ''}
                          onChange={(e) => setTagInput({ ...tagInput, [item.id]: e.target.value })}
                          onKeyDown={(e) => e.key === 'Enter' && handleAddTag(item.id, item.tags)}
                          className="w-full bg-transparent border-b border-brand-line/10 pl-5 text-[10px] outline-none focus:border-brand-line/40 py-1.5 transition-all"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center gap-1.5">
                        <Tag size={10} className="text-brand-line/40" />
                        <p className="text-[8px] font-mono text-brand-line/40 uppercase tracking-tighter">Quick Tags</p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {SUGGESTED_TAGS.filter(t => !item.tags?.includes(t)).slice(0, 5).map(tag => (
                          <button
                            key={tag}
                            onClick={() => handleAddTag(item.id, item.tags, tag)}
                            className="text-[9px] font-mono px-2 py-0.5 rounded-md border border-brand-line/10 text-brand-line/60 hover:border-brand-line/40 hover:bg-brand-line/5 transition-all flex items-center gap-1"
                          >
                            <Plus size={8} />
                            {tag}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

              <div className="mt-auto pt-3 border-t border-brand-line/10 flex items-center justify-between">
                <p className="text-[9px] font-mono opacity-30">HASH: {item.metadata?.hash?.slice(0, 12)}...</p>
                <p className="text-[9px] font-mono opacity-30">{new Date(item.timestamp).toLocaleDateString()}</p>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
