# DevCollab – Developer Collaboration & Project Management Platform

> **MCA 3rd Semester Minor Project**  
> A production-grade, full-stack collaborative engineering platform designed for software development cohorts and agile developer teams. Features dual-layer role-based access control (RBAC), interactive drag-and-drop Kanban task workflows, in-app peer code reviews with syntax diffs, shared code snippets, and real-time WebSocket communication.

---

## Table of Contents
1. [Project Overview & Engineering Motivation](#1-project-overview--engineering-motivation)
2. [High-Level Application Architecture](#2-high-level-application-architecture)
3. [End-to-End Actual System Workflow](#3-end-to-end-actual-system-workflow)
   - [Phase 1: User Onboarding & Secure Authentication](#phase-1-user-onboarding--secure-authentication)
   - [Phase 2: Project Creation & Ownership Initialization](#phase-2-project-creation--ownership-initialization)
   - [Phase 3: Team Formation & Secure Invitation Links](#phase-3-team-formation--secure-invitation-links)
   - [Phase 4: Agile Task Lifecycle on Drag-and-Drop Kanban](#phase-4-agile-task-lifecycle-on-drag-and-drop-kanban)
   - [Phase 5: Real-Time Discussions & Task History](#phase-5-real-time-discussions--task-history)
   - [Phase 6: In-App Code Review & Verification Workflow](#phase-6-in-app-code-review--verification-workflow)
   - [Phase 7: Knowledge Base & Reusable Code Snippets](#phase-7-knowledge-base--reusable-code-snippets)
   - [Phase 8: Audit Timeline & Notification Center](#phase-8-audit-timeline--notification-center)
   - [Phase 9: Platform Administration & Governance](#phase-9-platform-administration--governance)
4. [How to Use DevCollab Efficiently (Best Practices)](#4-how-to-use-devcollab-efficiently-best-practices)
5. [Role-Based Access Control (RBAC) Matrix](#5-role-based-access-control-rbac-matrix)
6. [Database Schema & Data Models](#6-database-schema--data-models)
7. [Security & Authentication Architecture](#7-security--authentication-architecture)
8. [REST API Endpoint Reference](#8-rest-api-endpoint-reference)
9. [Local Setup, Seeding & Execution Guide](#9-local-setup-seeding--execution-guide)
10. [Demo Credentials (Pre-Seeded)](#10-demo-credentials-pre-seeded)
11. [Automated Test Suite Verification](#11-automated-test-suite-verification)
12. [Project Viva & Technical Defense Guide](#12-project-viva--technical-defense-guide)

---

## 1. Project Overview & Engineering Motivation

### The Problem
Student engineering cohorts and fast-moving developer teams face persistent fragmentation in their tooling:
- Task tracking is separated in bulky enterprise tools (Jira, Trello).
- Pull request reviews are scattered across git hosting accounts.
- Reusable scripts and environment boilerplate live in unstructured pastebins or chat channels.
- Real-time sprint activity is not visible without manual polling or third-party webhooks.

### The DevCollab Solution
DevCollab integrates these functions into a unified, minimalist, Linear-inspired workspace built with modern full-stack web technologies:
- **Centralized Workspaces:** Manage repositories, tasks, team roles, and pull reviews under isolated projects.
- **True Database-Backed Drag & Drop:** Moving a Kanban card optimistically updates the screen and asynchronously persists status and ordering in MongoDB.
- **In-App Peer Code Reviews:** Developers submit branch diffs and pull requests; leads review code line-by-line, add inline feedback, and issue `APPROVED` or `CHANGES_REQUESTED` verdicts before merging.
- **Instant Team Onboarding:** Cryptographically secure 64-character invitation links allow members to join without requiring an external SMTP mail server.
- **Real-Time WebSocket Events:** Socket.IO synchronizes task moves, discussions, code review verdicts, and notifications instantly across all connected members.

---

## 2. High-Level Application Architecture

DevCollab follows a decoupled, three-tier client-server architecture with persistent WebSocket channels:

```mermaid
flowchart TD
    subgraph Client["Frontend Client (React 18 + Vite + Tailwind CSS)"]
        UI["Tailwind UI & Modals"]
        AuthCtx["Auth Context (In-Memory Access Token)"]
        SocketCtx["Socket Context (Authenticated WebSocket)"]
        DND["@dnd-kit Kanban Board"]
        Query["Axios Client (Auto-Refresh Interceptor)"]
    end

    subgraph Gateway["Express 4 + Socket.IO Server (Node.js + TypeScript)"]
        CORS["CORS & Cookie Parser"]
        RateLimit["Rate Limiting & Helmet Headers"]
        AuthMiddleware["JWT & Rotating Refresh Cookie Middleware"]
        RBAC["Dual-Layer RBAC (Platform & Project Level)"]
        RESTRouter["Versioned REST API (/api/v1)"]
        SocketServer["Socket.IO Room Gateway"]
    end

    subgraph Data["Database Layer (MongoDB Atlas)"]
        UserCol["Users & RefreshSessions"]
        ProjCol["Projects & ProjectMembers"]
        TaskCol["Tasks & TaskComments"]
        ReviewCol["CodeReviews & ReviewComments"]
        SnippetCol["CodeSnippets"]
        AuditCol["ActivityLogs & Notifications"]
    end

    UI --> Query
    Query -->|"HTTP (withCredentials: true)"| CORS
    SocketCtx <-->|"WebSocket Handshake (Bearer Token)"| SocketServer
    CORS --> RateLimit --> AuthMiddleware --> RBAC --> RESTRouter
    RESTRouter --> UserCol
    RESTRouter --> ProjCol
    RESTRouter --> TaskCol
    RESTRouter --> ReviewCol
    RESTRouter --> SnippetCol
    RESTRouter --> AuditCol
    SocketServer -.->|"Room Broadcasts (user:id, project:id)"| UI
```

---

## 3. End-to-End Actual System Workflow

Below is the complete lifecycle of how developers and team leads interact with DevCollab from first registration to shipping code:

```mermaid
sequenceDiagram
    autonumber
    actor Dev as Developer
    actor Lead as Project Lead / Owner
    participant Web as DevCollab Client
    participant API as Express REST API
    participant DB as MongoDB Atlas
    participant WS as Socket.IO Server

    Note over Dev,WS: Phase 1: Onboarding & Authentication
    Dev->>Web: Register Account (Name, Email, Password)
    Web->>API: POST /api/v1/auth/register
    API->>DB: Hash password (bcrypt) & Save User
    API->>DB: Save RefreshSession (SHA-256 hash)
    API-->>Web: 201 Created (Access Token in memory + HTTP-only Cookie)

    Note over Lead,WS: Phase 2: Project & Team Setup
    Lead->>Web: Create Project ("Core Platform", PRIVATE)
    Web->>API: POST /api/v1/projects
    API->>DB: Create Project + Auto-assign Lead as OWNER
    Lead->>Web: Invite Member (developer@example.com, Role: DEVELOPER)
    Web->>API: POST /api/v1/projects/:id/invitations
    API->>DB: Store 64-char Invitation Token Hash
    API-->>Web: Generate Copyable Invite Link

    Note over Dev,WS: Phase 3: Invitation Acceptance
    Dev->>Web: Opens Invite Link (/invitations/accept?token=...)
    Web->>API: POST /api/v1/invitations/accept
    API->>DB: Verify Token Hash, Mark ACCEPTED, Create ProjectMember
    API->>WS: Broadcast Member Joined event

    Note over Dev,WS: Phase 4 & 5: Kanban Workflow & Discussions
    Lead->>Web: Create Task ("Implement Token Rotation", Priority: HIGH)
    Web->>API: POST /api/v1/projects/:id/tasks (Assignee: Dev)
    API->>DB: Insert Task document
    API->>WS: Emit task:created to project room
    Dev->>Web: Drag task card from "TODO" to "IN_PROGRESS"
    Web->>API: PATCH /api/v1/tasks/:id/status (status: IN_PROGRESS)
    API->>DB: Update task position & status
    API->>WS: Emit task:status_updated to all members
    Dev->>Web: Add Comment ("Added bcrypt salt verification")
    Web->>API: POST /api/v1/tasks/:id/comments
    API->>WS: Emit comment:new

    Note over Dev,WS: Phase 6: Code Review & Verdict
    Dev->>Web: Drag task to "IN_REVIEW" & Submit Code Review
    Web->>API: POST /api/v1/projects/:id/reviews (diff, branches)
    API->>DB: Store CodeReview document
    API->>WS: Emit review:created
    Lead->>Web: Review Code Diff & Add Line Comments
    Lead->>Web: Issue Verdict: "APPROVE"
    Web->>API: PATCH /api/v1/reviews/:id/status (status: APPROVED)
    API->>WS: Emit review:status_updated
    Dev->>Web: Drag task to "DONE" (Persistence in DB + Broadcast)
```

### Phase-by-Phase Workflow Details

#### Phase 1: User Onboarding & Secure Authentication
1. **Registration:** Users register with Full Name, Email, Password, and Confirm Password. Input validation enforces standard complexity rules (minimum 8 characters, uppercase, lowercase, numbers, and symbols).
2. **Session Generation:** Upon registration or login, the backend issues:
   - A short-lived (15-minute) **JWT Access Token** delivered in the JSON payload, held **in memory** by the client.
   - A long-lived (7-day) **Rotating Refresh Token** stored in a secure, `httpOnly`, `SameSite=lax` cookie.
   - A SHA-256 hash of the refresh token stored in the `RefreshSession` collection in MongoDB.
3. **Session Refresh:** When page refreshes occur or the access token expires, an Axios response interceptor triggers `POST /api/v1/auth/refresh`. The server validates the cookie, rotates the token hash in MongoDB, and issues a fresh access token without user disruption.

#### Phase 2: Project Creation & Ownership Initialization
1. A user clicks **"+ New Project"** from the navigation bar or dashboard.
2. The user specifies Project Name, Description, Repository URL (optional), and Visibility (`PRIVATE` or `PUBLIC`).
3. The server generates a unique URL-friendly project slug (e.g. `core-platform-9x2`).
4. **Automatic Ownership:** The creator is automatically inserted into `ProjectMember` with the **`OWNER`** role.
5. An audit log (`PROJECT_CREATED`) is written to the database.

#### Phase 3: Team Formation & Secure Invitation Links
1. The project owner or maintainer navigates to **Team Management** (`/projects/:id/team`).
2. They enter an email address and select an initial role (`DEVELOPER`, `MAINTAINER`, `VIEWER`, or `OWNER`).
3. The server creates a cryptographically secure 64-character token, hashes it with SHA-256, and stores it with a 7-day expiration.
4. **Instant Link Copying:** An invitation link (`http://localhost:5173/invitations/accept?token=...`) is generated immediately on screen. The lead can copy and send this link directly to collaborators via Discord, Slack, or email without requiring an SMTP service.
5. If the invitee is already registered in the system, an in-app notification is automatically dispatched to their account.
6. When the recipient opens the link and clicks **"Accept & Join"**, the system checks their identity, verifies token expiration, creates their membership, and redirects them to the project workspace.

#### Phase 4: Agile Task Lifecycle on Drag-and-Drop Kanban
1. Members view the Kanban board (`/projects/:id/board`) divided into 4 standard columns:
   - **`TO DO`**
   - **`IN PROGRESS`**
   - **`IN REVIEW`**
   - **`DONE`**
2. Clicking **"+ Add Task"** on any column launches the creation modal with fields for Title, Description, Priority (`LOW`, `MEDIUM`, `HIGH`, `URGENT`), Assignee, Due Date, and Labels.
3. **Drag-and-Drop Operation:** When a user drags a task card between columns:
   - `@dnd-kit` fires an optimistic reorder on the client.
   - An asynchronous `PATCH /api/v1/tasks/:id/status` request is dispatched to the backend.
   - MongoDB updates the task status, position ordering, and `updatedAt` timestamp.
   - If the request fails, the client rolls back the card to its original column gracefully.
   - Socket.IO broadcasts `task:status_updated` to all active members viewing the project.

#### Phase 5: Real-Time Discussions & Task History
1. Clicking any card opens the **Task Detail Drawer**.
2. Members can edit the task description, reassign developers, or adjust priority.
3. The integrated discussion thread allows developers to post progress updates.
4. Authors can edit or delete their own comments. Project owners and maintainers can moderate inappropriate comments.
5. Any comment added immediately triggers a `comment:new` WebSocket event, rendering the message on teammates' open drawers without manual refreshing.

#### Phase 6: In-App Code Review & Verification Workflow
1. Before marking completed features as `DONE`, developers submit code for review under **Code Reviews** (`/projects/:id/reviews`).
2. The developer provides:
   - Review Title and Summary of Changes.
   - Source Branch (e.g. `feat/auth-rotation`) and Target Branch (e.g. `main`).
   - Repository Pull Request link (optional).
   - Code Diff or Snippet text.
   - Designated Reviewer (optional).
3. Reviewers open the review detail view (`/reviews/:reviewId`) to inspect the diff in a dark, syntax-highlighted editor block.
4. Reviewers leave line-specific feedback by specifying file paths and line numbers.
5. **Review Verdict:** Leads or assigned reviewers select:
   - **`Approve Changes` (`APPROVED`)**: Confirms code quality and permits merging into `main`.
   - **`Request Changes` (`CHANGES_REQUESTED`)**: Flags bugs, styling issues, or security flaws for the author to resolve.
6. The status change is persisted in MongoDB and triggers an instant notification to the author.

#### Phase 7: Knowledge Base & Reusable Code Snippets
1. Teams share recurring algorithms, configurations, and boilerplate under **Code Snippets** (`/projects/:id/snippets`).
2. Snippets are categorized by language (`JavaScript`, `TypeScript`, `Python`, `Java`, `C/C++`, `HTML/CSS`, `SQL`, `Bash`, `JSON`).
3. Developers can search snippets by title, content, or programming language.
4. Clicking the **Copy** button copies the exact source code to the system clipboard with visual confirmation.

#### Phase 8: Audit Timeline & Notification Center
1. Every critical project action generates an immutable `ActivityLog` record in MongoDB.
2. The user dashboard displays a live activity feed showing who created tasks, updated statuses, approved code, or joined the team.
3. The top navigation bar houses the real-time **Notification Bell** with unread count badges.
4. Clicking notifications navigates directly to the relevant resource (project, task, or code review).

#### Phase 9: Platform Administration & Governance
1. Platform administrators access the dedicated **Admin Portal** (`/admin`).
2. Administrators monitor platform-wide metrics: total registered users, active vs. suspended accounts, active workspaces, and task completion percentages.
3. Administrators can search users and suspend or reactivate accounts in real time.

---

## 4. How to Use DevCollab Efficiently (Best Practices)

To maximize team velocity and maintain clean development standards, follow these recommended practices:

### 1. Project Organization & Roles
- **Appoint a Maintainer:** Have the project owner delegate day-to-day task triage to a `MAINTAINER`. Maintainers can invite developers and review code without having permissions to delete or archive the project.
- **Enforce Role Least Privilege:** Assign junior developers or guest evaluators the `DEVELOPER` or `VIEWER` role to prevent unauthorized changes to project settings.

### 2. Kanban Sprint Flow
- **Keep WIP (Work In Progress) Low:** Limit cards in `IN_PROGRESS` per developer to 2 tasks to prevent multitasking bottlenecks.
- **Use Priority Flags Wisely:** Reserve `URGENT` for blocking bugs or critical security fixes. Use `MEDIUM` as the default for sprint features.
- **Use Task Labels:** Tag tasks with modular labels (e.g. `frontend`, `backend`, `auth`, `api`) to allow quick filtering on large project boards.

### 3. Code Review Discipline
- **Small, Focused Diffs:** Submit review requests for individual features or bug fixes rather than multi-week code dumps.
- **Clear Branch Naming:** Follow standard branch conventions:
  - `feat/<feature-name>` (e.g. `feat/drag-drop-kanban`)
  - `fix/<bug-name>` (e.g. `fix/cookie-samesite-policy`)
  - `refactor/<module>` (e.g. `refactor/token-service`)
- **Use Verdict Notes:** When requesting changes, specify actionable feedback in the verdict note so the developer knows exactly what to revise.

### 4. Code Snippet Cataloging
- **Centralize Setup Boilerplate:** Store complex Docker configs, database connection helpers, or regex validators in the project snippets section so new team members can copy them in one click.

---

## 5. Role-Based Access Control (RBAC) Matrix

| Capability / Action | Platform ADMIN | Project OWNER | Project MAINTAINER | Project DEVELOPER | Project VIEWER |
|---|:---:|:---:|:---:|:---:|:---:|
| **Access Admin Dashboard** | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Suspend / Activate Users** | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Delete / Archive Project** | ✅ | ✅ | ❌ | ❌ | ❌ |
| **Change Project Settings** | ✅ | ✅ | ✅ | ❌ | ❌ |
| **Invite New Members** | ✅ | ✅ | ✅ | ❌ | ❌ |
| **Change Member Roles** | ✅ | ✅ | ❌ | ❌ | ❌ |
| **Remove Members** | ✅ | ✅ | ❌ | ❌ | ❌ |
| **Create Tasks** | ✅ | ✅ | ✅ | ✅ | ❌ |
| **Update Task Status / Drag & Drop** | ✅ | ✅ | ✅ | ✅ | ❌ |
| **Delete Tasks** | ✅ | ✅ | ✅ | Reporter Only | ❌ |
| **Post Task Comments** | ✅ | ✅ | ✅ | ✅ | ❌ |
| **Delete Any Comment (Moderate)** | ✅ | ✅ | ✅ | Author Only | ❌ |
| **Submit Code Review Request** | ✅ | ✅ | ✅ | ✅ | ❌ |
| **Approve / Request Changes (Verdict)**| ✅ | ✅ | ✅ | If Assigned | ❌ |
| **Create Code Snippets** | ✅ | ✅ | ✅ | ✅ | ❌ |
| **View Project Resources (Read-Only)** | ✅ | ✅ | ✅ | ✅ | ✅ |

---

## 6. Database Schema & Data Models

DevCollab utilizes MongoDB Atlas via Mongoose with strict schema validation, compound indexes, and referential constraints:

```mermaid
erDiagram
    User ||--o{ RefreshSession : "owns sessions"
    User ||--o{ Project : "creates/owns"
    User ||--o{ ProjectMember : "participates in"
    User ||--o{ Task : "assigned/reported"
    User ||--o{ TaskComment : "authors"
    User ||--o{ CodeReview : "requests/reviews"
    User ||--o{ ReviewComment : "leaves feedback"
    User ||--o{ CodeSnippet : "shares"
    User ||--o{ Notification : "receives"
    User ||--o{ ActivityLog : "triggers"

    Project ||--|{ ProjectMember : "has members"
    Project ||--o{ Invitation : "pending invites"
    Project ||--o{ Task : "contains tasks"
    Project ||--o{ CodeReview : "contains reviews"
    Project ||--o{ CodeSnippet : "contains snippets"
    Project ||--o{ ActivityLog : "audit timeline"

    Task ||--o{ TaskComment : "has discussions"
    Task ||--o{ CodeReview : "related PR"
    CodeReview ||--o{ ReviewComment : "inline comments"
```

### Detailed Collection Specifications
1. **`User`**: Account identity, bcrypt password hash (`select: false`), bio, skills, profile URLs, platform role (`USER` | `ADMIN`), and active status (`isActive`).
2. **`RefreshSession`**: Tracks active login sessions with SHA-256 hashed refresh tokens. Equipped with a MongoDB **TTL Index** on `expiresAt` that automatically purges expired sessions without manual cron jobs.
3. **`Project`**: Core project entity with unique URL slug, repository link, visibility (`PRIVATE` | `PUBLIC`), status (`ACTIVE`, `ARCHIVED`, `COMPLETED`), and owner reference.
4. **`ProjectMember`**: Mapping collection with a compound unique index on `{ projectId: 1, userId: 1 }` to guarantee no duplicate memberships.
5. **`Invitation`**: Secure invitation records with 64-char token hashes, role assignment, expiration timestamp (7 days), and status (`PENDING`, `ACCEPTED`, `REVOKED`, `EXPIRED`).
6. **`Task`**: Workflow tasks with compound index `{ projectId: 1, status: 1, position: 1 }`, status enum (`TODO`, `IN_PROGRESS`, `IN_REVIEW`, `DONE`), priority enum (`LOW`, `MEDIUM`, `HIGH`, `URGENT`), and assignee reference.
7. **`TaskComment`**: Discussions associated with a specific task, referencing author and timestamp.
8. **`CodeReview`**: Peer reviews storing git diffs, branch references, review status (`PENDING`, `APPROVED`, `CHANGES_REQUESTED`), and assigned reviewers.
9. **`ReviewComment`**: Line-by-line feedback linking to a code review with optional file path and line number.
10. **`CodeSnippet`**: Source code blocks indexed by language and title.
11. **`Notification`**: Targeted user alerts with read states, notification types, and navigation targets.
12. **`ActivityLog`**: Immutable server-generated audit records storing actor ID, action type, entity type, and metadata.

---

## 7. Security & Authentication Architecture

DevCollab enforces defence-in-depth security across every layer:

```text
[ Browser / React App ]
      │
      ├── Memory: Short-Lived JWT Access Token (15 min)
      └── HTTP-Only Secure Cookie: Rotating Refresh Token (7 days)
            │
            ▼ (HTTPS / TLS)
[ Express API Gateway ]
      ├── Helmet Security Headers
      ├── Express Rate Limiting (Brute-force protection on /auth)
      ├── CORS Whitelist (Only authorized client origin allowed)
      ├── Zod Request Schema Validation
      ├── JWT Verification & User Status Verification
      └── Dual-Layer RBAC Authorization Middleware
            │
            ▼
[ MongoDB Database ]
      ├── Bcrypt Password Hashing (12 salt rounds)
      ├── SHA-256 Hashed Refresh Tokens (Secrets never stored in plain text)
      └── TTL Purge Indexes
```

### Key Security Implementations
- **No Plain-Text Secrets:** Passwords hashed with bcrypt (salt rounds = 12). Refresh tokens and invitation tokens are hashed with SHA-256 before storage in MongoDB.
- **In-Memory Access Tokens:** Access tokens are stored strictly in JavaScript runtime memory on the frontend—never in `localStorage` or `sessionStorage`—eliminating persistent token theft via Cross-Site Scripting (XSS).
- **HTTP-Only Cookies:** Refresh tokens are delivered via `httpOnly`, `Secure` (in production), `SameSite=lax` cookies inaccessible to malicious client scripts.
- **Refresh Token Rotation & Revocation:** Every call to `/api/v1/auth/refresh` invalidates the old refresh token session and generates a new one. Logging out immediately revokes the active session in the database.
- **Rate Limiting:** Authentication routes are guarded with `express-rate-limit` to prevent brute-force credential stuffing.
- **Sanitized Error Responses:** Centralized error-handling middleware catches validation errors and database exceptions without leaking stack traces or connection strings in production.

---

## 8. REST API Endpoint Reference

All endpoints are versioned under `/api/v1`.

### Authentication (`/api/v1/auth`)
| Method | Endpoint | Description | Access |
|---|---|---|---|
| `POST` | `/api/v1/auth/register` | Register new user account | Public |
| `POST` | `/api/v1/auth/login` | Authenticate with email/password | Public |
| `POST` | `/api/v1/auth/refresh` | Rotate refresh token and get new access token | Cookie Required |
| `POST` | `/api/v1/auth/logout` | Revoke refresh session and clear cookie | Authenticated |
| `GET` | `/api/v1/auth/me` | Fetch authenticated user profile | Authenticated |
| `POST` | `/api/v1/auth/change-password` | Update account password | Authenticated |

### Projects & Team (`/api/v1`)
| Method | Endpoint | Description | Access |
|---|---|---|---|
| `POST` | `/api/v1/projects` | Create a new project (auto-assigned as OWNER) | Authenticated |
| `GET` | `/api/v1/projects` | List projects user belongs to | Authenticated |
| `GET` | `/api/v1/projects/:projectId` | Fetch project details and resource counts | Member / Admin |
| `PATCH` | `/api/v1/projects/:projectId` | Update project details | Maintainer+ |
| `POST` | `/api/v1/projects/:projectId/archive` | Archive project | Owner |
| `POST` | `/api/v1/projects/:projectId/unarchive` | Unarchive / restore project to active | Owner |
| `DELETE` | `/api/v1/projects/:projectId` | Cascade delete project and associated data | Owner |
| `GET` | `/api/v1/projects/:projectId/members` | List project members and roles | Member / Admin |
| `POST` | `/api/v1/projects/:projectId/invitations` | Generate secure invitation link | Maintainer+ |
| `GET` | `/api/v1/projects/:projectId/invitations` | List pending invitations | Maintainer+ |
| `POST` | `/api/v1/invitations/accept` | Accept invitation using secure token | Authenticated |
| `DELETE` | `/api/v1/projects/:projectId/invitations/:id` | Revoke a pending invitation | Maintainer+ |
| `PATCH` | `/api/v1/projects/:projectId/members/:id` | Update member role | Owner |
| `DELETE` | `/api/v1/projects/:projectId/members/:id` | Remove member from project | Owner |

### Tasks & Kanban Board (`/api/v1`)
| Method | Endpoint | Description | Access |
|---|---|---|---|
| `POST` | `/api/v1/projects/:projectId/tasks` | Create new task in a Kanban column | Developer+ |
| `GET` | `/api/v1/projects/:projectId/tasks` | List project tasks with filters | Member / Admin |
| `GET` | `/api/v1/tasks/:taskId` | Fetch task details with assignee & reporter | Member / Admin |
| `PATCH` | `/api/v1/tasks/:taskId` | Update title, description, assignee, priority | Developer+ |
| `PATCH` | `/api/v1/tasks/:taskId/status` | Persist Kanban drag-and-drop column move | Developer+ |
| `DELETE` | `/api/v1/tasks/:taskId` | Delete task | Maintainer / Reporter |
| `GET` | `/api/v1/tasks/:taskId/comments` | Fetch discussion comments | Member / Admin |
| `POST` | `/api/v1/tasks/:taskId/comments` | Post comment and emit WebSocket event | Developer+ |
| `PATCH` | `/api/v1/comments/:commentId` | Edit comment content | Author Only |
| `DELETE` | `/api/v1/comments/:commentId` | Delete comment | Author / Maintainer |

### Code Reviews (`/api/v1`)
| Method | Endpoint | Description | Access |
|---|---|---|---|
| `POST` | `/api/v1/projects/:projectId/reviews` | Submit code review request with diff | Developer+ |
| `GET` | `/api/v1/projects/:projectId/reviews` | List code reviews with status filter | Member / Admin |
| `GET` | `/api/v1/reviews/:reviewId` | Fetch review details and inline comments | Member / Admin |
| `PATCH` | `/api/v1/reviews/:reviewId` | Edit review request details | Author Only |
| `PATCH` | `/api/v1/reviews/:reviewId/status` | Issue review verdict (APPROVED / CHANGES_REQUESTED) | Reviewer / Maintainer |
| `POST` | `/api/v1/reviews/:reviewId/comments` | Add line-by-line review comments | Developer+ |

### Code Snippets (`/api/v1`)
| Method | Endpoint | Description | Access |
|---|---|---|---|
| `POST` | `/api/v1/projects/:projectId/snippets` | Save new code snippet | Developer+ |
| `GET` | `/api/v1/projects/:projectId/snippets` | Search snippets by title or language | Member / Admin |
| `GET` | `/api/v1/snippets/:snippetId` | Fetch code snippet details | Member / Admin |
| `PATCH` | `/api/v1/snippets/:snippetId` | Update snippet code or language | Author Only |
| `DELETE` | `/api/v1/snippets/:snippetId` | Delete snippet | Author / Maintainer |

### Notifications & Dashboard (`/api/v1`)
| Method | Endpoint | Description | Access |
|---|---|---|---|
| `GET` | `/api/v1/notifications` | Fetch user notifications and unread count | Authenticated |
| `PATCH` | `/api/v1/notifications/:id/read` | Mark single notification as read | Authenticated |
| `PATCH` | `/api/v1/notifications/read-all` | Mark all notifications as read | Authenticated |
| `GET` | `/api/v1/dashboard/overview` | Fetch user project metrics & activity feed | Authenticated |
| `GET` | `/api/v1/dashboard/analytics` | Fetch priority breakdown & distribution | Authenticated |

### Platform Administration (`/api/v1/admin`)
| Method | Endpoint | Description | Access |
|---|---|---|---|
| `GET` | `/api/v1/admin/dashboard` | Fetch global platform metrics | Platform ADMIN |
| `GET` | `/api/v1/admin/users` | List, search, and filter all registered users | Platform ADMIN |
| `PATCH` | `/api/v1/admin/users/:userId/status` | Suspend or activate user account | Platform ADMIN |

---

## 9. Local Setup, Seeding & Execution Guide

### Prerequisites
- **Node.js:** v18.0.0 or higher (v20+ recommended)
- **npm:** v9.0.0 or higher
- **MongoDB:** MongoDB Atlas cluster or local MongoDB instance

### Step 1: Install Dependencies
Install dependencies for both client and server from the root directory:
```bash
npm run install:all
```
*(Or navigate into `server` and `client` individually and run `npm install`)*

### Step 2: Configure Environment Variables
The application reads its environment configuration from `server/.env`. A pre-configured file is already in place. Verify or update it if needed:

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.mongodb.net/devcollab?retryWrites=true&w=majority
JWT_ACCESS_SECRET=devcollab_super_secret_jwt_access_key_2026_x98f2_secure
JWT_REFRESH_SECRET=devcollab_super_secret_jwt_refresh_key_2026_q71m4_secure
CLIENT_URL=http://localhost:5173
COOKIE_DOMAIN=localhost
```

### Step 3: Seed the Database
Populate the database with realistic demo accounts, sample projects, Kanban tasks across all columns, code reviews, comments, and snippets:
```bash
cd server
npm run seed
```

### Step 4: Run the Application
Open two terminal windows:

**Terminal 1: Start Backend Server (Port 5000)**
```bash
cd server
npm run dev
```

**Terminal 2: Start Frontend Client (Port 5173)**
```bash
cd client
npm run dev
```

Open your browser and visit **`http://localhost:5173`**.

---

## 10. Demo Credentials (Pre-Seeded)

The database seed script sets up 4 accounts for testing all role capabilities:

| Role | Name | Email | Password | What You Can Test |
|---|---|---|---|---|
| **Platform Admin** | System Administrator | `admin@devcollab.io` | `Password@123` | Access `/admin`, suspend/reactivate users, view global platform metrics. |
| **Project Owner** | Alex Rivera | `alex@devcollab.io` | `Password@123` | Full project control of "DevCollab Core Platform", invite members, change roles, archive project. |
| **Maintainer** | Sarah Chen | `sarah@devcollab.io` | `Password@123` | Full control of "CloudSync Microservices", review code diffs, approve/request changes. |
| **Developer** | Marcus Vance | `marcus@devcollab.io` | `Password@123` | Drag-and-drop tasks on Kanban, post comments, submit code reviews, save snippets. |

---

## 11. Automated Test Suite Verification

DevCollab includes automated test suites covering backend integration boundaries and frontend form validation:

### Backend Integration Tests (Vitest + Supertest)
Runs 18 end-to-end tests validating authentication, password complexity, duplicate rejection, RBAC boundary enforcement, task status database persistence, and review approvals:
```bash
cd server
npm test
```
*Result: 18 / 18 tests passing.*

### Frontend Unit Tests (Vitest + React Testing Library)
Validates login inputs, registration form fields, password mismatch checks, and complexity enforcement:
```bash
cd client
npm test
```
*Result: 4 / 4 tests passing.*

### Run All Tests Together
From the root directory:
```bash
npm run test
```

---

## 12. Project Viva & Technical Defense Guide

This section provides quick answers to common technical questions asked during MCA viva examinations:

### Q1: Why use both Access Tokens and Refresh Tokens?
**Answer:** A short-lived JWT access token (15 min) kept in memory minimizes the exposure window if intercepted and prevents database lookups on every request. The long-lived rotating refresh token (7 days) stored in a secure `httpOnly` cookie allows users to stay logged in across page refreshes. Every refresh rotates the session hash in MongoDB, allowing immediate revocation if a session is compromised.

### Q2: How does the Kanban drag-and-drop ensure data consistency?
**Answer:** The frontend uses `@dnd-kit`. When a card is dropped, the client updates the column optimistically for zero lag, then dispatches `PATCH /api/v1/tasks/:taskId/status` to MongoDB. If the API returns an error, the client rolls back the card to its original position. Once saved, Socket.IO emits `task:status_updated` so all other connected project members see the move in real time without refreshing.

### Q3: Why store tokens as hashes in MongoDB?
**Answer:** If the database is ever compromised via SQL/NoSQL injection or an unauthorized dump, plain-text tokens would allow attackers to impersonate active user sessions. Storing SHA-256 hashes ensures that dumped tokens cannot be used to forge requests or hijack refresh sessions.

### Q4: How is Role-Based Access Control enforced securely?
**Answer:** RBAC is enforced on the backend via Express middleware (`requireProjectMember`, `requireProjectRole`, and `requirePlatformRole`), not just by hiding UI buttons in React. If a user attempts to call `DELETE /api/v1/projects/:id` without having the `OWNER` role, the server rejects the request with HTTP `403 Forbidden`.

### Q5: What is the purpose of the MongoDB compound unique index on ProjectMember?
**Answer:** The index `{ projectId: 1, userId: 1 }` with `{ unique: true }` enforces at the database engine level that a user can never be added to the same project more than once, preventing race conditions during concurrent invitation acceptances.
