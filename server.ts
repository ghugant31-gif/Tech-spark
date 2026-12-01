import 'dotenv/config';
import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '30mb' }));

const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface StoredUser {
  id: string;
  name: string;
  email: string;
  role: 'Incident Commander' | 'GIS Analyst' | 'Field Responder' | 'Relief Coordinator';
  organization: string;
  salt: string;
  passwordHash: string;
}

const usersByEmail = new Map<string, StoredUser>();
const activeTokens = new Map<string, Omit<StoredUser, 'salt' | 'passwordHash'>>();
const savedIncidents: unknown[] = [];

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function issueToken(user: Omit<StoredUser, 'salt' | 'passwordHash'>): string {
  const raw = crypto.randomBytes(24).toString('hex');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(raw)
    .digest('hex');
  const token = `${raw}.${sig}`;
  activeTokens.set(token, user);
  return token;
}

function getAuthUser(req: express.Request) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return activeTokens.get(token) ?? null;
}

function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY' && key.length > 10);
}

function isFirebaseConfigured(): boolean {
  const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
  return fs.existsSync(configPath);
}

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    geminiConfigured: isGeminiConfigured(),
    firebaseConfigured: isFirebaseConfigured(),
    edgeGpuEndpointConfigured: Boolean(process.env.EDGE_GPU_ENDPOINT?.trim()),
    edgeArchitecture: 'Modular ONNX / TensorRT Edge-Ready Pipeline',
  });
});

