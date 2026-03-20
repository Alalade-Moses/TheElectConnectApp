# TheElect Connect ⚡

A modern, full-stack Progressive Web Application (PWA) for real-time messaging. Designed for speed, security, and an excellent user experience. 

## Features
- **Real-time Messaging:** Send and receive messages instantly via Socket.IO.
- **Secure Authentication:** JWT-based user authentication, including registration, login, email verification, and password recovery.
- **Dynamic Profiles:** Customize your profile with avatars, display names, and personalized status messages.
- **Group Chats:** Create and manage group conversations effortlessly.
- **Status Updates:** Share updates with your contacts and view recent activities in a dedicated "Status" tab.
- **PWA Support:** Install directly to your device for a native-like experience with offline capabilities and push notifications.
- **Responsive Design:** A beautiful and interactive UI optimized for both desktop and mobile devices.

## Tech Stack
- **Frontend:** HTML5, CSS3, Vanilla JavaScript
- **Backend:** Node.js, Express.js
- **Database:** MongoDB, Mongoose
- **Real-time Engine:** Socket.IO
- **Security:** Helmet, express-mongo-sanitize, express-rate-limit

## Installation & Setup

1. **Clone the repository and install dependencies:**
   Ensure you have Node.js installed, then run:
   ```bash
   npm install
   ```

2. **Configure Environment Variables:**
   Rename `server/.env.example` to `server/.env` and update the database and configuration credentials:
   ```env
   PORT=5000
   NODE_ENV=development
   MONGO_URI=mongodb+srv://<user>:<password>@cluster.mongodb.net/tec_chat?retryWrites=true&w=majority
   JWT_SECRET=your_jwt_secret_key
   JWT_REFRESH_SECRET=your_refresh_secret_key
   CLIENT_URL=http://localhost:5000
   ```

3. **Start the Application:**
   To run the application in development mode:
   ```bash
   npm run dev
   ```
   Or to run it normally:
   ```bash
   node server/server.js
   ```

4. **Access the App:**
   Open your browser and navigate to `http://localhost:5000`.

## Architecture
- `client/`: Houses the PWA frontend components, CSS, and main UI interaction logic (`app.js`, `api.js`, `socket.js`).
- `server/`: Contains the backend API definitions, MongoDB database wrappers, models, user authentication scripts, and the WebSocket (`socket.io`) handler.
