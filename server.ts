import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { spawn, type ChildProcess } from 'child_process';
import { createServer as createViteServer } from 'vite';

const PORT = Number(process.env.PORT || 3000);
const FASTAPI_HOST = '127.0.0.1';
const FASTAPI_PORT = Number(process.env.FASTAPI_PORT || 8001);
const IS_PROD = process.env.NODE_ENV === 'production';

let pythonProcess: ChildProcess | null = null;

function checkBackendAlive(): Promise<boolean> {
  return new Promise((resolve) => {
    const req = http.get(
      { host: FASTAPI_HOST, port: FASTAPI_PORT, path: '/api/health', timeout: 800 },
      (res) => {
        res.resume();
        resolve(res.statusCode === 200);
      }
    );
    req.on('error', () => resolve(false));
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function ensureFastApiRunning(): Promise<void> {
  if (await checkBackendAlive()) {
    return;
  }

  const venvPython = path.resolve(process.cwd(), 'backend', '.venv', 'bin', 'python');
  const pythonExec = fs.existsSync(venvPython) ? venvPython : 'python3';

  pythonProcess = spawn(
    pythonExec,
    ['-m', 'uvicorn', 'backend.main:app', '--host', FASTAPI_HOST, '--port', String(FASTAPI_PORT)],
    {
      cwd: process.cwd(),
      stdio: 'inherit',
    }
  );

  pythonProcess.on('exit', (code) => {
    if (code !== null && code !== 0) {
      console.error(`[fastapi] exited with code ${code}`);
    }
    pythonProcess = null;
  });

  // Wait briefly for Uvicorn to start accepting connections
  for (let i = 0; i < 20; i++) {
    if (await checkBackendAlive()) {
      return;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
}

function proxyToFastApi(req: express.Request, res: express.Response): void {
  const options: http.RequestOptions = {
    hostname: FASTAPI_HOST,
    port: FASTAPI_PORT,
    path: req.originalUrl,
    method: req.method,
    headers: {
      ...req.headers,
      host: `${FASTAPI_HOST}:${FASTAPI_PORT}`,
    },
  };

  const proxyReq = http.request(options, (proxyRes) => {
    res.status(proxyRes.statusCode || 502);
    for (const [key, value] of Object.entries(proxyRes.headers)) {
      if (value !== undefined) {
        res.setHeader(key, value);
      }
    }
    proxyRes.pipe(res);
  });

  proxyReq.on('error', (err) => {
    if (!res.headersSent) {
      res.status(503).json({
        status: 'offline',
        detail: 'FastAPI backend is unavailable or starting up.',
        error: err.message,
      });
    }
  });

  req.pipe(proxyReq);
}

async function startServer(): Promise<void> {
  await ensureFastApiRunning();

  const app = express();

  app.use('/api', (req, res) => {
    proxyToFastApi(req, res);
  });

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Godavari Traffic Twin server listening on http://0.0.0.0:${PORT}`);
  });

  const shutdown = () => {
    if (pythonProcess) {
      pythonProcess.kill('SIGTERM');
    }
    server.close(() => process.exit(0));
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
