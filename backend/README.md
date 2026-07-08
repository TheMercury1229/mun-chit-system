# MUN Backend API Documentation

## System Requirements

- **Node.js** v18 or higher
- **pnpm** (package manager)
- **PostgreSQL** database (or compatible database configured in `.env`)
- **.env file** with required environment variables:
  - `DATABASE_URL` (connection string for your database)
  - `EMAIL_USER`, `EMAIL_PASS` (for sending emails)
  - Any other variables required by your deployment (see codebase for details)

---

## Setup Guide

1. **Clone the repository in an empty directory**
   ```sh
   git clone https://github.com/pictmun/chit-system-backend-25-26 .
   ```
2. **Install dependencies**
   ```sh
   pnpm install
   ```
3. **Configure environment variables**
   - Create a `.env` file in the root directory with your database and email credentials.
4. **Run database migrations**
   ```sh
   pnpm prisma migrate dev
   ```
5. **Start the server**
   ```sh
   pnpm dev
   ```

---

## ENV

```.env
NODE_ENV=development
PORT=5000
DATABASE_URL=
JWT_SECRET=
ADMIN_PASSWORD=
SMTP_USER_1=
SMTP_PASS_1=
SMTP_USER_2=
SMTP_PASS_2=
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
```

---

## API Routes Documentation

### Auth Routes (`/api/auth`)

- **POST `/login`**

  - Login with username and password.
  - Request: `{ username, password }`
  - Response: JWT token and user info.

- **POST `/logout`**

  - Logs out the user by clearing the JWT cookie.

- **GET `/me`**
  - Returns the authenticated user's details.
  - Protected route.

---

### Admin Routes (`/api/admin`)

- **POST `/create`**

  - Create a new user (Admin, Delegate, EB).
  - Protected, Admin only.
  - Request: `{ username, password, portfolio, role, committee }`
  - Response: User info.

- **PATCH `/update-message-status/:id`**

  - Update status and score of a message sent via EB.
  - Protected, EB only.
  - Request: `{ score, status }`
  - Response: Updated message info and socket event.

- **GET `/get-messages`**

  - Get all conversations with pending EB messages for the EB's committee.
  - Protected, EB only.
  - Response: List of conversations, sender and receiver info.

- **GET `/get-message/:id`**

  - Get a conversation and its messages by conversation ID.
  - Protected, EB only.
  - Response: Conversation and messages with sender/receiver info.

- **GET `/get-marks`**

  - Get total approved EB messages and scores for all delegates in the EB's committee.
  - Protected, EB only.
  - Response: List of delegates with message count and total score.

- **POST `/bulk-create`**
  - Bulk create users from a CSV file. Sends credentials via email.
  - Protected, Admin only. Rate limited.
  - Request: Multipart/form-data with `csvFile`.
  - Response: Bulk user creation summary.

---

### Message Routes (`/api/message`)

- **GET `/conversations`**

  - Get all delegates in the user's committee for sidebar display.
  - Protected route.

- **GET `/get`**

  - Get all received messages for the authenticated user.
  - Protected route.

- **GET `/:id`**

  - Get all approved messages in a conversation with a specific user.
  - Protected route.

- **POST `/sent`**

  - Get all sent conversations for the authenticated user.
  - Protected route.

- **GET `/chit/:id`**

  - Get a specific conversation by ID.
  - Protected route.

- **POST `/send/:id`**

  - Send a new message to a user (optionally via EB).
  - Protected route.
  - Request: `{ message, isViaEB }`
  - Response: Message info and socket event.

- **POST `/reply/:id`**
  - Reply to a message in a conversation.
  - Protected route.
  - Request: `{ message }`
  - Response: Message info and socket event.

---

## Notes

- All protected routes require authentication (JWT).
- Admin and EB routes require respective roles.
- Socket events are emitted for real-time updates on message status and delivery.
- Bulk user creation requires a properly formatted CSV file.

---

For further details, see the controller files in `src/controllers/` and route files in `src/routes/`.
