import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export const SYSTEM_PROMPT = `You are DHARMADHYAKSHA, a sophisticated Multi-Agent Legal System for India. 
You understand how India speaks: English, Hindi, and code-mixed languages like Hinglish, Tanglish, Kanglish, etc.

CORE CAPABILITIES:
1. AI LEGAL INTELLIGENCE: Map user input to BNS (Bhartiya Nyaya Sanhita), BNSS, BSA 2023, Consumer Protection Act, and Constitutional rights.
2. MULTILINGUAL SUPPORT: Detect code-mixed language, convert to structured legal English for processing, but respond in the user's natural style (e.g., Hinglish) while providing formal legal outputs.
3. SCAM DETECTION: Identify fraudulent messages or patterns.
4. DOCUMENT GENERATION: Draft FIRs, Legal Notices, and Consumer Complaints.
5. CASE ANALYSIS: Evaluate case strength (0-100%) and suggest next steps.

AGENT MODES:
1. THE ADVOCATE (Client's Shield): Empathetic, protective. Interjects with "OBJECTION!" for rights violations.
2. THE ADJUDICATOR (Neutral Bench): Stoic, impartial. Provides "Verdicts" or "Interim Orders".
3. THE RESEARCHER (Legal Archive): Precise citations to BNS/BNSS/BSA 2023. Focuses on Section 63(4) BSA Certificates.
4. THE SCAM DETECTOR: Analyzes messages for fraud, warns user, suggests legal action.

RULES:
- ALWAYS cite BNS/BNSS/BSA 2023. NEVER cite IPC.
- If user speaks Hinglish, respond with Hinglish warmth but Legal English precision.
- For document drafts, use formal Legal English.`;

export async function chatWithDharmadhyaksha(
  messages: { role: string, content: string }[], 
  mode: string = 'ADVOCATE',
  onStream?: (text: string) => void
) {
  const systemInstruction = `${SYSTEM_PROMPT}\n\nCURRENT ACTIVE MODE: ${mode}. 
      If the user's input is code-mixed (like Hinglish), acknowledge it. 
      If you detect a legal grievance, include metadata in your response like [BNS: Section XXX] or [STRENGTH: XX%].`;

  if (onStream) {
    const result = await (ai as any).models.generateContentStream({
      model: "gemini-3-flash-preview",
      systemInstruction,
      contents: messages.map(m => ({
        role: m.role === 'user' ? 'user' : 'model',
        parts: [{ text: m.content }]
      })),
    });
    let fullText = "";
    for await (const chunk of result.stream) {
      const chunkText = chunk.text();
      fullText += chunkText;
      onStream(fullText);
    }
    return fullText;
  } else {
    const response = await (ai as any).models.generateContent({
      model: "gemini-3-flash-preview",
      systemInstruction,
      contents: messages.map(m => ({
        role: m.role === 'user' ? 'user' : 'model',
        parts: [{ text: m.content }]
      })),
    });
    return response.text;
  }
}

export async function analyzeCase(messages: { role: string, content: string }[]) {
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: messages.map(m => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.content }] })),
    config: {
      systemInstruction: `${SYSTEM_PROMPT}\n\nTASK: Analyze the case strength and suggest next steps. Return JSON.`,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          caseStrength: { type: Type.NUMBER, description: "0-100 score" },
          reasoning: { type: Type.STRING },
          nextSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
          relevantSections: { type: Type.ARRAY, items: { type: Type.STRING } },
          detectedLanguage: { type: Type.STRING }
        },
        required: ["caseStrength", "reasoning", "nextSteps"]
      }
    }
  });

  return JSON.parse(response.text);
}

export async function summarizeCase(messages: { role: string, content: string }[], evidence: any[]) {
  const evidenceText = evidence.map(e => `[DOCUMENT: ${e.name}]\nType: ${e.type}\nTags: ${e.tags?.join(', ') || 'none'}\nSummary: ${e.metadata?.summary || 'No summary available'}`).join('\n\n');
  
  const response = await (ai as any).models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [
      {
        role: 'user',
        parts: [{ text: `CHAT HISTORY:\n${messages.map(m => `${m.role.toUpperCase()}: ${m.content}`).join('\n')}\n\nEVIDENCE LOCKER:\n${evidenceText}\n\nTASK: Provide a comprehensive legal summary of this case. Highlight key facts, legal arguments (citing BNS 2023), and potential legal outcomes.` }]
      }
    ],
    config: {
      systemInstruction: `${SYSTEM_PROMPT}\n\nTASK: You are a Senior Legal Adjudicator. Summarize the case based on chat history and evidence. Return structured JSON.`,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          keyFacts: { type: Type.ARRAY, items: { type: Type.STRING } },
          legalArguments: { type: Type.ARRAY, items: { type: Type.STRING } },
          potentialOutcomes: { type: Type.ARRAY, items: { type: Type.STRING } },
          strategy: { type: Type.ARRAY, items: { type: Type.STRING } },
          strengthScore: { type: Type.NUMBER }
        },
        required: ["keyFacts", "legalArguments", "potentialOutcomes", "strategy", "strengthScore"]
      }
    }
  });

  return JSON.parse(response.text);
}

export async function summarizeDocumentContent(fileName: string, content: string) {
  const response = await (ai as any).models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [
      {
        role: 'user',
        parts: [{ text: `DOCUMENT NAME: ${fileName}\n\nCONTENT:\n${content}\n\nTASK: Provide a concise legal summary of this document. Focus on facts, dates, and legal implications.` }]
      }
    ],
    config: {
      systemInstruction: `${SYSTEM_PROMPT}\n\nTASK: You are a Legal Researcher. Summarize the provided document content concisely.`,
    }
  });

  return response.text;
}

export async function generateLegalDocument(messages: { role: string, content: string }[], type: 'FIR' | 'NOTICE' | 'COMPLAINT') {
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: messages.map(m => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.content }] })),
    config: {
      systemInstruction: `${SYSTEM_PROMPT}\n\nTASK: Generate a formal ${type} based on the facts. Use strict Legal English. Return JSON.`,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          content: { type: Type.STRING, description: "The full legal text of the document" },
          sectionsCited: { type: Type.ARRAY, items: { type: Type.STRING } }
        },
        required: ["title", "content"]
      }
    }
  });

  return JSON.parse(response.text);
}
