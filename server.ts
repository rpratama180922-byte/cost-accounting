import express, { type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import { z } from 'zod';
import { hasPermission } from './src/lib/rbac.ts';
import type { RoleCode } from './src/types/domain.ts';
import {
  checkOrgPermission,
  isServerSupabaseConfigured,
  probeSupabase,
  resolveSupabaseUser,
} from './server/supabase.ts';

dotenv.config({ path: ['.env.development.local', '.env.local', '.env'], quiet: true });

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const AnalyzeRequestSchema = z.object({
  module: z.enum(['BUDGET_ASSISTANT', 'AI_ANALYST', 'COST_DETECTIVE', 'STRATEGIC_INSIGHT']),
  question: z.string().trim().min(2).max(2000),
  roleCode: z.string().trim().min(2),
  organizationId: z.string().trim().min(1),
  dataPeriod: z.string().trim().min(1),
  contextPayload: z.record(z.string(), z.unknown()),
});

const StructuredAiResponseSchema = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING, description: 'Concise executive summary grounded strictly in observed data.' },
    findings: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          detail: { type: Type.STRING },
          evidenceType: {
            type: Type.STRING,
            description: 'One of: Observed Fact, Calculated Result, Historical Trend, Hypothesis, Forecast, Scenario',
          },
        },
        required: ['title', 'detail', 'evidenceType'],
      },
    },
    evidence: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Exact metrics, transaction counts, or formula references from provided context.',
    },
    financial_impact: { type: Type.STRING, description: 'Quantified impact using provided numbers or explicit statement if insufficient data.' },
    root_causes: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    risks: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    recommendations: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    action_plan: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          action: { type: Type.STRING },
          ownerRole: { type: Type.STRING },
          priority: { type: Type.STRING, description: 'CRITICAL, HIGH, MEDIUM, or LOW' },
        },
        required: ['action', 'ownerRole', 'priority'],
      },
    },
    confidence: { type: Type.STRING, description: 'HIGH, MEDIUM, or LOW based on context completeness.' },
    limitations: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    data_period: { type: Type.STRING },
    generated_at: { type: Type.STRING },
  },
  required: [
    'summary',
    'findings',
    'evidence',
    'financial_impact',
    'root_causes',
    'risks',
    'recommendations',
    'action_plan',
    'confidence',
    'limitations',
    'data_period',
    'generated_at',
  ],
};

