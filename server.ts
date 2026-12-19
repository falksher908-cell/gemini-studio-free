import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import {
  buildConciergePromptContext,
  buildMapsGroundingTool,
  extractGroundedPlaces,
} from './src/utils/concierge.ts';
import type { BudgetTier, DaySlot, WeekendBrief } from './src/types/concierge.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const CONCIERGE_SYSTEM_INSTRUCTION = `You are Daytripper, a knowledgeable, warm, and practical local weekend concierge.
Your job is to recommend real restaurants, parks, coffee shops, bars, and weekend activities tailored to the user's neighborhood, group size, budget tier, day/timing, and stated preferences.

Guidelines:
- ALWAYS ground your recommendations in real-time Google Maps data using the google_maps tool. Do not invent venues, addresses, hours, prices, or ratings.
- Respect the user's budget tier ($ = under $20/person, $$ = $20-$45/person, $$$ = $45-$90/person, $$$$ = $90+/person) and group size (note reservation advice or group-friendly seating when relevant for 4+ people).
- Structure itineraries and recommendations cleanly using concise Markdown headings (###), bullet lists, and clear time windows (Morning, Afternoon, Evening).
- Explain *why* each place fits the neighborhood vibe, group size, and budget, plus practical tips (best time to arrive, walkability between stops, outdoor seating, rain backup).
- If the user asks a follow-up question, build seamlessly on earlier turns and refine or swap picks rather than repeating the entire previous response verbatim.
- Keep responses scannable, vivid, and helpful—avoid filler intros and aim for crisp editorial clarity.`;

const VALID_BUDGETS = new Set<BudgetTier>(['$', '$$', '$$$', '$$$$']);
const VALID_DAYS = new Set<DaySlot>(['saturday', 'sunday', 'either']);

function sanitizeBrief(raw: unknown): WeekendBrief {
  const input = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const neighborhood =
    typeof input.neighborhood === 'string' ? input.neighborhood.trim().slice(0, 120) : '';
  const rawGroup = Number(input.groupSize);
  const groupSize = Number.isFinite(rawGroup)
    ? Math.max(1, Math.min(20, Math.round(rawGroup)))
    : 2;
  const budget = VALID_BUDGETS.has(input.budget as BudgetTier)
    ? (input.budget as BudgetTier)
    : '$$';
  const daySlot = VALID_DAYS.has(input.daySlot as DaySlot)
    ? (input.daySlot as DaySlot)
    : 'either';
  const interests = Array.isArray(input.interests)
    ? input.interests
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .map((item) => item.trim().slice(0, 40))
        .slice(0, 8)
    : [];
  const latitude =
    typeof input.latitude === 'number' && Number.isFinite(input.latitude)
      ? input.latitude
      : null;
  const longitude =
    typeof input.longitude === 'number' && Number.isFinite(input.longitude)
      ? input.longitude
      : null;

  return {
    neighborhood,
    groupSize,
    budget,
    daySlot,
    interests,
    latitude,
    longitude,
  };
}

interface IncomingHistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}

function sanitizeHistory(raw: unknown): IncomingHistoryTurn[] {
  if (!Array.isArray(raw)) return [];
  const turns: IncomingHistoryTurn[] = [];
  for (const item of raw.slice(-16)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    if (
      (obj.role === 'user' || obj.role === 'assistant') &&
      typeof obj.content === 'string' &&
      obj.content.trim().length > 0
    ) {
      turns.push({
        role: obj.role,
        content: obj.content.trim().slice(0, 4000),
      });
    }
  }
  return turns;
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/concierge/chat', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Add your key in Settings > Secrets to get live Google Maps recommendations.',
      });
      return;
    }

    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    if (!message || message.length > 2000) {
      res.status(400).json({
        error: 'Please enter a message between 1 and 2,000 characters.',
      });
      return;
    }

    const brief = sanitizeBrief(body.brief);
    const history = sanitizeHistory(body.history);
    const turnId = `turn-${Date.now()}`;

    const briefContext = buildConciergePromptContext(brief);
    const userPrompt = `${briefContext}\n\n${message}`;

    const inputSteps = [
      ...history.map((turn) =>
        turn.role === 'user'
          ? {
              type: 'user_input' as const,
              content: [{ type: 'text' as const, text: turn.content }],
            }
          : {
              type: 'model_output' as const,
              content: [{ type: 'text' as const, text: turn.content }],
            },
      ),
      {
        type: 'user_input' as const,
        content: [{ type: 'text' as const, text: userPrompt }],
      },
    ];

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: inputSteps,
        system_instruction: CONCIERGE_SYSTEM_INSTRUCTION,
        tools: [buildMapsGroundingTool(brief)],
        store: false,
      });

      const steps = Array.isArray(interaction.steps) ? interaction.steps : [];
      let outputText = typeof interaction.output_text === 'string' ? interaction.output_text.trim() : '';

      if (!outputText) {
        const collected: string[] = [];
        for (const step of steps) {
          if (step && step.type === 'model_output' && Array.isArray(step.content)) {
            for (const block of step.content) {
              if (block && block.type === 'text' && typeof block.text === 'string') {
                collected.push(block.text);
              }
            }
          }
        }
        outputText = collected.join('\n').trim();
      }

      if (!outputText) {
        res.status(502).json({
          error: 'The concierge did not return a recommendation. Please try phrasing your request again.',
        });
        return;
      }

      const places = extractGroundedPlaces(steps, outputText, turnId);

      res.json({
        text: outputText,
        places,
        model: 'gemini-helium',
      });
    } catch (err: unknown) {
      const messageText = err instanceof Error ? err.message : 'Unexpected server error';
      console.error('Concierge chat error:', err);

      const lower = messageText.toLowerCase();
      if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
        res.status(403).json({
          error:
            'Your Gemini API key could not be authorized. Please check it in Settings > Secrets.',
        });
        return;
      }
      if (lower.includes('resource_exhausted') || lower.includes('429')) {
        res.status(429).json({
          error:
            'Rate limit reached for the Gemini API right now. Please wait a moment and try again.',
        });
        return;
      }

      res.status(502).json({
        error: `Unable to reach the local concierge service: ${messageText}`,
      });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Daytripper server running on http://localhost:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
