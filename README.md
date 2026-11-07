# Transport Booking System (TransBook)

A professional React + Firebase transport booking system built for a final year Computer Science project.

## Features
- **User Authentication**: Secure login and registration using Firebase Auth.
- **Booking Management**: Create, view, and track trip bookings in real-time.
- **Admin Dashboard**: Specialized view for administrators to manage all system bookings.
- **Responsive UI**: Clean, modern design built with Tailwind CSS, fully responsive for mobile and desktop.
- **Real-time Updates**: Instant synchronization of data using Firestore listeners.
- **AI Travel Assistant**: A Gemini-powered chat helper (bottom-right sparkle button) that answers questions about the app, recommends real trips from the live schedule, and navigates the user to the right page: pre-filling a search, opening a trip's seat map, or showing their bookings.
- **Safe seat booking**: Seats are reserved inside Firestore transactions, so two users can never book the same seat, and cancelling a booking returns the seat.

## Security model
- `firestore.rules` decides who is admin (whitelisted emails only), stops users from changing their own role, lets users cancel only their own bookings, and stops anyone from adding or removing seats on a trip.
- The Express server verifies the Firebase ID token before sending email (always to the signed-in user's own address), escapes email HTML, and rate-limits the email and assistant endpoints.
- The Gemini API key stays on the server; it is never shipped to the browser.

**After changing `firestore.rules`, deploy them** (Firebase console → Firestore → Rules, or `firebase deploy --only firestore:rules`).

## How to use/test the project
1. **Regular User**:
   - Register with any email and password.
   - Go to the dashboard and book a trip.
   - View your booking history on the same page.
2. **Admin User**:
   - To access the admin features, register an account with the email: `admin@transbook.com`.
   - Once logged in, a new "Admin" link will appear in the navigation bar.
   - As an admin, you can view all user bookings, confirm them, or delete them.

## Technical Structure
- **Frontend**: React (Vite) + Tailwind CSS + Framer Motion.
- **Backend/Database**: Firebase (Firestore for data, Auth for users).
- **Icons**: Lucide React.
- **State Management**: React Context API (Auth).

## Running Locally (VS Code)
1. Export the project files.
2. Run `npm install` in your terminal.
3. Use the provided Firebase configuration in `firebase-applet-config.json`.
4. Copy `.env.example` to `.env` and set `GEMINI_API_KEY` (free key from https://aistudio.google.com/apikey) and optionally `RESEND_API_KEY`.
5. Run `npm run dev` to start the local development server at http://localhost:3000.
6. For production: `npm run build` then `npm start`.

## Deploying to Vercel
The site is built by Vite into `dist/`, and the two server endpoints run as Vercel functions in `api/`
(they share their code with the local server in `server/handlers.ts`). `vercel.json` already configures this.
1. Import the GitHub repository at https://vercel.com/new (framework: Vite, settings are picked up from `vercel.json`).
2. In Project Settings → Environment Variables add `GEMINI_API_KEY` (and `RESEND_API_KEY` for emails).
3. In the Firebase console → Authentication → Settings → Authorized domains, add your `*.vercel.app` domain.
