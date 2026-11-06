# Transport Booking System (TransBook)

A professional React + Firebase transport booking system built for a final year Computer Science project.

## Features
- **User Authentication**: Secure login and registration using Firebase Auth.
- **Booking Management**: Create, view, and track trip bookings in real-time.
- **Admin Dashboard**: Specialized view for administrators to manage all system bookings.
- **Responsive UI**: Clean, modern design built with Tailwind CSS, fully responsive for mobile and desktop.
- **Real-time Updates**: Instant synchronization of data using Firestore listeners.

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
4. Run `npm run dev` to start the local development server.
