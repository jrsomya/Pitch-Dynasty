import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createApiRouter } from './server/routes.ts';
import { PlatformStore } from './server/store.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

export function createAppServer(customDbPath?: string) {
  const app = express();
  app.use(express.json({ limit: '10mb' }));
  app.get('/healthz', (_req, res) => {
    res.status(200).json({ ok: true });
  });
  const store = new PlatformStore(customDbPath);
  app.use('/api', createApiRouter(store));
  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });
  return { app, store };
}

async function startServer() {
  const { app } = createAppServer();
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server: httpServer },
        ws: hmrDisabled ? false : { server: httpServer },
      },
      appType: 'spa',
    });

    // Prevent Vite 8's /@vite/client from throwing WebSocket or SendBeforeConnectError when HMR is disabled or proxied
    app.get('/@vite/client', async (req, res, next) => {
      try {
        const result = await vite.transformRequest(req.originalUrl);
        if (!result?.code) return next();
        let code = result.code
          .replace(
            'else throw new SendBeforeConnectError("send was called before connect");',
            'else return;'
          )
          .replace(
            'else throw new SendBeforeConnectError("invoke was called before connect");',
            'else return;'
          );
        if (hmrDisabled) {
          code = code.replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR disabled */'
          );
        } else {
          code = code.replace(
            'transport.connect(createHMRHandler(handleMessage));',
            'Promise.resolve(transport.connect(createHMRHandler(handleMessage))).catch(() => {});'
          );
        }
        res.status(200).setHeader('Content-Type', 'application/javascript').send(code);
      } catch {
        next();
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Pitch Dynasty server running on http://0.0.0.0:${PORT}`);
  });
}

function resolveRealPath(p: string): string {
  try {
    return fs.realpathSync(p);
  } catch {
    return path.resolve(p);
  }
}

const isDirectRun =
  Boolean(process.argv[1]) &&
  resolveRealPath(process.argv[1]) === resolveRealPath(__filename);

if (isDirectRun) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
