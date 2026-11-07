import 'dotenv/config'; // first, so .env is loaded before the handlers read it
import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { handleAssistant, handleSendConfirmation } from './server/handlers.js';

// Local development / self-hosted server. On Vercel, the same handlers run as functions in api/.
const isProduction = process.env.NODE_ENV === 'production' || process.argv.includes('--prod');

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '100kb' }));

  app.post('/api/send-confirmation', (req, res) => handleSendConfirmation(req, res));
  app.post('/api/assistant', (req, res) => handleAssistant(req, res));

  // Vite middleware for development
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
