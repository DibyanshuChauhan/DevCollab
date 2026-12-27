# DevCollab — Team Project Collaboration Platform

<p align="center">
  <strong>Plan work, collaborate with your team, review changes, and keep engineering knowledge in one workspace.</strong><br />
  A full-stack collaboration platform built with React, TypeScript, Express, MongoDB, and Socket.IO.
</p>

<p align="center">
  <img alt="React 18" src="https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=20232A" />
  <img alt="Vite 6" src="https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white" />
  <img alt="Node.js 18+" src="https://img.shields.io/badge/Node.js-18%2B-339933?logo=nodedotjs&logoColor=white" />
  <img alt="Express 4" src="https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-Server-3178C6?logo=typescript&logoColor=white" />
  <img alt="MongoDB" src="https://img.shields.io/badge/MongoDB-Mongoose-47A248?logo=mongodb&logoColor=white" />
  <img alt="Socket.IO" src="https://img.shields.io/badge/Socket.IO-Realtime-010101?logo=socketdotio&logoColor=white" />
</p>

<p align="center">
  <img alt="Tailwind CSS" src="https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white" />
  <img alt="Vitest" src="https://img.shields.io/badge/Tests-Vitest-6E9F18?logo=vitest&logoColor=white" />
  <img alt="License ISC" src="https://img.shields.io/badge/License-ISC-blue.svg" />
</p>

---

## Overview

DevCollab is a project-based workspace for software teams. It brings together project planning, team membership, Kanban tasks, task discussions, code review requests, reusable snippets, notifications, and activity history.

The application is split into a browser client and an API server. The server owns authentication, authorization, validation, and database operations. MongoDB is the source of truth for application records, while Socket.IO broadcasts selected updates to connected users and project members.

### Project highlights

- Full-stack architecture with a React client and a TypeScript/Express API.
- User registration and authentication with JWT access tokens and rotating refresh sessions.
- Project-scoped roles and server-side access-control middleware.
- Persistent project, task, review, comment, snippet, notification, and activity data in MongoDB.
- Drag-and-drop Kanban workflow with database persistence and supported live updates.
- Authenticated Socket.IO connections with personal and project rooms.
- Zod validation, rate limiting, security headers, and API error handling.
- Client and server test suites powered by Vitest.

## Table of contents

