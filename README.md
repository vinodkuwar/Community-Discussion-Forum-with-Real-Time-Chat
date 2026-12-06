# Community Discussion Forum with Real-Time Chat (PulseForum)

A full-stack community discussion platform and persistent real-time chat application built with **Next.js**, **NestJS**, **PostgreSQL**, **Prisma ORM**, and **Socket.IO**.

**Repository:** [vinodkuwar/Community-Discussion-Forum-with-Real-Time-Chat](https://github.com/vinodkuwar/Community-Discussion-Forum-with-Real-Time-Chat)

---

## Table of Contents

- [Project Overview and Objectives](#project-overview-and-objectives)
- [Key Features](#key-features)
- [Technologies Used](#technologies-used)
- [System Architecture](#system-architecture)
- [Project Folder Structure](#project-folder-structure)
- [Database Schema and Major Entities](#database-schema-and-major-entities)
- [Authentication and Role-Based Access](#authentication-and-role-based-access)
- [API and Real-Time Communication Overview](#api-and-real-time-communication-overview)
- [Screenshots](#screenshots)
- [Installation and Setup Instructions](#installation-and-setup-instructions)
- [Environment Variable Configuration](#environment-variable-configuration)
- [Commands to Run the Application](#commands-to-run-the-application)
- [Testing and Verification](#testing-and-verification)
- [How to Contribute](#how-to-contribute)
- [Future Improvements](#future-improvements)
- [Author](#author)

---

## Project Overview and Objectives

**Community Discussion Forum with Real-Time Chat (PulseForum)** combines structured, long-form community forum discussions with instant WebSocket-powered messaging inside a single responsive SaaS-style web application.

### Core Objectives

- Provide structured categorized threads with tagging, search, sorting, voting, bookmarking, and nested comment replies.
- Deliver low-latency real-time group channels and 1:1 Direct Messages using a single persistent, JWT-authenticated Socket.IO connection per logged-in user.
- Persist all forum content, votes, bookmarks, chat history, notifications, and moderation reports reliably in PostgreSQL via Prisma ORM.
- Enforce role-based access control (`ADMIN`, `MOD`, `MEMBER`) and input validation across REST endpoints and WebSocket events.
- Operate gracefully without hard failures when optional external services (`Redis` / `Meilisearch`) are not configured by using database-backed and in-memory fallbacks.

---

## Key Features

- **Authentication & User Profiles:** Registration, login, logout, `bcryptjs` password hashing, JWT authentication, protected routes, profile editing (`displayName`, `bio`, `avatarUrl`), and public member profile pages.
- **Community Dashboard:** Overview metrics (members, online users, discussions, replies, chat channels), recent discussions, popular posts ranking, categories breakdown, trending tags, and active members with live online status dots.
- **Forum Posts, Voting & Bookmarks:** Create, view, edit, and delete posts; category selection and up to 6 tags per post; search and sort by newest or popularity; duplicate-safe upvote/downvote toggling; and persistent post bookmarking with a Saved Bookmarks tab on the user profile.
- **Nested Comments & Mentions:** Add comments, reply to existing comments in nested threads, edit/delete own comments, and parse `@username` mentions to notify tagged members.
- **Real-Time Chat & Direct Messages:** Public channels (`#general`, `#tech-talk`, `#help-desk`), custom public channel creation, private 1:1 Direct Messages, instant message delivery, PostgreSQL chat history persistence, typing indicators, and live online/offline presence.
- **Notifications Center:** Persistent `REPLY`, `MENTION`, `DM`, and `MODERATION` notifications with real-time Socket.IO toast alerts, live unread counter badges, mark-as-read, and mark-all-read actions.
- **Search:** Search across posts, categories, and tags using PostgreSQL case-insensitive querying (with optional Meilisearch support when `MEILISEARCH_URL` is configured).
- **Moderation & Governance:** Flag posts or comments for review, role-protected moderation queue (`ADMIN` / `MOD`) with `PENDING`/`APPROVED`/`REJECTED` filters, optional content removal on approval, post pinning (`ADMIN` / `MOD`), and Admin role management.

---

## Technologies Used

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript | Server/client rendering, routing, and type-safe UI |
| **Styling & Icons** | Tailwind CSS 3, Lucide React | Responsive desktop/tablet/mobile SaaS UI components |
| **Real-Time Client** | `socket.io-client` | Persistent WebSocket connection via `SocketProvider` |
| **Backend** | NestJS 11, TypeScript | Modular REST APIs and WebSocket gateway |
| **Auth & Security** | `@nestjs/jwt`, `passport-jwt`, `bcryptjs`, `class-validator`, `@nestjs/throttler` | JWT auth, password hashing, DTO validation, rate limiting |
| **Database & ORM** | PostgreSQL 16, Prisma ORM (`@prisma/client`) | Relational persistence, migrations, transactions, seeding |
| **Real-Time Server** | `@nestjs/platform-socket.io`, `socket.io` | Authenticated rooms, typing indicators, presence, notifications |

---

## System Architecture

```text
+-------------------------------------------------------------------+
|                   Next.js 15 Frontend (:3000)                     |
|  AppShell | AuthContext | SocketProvider (1 persistent socket)    |
+-----------------------+--------------------------+----------------+
                        | REST (HTTPS/HTTP + JWT)  | Socket.IO (WS + JWT)
                        v                          v
+-------------------------------------------------------------------+
|                    NestJS 11 Backend (:4000)                      |
|  Auth | Users | Posts | Comments | ChatGateway | Search | Mod     |
|  ValidationPipe | JwtAuthGuard | RolesGuard | ThrottlerGuard      |
+-----------------------+--------------------------+----------------+
                        |                          |
                        v                          v
           +-------------------------+   +--------------------------+
           |  PostgreSQL 16 + Prisma |   | Optional External Addons |
           |  (Primary Persistence)  |   | Meilisearch / Redis      |
           +-------------------------+   | (Auto-fallback to PG/Mem)|
                                         +--------------------------+
```

- **Single Persistent Socket Connection:** `SocketProvider` establishes one Socket.IO connection when the user logs in, passes the JWT in `auth.token`, and disconnects on logout.
- **Handshake Security:** `ChatGateway` validates the JWT inside `server.use(...)` middleware before the connection completes, ensuring `socket.data.user` is populated before any `room:join` or `message:send` event is processed.
- **Fallback Resilience:** When `MEILISEARCH_URL` or `REDIS_URL` are unset, search automatically uses PostgreSQL queries and Socket.IO uses the in-memory adapter without disrupting startup or runtime.

---

## Project Folder Structure

```text
Community Discussion Forum with Real-Time Chat/
├── backend/
│   ├── prisma/
│   │   ├── migrations/              # Prisma SQL migrations
│   │   ├── schema.prisma            # PostgreSQL data model & relations
│   │   └── seed.ts                  # Initial categories, tags, channels & demo users
│   ├── src/
│   │   ├── auth/                    # Register, login, logout, profile, JWT strategy
│   │   ├── categories/              # Discussion categories controller & service
│   │   ├── chat/                    # Chat rooms, DMs, messages & Socket.IO gateway
│   │   ├── comments/                # Nested comments & @mention notifications
│   │   ├── common/                  # Guards (JWT, OptionalJWT, Roles) & decorators
│   │   ├── dashboard/               # Community overview KPIs & aggregations
│   │   ├── moderation/              # Content flagging & moderator review queue
│   │   ├── notifications/           # Persistent notifications & unread counters
│   │   ├── posts/                   # Posts CRUD, voting transactions & bookmarks
│   │   ├── prisma/                  # Global PrismaService lifecycle wrapper
│   │   ├── realtime/                # Global RealtimeService for presence & broadcasts
│   │   ├── search/                  # Meilisearch + PostgreSQL fallback search
│   │   ├── tags/                    # Trending tags query endpoints
│   │   ├── users/                   # Member directory, profiles & Admin role updates
│   │   ├── app.module.ts            # Root NestJS module & global ThrottlerGuard
│   │   ├── health.controller.ts     # Database health check endpoint
│   │   └── main.ts                  # CORS, global prefix (/api) & ValidationPipe
│   ├── .env.example
│   ├── nest-cli.json
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   │   ├── chat/page.tsx                # Real-time channels & Direct Messages
│   │   │   ├── dashboard/page.tsx           # Community overview dashboard
│   │   │   ├── feed/page.tsx                # Discussion feed, search, sort & filters
│   │   │   ├── login/page.tsx               # Sign-in page
│   │   │   ├── moderation/page.tsx          # Moderator queue & Admin role manager
│   │   │   ├── notifications/page.tsx       # Notifications & read status controls
│   │   │   ├── posts/new/page.tsx           # Create discussion post form
│   │   │   ├── posts/[id]/page.tsx          # Post detail, votes, bookmarks & comments
│   │   │   ├── profile/page.tsx             # Profile editor, posts & saved bookmarks
│   │   │   ├── register/page.tsx            # User registration page
│   │   │   ├── users/[username]/page.tsx    # Public member profile & DM shortcut
│   │   │   ├── globals.css
│   │   │   ├── icon.svg
│   │   │   ├── layout.tsx
│   │   │   └── page.tsx                     # Landing page
│   │   ├── components/
│   │   │   ├── AppShell.tsx                 # Responsive topbar, sidebar & mobile drawer
│   │   │   └── PostCard.tsx                 # Discussion card with voting & bookmarking
│   │   ├── context/
│   │   │   ├── AuthContext.tsx              # Auth state, token storage & unread count
│   │   │   ├── SocketContext.tsx            # Single persistent Socket.IO client
│   │   │   └── ToastContext.tsx             # Real-time toast alerts
│   │   └── lib/
│   │       ├── api.ts                       # Typed fetch wrapper & token helpers
│   │       └── types.ts                     # Shared TypeScript interfaces
│   ├── .env.example
│   ├── next.config.mjs
│   ├── package.json
│   ├── tailwind.config.ts
│   └── tsconfig.json
├── docs/
│   └── screenshots/                         # Application UI screenshots
├── .gitignore
├── package.json
└── README.md
```

---

## Database Schema and Major Entities

PostgreSQL 16 is managed via Prisma ORM (`backend/prisma/schema.prisma`) with indexed foreign keys, uniqueness constraints, and cascading deletes:

| Model / Enum | Purpose | Key Constraints & Relations |
| :--- | :--- | :--- |
| `User` | Member accounts, credentials, roles, online presence | Unique `email`, `username`; `Role` enum (`ADMIN`, `MOD`, `MEMBER`) |
| `Category` | Forum discussion categories with color badges | Unique `name`, `slug`; one-to-many `Post` |
| `Tag` & `PostTag` | Discussion tags and join table | Composite PK `@@id([postId, tagId])` with cascade delete |
| `Post` | Forum threads with score, view count, pin/lock flags | Unique `slug`; belongs to `User` and `Category` |
| `Comment` | Nested thread replies | Self-relation `CommentReplies` via `parentId`; cascades on delete |
| `Vote` | Upvotes (`+1`) and downvotes (`-1`) | `@@unique([userId, postId])` prevents duplicate votes |
| `Bookmark` | Saved discussions per user | `@@unique([userId, postId])` |
| `Room` & `RoomMember` | Public, private, and 1:1 DM chat rooms | `RoomType` (`PUBLIC`, `PRIVATE`, `DM`), unique `dmKey`, `@@unique([roomId, userId])` |
| `Message` | Persistent chat messages | Indexed on `[roomId, createdAt]`; belongs to `Room` and `User` |
| `Notification` | User alerts (`REPLY`, `MENTION`, `DM`, `MODERATION`, `SYSTEM`) | Indexed on `[userId, isRead, createdAt]` |
| `Flag` | Content moderation reports | `FlagStatus` (`PENDING`, `APPROVED`, `REJECTED`); links reporter, reviewer, post/comment |

---

## Authentication and Role-Based Access

Passwords are hashed with `bcryptjs` and authenticated via stateless Bearer JWTs (`passport-jwt`). Protected endpoints enforce `JwtAuthGuard` and `RolesGuard`:

| Capability | `MEMBER` | `MOD` | `ADMIN` |
| :--- | :---: | :---: | :---: |
| Register, login, edit own profile, create posts/comments, vote, bookmark, chat, DMs | Yes | Yes | Yes |
| Edit or delete **own** posts & comments; flag inappropriate content | Yes | Yes | Yes |
| Access `/moderation` queue, review reports (`Approve`/`Reject`), delete flagged content | No (`403`) | Yes | Yes |
| Pin/unpin posts & create forum categories | No (`403`) | Yes | Yes |
| Promote or update member roles (`PATCH /api/users/:id/role`) | No (`403`) | No (`403`) | Yes |

---

## API and Real-Time Communication Overview

All REST endpoints are prefixed with `/api`:

| Domain | Endpoints |
| :--- | :--- |
| **Health** | `GET /api/health` |
| **Auth & Profile** | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `PATCH /api/auth/profile` |
| **Dashboard & Discovery** | `GET /api/dashboard`, `GET /api/categories`, `POST /api/categories`, `GET /api/tags`, `GET /api/search?q=...` |
| **Users** | `GET /api/users`, `GET /api/users/:username`, `PATCH /api/users/:id/role` |
| **Posts, Votes & Bookmarks** | `GET /api/posts`, `GET /api/posts/:id`, `POST /api/posts`, `PATCH /api/posts/:id`, `DELETE /api/posts/:id`, `PATCH /api/posts/:id/moderate`, `POST /api/posts/:id/vote`, `POST /api/posts/:id/bookmark`, `GET /api/posts/bookmarks/me` |
| **Comments** | `POST /api/posts/:postId/comments`, `PATCH /api/comments/:id`, `DELETE /api/comments/:id` |
| **Chat & DMs** | `GET /api/chat/rooms`, `POST /api/chat/rooms`, `POST /api/chat/rooms/:roomId/join`, `POST /api/chat/dm`, `GET /api/chat/rooms/:roomId/messages`, `POST /api/chat/rooms/:roomId/messages` |
| **Notifications** | `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `POST /api/notifications/read-all` |
| **Moderation** | `POST /api/moderation/flags`, `GET /api/moderation/flags`, `PATCH /api/moderation/flags/:id` |

### Socket.IO Events (`/socket.io`)

- **Client -> Server:** `room:join`, `room:leave`, `message:send`, `typing:start`, `typing:stop`
- **Server -> Client:** `message:new`, `dm:new`, `typing:update`, `presence:snapshot`, `presence:update`, `notification:new`

---

## Screenshots

### 1. Community Overview Dashboard

![Community Overview Dashboard](docs/screenshots/01-community-dashboard-overview.jpg)

The Community Overview Dashboard (`/dashboard`) gives authenticated members an immediate summary of community activity. It displays four live KPI cards (total members with online count, discussions, replies, and Socket.IO chat channels), a persistent left navigation sidebar with a live connection indicator next to Real-Time Chat, recent discussion cards with pinned badges, and a Categories breakdown widget.

### 2. Trending Tags and Active Members

![Trending Tags and Active Members](docs/screenshots/02-dashboard-tags-and-active-members.jpg)

Scrolling further down `/dashboard` highlights recent community threads alongside the **Trending Tags** cloud (with post counts per tag) and the **Active Members** widget, where green status indicators reflect real-time user presence synced over Socket.IO.

### 3. Popular Posts Ranking

![Popular Posts Ranking](docs/screenshots/03-dashboard-popular-posts.jpg)

The **Popular Posts** section on `/dashboard` surfaces top-voted community discussions ranked by net vote score (`pts`), allowing visitors to jump straight into high-engagement threads or navigate to the full ranked feed via `Top ranked ->`.

### 4. Discussion Feed with Search, Sort, and Category Filters

![Discussion Feed with Search and Filters](docs/screenshots/04-discussion-feed-filters.jpg)

The Discussion Feed (`/feed`) lets users search posts by title or body, toggle between **Newest** and **Popular** sorting, filter discussions by category pills or clickable `#tag` chips, and upvote or downvote posts directly from each card.

### 5. Create Discussion Form

![Create Discussion Form](docs/screenshots/05-create-discussion-post.png)

The Create Discussion page (`/posts/new`) provides a validated form where authenticated users enter a thread title, select a category, attach up to six topic tags, and compose their post body with support for `@username` mentions.

### 6. Post Details and Thread View

![Post Details and Thread View](docs/screenshots/06-post-details-view.jpg)

The Post Details page (`/posts/[id]`) displays the full discussion body, category badge, author attribution, voting controls, and contextual actions (`Edit` and `Delete` for the post author or moderators, plus `Report` for flagging content to the moderation queue).

### 7. Real-Time Chat Channels and Direct Messages

![Real-Time Chat Channels and Direct Messages](docs/screenshots/07-realtime-chat-and-dms.png)

The Real-Time Chat workspace (`/chat`) uses a single persistent JWT-authenticated Socket.IO connection (`Live` badge). Users can switch between public channels (`#general`, `#help-desk`, `#tech-talk`), start or continue 1:1 Direct Messages with online/offline member status dots, view PostgreSQL-persisted message history with timestamps, and exchange live messages with typing indicators.

### 8. Notifications Center

![Notifications Center](docs/screenshots/08-notifications-center.png)

The Notifications Center (`/notifications`) lists persistent `REPLY`, `MENTION`, `DM`, and `MODERATION` notifications with timestamps, message previews, and `View details ->` links that route directly to the referenced thread or conversation while updating the navbar unread counter.

### 9. User Profile and Account Settings

![User Profile and Account Settings](docs/screenshots/09-user-profile-settings.png)

The User Profile page (`/profile`) displays the member's identity, role badge, post and comment counters, an editable **Display Name** and **Bio** form backed by `PATCH /api/auth/profile`, and tabs for viewing the user's authored discussions and saved bookmarks.

---

## Installation and Setup Instructions

### Prerequisites

- **Node.js** 20+ and **npm**
- **PostgreSQL** 16 running locally (or reachable via `DATABASE_URL`)

### 1. Clone the Repository

```bash
git clone https://github.com/vinodkuwar/Community-Discussion-Forum-with-Real-Time-Chat.git
cd Community-Discussion-Forum-with-Real-Time-Chat
```

### 2. Install Dependencies

```bash
npm --prefix backend install
npm --prefix frontend install
```

### 3. Configure Environment Variables & Database

Create `backend/.env` and `frontend/.env.local` from the provided `.env.example` files (see below), ensure the `community_forum` database exists in PostgreSQL, then run Prisma validation, migrations, client generation, and seeding:

```bash
cd backend
npx prisma validate
npx prisma migrate deploy
npx prisma generate
npx ts-node prisma/seed.ts
cd ..
```

*(Note: `prisma/seed.ts` seeds sample categories, tags, public chat channels, and demo accounts for local testing. Update or remove seeded credentials before deploying to production.)*

---

## Environment Variable Configuration

Never commit `.env` or `.env.local` files containing real credentials. Use the `.env.example` templates with placeholder values:

### `backend/.env` (from `backend/.env.example`)

```env
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@127.0.0.1:5432/community_forum?schema=public"
JWT_SECRET="replace-with-a-strong-random-jwt-secret"
JWT_EXPIRES_IN="7d"
PORT=4000
FRONTEND_URL="http://localhost:3000"
REDIS_URL=""
MEILISEARCH_URL=""
MEILISEARCH_API_KEY=""
```

### `frontend/.env.local` (from `frontend/.env.example`)

```env
NEXT_PUBLIC_API_URL="http://localhost:4000/api"
NEXT_PUBLIC_SOCKET_URL="http://localhost:4000"
```

---

## Commands to Run the Application

### Production Build & Start

```bash
# Build backend and frontend
npm --prefix backend run build
npm --prefix frontend run build

# Terminal 1: Start NestJS backend (http://localhost:4000/api)
cd backend
node dist/src/main.js

# Terminal 2: Start Next.js frontend (http://localhost:3000)
cd frontend
node node_modules/next/dist/bin/next start -p 3000
```

### Development Mode

```bash
npm run dev:backend
npm run dev:frontend
```

---

## Testing and Verification

Verified locally against PostgreSQL 16 and running NestJS (`:4000`) + Next.js (`:3000`) servers:

- **TypeScript & Builds:** `backend` (`tsc --noEmit` + `nest build`) and `frontend` (`tsc --noEmit` + `next build` across 14 routes) compiled with zero errors.
- **Database Schema & Migrations:** `prisma validate` and `prisma migrate status` verified 2 applied migrations (`init`, `add_bookmarks`) in sync with PostgreSQL.
- **Automated End-to-End QA (16/16 test suites passed, 0 console/HTTP 5xx errors):**
  - Health & DB connectivity (`GET /api/health`) and DTO validation (`400` / `401` checks)
  - Registration, login, logout, JWT verification, and profile editing
  - Post creation, search/filtering, upvoting/downvoting (duplicate prevention), bookmarks, comments, and `@mention` notifications
  - Cross-user notification delivery and mark-all-read updates
  - Two concurrent headless Chrome sessions on `/chat` verifying live Socket.IO delivery, typing indicators, online presence, Direct Messages, and PostgreSQL history persistence after page reload
  - `ADMIN`, `MOD`, and `MEMBER` RBAC permission enforcement across moderation and role-management endpoints
  - Responsive layout checks with zero horizontal overflow across Desktop (`1280x800`), Tablet (`768x1024`), and Mobile (`390x844`) viewports

---

## How to Contribute

1. Fork the repository.
2. Create a feature branch (`git checkout -b feature/your-feature`).
3. Make your changes and verify TypeScript checks and builds (`backend` and `frontend`).
4. Commit your changes with clear commit messages and open a Pull Request.

---

## Future Improvements

- Connect `@socket.io/redis-adapter` using `REDIS_URL` for horizontal scaling across multiple backend instances.
- Sync posts to Meilisearch via `MEILISEARCH_URL` for typo-tolerant faceted full-text search.
- Add image/attachment uploads (e.g., object storage for user avatars and post media).
- Add automated Jest unit/integration tests and GitHub Actions CI workflows.

---

## Author

**Vinod Kuwar**  
GitHub: [@vinodkuwar](https://github.com/vinodkuwar)