# TheElect Connect ⚡

A modern, full-stack Progressive Web Application (PWA) for real-time messaging. Designed for speed, security, and an excellent user experience. 

## Features
- **Real-time Messaging:** Send and receive messages instantly via Socket.IO.
- **Secure Authentication:** JWT-based user authentication, including registration, login, email verification, and password recovery.
- **Dynamic Profiles:** Customize your profile with avatars, display names, and personalized status messages.
- **Media & Voice Notes:** Share images, videos, documents, and record voice notes directly in chat.
- **Status Updates:** Share 24-hour visual status updates with your contacts.
- **PWA Support:** Install directly to your device for a native-like experience with offline capabilities and push notifications powered by Vite PWA (Workbox).
- **Responsive Design:** A beautiful React SPA optimized for both desktop and mobile devices.

## Tech Stack
- **Frontend:** React, Vite, React Router, CSS Variables
- **Backend:** Node.js, Express.js
- **Database:** MongoDB, Mongoose
- **Real-time Engine:** Socket.IO
- **Security:** Helmet, express-mongo-sanitize, express-rate-limit

## Installation & Setup (Local Development)

1. **Clone the repository and install dependencies:**
   Ensure you have Node.js installed. We use a root `package.json` to manage both the server and client workspaces.
   ```bash
   npm install
   ```

2. **Configure Environment Variables:**
   Rename `server/.env.example` to `server/.env` and configure your MongoDB, JWT, and SMTP credentials.

3. **Run the Application:**
   First, build the React frontend:
   ```bash
   npm run build
   ```
   Then, start the Node.js production server (which serves the built React app via `client/dist`):
   ```bash
   npm start
   ```
   Open your browser and navigate to `http://localhost:5000`.

## Production Deployment (Render)

This project is configured to deploy instantly on platforms like Render as a single Web Service:
- **Build Command:** `npm install && npm run build`
- **Start Command:** `npm start`
Render will automatically install Node modules for the server and client, build the React Vite bundle, and deploy the Node instance.

## Architecture
- `client/`: Contains the React SPA frontend, components, pages, contexts, routing, and PWA configurations.
- `server/`: Contains the backend API definitions, MongoDB database wrappers, models, user authentication scripts, and the WebSocket (`socket.io`) handler.