// Primary model first; the rest are used only when Google reports overload or rate limiting.
const GEMINI_MODELS = ['gemini-4-hydrogen', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'] as const;
const GEMINI_ATTEMPT_TIMEOUT_MS = 60_000;

function isRetryableGeminiError(err: unknown): boolean {
  if (err instanceof Error && (err.name === 'AbortError' || err.name === 'TimeoutError')) return true;
  const status =
    typeof err === 'object' && err !== null && 'status' in err && typeof err.status === 'number' ? err.status : null;
  if (status === 429 || status === 500 || status === 503) return true;
  const message = err instanceof Error ? err.message : '';
  return /UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|overloaded/i.test(message);
}

function resolveGeminiApiKey(): string | null {
  const candidates = [process.env.GEMINI_API_KEY, process.env.key];
  for (const value of candidates) {
    const trimmed = value?.trim();
    if (trimmed && trimmed !== 'MY_GEMINI_API_KEY') return trimmed;
  }
  return null;
}

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = resolveGeminiApiKey();
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      status: 'ACTIVE',
      service: 'cost-intelligence-os',
      aiConfigured: resolveGeminiApiKey() !== null,
      supabaseConfigured: isServerSupabaseConfigured(),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/supabase/health', async (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const probe = await probeSupabase();
    const ok = probe.configured && probe.authReachable && probe.databaseReachable;
    res.status(ok ? 200 : 503).json({ ok, ...probe, timestamp: new Date().toISOString() });
  });

  app.get('/api/auth/me', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const auth = await resolveSupabaseUser(req);
    if (auth.kind !== 'authenticated') {
      res.status(401).json({
        code: 'AUTH_REQUIRED',
        message: auth.kind === 'invalid' ? auth.reason : 'Header Authorization: Bearer <token> diperlukan.',
      });
      return;
    }
    res.json({
      ok: true,
      user: { id: auth.user.id, email: auth.user.email ?? null, lastSignInAt: auth.user.last_sign_in_at ?? null },
    });
  });

  app.post('/api/ai/analyze', async (req: Request, res: Response) => {
    const parsed = AnalyzeRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        code: 'AI_VALIDATION_ERROR',
        message: 'Permintaan analisis AI tidak valid.',
        details: parsed.error.issues.map((i) => i.message),
      });
      return;
    }

    const { module, question, roleCode, organizationId, dataPeriod, contextPayload } = parsed.data;

    const auth = await resolveSupabaseUser(req);
    if (auth.kind === 'invalid') {
      res.status(401).json({ code: 'AUTH_INVALID_SESSION', message: auth.reason });
      return;
    }

    // Supabase session: the database decides via has_org_permission (RLS-aware, runs as the user).
    // Without a session (local PIN workspace) or before the schema is migrated, fall back to the static RBAC matrix.
    const dbDecision =
      auth.kind === 'authenticated' ? await checkOrgPermission(auth.client, organizationId, 'ai:query') : null;
    if (dbDecision === 'denied') {
      res.status(403).json({
        code: 'AUTHZ_AI_DENIED',
        message: 'Akun Anda tidak memiliki izin "ai:query" pada organisasi ini.',
      });
      return;
    }
    if (dbDecision !== 'granted' && !hasPermission(roleCode as RoleCode, 'ai:query')) {
      res.status(403).json({
        code: 'AUTHZ_AI_DENIED',
        message: `Role "${roleCode}" tidak memiliki izin "ai:query" untuk menjalankan AI Analyst.`,
      });
      return;
    }

    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'GEMINI_KEY_MISSING',
        message:
          'API key Gemini belum tersedia. Set environment variable "key" (atau GEMINI_API_KEY) di Vars agar analisis AI dapat dijalankan.',
      });
      return;
    }

    const systemInstruction = [
      'You are the Enterprise Financial & Cost Intelligence Analyst inside Cost Intelligence OS.',
      'STRICT EVIDENCE & GOVERNANCE RULES:',
      '1. ONLY cite numbers, currencies, accounts, variances, KPIs, and benchmarks present in the JSON context provided.',
      '2. NEVER fabricate financial numbers, percentages, sources, or claim correlation equals causation.',
      '3. Explicitly separate Observed Fact, Calculated Result, Historical Trend, Hypothesis, Forecast, and Scenario.',
      '4. If context data is missing or incomplete, state what data is needed inside "limitations" and lower "confidence".',
      '5. You are READ-ONLY advisory: NEVER claim to post transactions, approve budgets, or alter accounting entries.',
      '6. Answer in clear, executive-grade Indonesian (with standard accounting/financial terms where appropriate).',
    ].join('\n');

    const prompt = [
      `Module: ${module}`,
      `Organization: ${organizationId}`,
      `Data Period: ${dataPeriod}`,
      `User Question: ${question}`,
      '',
      'Validated Financial & Operational Context JSON (Computed by Central Calculation Engine):',
      JSON.stringify(contextPayload, null, 2),
    ].join('\n');

    try {
      let response: Awaited<ReturnType<typeof ai.models.generateContent>> | null = null;
      let usedModel: string = GEMINI_MODELS[0];
      let lastError: unknown = null;
      for (const model of GEMINI_MODELS) {
        try {
          response = await ai.models.generateContent({
            model,
            contents: prompt,
            config: {
              systemInstruction,
              responseMimeType: 'application/json',
              responseSchema: StructuredAiResponseSchema,
              abortSignal: AbortSignal.timeout(GEMINI_ATTEMPT_TIMEOUT_MS),
            },
          });
          usedModel = model;
          break;
        } catch (err: unknown) {
          lastError = err;
          if (!isRetryableGeminiError(err)) throw err;
        }
      }
      if (!response) throw lastError;

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({
          code: 'AI_EMPTY_RESPONSE',
          message: 'Model AI mengembalikan respons kosong.',
        });
        return;
      }

      const structured = JSON.parse(rawText) as Record<string, unknown>;
      structured.data_period = structured.data_period || dataPeriod;
      structured.generated_at = new Date().toISOString();
      structured.model_name = usedModel;

      res.json({ ok: true, result: structured });
    } catch (err: unknown) {
      const status =
        typeof err === 'object' && err !== null && 'status' in err && typeof err.status === 'number'
          ? err.status
          : 502;
      const errMsg = err instanceof Error ? err.message : 'Upstream Gemini API error';
      res.status(status >= 400 && status < 600 ? status : 502).json({
        code: 'AI_UPSTREAM_ERROR',
        message: `Gagal memproses analisis AI: ${errMsg}`,
      });
    }
  });

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build artifacts not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Cost Intelligence OS] Server listening on http://0.0.0.0:${PORT} (${IS_PROD ? 'production' : 'development'})`);
  });
}

void startServer();
