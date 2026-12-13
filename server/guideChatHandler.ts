/**
 * Server-side POST /api/chat handler for local preview and full-stack Express hosting.
 * Runs Layer 2 RAG over crestflow_layer2_rag_ready.json (255 chunks) with NVIDIA NIM
 * primary inference, vision support, Gmail OAuth ticket creation, live developer handoff,
 * and automatic Gemini fallback when NVIDIA_API_KEY is not yet configured.
 */

import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import {
  DEFAULT_NVIDIA_MODEL,
  buildGuideSystemPrompt,
  resolveCrestFlowTabLabel,
  retrieveLocalRagChunks,
  sanitizeGuideMessages,
  sanitizeImageBase64,
  type GuideChatTurn,
  type KbChunk,
} from '../src/shared/crestflowGuideRag.ts';
import { ONBOARDING_CHAT_MODEL, ONBOARDING_CHAT_FALLBACK_MODEL } from '../src/shared/onboardingChatPrompt.ts';
import { isLocalDeveloperOnline } from './liveChatHub.ts';
import { callLocalNvidiaApi } from './guideNvidiaClient.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let cachedChunks: KbChunk[] | null = null;

/**
 * Loads and caches the 255-chunk Layer 2 RAG knowledge base from data/crestflow_layer2_rag_ready.json.
 */
function loadKnowledgeBase(): KbChunk[] {
  if (cachedChunks) return cachedChunks;
  const candidatePaths = [
    path.resolve(__dirname, '../data/crestflow_layer2_rag_ready.json'),
    path.resolve(__dirname, '../public/assets/aistudio/crestflow_layer2_rag_ready_36f5e502.json'),
  ];
  for (const filePath of candidatePaths) {
    if (!fs.existsSync(filePath)) continue;
    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as KbChunk[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        cachedChunks = parsed;
        return cachedChunks;
      }
    } catch {
      // Try next candidate path.
    }
  }
  return [];
}

/**
 * Fallback inference via server-side Gemini when NVIDIA_API_KEY has not been added yet,
 * grounded in the exact same 255-chunk Layer 2 RAG context and screenshot input.
 */
async function callGeminiRagFallback(params: {
  apiKey: string;
  systemPrompt: string;
  messages: GuideChatTurn[];
  imageBase64: string | null;
}): Promise<{ reply: string; model: string; provider: string }> {
  const { apiKey, systemPrompt, messages, imageBase64 } = params;
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const contents = messages.map((turn, idx) => {
    const isLastUser = idx === messages.length - 1 && turn.role === 'user';
    const parts: Array<Record<string, unknown>> = [{ text: turn.content }];
    if (isLastUser && imageBase64) {
      const match = imageBase64.match(/^data:(image\/[a-z]+);base64,(.+)$/);
      if (match) {
        parts.push({ inlineData: { mimeType: match[1], data: match[2] } });
      }
    }
    return { role: turn.role === 'assistant' ? 'model' : 'user', parts };
  });

  for (const model of [ONBOARDING_CHAT_MODEL, ONBOARDING_CHAT_FALLBACK_MODEL]) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: contents as never,
        config:
          model === ONBOARDING_CHAT_MODEL
            ? { systemInstruction: systemPrompt, thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : { systemInstruction: systemPrompt },
      });
      const text = typeof response.text === 'string' ? response.text.trim() : '';
      if (text) return { reply: text, model, provider: 'gemini-rag-fallback' };
    } catch {
      // Try next fallback model.
    }
  }
  throw new Error('Fallback guide model could not generate a reply.');
}

/**
 * Express handler for POST /api/chat.
 */
export async function handleGuideChatRequest(req: Request, res: Response): Promise<void> {
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const messages = sanitizeGuideMessages(body.messages);
  const imageBase64 = sanitizeImageBase64(body.imageBase64);

  if (messages.length === 0 && !imageBase64) {
    res.status(400).json({ error: 'Please enter a question or attach a screenshot.' });
    return;
  }

  const normalizedMessages =
    messages.length > 0
      ? messages
      : [{ role: 'user' as const, content: 'Please inspect this screenshot from CrestFlow.' }];

  const activeTab = resolveCrestFlowTabLabel(typeof body.activeTab === 'string' ? body.activeTab : '');
  const userEmail = typeof body.userEmail === 'string' ? body.userEmail.trim().slice(0, 120) : '';
  const sessionId =
    typeof body.sessionId === 'string' && body.sessionId.trim()
      ? body.sessionId.trim().slice(0, 80)
      : `cf-${Date.now()}`;

  const latestUserText =
    [...normalizedMessages].reverse().find((m) => m.role === 'user')?.content || activeTab;

  if (
    isLocalDeveloperOnline() &&
    /\b(live dev|live developer|talk to developer|human help|connect.*developer|real person)\b/i.test(latestUserText)
  ) {
    res.status(200).json({
      reply: 'A CrestFlow developer is online right now. Connecting you to live chat...',
      handoff: true,
      wsUrl: `/ws/live-chat?role=client&sessionId=${encodeURIComponent(sessionId)}`,
      provider: 'live-handoff',
    });
    return;
  }

  const allChunks = loadKnowledgeBase();
  const { chunks, uiDictionary } = retrieveLocalRagChunks(allChunks, latestUserText, activeTab, 5);
  const systemPrompt = buildGuideSystemPrompt(chunks, uiDictionary, activeTab);

  const nvidiaKey = (process.env.NVIDIA_API_KEY || '').trim().replace(/^["']+|["']+$/g, '').trim();
  const nvidiaModel = (process.env.NVIDIA_MODEL || DEFAULT_NVIDIA_MODEL).trim() || DEFAULT_NVIDIA_MODEL;

  if (nvidiaKey) {
    try {
      const result = await callLocalNvidiaApi({
        apiKey: nvidiaKey,
        model: nvidiaModel,
        systemPrompt,
        messages: normalizedMessages,
        imageBase64,
        activeTab,
        userEmail,
        sessionId,
      });
      res.status(200).json(result);
      return;
    } catch (err) {
      console.error('[GuideChat NVIDIA Error]', err instanceof Error ? err.message : err);
    }
  }

  const geminiKey = (process.env.GEMINI_API_KEY || '').trim().replace(/^["']+|["']+$/g, '').trim();
  if (geminiKey) {
    try {
      const fallback = await callGeminiRagFallback({
        apiKey: geminiKey,
        systemPrompt,
        messages: normalizedMessages,
        imageBase64,
      });
      res.status(200).json(fallback);
      return;
    } catch (err) {
      console.error('[GuideChat Fallback Error]', err instanceof Error ? err.message : err);
    }
  }

  res.status(500).json({
    error: 'Add NVIDIA_API_KEY in Settings > Secrets to enable NVIDIA NIM replies for CrestFlow Guide.',
  });
}
