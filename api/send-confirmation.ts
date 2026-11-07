// Vercel serverless function for POST /api/send-confirmation (locally, server.ts serves the same handler).
import { handleSendConfirmation, postOnly } from '../server/handlers.js';

export default postOnly(handleSendConfirmation);