1. [Product capabilities](#product-capabilities)
2. [Architecture](#architecture)
3. [End-to-end workflows](#end-to-end-workflows)
4. [Feature details](#feature-details)
5. [Data model](#data-model)
6. [Roles and permissions](#roles-and-permissions)
7. [Technology and package reference](#technology-and-package-reference)
8. [Repository layout](#repository-layout)
9. [Installation and local setup](#installation-and-local-setup)
10. [Commands](#commands)
11. [REST API reference](#rest-api-reference)
12. [Real-time events](#real-time-events)
13. [Security design](#security-design)
14. [Testing and build](#testing-and-build)
15. [Configuration and deployment considerations](#configuration-and-deployment-considerations)
16. [Resume-ready summary](#resume-ready-summary)

## Product capabilities

| Capability | Description |
| --- | --- |
| Identity and profiles | Create an account, sign in, restore a session, update profile details, and change a password. |
| Project workspaces | Create projects, browse a user's projects, update settings, and archive, restore, or delete a project according to permissions. |
| Team management | Invite collaborators, share an invitation link, accept invitations, update roles, and remove members. |
| Kanban task management | Create and assign tasks, set priority and due-date information, filter tasks, and move cards across workflow states. |
| Task discussions | Add comments to tasks and edit or delete comments according to author and moderator permissions. |
| Code reviews | Submit review requests with branch information and a diff, add review comments, and record approval or requested changes. |
| Snippet library | Save, search, edit, and remove reusable code snippets within a project. |
| Dashboard and activity | View database-backed project/task summaries and recent project activity. |
| Notifications | Fetch notifications, mark them read, and receive supported new-notification events while connected. |
| Platform administration | Review platform metrics and manage account active status through administrator-only routes. |
| Live collaboration | Receive selected task, comment, review, activity, and notification events through authenticated Socket.IO rooms. |

## Architecture

### System context

```mermaid
flowchart LR
    Member[Team member in browser]
    subgraph Client[React client — Vite]
        Pages[Pages and components]
        Auth[Auth context]
        APIClient[Axios API client]
        SocketClient[Socket.IO client]
    end
    subgraph Server[Node.js server]
        Express[Express REST API]
        Middleware[Auth, validation, rate limit, RBAC]
        SocketServer[Socket.IO server and rooms]
        Services[Token, activity, notification services]
        Models[Mongoose models]
    end
    Database[(MongoDB)]

    Member --> Pages
    Pages --> Auth
    Pages --> APIClient
    APIClient -->|HTTP JSON| Express
    Express --> Middleware
    Middleware --> Services
    Services --> Models
    Models <-->|Read and write| Database
    Pages <-->|Authenticated socket events| SocketClient
    SocketClient <-->|WebSocket / polling| SocketServer
    SocketServer --> Services
    SocketServer -.->|user:id and project:id rooms| Member
```

### Request lifecycle

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant UI as React UI
    participant API as Express API
    participant Guard as Middleware
    participant DB as MongoDB
    participant WS as Socket.IO
    participant Other as Other project clients

    User->>UI: Submit an action
    UI->>API: Send HTTP request with access token
    API->>Guard: Parse, validate, authenticate, authorize
    Guard->>DB: Read or write the requested records
    DB-->>Guard: Return persisted result
    Guard-->>API: Continue with verified request
    API-->>UI: Return JSON response
    opt Action has a real-time event
      API->>WS: Emit event to user or project room
      WS-->>Other: Deliver event to authorized connected clients
    end
    UI-->>User: Render current state
```

The HTTP API is used for durable reads and writes. Socket.IO is an update channel for supported events; it does not replace API authorization or MongoDB persistence. A screen fetches its initial data from the API when it opens.

## End-to-end workflows

### A. New user to active project member

```mermaid
flowchart TD
    A[Open DevCollab] --> B[Register with name, email, password]
    B --> C[Server validates and hashes password]
    C --> D[User and refresh session saved in MongoDB]
    D --> E[Access token returned; refresh cookie set]
    E --> F[Create project]
    F --> G[Project and OWNER membership saved]
    G --> H[Invite collaborator by email and role]
    H --> I[Copy and share invitation URL]
    I --> J[Invitee signs in or creates an account]
    J --> K[Invitee accepts invitation]
    K --> L[Server verifies token and expiration]
    L --> M[Project membership saved]
```

1. A person submits the registration form. Client and server validation check the input. The server checks for a duplicate email, hashes the password with bcrypt, and creates the user record.
2. The server creates a refresh session and returns an access token. The browser stores the access token in memory; the refresh token is delivered as an HTTP-only cookie.
3. The new user signs in to the workspace and creates a project. The server saves the project and automatically makes its creator the project owner.
4. An authorized project member creates an invitation by entering an email and selecting a project role. The server generates a random token, stores its hash and expiration, and returns a shareable link.
5. The invitation link is delivered manually by the inviter. The invitee must be authenticated to accept it. The server checks the invitation and creates a project membership.

### B. Session restore and refresh

```mermaid
sequenceDiagram
    actor User
    participant Browser
    participant API as Express API
    participant DB as MongoDB

    User->>Browser: Open or reload application
    Browser->>API: POST /api/v1/auth/refresh with cookie
    API->>DB: Validate hashed refresh session
    API->>DB: Rotate stored session hash
    API-->>Browser: New access token and user information
    Browser->>API: Later request with Bearer access token
    API->>API: Verify JWT and load active user
    API-->>Browser: Authorized response
```

The access JWT is short-lived (15 minutes). The refresh cookie is configured for seven days. Refresh tokens are stored as SHA-256 hashes and rotated when refreshed. Logout revokes the refresh session.

### C. Task and discussion workflow

```mermaid
sequenceDiagram
    actor Developer
    participant Board as Kanban board
    participant API as Task API
    participant DB as MongoDB
    participant Room as Project Socket.IO room
    actor Teammate

    Developer->>Board: Create task and choose details
    Board->>API: POST /projects/:projectId/tasks
    API->>DB: Save task and activity
    API-->>Room: task:created
    Developer->>Board: Drag task to another column
    Board->>Board: Optimistically update the card
    Board->>API: PATCH /tasks/:taskId/status
    API->>DB: Persist status and order
    API-->>Room: task:status_updated
    Room-->>Teammate: Update connected board
    Developer->>Board: Add task comment
    Board->>API: POST /tasks/:taskId/comments
    API->>DB: Save comment
    API-->>Room: comment:new
    Room-->>Teammate: Show comment without manual refresh
```

If a status update fails, the board can revert its optimistic state. The server remains responsible for validating permissions and saving the final state.

### D. Code review workflow

1. A project member creates a review request with a title, description, source and target branches, optional pull request URL, and a diff.
2. The server validates and saves the review. The project can receive a `review:created` event.
3. A reviewer opens the review, reads the submitted changes, and can add feedback tied to a file and optional line number.
4. An authorized reviewer sets the status to `APPROVED` or `CHANGES_REQUESTED` and can add a verdict note.
5. The server stores the status and creates relevant notification/activity records; supported review and notification events are sent to connected clients.

DevCollab records review information; it does not merge a pull request into an external Git hosting service.

### E. Snippet, notification, and activity workflows

- **Snippets:** a project member submits a title, language, description, and code; the server saves the snippet. Members can list/search snippets and update or remove them with appropriate access.
- **Notifications:** application services save user-targeted notifications. The client fetches them over HTTP; a new-notification event can arrive through the user's socket room. Read state is updated through API routes.
- **Activity:** selected operations write an activity record. The dashboard queries recent records for projects the user belongs to; project activity events can also be broadcast.

## Feature details

### Authentication and account

- Registration and login forms use client-side Zod schemas and server-side request validation.
- Duplicate email addresses are rejected by the registration flow and MongoDB's unique email index.
- Passwords are hashed; plain text passwords are not stored.
- Profile, password-change, logout, and session-refresh endpoints are provided.
- Admin status is not assigned by public registration.

### Projects and team membership

- Project creation associates the creator as `OWNER`.
- Project visibility, repository metadata, archive/unarchive lifecycle, and membership are represented in the data model and API.
- Invitation records have a role, status, token hash, and expiration.
- A unique compound index on project/user membership prevents duplicate memberships.
- Team actions are guarded by server-side project-role middleware.

### Kanban and tasks

- Task statuses are `TODO`, `IN_PROGRESS`, `IN_REVIEW`, and `DONE`.
- Tasks support descriptions, priority, labels, assignees, due dates, and ordering fields according to the task schema and validation rules.
- Board movement persists through a status endpoint and emits supported project events.
- Task discussions are separate comment records.

### Reviews and reusable snippets

- Reviews store review metadata, status, author/reviewer references, branch information, and submitted diff content.
- Review comments can include a file path and line number.
- Snippets are stored per project with language and searchable content fields.

### Dashboard and administration

- Dashboard summaries are queried from the signed-in user's memberships, projects, tasks, reviews, notifications, and activities.
- Admin routes provide global user listing, dashboard metrics, and account activation status management.
- Platform administration is distinct from project roles.

## Data model

```mermaid
erDiagram
    USER ||--o{ REFRESH_SESSION : owns
    USER ||--o{ PROJECT_MEMBER : joins
    USER ||--o{ TASK : assigned_or_reports
    USER ||--o{ TASK_COMMENT : writes
    USER ||--o{ CODE_REVIEW : authors_or_reviews
    USER ||--o{ NOTIFICATION : receives
    USER ||--o{ ACTIVITY_LOG : triggers
    PROJECT ||--o{ PROJECT_MEMBER : has
    PROJECT ||--o{ INVITATION : offers
    PROJECT ||--o{ TASK : contains
    PROJECT ||--o{ CODE_REVIEW : contains
    PROJECT ||--o{ CODE_SNIPPET : contains
    PROJECT ||--o{ ACTIVITY_LOG : records
    TASK ||--o{ TASK_COMMENT : has
    CODE_REVIEW ||--o{ REVIEW_COMMENT : has
```

| MongoDB collection/model | Responsibility |
| --- | --- |
| `User` | Identity, email, password hash, profile fields, platform role, and active state. |
| `RefreshSession` | Hashed refresh token, user reference, and expiry (TTL index). |
| `Project` | Workspace information, visibility, status, repository metadata, and owner. |
| `ProjectMember` | Project/user association and project role; compound unique index. |
| `Invitation` | Target email, project, assigned role, hashed token, expiry, and acceptance state. |
| `Task` | Work item, status, priority, assignee/reporter, labels, due date, and order. |
| `TaskComment` | Discussion item attached to a task. |
| `CodeReview` | Review request, code diff, branch details, author/reviewer, and status. |
| `ReviewComment` | Feedback attached to a code review, optionally by file and line. |
| `CodeSnippet` | Project-scoped reusable source code and metadata. |
| `Notification` | User-targeted message, related resource, and read state. |
| `ActivityLog` | Selected project actions and actor/resource references. |

Mongoose schemas define field validation, defaults, timestamps, and indexes. Relations are stored as MongoDB references and populated where needed by API reads.

## Roles and permissions

DevCollab uses a **platform role** and a separate **project role**. The server checks these roles in middleware and controller logic on protected operations.

| Role | Scope | Typical access |
| --- | --- | --- |
| `USER` | Platform | Standard registered account. |
| `ADMIN` | Platform | Platform dashboard, user listing, and account status management; administrative project oversight is supported in project authorization. |
| `OWNER` | One project | Full project ownership, member/role management, archive and delete actions. |
| `MAINTAINER` | One project | Project maintenance, invitation management, and review/team capabilities allowed by route policy. |
| `DEVELOPER` | One project | Work on tasks, comments, reviews, and snippets. |
| `VIEWER` | One project | Read project resources without standard write actions. |

Project creation makes the creator an `OWNER`. Exact minimum roles differ by operation and are enforced in the server routes. The role hierarchy used by project middleware is `OWNER` > `MAINTAINER` > `DEVELOPER` > `VIEWER`.

## Technology and package reference

### Languages, frameworks, and platform

| Technology | Use |
| --- | --- |
| JavaScript + JSX | React client implementation. |
| TypeScript | Typed API server implementation. |
| React 18 | Client UI component model. |
| Node.js | Runtime for the server and build tools. |
| Express 4 | API framework and middleware pipeline. |
| MongoDB | Persistent database. |
| Mongoose | Schemas, indexes, and database access. |
| Vite | Client development server, proxy, and production bundler. |
| Tailwind CSS | Utility-first client styling. |
| Socket.IO | Authenticated real-time server and client communication. |
| Vitest | Client and server test runner. |

### Client runtime dependencies

| Package | Purpose |
| --- | --- |
| `react`, `react-dom` | Build and mount the user interface. |
| `react-router-dom` | Client-side routes and navigation. |
| `axios` | REST API requests and interceptors. |
| `@tanstack/react-query` | Query client and server-state integration foundation. |
| `react-hook-form` | Manage form values and submission. |
| `@hookform/resolvers` | Connect form libraries to schema validation. |
| `zod` | Define and validate client form schemas. |
| `@dnd-kit/core` | Drag-and-drop interactions. |
| `@dnd-kit/sortable` | Sortable task card behavior. |
| `@dnd-kit/utilities` | Utilities for drag-and-drop transforms. |
| `socket.io-client` | Connect to authenticated Socket.IO server. |
| `lucide-react` | UI icon components. |
| `recharts` | Dashboard data visualizations. |

### Client development dependencies

| Package | Purpose |
| --- | --- |
| `vite` | Development server and client build command. |
| `@vitejs/plugin-react` | React integration for Vite. |
| `tailwindcss` | Generate utility CSS classes. |
| `postcss` | CSS transformation pipeline. |
| `autoprefixer` | Add browser vendor prefixes to generated CSS. |
| `vitest` | Run client tests. |
| `jsdom` | Browser-like DOM in tests. |
| `@testing-library/react` | Render and interact with React components in tests. |
| `@testing-library/jest-dom` | DOM-focused test assertions. |
| `@types/react`, `@types/react-dom` | Type declarations for React packages. |

### Server runtime dependencies

| Package | Purpose |
| --- | --- |
| `express` | HTTP API framework. |
| `mongoose` | MongoDB models and connection. |
| `socket.io` | WebSocket-based live collaboration layer. |
| `bcryptjs` | Hash and verify passwords. |
| `jsonwebtoken` | Sign and verify access tokens. |
| `cookie-parser` | Read refresh-token cookies. |
| `cors` | Configure allowed browser origins and credentials. |
| `helmet` | Set common HTTP security headers. |
| `express-rate-limit` | Limit general API and authentication request rates. |
| `zod` | Validate API request bodies and parameters. |
| `dotenv` | Load environment variables from `.env`. |
| `winston` | Structured server logging. |
| `multer` | Multipart upload middleware dependency; file-upload product flows are not currently documented as a user feature. |

### Server development dependencies

| Package | Purpose |
| --- | --- |
| `typescript` | TypeScript compiler. |
| `tsx` | Execute TypeScript server source in development and utility scripts. |
| `vitest` | Server test runner. |
| `supertest` | Make HTTP requests in API tests. |
| `@types/node` | Node.js type declarations. |
| `@types/express` | Express type declarations. |
| `@types/jsonwebtoken` | JWT type declarations. |
| `@types/cookie-parser` | Cookie parser type declarations. |
| `@types/cors` | CORS type declarations. |
| `@types/bcryptjs` | bcryptjs type declarations. |
| `@types/multer` | Multer type declarations. |
| `@types/supertest` | Supertest type declarations. |

The root `package.json` contains convenience scripts for installing, starting, building, testing, and cleaning the separate client and server packages.

## Repository layout

```text
DevCollab/
├── client/
│   ├── public/                 # Static public assets
│   └── src/
│       ├── components/         # Shared UI and create/edit dialogs
│       ├── contexts/           # Authentication, socket, and toast contexts
│       ├── layouts/            # Auth and signed-in application shells
│       ├── pages/              # Route-level screens
│       ├── routes/             # Protected and administrator route guards
│       ├── services/           # Axios API client and interceptors
│       └── tests/              # Client tests
├── server/
│   └── src/
│       ├── config/             # Database, environment, and logger setup
│       ├── controllers/        # API handlers and application operations
│       ├── middleware/         # Auth, RBAC, validation, limits, errors
│       ├── models/             # Mongoose schemas and models
│       ├── routes/             # API route definitions
│       ├── scripts/            # Database maintenance utility
│       ├── services/           # Tokens, notifications, activity logging
│       ├── socket/             # Socket.IO server and room broadcasts
│       ├── tests/              # Server tests
│       ├── types/              # Shared server-side types
│       ├── utils/              # API response and error utilities
│       └── validators/         # Zod request schemas
├── package.json                # Root scripts
└── README.md
```

## Installation and local setup

### Prerequisites

- Node.js 18 or newer (Node.js 20+ recommended)
- npm
- MongoDB running locally or an Atlas connection string

### 1. Install dependencies

Run from the repository root:

```bash
npm run install:all
```

This installs dependencies in `server/` and `client/`.

### 2. Configure environment variables

Create `server/.env`:

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/devcollab
JWT_ACCESS_SECRET=replace-with-a-long-random-secret
JWT_REFRESH_SECRET=replace-with-a-different-long-random-secret
CLIENT_URL=http://localhost:5173
```

For MongoDB Atlas, replace `MONGODB_URI` with your own connection string. Do not commit real database credentials or secrets. `server/src/config/env.ts` also defines optional cookie-domain, SMTP, and Cloudinary settings; configure integrations only if the corresponding feature is being used. Do not use development fallback secrets for a shared or deployed environment.

### 3. Start MongoDB

Start your local MongoDB service or make sure the configured Atlas cluster is reachable by the server. The server connects to the database during startup and exits if it cannot connect.

### 4. Start the backend

In terminal one, from the project root:

```bash
npm run server:dev
```

The API listens on port `5000` by default and is available under `/api/v1`.

### 5. Start the frontend

In terminal two, from the project root:

```bash
npm run client:dev
```

Open [http://localhost:5173](http://localhost:5173). Vite proxies `/api` and `/socket.io` to `http://localhost:5000` during local development.

### 6. Create real workspace data

There is no required seed step and no pre-seeded demo account. Register from the app, create a project, and add team members, tasks, reviews, comments, and snippets through the UI. Those records are saved to the MongoDB database configured for the server.

## Commands

Run these from the repository root:

| Command | Result |
| --- | --- |
| `npm run install:all` | Install server and client dependencies. |
| `npm run server:dev` | Run the TypeScript server in watch mode. |
| `npm run client:dev` | Run the Vite development server. |
| `npm run server:build` | Compile the server with TypeScript. |
| `npm run client:build` | Build the client bundle. |
| `npm run build` | Build server and client. |
| `npm run server:test` | Run server tests with Vitest. |
| `npm run client:test` | Run client tests with Vitest. |
| `npm run test` | Run server and client test scripts. |
| `npm run server:clean` | **Destructive:** delete all records from the configured MongoDB database. Use only when you intend to erase that database. |

## REST API reference

All API endpoints are mounted under `/api/v1`. Most routes require a Bearer access token. Project routes also apply project membership and role checks.

| Area | Method and route | Purpose |
| --- | --- | --- |
| Auth | `POST /auth/register` | Create a user and session. |
| Auth | `POST /auth/login` | Authenticate and create a session. |
| Auth | `POST /auth/refresh` | Rotate refresh session and issue an access token. |
| Auth | `POST /auth/logout` | Revoke current refresh session. |
| Auth | `GET /auth/me` | Get authenticated user. |
| Auth | `POST /auth/change-password` | Change current password. |
| Users | `GET /users/me`, `PATCH /users/me` | Read or update own profile. |
| Users | `GET /users/:id` | Read a user profile. |
| Projects | `GET /projects`, `POST /projects` | List accessible projects or create one. |
| Projects | `GET /projects/:projectId`, `PATCH /projects/:projectId` | Read or update a project. |
| Projects | `POST /projects/:projectId/archive` | Archive a project. |
| Projects | `POST /projects/:projectId/unarchive` | Restore an archived project. |
| Projects | `DELETE /projects/:projectId` | Delete a project (owner-level operation). |
| Team | `GET /projects/:projectId/members` | List project members. |
| Team | `POST /projects/:projectId/invitations` | Create an invitation. |
| Team | `GET /projects/:projectId/invitations` | List project invitations. |
| Team | `POST /invitations/accept` | Accept an invitation as an authenticated user. |
| Team | `DELETE /projects/:projectId/invitations/:invitationId` | Revoke an invitation. |
| Team | `PATCH /projects/:projectId/members/:memberId` | Update a member role. |
| Team | `DELETE /projects/:projectId/members/:memberId` | Remove a member. |
| Tasks | `GET /projects/:projectId/tasks`, `POST /projects/:projectId/tasks` | List or create project tasks. |
| Tasks | `GET /tasks/:taskId`, `PATCH /tasks/:taskId` | Read or update a task. |
| Tasks | `PATCH /tasks/:taskId/status` | Update task status/order. |
| Tasks | `DELETE /tasks/:taskId` | Delete a task. |
| Comments | `GET /tasks/:taskId/comments`, `POST /tasks/:taskId/comments` | List or create task comments. |
| Comments | `PATCH /comments/:commentId`, `DELETE /comments/:commentId` | Update or delete a task comment. |
| Reviews | `GET /projects/:projectId/reviews`, `POST /projects/:projectId/reviews` | List or create review requests. |
| Reviews | `GET /reviews/:reviewId`, `PATCH /reviews/:reviewId` | Read or update a review request. |
| Reviews | `PATCH /reviews/:reviewId/status` | Set review verdict/status. |
| Reviews | `POST /reviews/:reviewId/comments` | Add review feedback. |
| Snippets | `GET /projects/:projectId/snippets`, `POST /projects/:projectId/snippets` | List/search or create snippets. |
| Snippets | `GET /snippets/:snippetId`, `PATCH /snippets/:snippetId` | Read or update a snippet. |
| Snippets | `DELETE /snippets/:snippetId` | Delete a snippet. |
| Notifications | `GET /notifications` | List current user's notifications. |
| Notifications | `PATCH /notifications/:notificationId/read` | Mark one notification read. |
| Notifications | `PATCH /notifications/read-all` | Mark all notifications read. |
| Notifications | `DELETE /notifications/:notificationId` | Delete a notification. |
| Dashboard | `GET /dashboard/overview`, `GET /dashboard/analytics` | Fetch user-specific workspace metrics. |
| Admin | `GET /admin/dashboard`, `GET /admin/users` | Fetch admin metrics or search users. |
| Admin | `PATCH /admin/users/:userId/status` | Activate or deactivate an account. |
| System | `GET /health` | Check server health, uptime, and timestamp. |

Request payload schemas are in `server/src/validators/`. The route files are the source of truth for middleware order and access requirements.

## Real-time events

The socket server authenticates connections using the access token and places the connection in a personal `user:<id>` room. Clients can request entry to a `project:<id>` room; the server verifies project membership before joining.

| Event | Scope | Use |
| --- | --- | --- |
| `notification:new` | User room | Deliver a newly created notification. |
| `task:created` | Project room | Tell connected project boards a task was created. |
| `task:updated` | Project room | Tell clients task details changed. |
| `task:status_updated` | Project room | Synchronize task status/order changes. |
| `task:deleted` | Project room | Remove a deleted task from connected clients. |
| `comment:new` | Project room | Add a task comment to open discussions. |
| `comment:updated` | Project room | Update a changed task comment. |
| `comment:deleted` | Project room | Remove a deleted task comment. |
| `review:created` | Project room | Signal a new review request. |
| `review:updated` | Project room | Signal review detail changes. |
| `review:status_updated` | Project room | Signal a review verdict/status change. |
| `review:comment_new` | Project room | Deliver new review feedback. |
| `snippet:created` | Project room | Signal a new snippet. |
| `snippet:updated` | Project room | Signal snippet changes. |
| `snippet:deleted` | Project room | Signal snippet removal. |
| `activity:new` | Project room | Deliver a new project activity entry. |

Live delivery requires connected clients and only applies to the event types emitted by the server. Initial screen state is still fetched over REST.

## Security design

- **Password storage:** passwords are hashed with bcryptjs. User serialization removes the password hash.
- **Access token:** signed JWT bearer token, short-lived, held in client memory.
- **Refresh session:** HTTP-only cookie; server-side token hash; refresh rotation and logout revocation.
- **Authentication:** protected API routes verify the access token, load the user, and reject inactive accounts.
- **Authorization:** platform role and project membership/role checks run on the server.
- **Input validation:** Zod schemas validate request bodies and selected parameters before controller logic.
- **Abuse controls:** auth and general API rate limiters are configured.
- **HTTP controls:** Helmet headers and credential-aware CORS configuration are enabled.
- **Invitation security:** high-entropy invitation token is hashed before storage and has an expiration.

For a real deployment, use HTTPS, unique production secrets, a least-privilege database identity, a strict allowed-origin list, secure cookie settings, backups, monitoring, and a managed secret store. Development defaults are not suitable for production.

## Testing and build

The repository includes server API tests in `server/src/tests/` and client form tests in `client/src/tests/`. The server test stack uses Vitest and Supertest; the client uses Vitest, React Testing Library, jest-dom, and jsdom.

Run tests:

```bash
npm test
```

Build both apps:

```bash
npm run build
```

The client also has `npm run preview` inside `client/` for previewing a built Vite bundle. A hosted deployment pipeline or CI workflow is not included in this repository.

## Configuration and deployment considerations

| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | No | API port; defaults to `5000`. |
| `NODE_ENV` | No | Runtime mode; defaults to `development`. |
| `MONGODB_URI` (or `MONGO_URI`) | Recommended | MongoDB connection string; local default is `mongodb://127.0.0.1:27017/devcollab`. |
| `JWT_ACCESS_SECRET` | Set explicitly outside local development | Access-token signing secret. |
| `JWT_REFRESH_SECRET` | Set explicitly outside local development | Refresh-token signing secret; use a different value from the access secret. |
| `CLIENT_URL` | No | Allowed client origin; defaults to `http://localhost:5173`. |
| `COOKIE_DOMAIN` | No | Optional refresh-cookie domain. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` | No | Optional SMTP configuration. Invitation links are currently shared manually. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | No | Optional Cloudinary configuration. |

The server loads `server/.env` (and also checks a root `.env`). Do not add secrets to README examples or commit populated environment files.

### Current implementation boundaries

- No database seed is needed. Accounts and project content are created through the application and stored in the configured MongoDB database.
- Invitation delivery is a copyable link; automated email delivery is not part of the default flow.
- Code review information is tracked inside DevCollab; external pull-request merging is not performed by this app.
- Some records update other connected screens through sockets; all screens fetch their initial records through the API.
- The repository includes development/build/test commands but no hosted production deployment or CI/CD configuration.
- `npm run server:clean` removes all data from the database selected by `MONGODB_URI`; it is a destructive maintenance command.

## Resume-ready summary

**DevCollab | Full-Stack Team Collaboration Platform**

Designed and implemented a project-based collaboration application with React, TypeScript, Express, MongoDB, and Socket.IO. Built JWT authentication with rotating, hashed refresh sessions; server-enforced platform and project RBAC; MongoDB-backed project, task, review, comment, snippet, notification, and activity workflows; and authenticated room-based real-time events. Added Zod request validation, rate limiting, security middleware, responsive client flows, and Vitest-based client/server tests.

---

<p align="center"><strong>DevCollab</strong> · Plan clearly. Collaborate in real time. Ship with confidence.</p>
