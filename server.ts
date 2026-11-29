import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

if (process.platform === 'win32' && !process.env.NODE_TLS_REJECT_UNAUTHORIZED) {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

interface AnalyzeRequestBody {
  imageBase64?: string;
  mimeType?: string;
}

interface RawModelPrediction {
  isProduce: boolean;
  foodName: string;
  produceType: 'fruit' | 'vegetable' | 'other';
  category: 'Fresh' | 'Moderately Fresh' | 'Spoiled';
  confidence: number;
  freshnessScore: number;
  estimatedShelfLife: string;
  visualIndicators: string[];
  recommendation: string;
  storageTip: string;
  classProbabilities: {
    fresh: number;
    moderatelyFresh: number;
    spoiled: number;
  };
  visualEstimateNotice: string;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GEMINI_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the environment.');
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

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const status = (err as { status?: number })?.status;
      const isTransient = status === 429 || status === 503 || status === 500;
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      const delayMs = 600 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

function normalizePrediction(raw: RawModelPrediction): RawModelPrediction {
  const validCategories = ['Fresh', 'Moderately Fresh', 'Spoiled'] as const;
  const category = validCategories.includes(raw.category)
    ? raw.category
    : 'Moderately Fresh';

  const fresh = Math.max(0, Number(raw.classProbabilities?.fresh ?? 0));
  const moderate = Math.max(0, Number(raw.classProbabilities?.moderatelyFresh ?? 0));
  const spoiled = Math.max(0, Number(raw.classProbabilities?.spoiled ?? 0));
  const sum = fresh + moderate + spoiled;

  const classProbabilities =
    sum > 0
      ? {
          fresh: Number(((fresh / sum) * 100).toFixed(1)),
          moderatelyFresh: Number(((moderate / sum) * 100).toFixed(1)),
          spoiled: Number(((spoiled / sum) * 100).toFixed(1)),
        }
      : {
          fresh: category === 'Fresh' ? 88 : 6,
          moderatelyFresh: category === 'Moderately Fresh' ? 84 : 8,
          spoiled: category === 'Spoiled' ? 88 : 6,
        };

  // Correct rounding remainder so probabilities sum cleanly to 100.0
  const totalRounded =
    classProbabilities.fresh +
    classProbabilities.moderatelyFresh +
    classProbabilities.spoiled;
  const diff = Number((100 - totalRounded).toFixed(1));
  if (diff !== 0) {
    if (category === 'Fresh') {
      classProbabilities.fresh = Number((classProbabilities.fresh + diff).toFixed(1));
    } else if (category === 'Moderately Fresh') {
      classProbabilities.moderatelyFresh = Number(
        (classProbabilities.moderatelyFresh + diff).toFixed(1),
      );
    } else {
      classProbabilities.spoiled = Number((classProbabilities.spoiled + diff).toFixed(1));
    }
  }

  const confidence = Math.min(99.9, Math.max(1, Number(raw.confidence || 75)));
  const freshnessScore = Math.min(100, Math.max(0, Math.round(raw.freshnessScore ?? 50)));

  return {
    isProduce: Boolean(raw.isProduce),
    foodName: (raw.foodName || 'Unidentified Item').trim(),
    produceType:
      raw.produceType === 'fruit' || raw.produceType === 'vegetable'
        ? raw.produceType
        : 'other',
    category,
    confidence: Number(confidence.toFixed(1)),
    freshnessScore,
    estimatedShelfLife: (raw.estimatedShelfLife || 'Inspect manually before use').trim(),
    visualIndicators: Array.isArray(raw.visualIndicators)
      ? raw.visualIndicators.slice(0, 5).map((item) => String(item).trim()).filter(Boolean)
      : [],
    recommendation: (
      raw.recommendation ||
      'Inspect texture and aroma before consuming.'
    ).trim(),
    storageTip: (
      raw.storageTip ||
      'Store in a cool, dry, well-ventilated space appropriate for the produce.'
    ).trim(),
    classProbabilities,
    visualEstimateNotice:
      raw.visualEstimateNotice?.trim() ||
      'This classification is a visual AI estimate based solely on surface appearance and is not a microbiological or food-safety guarantee.',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  // Enable CORS for cross-origin local requests (e.g. from Vite dev port)
  app.use((req: Request, res: Response, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') {
      res.sendStatus(200);
      return;
    }
    next();
  });

  // Serve static assets from public/ (favicons, etc.)
  const publicDir = path.resolve(__dirname, 'public');
  if (fs.existsSync(publicDir)) {
    app.use(express.static(publicDir));
  }

  // Favicon handler to avoid 404
  app.get('/favicon.ico', (_req: Request, res: Response) => {
    const icoPath = path.resolve(__dirname, 'public', 'favicon.ico');
    if (fs.existsSync(icoPath)) {
      res.sendFile(icoPath);
    } else {
      res.status(204).end();
    }
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  app.post('/api/analyze', async (req: Request, res: Response) => {
    try {
      const body = req.body as AnalyzeRequestBody;
      if (!body || typeof body.imageBase64 !== 'string' || !body.imageBase64.trim()) {
        res.status(400).json({ error: 'Please provide an image to analyze.' });
        return;
      }

      const cleanBase64 = body.imageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
      if (cleanBase64.length > 14_000_000) {
        res.status(413).json({
          error: 'Image payload is too large. Please upload an image under 10 MB.',
        });
        return;
      }

      const rawMime = (body.mimeType || 'image/jpeg').toLowerCase();
      const mimeType = ALLOWED_MIME_TYPES.has(rawMime)
        ? rawMime === 'image/jpg'
          ? 'image/jpeg'
          : rawMime
        : 'image/jpeg';

      const ai = getGeminiClient();

      const systemInstruction = [
        'You are a produce quality and post-harvest visual inspection analyst.',
        'Analyze the provided image carefully for fruits or vegetables.',
        'First determine if the primary subject is a fruit or vegetable (isProduce: true/false).',
        'Classify freshness strictly into one of three categories: "Fresh", "Moderately Fresh", or "Spoiled".',
        '- Fresh: vibrant natural color, firm turgid skin, intact stems/leaves, no visible bruising, soft rot, or mold.',
        '- Moderately Fresh: minor ripening spots, slight surface dullness, sugar freckles (e.g. ripe banana), or early wilting; safe-looking visually for prompt consumption or cooking.',
        '- Spoiled: dark sunken rot lesions, visible mold/mycelium, severe shriveling, oozing, or advanced decay.',
        'Provide realistic calibrated classProbabilities across fresh, moderatelyFresh, and spoiled summing to 100.',
        'Confidence (0-100) should reflect how clear the visual evidence is (lighting, focus, occlusion, borderline ripeness).',
        'Provide 3-4 concise, specific visualIndicators referencing concrete features visible in the image.',
        'Provide a practical recommendation and a storageTip.',
        'Always include a clear visualEstimateNotice stating this is a visual estimate only, not a food-safety guarantee.',
      ].join(' ');

      const candidateModels = [
        'gemini-3.5-flash-lite',
        'gemini-3.8-flash',
        'gemini-4-hydrogen',
        'gemini-3.5-flash',
        'gemini-4-argon',
      ];
      let rawText: string | undefined;
      let lastModelError: unknown;

      for (const model of candidateModels) {
        try {
          const response = await withRetry(() =>
            ai.models.generateContent({
              model,
              contents: {
                parts: [
                  {
                    inlineData: {
                      mimeType,
                      data: cleanBase64,
                    },
                  },
                  {
                    text: 'Inspect this image and return the produce identification, freshness classification, confidence, class probabilities, visual indicators, shelf-life estimate, and actionable recommendation.',
                  },
                ],
              },
              config: {
                systemInstruction,
                thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
                responseMimeType: 'application/json',
                responseSchema: {
                  type: Type.OBJECT,
                  properties: {
                    isProduce: {
                      type: Type.BOOLEAN,
                      description: 'True if the image clearly depicts one or more fruits or vegetables.',
                    },
                    foodName: {
                      type: Type.STRING,
                      description: 'Specific detected fruit or vegetable name (e.g., Crimson Strawberries, Cavendish Banana, Hass Avocado).',
                    },
                    produceType: {
                      type: Type.STRING,
                      description: 'Must be one of: fruit, vegetable, other',
                    },
                    category: {
                      type: Type.STRING,
                      description: 'Freshness category: Fresh, Moderately Fresh, or Spoiled',
                    },
                    confidence: {
                      type: Type.NUMBER,
                      description: 'Prediction confidence percentage from 0 to 100.',
                    },
                    freshnessScore: {
                      type: Type.NUMBER,
                      description: 'Visual freshness score from 0 (completely spoiled) to 100 (peak fresh).',
                    },
                    estimatedShelfLife: {
                      type: Type.STRING,
                      description: 'Estimated visual remaining shelf life window, e.g., "4–6 days refrigerated" or "0 days (discard)".',
                    },
                    visualIndicators: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                      description: '3 to 4 concrete visual observations seen in the photo.',
                    },
                    recommendation: {
                      type: Type.STRING,
                      description: 'Clear actionable consumption or disposal guidance.',
                    },
                    storageTip: {
                      type: Type.STRING,
                      description: 'Practical storage guidance (temperature, airflow, separation).',
                    },
                    classProbabilities: {
                      type: Type.OBJECT,
                      properties: {
                        fresh: { type: Type.NUMBER },
                        moderatelyFresh: { type: Type.NUMBER },
                        spoiled: { type: Type.NUMBER },
                      },
                      required: ['fresh', 'moderatelyFresh', 'spoiled'],
                    },
                    visualEstimateNotice: {
                      type: Type.STRING,
                      description: 'Concise reminder that visual inspection is an estimate, not a food-safety guarantee.',
                    },
                  },
                  required: [
                    'isProduce',
                    'foodName',
                    'produceType',
                    'category',
                    'confidence',
                    'freshnessScore',
                    'estimatedShelfLife',
                    'visualIndicators',
                    'recommendation',
                    'storageTip',
                    'classProbabilities',
                    'visualEstimateNotice',
                  ],
                },
              },
            }),
          );

          rawText = response.text?.trim();
          if (rawText) {
            break;
          }
        } catch (err) {
          lastModelError = err;
          console.warn(`Model ${model} failed, trying next candidate...`, (err as Error)?.message || err);
        }
      }

      if (!rawText) {
        if (lastModelError) throw lastModelError;
        res.status(502).json({ error: 'Model returned an empty inspection response.' });
        return;
      }

      const parsed = JSON.parse(rawText) as RawModelPrediction;
      const normalized = normalizePrediction(parsed);
      res.json(normalized);
    } catch (error: unknown) {
      console.error('Analysis error:', error);
      const errObj = error as { status?: number; message?: string };
      const status = errObj?.status;
      const msg = errObj?.message || 'Failed to analyze image.';

      if (msg.includes('GEMINI_API_KEY is not configured')) {
        res.status(503).json({
          error:
            'AI service key is missing. Configure GEMINI_API_KEY in Settings > Secrets to run live produce detection.',
        });
        return;
      }

      if (status === 400 || status === 403) {
        res.status(status).json({
          error:
            'API authentication failed. Please verify GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      if (status === 429) {
        res.status(429).json({
          error: 'Rate limit reached on the AI inspection service. Please wait a moment and try again.',
        });
        return;
      }

      res.status(500).json({
        error: 'Unable to complete freshness analysis right now. Please try another image or retry.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Verdant Lens server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
