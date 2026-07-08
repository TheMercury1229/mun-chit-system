# 🦅 PICT MUN Chit System

A real-time digital chit (message) passing system built for **PICT Model United Nations**. Replaces the traditional paper chit system used during MUN conferences, allowing delegates to send messages to each other through the Executive Board (EB), which reviews and approves/rejects them before delivery.

---

## 📋 Table of Contents

- [Overview](#-overview)
- [User Roles](#-user-roles)
- [Features](#-features)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Database Schema](#-database-schema)
- [API Reference](#-api-reference)
- [Frontend Routes](#-frontend-routes)
- [Environment Variables](#-environment-variables)
- [Local Development](#-local-development)
- [Deployment](#-deployment)

---

## 🌐 Overview

During a MUN conference, delegates pass written "chits" (notes) to each other via the Executive Board. This system digitizes that workflow:

1. A **Delegate** writes and sends a chit to another delegate.
2. The message is routed to the **Executive Board (EB)** for review.
3. The EB approves or rejects the chit (and can optionally assign a score/mark).
4. If approved, the recipient delegate receives the message in their inbox.
5. The recipient can **reply**, which again goes through EB review.

---

## 👥 User Roles

| Role | Description |
|---|---|
| `DELEGATE` | Conference participants. Can send/receive chits, view inbox and sent messages. |
| `EB` (Executive Board) | Reviews incoming chits, approves/rejects them, assigns marks/scores. |
| `ADMIN` | Can create individual or bulk user accounts for the conference. |

---

## ✨ Features

### Delegate
- Send chits to any other delegate in the same conference
- Real-time inbox via WebSocket (Socket.IO)
- View sent chits and their approval status (`PENDING` / `APPROVED` / `REJECTED`)
- Reply to received chits
- View own profile

### Executive Board
- View all incoming chits across the conference
- Approve or reject each chit with a single click
- Assign a score/mark to each chit
- Real-time updates when new chits are submitted

### Admin
- Create individual user accounts (username, password, role, committee, portfolio)
- Bulk-create users via CSV upload
- Rate-limited bulk creation to prevent abuse

---

## 🛠 Tech Stack

### Frontend
| Technology | Purpose |
|---|---|
| React 19 + TypeScript | UI framework |
| Vite | Build tool & dev server |
| Tailwind CSS v4 | Styling |
| shadcn/ui + Radix UI | Component library |
| React Router v7 | Client-side routing |
| Axios | HTTP client |
| Socket.IO Client | Real-time communication |
| Zustand | Global state management |
| Sonner | Toast notifications |
| Lucide React | Icons |

### Backend
| Technology | Purpose |
|---|---|
| Node.js + Express 5 | HTTP server |
| Prisma ORM | Database access layer |
| PostgreSQL | Relational database |
| Socket.IO | Real-time WebSocket server |
| JSON Web Tokens (JWT) | Authentication via httpOnly cookies |
| bcryptjs | Password hashing |
| Upstash Redis | Rate limiting storage |
| Multer | File upload (CSV) |
| Nodemailer | Email notifications |

---

## 📁 Project Structure

```
chit-system/
├── frontend/                   # React + TypeScript + Vite app
│   ├── public/
│   │   └── login-side-image.png
│   └── src/
│       ├── App.tsx             # Root component with route definitions
│       ├── main.tsx            # Entry point
│       ├── index.css           # Global styles & design tokens
│       ├── components/         # Shared UI components
│       │   ├── ui/             # shadcn/ui primitives (Button, Card, Input…)
│       │   ├── Topbar.tsx
│       │   ├── Sidebar.tsx
│       │   └── Loading.tsx
│       ├── context/
│       │   └── AuthContext.tsx # Global auth state (current user)
│       ├── hooks/              # Custom React hooks
│       │   ├── useLogin.ts
│       │   ├── useGetConversation.ts
│       │   └── useFetchReceipents.ts
│       ├── lib/
│       │   └── axiosInstance.ts # Pre-configured Axios instance
│       ├── pages/
│       │   ├── auth/
│       │   │   └── LoginPage.tsx
│       │   ├── delegates/      # Delegate-role pages
│       │   │   ├── ChitEntry.tsx        # Compose & send a chit
│       │   │   ├── inbox.tsx            # Received chits
│       │   │   ├── SentMessages.tsx     # Sent chits & status
│       │   │   ├── ChitModal.tsx        # Chit detail view
│       │   │   └── ChitModalWrapper.tsx
│       │   ├── eb/             # Executive Board pages
│       │   │   ├── BoardInbox.tsx       # All incoming chits
│       │   │   ├── EBModal.tsx          # Review & approve/reject
│       │   │   └── MarksPage.tsx        # Score/marks management
│       │   ├── admin/
│       │   │   └── CreateEntries.tsx    # Create users / bulk upload
│       │   └── Profile.tsx
│       └── zustand/            # Zustand global stores
│
└── backend/                    # Node.js + Express API
    ├── prisma/
    │   ├── schema.prisma       # Database models
    │   └── migrations/
    └── src/
        ├── index.js            # App entry point, middleware, routes
        ├── controllers/
        │   ├── authController.js     # login, logout, getMe
        │   ├── messageController.js  # send, reply, fetch chits
        │   └── adminController.js    # user creation, EB actions, marks
        ├── routes/
        │   ├── authRoutes.js
        │   ├── messageRoutes.js
        │   └── adminRoutes.js
        ├── middleware/
        │   ├── protectRouteMiddleware.js  # JWT auth check
        │   ├── adminAuthMiddleware.js     # ADMIN role guard
        │   ├── ebAuthMiddleware.js        # EB role guard
        │   └── rateLimitMiddleware.js     # Redis-backed rate limiter
        ├── socket/
        │   └── socket.js       # Socket.IO server + CORS config
        └── utils/
            └── generateToken.js  # JWT creation + cookie config
```

---

## 🗄 Database Schema

```prisma
model User {
  id        String   @id @default(cuid())
  username  String   @unique
  password  String   // bcrypt hashed
  role      Role     @default(DELEGATE)  // DELEGATE | EB | ADMIN
  committee String
  portfolio String
  conversations Conversation[]
  messages      Message[]
}

model Conversation {
  id           String    @id @default(cuid())
  participants User[]
  messages     Message[]
}

model Message {
  id             String        @id @default(cuid())
  body           String
  sender         User
  conversation   Conversation
  isViaEB        Boolean       @default(false)
  status         MessageStatus @default(PENDING)  // PENDING | APPROVED | REJECTED
  score          Int           @default(0)
}
```

---

## 📡 API Reference

All routes are prefixed with `/api`.

### Auth — `/api/auth`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/login` | — | Login with username & password. Sets `jwt` httpOnly cookie. |
| `POST` | `/logout` | — | Clears the `jwt` cookie. |
| `GET` | `/me` | ✅ | Returns the currently logged-in user. |

### Messages — `/api/message`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/conversations` | ✅ | Get all users available to chit (sidebar list). |
| `GET` | `/get` | ✅ | Get all received/inbox messages for current user. |
| `GET` | `/:id` | ✅ | Get all messages in a conversation by ID. |
| `POST` | `/sent` | ✅ | Get all sent conversations for current user. |
| `GET` | `/chit/:id` | ✅ | Get a single conversation by chit ID. |
| `POST` | `/send/:id` | ✅ | Send a new chit to a user (creates/reuses conversation). |
| `POST` | `/reply/:id` | ✅ | Reply to an existing chit conversation. |

### Admin / EB — `/api/admin`

| Method | Endpoint | Auth | Role | Description |
|---|---|---|---|---|
| `POST` | `/create` | — | — | Create a single user account. |
| `POST` | `/bulk-create` | ✅ | — | Bulk-create users from CSV. Rate limited. |
| `PATCH` | `/update-message-status/:id` | ✅ | EB | Approve or reject a chit + set score. |
| `GET` | `/get-messages` | ✅ | EB | Get all chits across the conference. |
| `GET` | `/get-message/:id` | ✅ | EB | Get a specific chit by ID. |
| `GET` | `/get-marks` | ✅ | EB | Get all scores/marks. |

---

## 🖥 Frontend Routes

| Path | Role Required | Component | Description |
|---|---|---|---|
| `/login` | Guest only | `LoginPage` | Login form |
| `/` | Any | `Inbox` / redirect to `/eb-board` | Delegate inbox or EB redirect |
| `/chit-entry` | Any | `ChitEntry` | Compose & send a new chit |
| `/chit/:id` | Any | `ChitModalWrapper` | View a chit conversation |
| `/sent-chits` | Any | `SentMessages` | Sent chits and their statuses |
| `/profile` | Any | `Profile` | User profile page |
| `/eb-board` | `EB` | `BoardInbox` | EB inbox — all pending chits |
| `/eb/:id` | `EB` | `EBModal` | Review a specific chit |
| `/marks` | `EB` | `MarksPage` | View & manage scores |
| `/create-user` | `ADMIN` | `CreateEntries` | Create individual or bulk users |

---

## 🔐 Authentication

- Auth is cookie-based using **httpOnly JWT** cookies.
- Cookie settings:
  - **Development**: `sameSite: "lax"`, `secure: false`
  - **Production**: `sameSite: "none"`, `secure: true`
- Token expires in **15 days**.
- Protected routes check the cookie via `protectRouteMiddleware`.
- Role-specific routes additionally use `adminAuthMiddleware` or `ebAuthMiddleware`.

---

## ⚙️ Environment Variables

### Backend (`backend/.env`)

```env
# Database
DATABASE_URL="postgresql://user:password@host:5432/dbname"

# Auth
JWT_SECRET="your-super-secret-jwt-key"

# Server
PORT=5000
NODE_ENV=development        # Set to "production" in prod

# CORS — comma-separated list of allowed frontend origins
FRONTEND_ORIGINS="http://localhost:5173,https://your-frontend.vercel.app"

# Upstash Redis (for rate limiting)
UPSTASH_REDIS_REST_URL="https://your-redis.upstash.io"
UPSTASH_REDIS_REST_TOKEN="your-redis-token"
```

### Frontend (`frontend/.env`)

```env
# Backend API base URL
VITE_API_URL="http://localhost:5000/api"   # dev
# VITE_API_URL="https://your-backend.onrender.com/api"   # prod
```

---

## 💻 Local Development

### Prerequisites

- Node.js ≥ 18
- pnpm (backend uses pnpm)
- PostgreSQL database
- Upstash Redis account (for rate limiting)

### 1. Clone & install

```bash
git clone <repo-url>
cd chit-system

# Backend
cd backend
pnpm install

# Frontend
cd ../frontend
npm install
```

### 2. Configure environment

Copy the env examples above into `backend/.env` and `frontend/.env` and fill in your values.

### 3. Set up the database

```bash
cd backend
pnpm prisma migrate dev --name init
pnpm prisma generate
```

### 4. Start dev servers

```bash
# Backend (from /backend)
pnpm dev          # runs on http://localhost:5000

# Frontend (from /frontend)
npm run dev       # runs on http://localhost:5173
```

### 5. Create the first admin user

Use the `/api/admin/create` endpoint (no auth required) to seed your first admin:

```bash
curl -X POST http://localhost:5000/api/admin/create \
  -H "Content-Type: application/json" \
  -d '{
    "username": "admin",
    "password": "yourpassword",
    "role": "ADMIN",
    "committee": "Secretariat",
    "portfolio": "Secretary General"
  }'
```

---

## 🚀 Deployment

### Backend — Render

1. Connect your repo to [Render](https://render.com).
2. Set **Build Command**: `pnpm install && pnpm prisma generate`
3. Set **Start Command**: `node src/index.js`
4. Add all **environment variables** from the Backend section above.
5. Set `NODE_ENV=production`.
6. Set `FRONTEND_ORIGINS` to your Vercel frontend URL(s), comma-separated.

> **Note:** `app.set("trust proxy", 1)` is already configured — required for Render's reverse proxy to correctly pass HTTPS cookies.

### Frontend — Vercel

1. Connect your `frontend/` directory to [Vercel](https://vercel.com).
2. Set `VITE_API_URL` to your Render backend URL (`https://your-backend.onrender.com/api`).
3. Vercel auto-detects Vite — no extra config needed.
4. The `vercel.json` in `frontend/` handles SPA routing rewrites.

### CORS Configuration

To allow a new frontend origin without code changes, just update `FRONTEND_ORIGINS` in your Render environment:

```
FRONTEND_ORIGINS=https://chit.pictmun.in,https://mun-chits-hardik.vercel.app
```

---

## 📝 Notes

- The `recaptchaVerify.js` middleware and `rateLimitMiddleware.js` exist in the codebase but are currently **not applied** to any active routes (removed to simplify local development). They can be re-enabled per-route as needed.
- File uploads (CSV bulk user creation) are handled by `multer` and stored in the `uploads/` directory, served statically at `/uploads`.
- Real-time events are emitted via Socket.IO when new chits arrive or statuses change.
