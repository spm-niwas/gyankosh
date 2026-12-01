import express from 'express';
import type { Request, Response } from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { proxyScholarRequest } from './lib/scholarProxy';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/scholar/:repo/*', async (req: Request, res: Response) => {
    const repo = String(req.params.repo || '');
    const restPath = String(req.params[0] || '');
    const qIndex = req.url.indexOf('?');
    const searchParams = new URLSearchParams(qIndex >= 0 ? req.url.slice(qIndex + 1) : '');
    const result = await proxyScholarRequest(repo, restPath, searchParams, 11000);
    res.status(result.status).json(result.body);
  });

  const httpServer = http.createServer(app);

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server: httpServer }
      },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`SPM NIWAS | Gyankosh server listening on http://localhost:${PORT}`);
  });
}

void startServer();