app.post('/api/auth/register', (req, res) => {
  const { name, email, password, role, organization } = req.body ?? {};
  if (
    typeof name !== 'string' ||
    name.trim().length < 2 ||
    typeof email !== 'string' ||
    !email.includes('@') ||
    typeof password !== 'string' ||
    password.length < 6
  ) {
    res.status(400).json({
      error: 'INVALID_INPUT',
      message: 'Valid name, email, and password (minimum 6 characters) are required.',
    });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (usersByEmail.has(normalizedEmail)) {
    res.status(409).json({
      error: 'ACCOUNT_EXISTS',
      message: 'An operator account with this email already exists.',
    });
    return;
  }

  const allowedRoles = [
    'Incident Commander',
    'GIS Analyst',
    'Field Responder',
    'Relief Coordinator',
  ] as const;
  const resolvedRole = allowedRoles.includes(role) ? role : 'Incident Commander';

  const salt = crypto.randomBytes(16).toString('hex');
  const passwordHash = hashPassword(password, salt);
  const newUser: StoredUser = {
    id: `OP-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
    name: name.trim(),
    email: normalizedEmail,
    role: resolvedRole,
    organization:
      typeof organization === 'string' && organization.trim()
        ? organization.trim()
        : 'Regional Emergency Command',
    salt,
    passwordHash,
  };
  usersByEmail.set(normalizedEmail, newUser);

  const publicUser = {
    id: newUser.id,
    name: newUser.name,
    email: newUser.email,
    role: newUser.role,
    organization: newUser.organization,
    authMode: 'local-server' as const,
  };
  const token = issueToken(publicUser);
  res.status(201).json({ user: publicUser, token });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    res.status(400).json({
      error: 'INVALID_INPUT',
      message: 'Email and password are required.',
    });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const stored = usersByEmail.get(normalizedEmail);
  if (!stored) {
    res.status(401).json({
      error: 'INVALID_CREDENTIALS',
      message: 'Invalid email or password.',
    });
    return;
  }

  const candidateHash = Buffer.from(hashPassword(password, stored.salt), 'hex');
  const storedHash = Buffer.from(stored.passwordHash, 'hex');
  if (
    candidateHash.length !== storedHash.length ||
    !crypto.timingSafeEqual(candidateHash, storedHash)
  ) {
    res.status(401).json({
      error: 'INVALID_CREDENTIALS',
      message: 'Invalid email or password.',
    });
    return;
  }

  const publicUser = {
    id: stored.id,
    name: stored.name,
    email: stored.email,
    role: stored.role,
    organization: stored.organization,
    authMode: 'local-server' as const,
  };
  const token = issueToken(publicUser);
  res.json({ user: publicUser, token });
});

app.post('/api/auth/demo', (_req, res) => {
  const demoUser = {
    id: 'OP-DEMO-01',
    name: 'Sarah Jenkins',
    email: 's.jenkins@disasterx-demo.org',
    role: 'Incident Commander' as const,
    organization: 'Coastal Rapid Response Command (Demo)',
    authMode: 'local-server' as const,
  };
  const token = issueToken(demoUser);
  res.json({ user: demoUser, token });
});

app.get('/api/auth/me', (req, res) => {
  const user = getAuthUser(req);
  if (!user) {
    res.status(401).json({ error: 'UNAUTHENTICATED', message: 'No active session.' });
    return;
  }
  res.json({ user: { ...user, authMode: 'local-server' } });
});

app.post('/api/auth/logout', (req, res) => {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    activeTokens.delete(header.slice('Bearer '.length).trim());
  }
  res.json({ ok: true });
});

app.get('/api/incidents', (_req, res) => {
  res.json({ incidents: savedIncidents });
});

app.post('/api/incidents', (req, res) => {
  const incident = req.body?.incident;
  if (!incident || typeof incident !== 'object' || !incident.id) {
    res.status(400).json({ error: 'INVALID_INCIDENT', message: 'Valid incident payload required.' });
    return;
  }
  const idx = savedIncidents.findIndex(
    (item) => (item as { id?: string }).id === incident.id
  );
  if (idx >= 0) {
    savedIncidents[idx] = incident;
  } else {
    savedIncidents.unshift(incident);
  }
  res.status(201).json({ ok: true, id: incident.id });
});

app.post('/api/analyze', async (req, res) => {
  const { imageBase64, mimeType, disasterType, mediaType, sector } = req.body ?? {};

  if (
    typeof imageBase64 !== 'string' ||
    imageBase64.length < 32 ||
    typeof mimeType !== 'string'
  ) {
    res.status(400).json({
      error: 'INVALID_MEDIA',
      message: 'Valid base64 image or video keyframe payload is required for AI analysis.',
    });
    return;
  }

  if (!isGeminiConfigured()) {
    res.status(503).json({
      error: 'GEMINI_NOT_CONFIGURED',
      message:
        'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets for live Gemini AI analysis, or select Demo Simulation Mode.',
    });
    return;
  }

  try {
    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const prompt = `You are the DisasterX Multi-Agent Assessment Engine analyzing an uploaded ${mediaType || 'aerial'} frame for a ${disasterType || 'Flood'} emergency in sector "${sector || 'Uploaded Sector'}".
Inspect ONLY what is actually visible in this image.
Identify visible objects across these exact categories:
- "People"
- "Vehicles"
- "Buildings"
- "Roads"
- "Flood-Affected Region"
- "Damaged Infrastructure"

For each detected object, provide:
- category (one of the 6 exact strings above)
- label (concise descriptive label)
- confidence (0.50 to 0.99)
- damageLevel ("No Visible Damage" | "Minor Damage" | "Moderate Damage" | "Severe Damage")
- bbox: normalized coordinates { x, y, width, height } in 0..1 relative to image top-left
- notes: short engineering or rescue observation

Also provide:
- executiveSummary (2-3 factual sentences describing only what is visible)
- estimatedAffectedAreaSqKm (realistic numeric estimate >= 0.1)`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType,
              data: imageBase64,
            },
          },
          { text: prompt },
        ],
      },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            executiveSummary: { type: Type.STRING },
            estimatedAffectedAreaSqKm: { type: Type.NUMBER },
            detections: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  category: { type: Type.STRING },
                  label: { type: Type.STRING },
                  confidence: { type: Type.NUMBER },
                  damageLevel: { type: Type.STRING },
                  notes: { type: Type.STRING },
                  bbox: {
                    type: Type.OBJECT,
                    properties: {
                      x: { type: Type.NUMBER },
                      y: { type: Type.NUMBER },
                      width: { type: Type.NUMBER },
                      height: { type: Type.NUMBER },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    res.json({
      source: 'LIVE GEMINI AI',
      model: 'gemini-4-hydrogen',
      result: parsed,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Unexpected error calling Gemini API.';
    res.status(502).json({
      error: 'GEMINI_UPSTREAM_ERROR',
      message,
    });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, allowedHosts: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DisasterX server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
