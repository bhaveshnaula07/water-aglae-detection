# Secure Connect and Communication Platform
Lab 4 - Web Dev III (Unit 4)

Node.js + Express backend with JWT auth, bcrypt password hashing, RBAC, a protected Notes CRUD API,
real-time chat with Socket.IO, and event-driven logging with EventEmitter. Config via dotenv, data in MongoDB.

## Setup
```bash
npm install
cp .env.example .env      # then set JWT_SECRET (and MONGO_URI if needed)
npm start
```
MongoDB must be running (default `mongodb://127.0.0.1:27017`). Open http://localhost:3000 for the test client.

## Folder structure
```
server.js                 entry point (Express + Socket.IO + routes)
src/config/db.js          MongoDB connection
src/middleware/auth.js    authenticate (JWT) + authorize (RBAC)
src/routes/auth.js        signup, login, me
src/routes/notes.js       protected Notes CRUD
src/routes/admin.js       admin-only route (RBAC demo)
src/sockets/chat.js       JWT-authenticated Socket.IO chat
src/events/               shared EventEmitter + listeners
public/index.html         simple browser test client
```

## API
| Method | Route | Auth | Notes |
|---|---|---|---|
| POST | /api/auth/signup | - | name, email, password (min 8) |
| POST | /api/auth/login | - | returns JWT |
| GET | /api/auth/me | JWT | current user |
| POST | /api/notes | JWT | title, content |
| GET | /api/notes | JWT | own notes (admin: `?all=true`) |
| GET/PUT/DELETE | /api/notes/:id | JWT | owner or admin only |
| GET | /api/admin/users | JWT + admin | RBAC demo |

## Quick test (curl)
```bash
curl -X POST localhost:3000/api/auth/signup -H "Content-Type: application/json" \
  -d '{"name":"Bhavesh","email":"b@test.com","password":"password123"}'

curl -X POST localhost:3000/api/auth/login -H "Content-Type: application/json" \
  -d '{"email":"b@test.com","password":"password123"}'

# Without token -> 401
curl localhost:3000/api/notes
# With token -> 200
curl localhost:3000/api/notes -H "Authorization: Bearer <TOKEN>"
```
To get an admin, sign up with the email set in `ADMIN_EMAIL`.

## Socket.IO events
Client connects with `io({ auth: { token } })`.
- emit: `chat_message {room, text}`, `join_room room`, `leave_room room`, `typing {room}`
- listen: `chat_message`, `system_message`, `room_history`, `online_users`, `typing`, `error_message`

## Security notes
- Passwords hashed with bcrypt (salted), never stored or returned in plain text
- Same error for wrong email/password (no user enumeration)
- JWT secret and DB URI live in `.env` (git-ignored)
- Notes are scoped to owner via `ownerId`; admin role can override
- Sockets rejected at handshake without a valid JWT
