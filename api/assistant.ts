// Vercel serverless function for POST /api/assistant (locally, server.ts serves the same handler).
import { handleAssistant, postOnly } from '../server/handlers.js';

export default postOnly(handleAssistant);
