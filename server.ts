import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { Resend } from 'resend';
import dotenv from 'dotenv';

dotenv.config();

let resend: Resend | null = null;

function getResend() {
  if (!resend) {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      console.warn('RESEND_API_KEY is not set. Email sending will be disabled.');
      return null;
    }
    resend = new Resend(apiKey);
  }
  return resend;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Route: Send Confirmation Email
  app.post('/api/send-confirmation', async (req, res) => {
    const { email, name, origin, destination, date } = req.body;

    const resendClient = getResend();
    if (!resendClient) {
      return res.status(503).json({ error: 'Email service not configured' });
    }

    try {
      const { data, error } = await resendClient.emails.send({
        from: 'TransBook <onboarding@resend.dev>', // You can update this once you verify your domain
        to: [email],
        subject: 'Booking Confirmation - TransBook',
        html: `
          <div style="font-family: sans-serif; padding: 20px; color: #333;">
            <h2 style="color: #2563eb;">Booking Confirmed!</h2>
            <p>Hello <strong>${name}</strong>,</p>
            <p>Your trip has been successfully booked. Here are your details:</p>
            <div style="background: #f3f4f6; padding: 15px; border-radius: 8px; margin: 20px 0;">
              <p style="margin: 5px 0;"><strong>Route:</strong> ${origin} &rarr; ${destination}</p>
              <p style="margin: 5px 0;"><strong>Date:</strong> ${date}</p>
            </div>
            <p>Thank you for choosing TransBook!</p>
            <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;">
            <p style="font-size: 12px; color: #999;">This is an automated message from your Final Year CS Project.</p>
          </div>
        `,
      });

      if (error) {
        return res.status(400).json({ error });
      }

      res.status(200).json({ success: true, data });
    } catch (err) {
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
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
