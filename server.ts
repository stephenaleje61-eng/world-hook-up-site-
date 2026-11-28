import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import ImageKit from 'imagekit';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ADMIN_EMAIL = 'sirrodstephen@gmail.com';
const IMAGEKIT_PUBLIC_KEY = process.env.IMAGEKIT_PUBLIC_KEY || 'public_uJXTbESL3WPdoCxVHQTlCLP1hf8=';
const IMAGEKIT_URL_ENDPOINT = process.env.IMAGEKIT_URL_ENDPOINT || 'https://ik.imagekit.io/gssee4822';

interface FirebaseConfigFile {
  projectId?: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseConfig(): FirebaseConfigFile {
  const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (!fs.existsSync(configPath)) {
    return {};
  }
  try {
    return JSON.parse(fs.readFileSync(configPath, 'utf8')) as FirebaseConfigFile;
  } catch {
    return {};
  }
}

const fbConfig = loadFirebaseConfig();
const adminApp =
  fbConfig.projectId && fbConfig.projectId !== 'remixed-project-id'
    ? getApps().length
      ? getApp()
      : initializeApp({ projectId: fbConfig.projectId })
    : null;

const adminAuth = adminApp ? getAuth(adminApp) : null;

interface RateBucket {
  count: number;
  resetAt: number;
}

const rateLimits = new Map<string, RateBucket>();

function createRateLimiter(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const forwarded = req.headers['x-forwarded-for'];
    const ip =
      typeof forwarded === 'string'
        ? forwarded.split(',')[0].trim()
        : req.socket.remoteAddress || 'unknown';
    const key = `${req.path}:${ip}`;
    const now = Date.now();
    const bucket = rateLimits.get(key);

    if (!bucket || now > bucket.resetAt) {
      rateLimits.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    if (bucket.count >= maxRequests) {
      res.status(429).json({
        error: 'Too many requests. Please wait a moment and try again.',
      });
      return;
    }

    bucket.count += 1;
    next();
  };
}

interface AuthenticatedRequest extends Request {
  decodedToken?: DecodedIdToken;
}

async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!adminAuth) {
    res.status(503).json({ error: 'Firebase authentication is not initialized on the server.' });
    return;
  }
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    res.status(401).json({ error: 'Invalid authentication token.' });
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    req.decodedToken = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication session.' });
  }
}

function requireAuthorizedAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const token = req.decodedToken;
  if (
    !token ||
    token.email?.toLowerCase() !== ADMIN_EMAIL ||
    token.email_verified !== true
  ) {
    res.status(403).json({
      error: 'Administrator authorization required.',
    });
    return;
  }
  next();
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      imagekitConfigured: Boolean(process.env.IMAGEKIT_PRIVATE_KEY && process.env.IMAGEKIT_PRIVATE_KEY.trim()),
      firebaseConfigured: Boolean(adminApp),
    });
  });

  app.get(
    '/api/imagekit/auth',
    createRateLimiter(30, 60_000),
    requireFirebaseAuth,
    requireAuthorizedAdmin,
    (_req: AuthenticatedRequest, res: Response) => {
      const privateKey = process.env.IMAGEKIT_PRIVATE_KEY?.trim();
      if (!privateKey) {
        res.status(503).json({
          code: 'IMAGEKIT_NOT_CONFIGURED',
          error:
            'ImageKit private key is not configured on the server. Add IMAGEKIT_PRIVATE_KEY in AI Studio Secrets or .env to enable signed image uploads.',
        });
        return;
      }

      try {
        const imagekit = new ImageKit({
          publicKey: IMAGEKIT_PUBLIC_KEY,
          privateKey,
          urlEndpoint: IMAGEKIT_URL_ENDPOINT,
        });
        const authParams = imagekit.getAuthenticationParameters();
        res.setHeader('Cache-Control', 'no-store');
        res.json({
          ...authParams,
          publicKey: IMAGEKIT_PUBLIC_KEY,
          urlEndpoint: IMAGEKIT_URL_ENDPOINT,
        });
      } catch {
        res.status(500).json({ error: 'Failed to generate ImageKit upload signature.' });
      }
    }
  );

  app.get(
    '/api/imagekit/visitor-auth',
    createRateLimiter(12, 60_000),
    (req: Request, res: Response) => {
      const visitorKey = req.headers['x-visitor-key'];
      if (typeof visitorKey !== 'string' || !/^[a-f0-9]{32}$/.test(visitorKey)) {
        res.status(401).json({ error: 'Valid visitor session key required.' });
        return;
      }

      const privateKey = process.env.IMAGEKIT_PRIVATE_KEY?.trim();
      if (!privateKey) {
        res.status(503).json({
          code: 'IMAGEKIT_NOT_CONFIGURED',
          error:
            'ImageKit private key is not configured on the server. Add IMAGEKIT_PRIVATE_KEY in AI Studio Secrets or .env to enable signed image uploads.',
        });
        return;
      }

      try {
        const imagekit = new ImageKit({
          publicKey: IMAGEKIT_PUBLIC_KEY,
          privateKey,
          urlEndpoint: IMAGEKIT_URL_ENDPOINT,
        });
        const authParams = imagekit.getAuthenticationParameters();
        res.setHeader('Cache-Control', 'no-store');
        res.json({
          ...authParams,
          publicKey: IMAGEKIT_PUBLIC_KEY,
          urlEndpoint: IMAGEKIT_URL_ENDPOINT,
        });
      } catch {
        res.status(500).json({ error: 'Failed to generate ImageKit upload signature.' });
      }
    }
  );

  app.get(
    '/api/admin/verify',
    createRateLimiter(60, 60_000),
    requireFirebaseAuth,
    requireAuthorizedAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      res.json({
        authorized: true,
        uid: req.decodedToken?.uid,
        customClaimAdmin: req.decodedToken?.admin === true,
      });
    }
  );

  app.post(
    '/api/admin/claim',
    createRateLimiter(10, 60_000),
    requireFirebaseAuth,
    requireAuthorizedAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!adminAuth || !req.decodedToken?.uid) {
        res.status(503).json({ error: 'Auth service unavailable.' });
        return;
      }
      try {
        await adminAuth.setCustomUserClaims(req.decodedToken.uid, {
          admin: true,
          role: 'admin',
        });
        res.json({
          authorized: true,
          customClaimsSet: true,
        });
      } catch {
        res.json({
          authorized: true,
          customClaimsSet: false,
          verifiedViaTokenAndRules: true,
        });
      }
    }
  );

  if (process.env.NODE_ENV !== 'production') {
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
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`WORLD HOOK-UP & FUN CHAT server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
