# Course Management & Evaluation Sign-Up System

> **Note**: This project is a local implementation archive of a personal coursework project.

A full-stack web application for academic environments covering course administration, presentation/evaluation slot scheduling, and grading. It provides role-based workflows for students, teaching staff, and administrators, backed by a RESTful API (Node.js/Express with JWT authentication) and a React single-page interface.

---

## Table of Contents

- [Course Management \& Evaluation Sign-Up System](#course-management--evaluation-sign-up-system)
  - [Table of Contents](#table-of-contents)
  - [Overview](#overview)
  - [Key Features](#key-features)
    - [Student Portal](#student-portal)
    - [Teaching Staff / Instructor Portal](#teaching-staff--instructor-portal)
    - [Administrator Portal](#administrator-portal)
    - [Public \& Discovery Access](#public--discovery-access)
    - [Implementation Status](#implementation-status)
  - [System Architecture](#system-architecture)
  - [Technology Stack](#technology-stack)
    - [Frontend](#frontend)
    - [Backend](#backend)
    - [Cloud Infrastructure \& Deployment](#cloud-infrastructure--deployment)
  - [Project Structure](#project-structure)
  - [Data Model \& Test Data](#data-model--test-data)
  - [Ports \& Environments](#ports--environments)
  - [API Overview](#api-overview)
    - [Conventions](#conventions)
    - [Public Endpoints (`/api/open`)](#public-endpoints-apiopen)
    - [Secure Endpoints (`/api/secure`)](#secure-endpoints-apisecure)
    - [Admin Endpoints (`/api/admin`)](#admin-endpoints-apiadmin)
    - [Unknown Routes](#unknown-routes)
    - [Business Rules \& Validation](#business-rules--validation)
  - [Frontend Routes](#frontend-routes)
  - [Security \& Authentication](#security--authentication)
  - [Getting Started](#getting-started)
    - [Prerequisites](#prerequisites)
    - [Data Seeding](#data-seeding)
    - [Backend Setup](#backend-setup)
    - [Frontend Setup](#frontend-setup)
    - [Running the Application](#running-the-application)
  - [Configuration](#configuration)
  - [Cloud Deployment (AWS EC2)](#cloud-deployment-aws-ec2)
    - [Port Configuration \& Network Mapping](#port-configuration--network-mapping)
    - [AWS Security Group Inbound Rules](#aws-security-group-inbound-rules)
    - [Deployment Paths](#deployment-paths)
    - [Server Provisioning](#server-provisioning)
    - [Backend Service (systemd)](#backend-service-systemd)
    - [Nginx (Static Frontend + API Reverse Proxy)](#nginx-static-frontend--api-reverse-proxy)
    - [Verification](#verification)
    - [Release, Backup \& Rollback](#release-backup--rollback)
  - [Data Storage \& Resilience](#data-storage--resilience)
  - [Troubleshooting](#troubleshooting)
  - [Known Limitations \& Hardening Checklist](#known-limitations--hardening-checklist)
    - [Hardening applied](#hardening-applied)
    - [Remaining limitations](#remaining-limitations)
  - [Changelog](#changelog)
    - [2026-12-02 – Bug fixes, security hardening and code cleanup （base on original course project）](#2026-12-02--bug-fixes-security-hardening-and-code-cleanup-base-on-original-course-project)
  - [License](#license)

---

## Overview

In academic environments, scheduling student presentations, milestone reviews, and lab demonstrations often introduces administrative overhead and scheduling conflicts. This Course Management System centralizes and automates:

- **Course & Roster Management**: Organizing courses, term codes, sections, and member rosters (including bulk CSV import).
- **Dynamic Sign-up Sheets**: Configuring time slots with customizable durations, capacity limits, and sign-up/cancellation time rules.
- **Slot Booking & Conflict Prevention**: Enabling students to discover and reserve available slots while enforcing capacity limits, rejecting duplicate sign-ups, and preventing overlapping slots.
- **Integrated Grading Mode**: Providing instructors with a focused interface to evaluate student presentations, record marks with bonus/penalty adjustments, add comments, and review the change history of a grade.
- **Role-Based Access Control (RBAC)**: Enforcing authorization across the `student`, `teacher` (instructor/teaching assistant) and `admin` roles.

---

## Key Features

### Student Portal
- **Sign-up Dashboard**: View your own sign-ups with date/time, status, grade breakdown and instructor comments.
- **Time Slot Booking**: Browse available slots with remaining capacity and sign up after a confirmation dialog.
- **Booking Management**: Cancel upcoming sign-ups, subject to the cancellation cut-off rule (see [Business Rules](#business-rules--validation)).
- **Academic Progress**: See mark, bonus, penalty, final mark and instructor feedback once graded.

### Teaching Staff / Instructor Portal
- **Course Administration**: Create, edit and delete courses (course code, term code, section, course name, teacher). Course codes follow the format `ABC1234` (3 uppercase letters + 4 digits).
- **Roster Management**: Add and remove members individually or import a roster in bulk from a CSV file.
- **Sign-up Sheet Generator**: Create sign-up sheets per course and generate time slots from a start time, slot duration, number of slots and per-slot capacity.
- **Slot Management**: Update or delete individual slots; overlapping slots are rejected.
- **Interactive Grading Mode**:
  - "Current slot" detection for the session in progress.
  - Grade entry with mark, bonus, penalty and comment; the final mark is calculated automatically.
  - Per-grade audit history showing the last modifier, timestamps and the accumulated comment trail.

### Administrator Portal
- **User Management**: List all users (password hashes are never returned).
- **Role Assignment**: Change a user's role between `student`, `teacher` and `admin`.
- **Credential Governance**: Reset a user's password; the user is forced to change it at the next login.
- **Course Creation**: Create courses on behalf of teachers.

### Public & Discovery Access
- **System Overview**: Public landing page showing a feature overview plus the application version and description served by `GET /api/open/app-info` from `server/data/app-config.json`.
- **Sheet Discovery**: Search and view sign-up sheets and their slots without logging in (filter by course code or teacher name).

### Implementation Status

Only implemented functionality is exposed. Earlier placeholder endpoints that returned a fake success (`"Implementation pending"`) have been removed, so requests to them now return a JSON `404`. The following are **not available**: public registration, logout and token-validation endpoints, public course listing, profile read/update, course enrollment, per-user and per-course grade endpoints, administrator user create/update/delete/status, administrator course and sheet overviews, system statistics and data cleanup. Logout is handled client-side by discarding the token.

---

## System Architecture

The project is structured as a decoupled client-server architecture:

```
┌────────────────────────────────────────────────────────┐
│                   React 19 SPA (Vite)                  │
│  - React Router v7 (Public & Protected RBAC Routes)    │
│  - Axios Client (JWT Request/Response Interceptors)    │
│  - Auth Context (token + user kept in localStorage)    │
└───────────────────────────┬────────────────────────────┘
                            │ HTTP / REST (JSON), base path /api
                            │ Vite proxy (dev) / Nginx (production)
┌───────────────────────────▼────────────────────────────┐
│                  Node.js / Express API                 │
│  - helmet security headers, CORS only if configured    │
│  - JSON body parsing (10 MB limit)                     │
│  - Auth: JWT generation/verification, bcrypt hashing   │
│  - Middleware: role guards, login rate limiting        │
│  - Routers: /api/open, /api/secure, /api/admin         │
│  - Serves client/dist when it exists                   │
└───────────────────────────┬────────────────────────────┘
                            │ Read-modify-write of JSON files
┌───────────────────────────▼────────────────────────────┐
│               Data Persistence Layer                   │
│  - JSON files in server/data (via dataManager.js)      │
│  - Collections: users, courses, signupSheets, signups  │
└────────────────────────────────────────────────────────┘
```

---

## Technology Stack

### Frontend
- **Framework**: React 19 (`react`, `react-dom`)
- **Build Tool**: Vite 7
- **Routing**: React Router DOM v7
- **HTTP Client**: Axios with automatic JWT injection and a global 401 handler
- **Styling**: Plain CSS files, one per page/component
- **Tooling**: ESLint 9 (`npm run lint`)

### Backend
- **Runtime**: Node.js
- **Web Framework**: Express.js 4
- **Authentication**: JSON Web Tokens (`jsonwebtoken`), password hashing with `bcrypt` (10 salt rounds)
- **Middleware**: `helmet` (security headers), `cors` (opt-in), `dotenv` (optional `server/.env`), built-in JSON/urlencoded parsers, a custom in-memory login rate limiter, and custom regex-based validators and sanitizers (`server/utils/validation.js`)
- **Storage**: File-based JSON via a custom data manager (no database server)
- **Dev tooling**: `nodemon`

### Cloud Infrastructure & Deployment
- **Cloud Provider**: Amazon Web Services (AWS) EC2
- **Reverse Proxy & Web Server**: Nginx (standard reference setup, see [Cloud Deployment](#cloud-deployment-aws-ec2))
- **Process Manager**: systemd
- **OS Environment**: Linux (Ubuntu LTS)

---

## Project Structure

```plaintext
.
├── client/                     # Frontend application (React + Vite)
│   ├── img/                    # Front-end image assets (contents git-ignored)
│   ├── src/
│   │   ├── assets/             # Static assets bundled by Vite
│   │   ├── components/         # Reusable UI components & modals
│   │   │   ├── AuditHistoryModal.jsx    # Grade audit history modal
│   │   │   ├── CancelConfirmModal.jsx   # Sign-up cancellation confirmation
│   │   │   ├── CreateCourseModal.jsx    # Course creation modal
│   │   │   ├── EditCourseModal.jsx      # Course edit modal
│   │   │   ├── GradeEntryModal.jsx      # Grading input modal
│   │   │   ├── ImportCSVModal.jsx       # Bulk roster CSV import
│   │   │   ├── ManageMembersModal.jsx   # Add/remove course members
│   │   │   ├── PasswordResetModal.jsx   # Admin password reset
│   │   │   ├── ProtectedRoute.jsx       # Client-side RBAC route guard
│   │   │   ├── RoleChangeModal.jsx      # Admin role change
│   │   │   └── SignupConfirmModal.jsx   # Sign-up confirmation
│   │   ├── context/
│   │   │   ├── AuthContext.jsx          # AuthProvider: session state & authentication
│   │   │   ├── AuthState.js             # React context object
│   │   │   └── useAuth.js               # useAuth() hook
│   │   ├── pages/                       # Application view pages
│   │   │   ├── AdminUsersPage.jsx       # Admin user management
│   │   │   ├── BrowseSlots.jsx          # Student slot discovery & booking
│   │   │   ├── ChangePasswordPage.jsx   # Password change (forced on first login)
│   │   │   ├── Dashboard.jsx            # Role-aware landing page after login
│   │   │   ├── GradingMode.jsx          # Instructor grading interface
│   │   │   ├── HomePage.jsx             # Public landing page
│   │   │   ├── LoginPage.jsx            # User authentication page
│   │   │   ├── SearchPage.jsx           # Public sheet search
│   │   │   ├── SheetDetailsPage.jsx     # Sign-up sheet schedule breakdown
│   │   │   ├── StudentDashboard.jsx     # Student sign-ups and grades
│   │   │   └── TADashboard.jsx          # Instructor course & sheet management
│   │   ├── services/
│   │   │   └── api.js                   # Axios instance, interceptors, API groups
│   │   ├── utils/                       # Shared helpers (dateTime.js: local-timezone date/time formatting)
│   │   ├── App.jsx                      # Route definitions
│   │   └── main.jsx                     # Application entry point
│   ├── eslint.config.js
│   ├── index.html
│   ├── package.json
│   └── vite.config.js                   # Vite config; dev proxy /api -> localhost:3000
│
├── server/                     # Backend REST API (Node.js + Express)
│   ├── auth/
│   │   └── jwt.js                       # JWT generation and token verification
│   ├── data/                            # Runtime JSON data (git-ignored except app-config.json)
│   │   └── app-config.json              # Application name, version, description, features
│   ├── middleware/
│   │   ├── auth.js                      # Token authentication & RBAC middleware
│   │   └── rateLimit.js                 # In-memory rate limiter (used for login)
│   ├── routes/
│   │   ├── open.js                      # Public endpoints (login, search, app-info)
│   │   ├── secure.js                    # Authenticated endpoints (student & teacher)
│   │   └── admin.js                     # Administrator-only endpoints
│   ├── utils/
│   │   ├── dataManager.js               # JSON file storage manager
│   │   └── validation.js                # Regex-based sanitizers & business-rule validators
│   ├── package.json
│   └── server.js                        # Express entry point: middleware, routing, startup
│
├── ai-prompts.txt              # Record of AI-assisted prompts used during development
├── .gitignore
└── README.md
```

---

## Data Model & Test Data

The application stores its data as JSON arrays in `server/data/`. Apart from `app-config.json`, **these files are git-ignored and are not shipped with the repository**; they must be provisioned (see [Data Seeding](#data-seeding)).

> **Test data**: the datasets used for development and testing (users, courses, sign-up sheets and sign-ups) were **randomly generated from the schemas below**. They are fictional, contain no real personal information, and are not committed to the repository.

All records use string IDs generated by `Date.now().toString(36)` plus a random suffix, unless noted. Timestamps are ISO-8601 strings.

| File | Record fields |
| :--- | :--- |
| `users.json` | `id`, `email` (login name, unique), `password` (**bcrypt hash**), `firstName`, `lastName`, optional `name` (full name, used by teacher-name search), `role` (`student` \| `teacher` \| `admin`), `memberId` (exactly 8 alphanumeric characters), `firstLogin` (boolean; `true` forces a password change), `createdAt`, `updatedAt` |
| `courses.json` | `id`, `courseCode` (`^[A-Z]{3}[0-9]{4}$`, e.g. `ABC1234`), `termCode` (1–9999), `courseName` (≤100 chars), `section` (1–99), `teacherId` (→ `users.id`), `members[]` (`{ memberId, firstName, lastName, role }`), `createdBy`, `createdByRole`, `createdAt`, `updatedAt` |
| `signupSheets.json` | `id`, `courseId` (→ `courses.id`), `termCode`, `section`, `assignmentName`, `notBefore`, `notAfter` (optional), `slots[]`, `createdBy`, `createdByRole`, `createdAt`, `updatedAt` |
| slot (inside `slots[]`) | `id`, `slotNumber`, `start`, `end`, `duration` (minutes, 1–240), `maxMembers` (1–99), `signedUpMembers[]` (user IDs), `createdAt` |
| `signups.json` | `id` (e.g. `signup001`), `sheetId`, `slotId`, `userId`, `signupTime`, `status` (`active` \| `cancelled`), `cancelTime` (when cancelled), `mark`, `bonus`, `penalty`, `finalMark`, `comment`, `gradedBy`, `gradedTime`, `lastModifiedBy`, `lastModified` (grade fields are `null`/absent until graded) |

Relationships: a course has one teacher and many members; a sign-up sheet belongs to one course (unique `assignmentName` per term/section); a sheet has many slots; a sign-up links one user to one slot and carries that student's grade. Sheets do not store their own course code; it is read from their course. Courses created before course codes were introduced have no `courseCode`: they display as `N/A` and the edit form requires a valid code before they can be saved.

`server/data/app-config.json` is the only committed data file. It provides the values returned by `GET /api/open/app-info` (`name`, `version`, `description`, `features`, `contactEmail`). Its `settings` block is not read by the code; the sign-up and cancellation time rules are hard-coded (see [Business Rules](#business-rules--validation)).

---

## Ports & Environments

| Environment | Component | Address | Source |
| :--- | :--- | :--- | :--- |
| Local | Vite dev server | `http://localhost:5173` | Vite default |
| Local | Express API | `http://localhost:3000` | `process.env.PORT \|\| 3000` in `server/server.js` |
| Local | Dev proxy | `/api/*` on `5173` → `http://localhost:3000` | `client/vite.config.js` |
| Cloud | Nginx (public) | `80` / `443` | Standard HTTP/HTTPS ports |
| Cloud | Express API (internal) | `3000` | Same default as local; not exposed publicly |
| Cloud | SSH | `22` | Standard; restrict by source IP |

Local ports are taken directly from the code and configuration. Cloud ports follow standard conventions because the repository does not define a deployment-specific port.

---

## API Overview

The API is served by Express under three prefixes: `/api/open` (public), `/api/secure` (JWT required) and `/api/admin` (JWT + `admin` role). Every endpoint listed here is implemented; anything else under `/api` returns `404` (see [Unknown Routes](#unknown-routes)).

### Conventions

- **Authentication**: send `Authorization: Bearer <token>`; tokens come from `POST /api/open/auth/login` and expire after 24 hours.
- **Success responses** are JSON, usually `{ "success": true, "message": "...", "data": ... }`. Some `/api/secure` endpoints (sign-up, grading) use a slightly different shape, for example `{ "success": true, "signup": {...}, "slot": {...} }` or `{ "message": "...", "grade": {...} }`.
- **Error responses** are JSON with an `error` and/or `message` field and a meaningful HTTP status.

| Status | Meaning |
| :--- | :--- |
| `400` | Validation failure, malformed JSON body, or business-rule violation |
| `401` | Missing, invalid or expired token; invalid email/password on login |
| `403` | Insufficient role, or password change required (`firstLogin`) |
| `404` | Resource or endpoint not found |
| `409` | Conflict (duplicate course/sheet, inactive sign-up) |
| `413` | Request body larger than 10 MB |
| `429` | Too many failed login attempts (includes a `Retry-After` header) |
| `500` | Unexpected server error |

### Public Endpoints (`/api/open`)

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/app-info` | Application name, version, description, features, contact email |
| `POST` | `/auth/login` | Body `{ email, password }`; returns `{ user, token, expiresIn, requirePasswordChange }`. Rate limited, see [Business Rules](#business-rules--validation) |
| `GET` | `/signup-sheets` | List sheets enriched with course/teacher info; optional `courseCode`, `teacherName` filters |
| `GET` | `/signup-sheets/search` | Required query `course=TERMCODE[-SECTION]` |
| `GET` | `/signup-sheets/:id` | Sheet details with slots (`slotId`, ISO `start`/`end`, capacity, booked student). Clients should format `start`/`end` in the viewer's timezone; `slotDate`, `startTime` and `endTime` are server-side conveniences (UTC date, server-local times) |

### Secure Endpoints (`/api/secure`)

All routes require a valid token **and** a completed first-login password change. Student-facing routes accept any authenticated user (no student-only check); routes marked *Teacher* accept the `teacher` and `admin` roles, except the grading routes, which accept **`teacher` only**.

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `PUT` | `/profile/password` | Any | Change password (the only route allowed while `firstLogin` is `true`) |
| `GET` | `/my-signups` | Any | Current user's sign-ups with sheet, slot and grade info |
| `GET` | `/available-slots` | Any | Slots the user can still sign up for |
| `GET` | `/signup-sheets` | Any | Sheets with slot availability for the current user |
| `POST` | `/signups` | Any | Body `{ sheetId, slotId }`; reserve a slot |
| `DELETE` | `/signups/:id` | Any | Cancel a sign-up (status becomes `cancelled`) |
| `GET` | `/teachers` | Teacher | List teachers for course creation |
| `GET` | `/courses` | Teacher | Courses created by the current user |
| `POST` | `/courses` | Teacher | Create a course; body `{ courseCode, termCode, courseName, section, teacherId? }`. `400` for an invalid or missing course code; `409` if the term + section already has a course with the same name or code |
| `PUT` | `/courses/:id` | Teacher | Update a course |
| `DELETE` | `/courses/:id` | Teacher | Delete a course |
| `POST` | `/courses/:id/members` | Teacher | Add members |
| `DELETE` | `/courses/:id/members` | Teacher | Remove members |
| `POST` | `/courses/:id/members/import` | Teacher | Bulk import members from CSV |
| `GET` | `/teacher/signup-sheets` | Teacher | Sheets for the teacher's courses |
| `POST` | `/signup-sheets` | Teacher | Create a sheet (`409` on duplicate assignment name) |
| `DELETE` | `/signup-sheets/:id` | Teacher | Delete a sheet |
| `POST` | `/signup-sheets/:id/slots` | Teacher | Generate slots (`start`, `slotDuration`, `numSlots`, `maxMembers`); overlaps rejected |
| `PUT` | `/signup-sheets/:sheetId/slots/:slotId` | Teacher | Update a slot |
| `DELETE` | `/signup-sheets/:sheetId/slots/:slotId` | Teacher | Delete a slot |
| `GET` | `/grading/sheets/:sheetId/current-slot` | Teacher only | Slot currently in progress |
| `GET` | `/grading/sheets/:sheetId/slots/:slotId` | Teacher only | Members of a slot with grade info |
| `PUT` | `/grading/grades/:signupId` | Teacher only | Body `{ mark, bonus, penalty, comment }` |
| `GET` | `/grading/audit/:signupId` | Teacher only | Grade history for a sign-up |

### Admin Endpoints (`/api/admin`)

All routes require a valid token with the `admin` role.

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/users` | List all users (password hashes excluded) |
| `PUT` | `/users/:id/role` | Body `{ role }` with `student`, `teacher` or `admin` |
| `PUT` | `/users/:id/password` | Body `{ newPassword }`; sets `firstLogin = true` |
| `POST` | `/courses` | Create a course (same body and validation as the teacher route) |

### Unknown Routes

Any other path under `/api` returns `404` with `{ "success": false, "error": "API endpoint not found" }`. The earlier placeholder endpoints (public registration, logout, token validation, public course listing, profile read/update, `/teacher/*` aliases, most administrator routes) and the unauthenticated pre-split `/api/*` routes have been removed.

### Business Rules & Validation

| Rule | Value |
| :--- | :--- |
| Login rate limit | After `LOGIN_RATE_LIMIT_MAX` (default 10) failed attempts for the same IP + email within the window (default 15 min), further logins return `429`; successful logins are not counted. A looser per-IP cap (10× the limit) also applies. State is in memory and resets on restart |
| Sign-up cut-off | A slot must start at least **1 hour** in the future |
| Cancellation cut-off | A sign-up can be cancelled only if the slot starts at least **2 hours** from now; users can cancel only their own sign-ups |
| Duplicate sign-up | A user cannot hold two active sign-ups for the same slot |
| Capacity | Sign-up is rejected when `signedUpMembers.length >= maxMembers` |
| Deletion guards | A sheet or slot that already has sign-ups cannot be deleted; a course whose sheets have sign-ups cannot be deleted |
| Slot parameters | `slotDuration` 1–240 min, `numSlots` 1–99, `maxMembers` 1–99; overlapping slots rejected |
| Course code | Required on course creation (and whenever a course is edited): exactly **3 uppercase letters followed by 4 digits** (`ABC1234`); lowercase, spaces, other lengths or characters are rejected with `400`. The web form upper-cases input automatically. Public sheet search matches the code case-insensitively |
| Course / sheet keys | `termCode` 1–9999, `section` 1–99 (defaults to 1); course name ≤ 100 chars |
| Member ID | Exactly 8 alphanumeric characters |
| Grade fields | `mark` 0–100, `bonus` 0–50, `penalty` 0–50; `finalMark = max(0, mark + bonus − penalty)` |
| Grade comment | ≤ 500 characters (HTML tags stripped); **required** when updating an existing grade; new comments are appended with timestamp and grader name |
| Password reset | 8–128 characters with at least one letter and one number |
| First login | Users with `firstLogin = true` may only call `PUT /api/secure/profile/password` |

---

## Frontend Routes

Client-side routing is defined in `client/src/App.jsx`. Protected routes redirect unauthenticated users to `/login`, send users with `firstLogin` to `/change-password`, and send users lacking the required role to `/unauthorized`. Unknown paths go to `/404`.

| Route | Access | Page |
| :--- | :--- | :--- |
| `/` | Public | Landing page |
| `/search` | Public | Sign-up sheet search |
| `/sheet/:sheetId` | Public | Sheet details and slots |
| `/login` | Public (redirects if logged in) | Login |
| `/change-password` | Authenticated | Change password |
| `/dashboard` | Authenticated | Role-aware landing page |
| `/student/dashboard` | `student` | My sign-ups and grades |
| `/student/available-slots`, `/student/browse-slots` | `student` | Browse and book slots |
| `/ta/dashboard`, `/ta/courses` | `teacher` | Course, roster and sheet management |
| `/ta/grading` | `teacher` | Grading mode |
| `/admin/users` | `admin` | User management |
| `/unauthorized`, `/404` | Public | Error pages |

---

## Security & Authentication

- **Stateless Tokens**: Sessions use JSON Web Tokens (JWT) signed with `JWT_SECRET` and valid for 24 hours. The client stores the token and user object in `localStorage` and sends the token as a Bearer header. Missing, invalid or expired tokens return `401`; the client then clears the session and redirects to `/login` (a failed login attempt does not trigger this redirect).
- **Secret management**: `JWT_SECRET` is required when `NODE_ENV=production` (the server refuses to start without it). Outside production a missing secret falls back to an insecure development value and logs a warning.
- **Credential Protection**: Passwords are stored as `bcrypt` hashes (10 salt rounds) and are never returned by the API.
- **Brute-force protection**: failed logins are rate limited per IP + email and per IP (HTTP `429` with `Retry-After`); see [Business Rules](#business-rules--validation).
- **Forced First-Login Password Change**: Accounts with `firstLogin = true` (new accounts, or accounts reset by an admin) can only call `PUT /api/secure/profile/password`; every other secure route returns `403` until the password is changed. The `ProtectedRoute` guard mirrors this on the client.
- **Role-Based Route Guards**:
  - *Client Side*: `ProtectedRoute` checks authentication and the required role before rendering a page and redirects to `/login` or `/unauthorized`.
  - *Server Side*: `authenticateToken`, `requireTeacher` and `requireAdmin` enforce access per router/route; the grading routes additionally require the exact `teacher` role.
- **Input Validation & Sanitization**: Server-side regex and range checks cover names, course/sheet keys, slot parameters, member IDs and grades; grade comments have HTML tags stripped. Malformed JSON bodies return `400`.
- **Security headers**: `helmet` is enabled (for example `X-Content-Type-Options`, frame and referrer protections); `X-Powered-By` is removed.
- **CORS**: cross-origin requests are disabled by default. Set `CORS_ORIGIN` to allow specific origins; it is not needed when the UI and API share an origin (Vite proxy in development, Nginx or the built-in static serving in production).
- **Network exposure**: set `HOST=127.0.0.1` to bind the API to loopback when it runs behind a reverse proxy, and `TRUST_PROXY=1` so rate limiting sees real client IPs.
- **Static files**: only `client/dist` is served by Express; source files, `package.json` and the data directory are not reachable over HTTP.

---

## Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) **20.19+ or 22 LTS** (required by Vite 7 for the frontend build; the backend itself runs on Node 18+)
- [npm](https://www.npmjs.com/) 9+

### Data Seeding

The server reads and writes JSON files in `server/data/`. Only `app-config.json` is committed.

- `courses.json` and `signupSheets.json` are created automatically (as empty arrays) at startup.
- `signups.json` is created on the first write.
- **`users.json` is not created automatically.** Without it no account exists and login is impossible (the server logs a warning at startup), so create it before first use.

Create `server/data/users.json` with at least one account. Passwords must be bcrypt hashes (see the schema in [Data Model & Test Data](#data-model--test-data)). The data used for development and testing was randomly generated from that schema; you can generate your own the same way. Minimal example:

```json
[
  {
    "id": "usr-admin-001",
    "email": "admin@example.com",
    "password": "<bcrypt-hash>",
    "firstName": "Alex",
    "lastName": "Admin",
    "role": "admin",
    "memberId": "ADM00001",
    "firstLogin": false,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z"
  }
]
```

Generate a hash after installing the backend dependencies (run from `server/`):

```bash
node -e "console.log(require('bcrypt').hashSync(process.argv[1], 10))" "<your-password>"
```

Set `firstLogin` to `true` to force the user through the password-change screen on first sign-in.

### Backend Setup
1. Open a terminal and navigate to the `server` directory:
   ```bash
   cd server
   ```
2. Install dependencies (installing on the target platform builds the native `bcrypt` module correctly):
   ```bash
   npm ci
   ```
3. *(Optional)* Set environment variables, either in your shell or in a git-ignored `server/.env` file (real environment variables take precedence over `.env`):
   ```ini
   # server/.env
   PORT=3000
   JWT_SECRET=<long-random-secret>
   ```
   ```bash
   # or, Linux / macOS shell
   export JWT_SECRET="<long-random-secret>"
   ```
   ```powershell
   # or, Windows PowerShell
   $env:JWT_SECRET = "<long-random-secret>"
   ```
   Outside production, a missing `JWT_SECRET` falls back to an insecure development secret and logs a warning. With `NODE_ENV=production` the server **refuses to start** without it. See [Configuration](#configuration) for all variables.

### Frontend Setup
1. In a separate terminal window, navigate to the `client` directory:
   ```bash
   cd client
   ```
2. Install dependencies:
   ```bash
   npm ci
   ```

### Running the Application

1. **Start the Backend Server**:
   ```bash
   # From the server directory
   npm run dev      # nodemon, restarts on file changes
   # or
   npm start        # plain Node execution
   ```
   The API listens on `http://localhost:3000` (or `PORT`).

2. **Start the Frontend Development Server**:
   ```bash
   # From the client directory
   npm run dev
   ```
   Vite serves the app at `http://localhost:5173` and proxies `/api` requests to `http://localhost:3000`.

3. **Build for Production**:
   ```bash
   # From the client directory
   npm run build
   ```
   This generates the static bundle in `client/dist` (git-ignored). When `client/dist` exists, the Express server also serves it (with client-side-routing fallback), so a single `node server.js` process can host the whole application; the Vite source folder itself is never served. Other scripts: `npm run lint`, `npm run preview`.

---

## Configuration

All backend settings are environment variables, read from the process environment or from an optional `server/.env` file (the process environment wins).

| Variable | Default | Notes |
| :--- | :--- | :--- |
| `PORT` | `3000` | HTTP port of the Express API |
| `HOST` | all interfaces | Bind address, e.g. `127.0.0.1` when running behind a reverse proxy |
| `NODE_ENV` | – | `production` makes `JWT_SECRET` mandatory |
| `JWT_SECRET` | insecure development value (non-production only) | **Required** in production; keep it stable, changing it invalidates all tokens |
| `CORS_ORIGIN` | unset (cross-origin disabled) | Comma-separated list of allowed origins, e.g. `https://app.example.com`. Unnecessary when the UI and API share one origin |
| `TRUST_PROXY` | unset | Set to the number of proxy hops (e.g. `1` behind Nginx) so `req.ip`, used by the login limiter, is the real client address |
| `LOGIN_RATE_LIMIT_MAX` | `10` | Failed logins allowed per IP + email per window (the per-IP limit is 10× this value) |
| `LOGIN_RATE_LIMIT_WINDOW_MS` | `900000` (15 min) | Length of the rate-limit window |

| Setting | Where | Default | Notes |
| :--- | :--- | :--- | :--- |
| Data directory | `server/data/` (fixed path, relative to `server.js`) | – | Contains the JSON data files |
| Application info | `server/data/app-config.json` | committed | Name, version, description, features, contact email |
| API base path | `client/src/services/api.js` | `/api` | Same-origin; no frontend environment variables are used |
| Dev proxy target | `client/vite.config.js` | `http://localhost:3000` | Change together with `PORT` in development |

The JWT lifetime (24 h) and the bcrypt cost (10) are fixed in code.

---

## Cloud Deployment (AWS EC2)

The application was deployed on an **Amazon Web Services (AWS) EC2** Linux instance. This section documents the standard engineering layout for that deployment: **Nginx** on the standard web ports serves the built React bundle and reverse-proxies `/api` to the Node.js service, which **systemd** supervises. The repository does not define cloud-specific ports or paths, so those below follow common conventions (Linux Filesystem Hierarchy Standard); adapt them to your environment.

### Port Configuration & Network Mapping

| Environment | Service / Component | Port | Address | Description |
| :--- | :--- | :--- | :--- | :--- |
| **Local Dev** | Vite dev server | `5173` | `http://localhost:5173` | Frontend with hot module replacement |
| **Local Dev** | Express API | `3000` | `http://localhost:3000` | `PORT` default in `server/server.js` |
| **Local Dev** | Dev proxy | `5173` ➔ `3000` | loopback | Vite forwards `/api/*` (see `client/vite.config.js`) |
| **AWS EC2** | Nginx HTTP | `80` | `http://<EC2_PUBLIC_IP_OR_DOMAIN>` | Public entry point; serves the SPA and proxies `/api` |
| **AWS EC2** | Nginx HTTPS | `443` | `https://<DOMAIN>` | TLS termination (add a certificate before real use) |
| **AWS EC2** | Express API | `3000` | `127.0.0.1:3000` (via Nginx) | Same port as local; **must not** be reachable from the internet |
| **AWS EC2** | SSH | `22` | – | Administration; restrict to known IPs |

### AWS Security Group Inbound Rules

| Type | Port | Protocol | Source | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| HTTP | `80` | TCP | `0.0.0.0/0`, `::/0` | Public web access (redirect to HTTPS once enabled) |
| HTTPS | `443` | TCP | `0.0.0.0/0`, `::/0` | Public encrypted web access |
| SSH | `22` | TCP | `<admin-ip>/32` | Administration |

> **Important**: keep port `3000` closed in the Security Group (and any host firewall); all traffic must enter through Nginx on `80`/`443`. Set `HOST=127.0.0.1` in the service environment so Node binds to loopback only, as a second layer of protection. Without `HOST`, Node listens on all interfaces.

### Deployment Paths

| Purpose | Path | Owner / Mode |
| :--- | :--- | :--- |
| Backend application | `/opt/course-mgmt/server/` | `coursemgmt:coursemgmt` |
| Runtime data (users, courses, sheets, sign-ups) | `/var/lib/course-mgmt/data/` | `coursemgmt:coursemgmt`, `0750` |
| Data symlink used by the app | `/opt/course-mgmt/server/data` → `/var/lib/course-mgmt/data` | – |
| Environment file (secrets) | `/etc/course-mgmt/server.env` | `root:coursemgmt`, **`0640`** |
| Frontend static files | `/var/www/course-mgmt/` (contents of `client/dist`) | `root:root`, `0755` |
| systemd unit | `/etc/systemd/system/course-mgmt.service` | `root:root`, `0644` |
| Nginx site config | `/etc/nginx/conf.d/course-mgmt.conf` | `root:root`, `0644` |
| Logs | `journalctl -u course-mgmt`; `/var/log/nginx/` | – |

Keeping runtime data under `/var/lib` (symlinked to `server/data`) separates state from code, so redeploying the application never overwrites user data. The service runs as a dedicated non-login user, never as `root`.

### Server Provisioning

```bash
# 1. Packages: Node.js 22 LTS and Nginx
sudo apt update && sudo apt install -y nginx git curl
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs build-essential   # build tools are a fallback for native modules

# 2. Service account and directories
sudo useradd --system --home /opt/course-mgmt --shell /usr/sbin/nologin coursemgmt
sudo mkdir -p /opt/course-mgmt /var/lib/course-mgmt/data /etc/course-mgmt /var/www/course-mgmt
sudo chown -R coursemgmt:coursemgmt /opt/course-mgmt /var/lib/course-mgmt
sudo chmod 750 /var/lib/course-mgmt/data

# 3. Secrets (never commit this file)
sudo tee /etc/course-mgmt/server.env >/dev/null <<'EOF'
NODE_ENV=production
PORT=3000
HOST=127.0.0.1
TRUST_PROXY=1
JWT_SECRET=<long-random-secret>
EOF
sudo chown root:coursemgmt /etc/course-mgmt/server.env && sudo chmod 640 /etc/course-mgmt/server.env
```

Build the frontend on a workstation or CI runner, then upload the artifacts:

```bash
# Frontend bundle -> client/dist
cd client && npm ci && npm run build

# Upload backend source and the bundle (exclude node_modules and runtime data)
rsync -a --exclude node_modules --exclude data server/ <user>@<host>:/tmp/course-mgmt-server/
rsync -a client/dist/ <user>@<host>:/tmp/course-mgmt-web/
```

Install on the server:

```bash
sudo rsync -a --delete --exclude data /tmp/course-mgmt-server/ /opt/course-mgmt/server/
sudo rsync -a --delete /tmp/course-mgmt-web/ /var/www/course-mgmt/

# First deployment only: seed app-config.json and create users.json (see "Data Seeding")
sudo cp /path/to/repo/server/data/app-config.json /var/lib/course-mgmt/data/
sudo ln -sfn /var/lib/course-mgmt/data /opt/course-mgmt/server/data
sudo chown -R coursemgmt:coursemgmt /opt/course-mgmt /var/lib/course-mgmt

# Install production dependencies ON the server so native bcrypt matches the platform
cd /opt/course-mgmt/server && sudo -u coursemgmt npm ci --omit=dev
```

### Backend Service (systemd)

`/etc/systemd/system/course-mgmt.service`:

```ini
[Unit]
Description=Course Management System API
After=network.target

[Service]
User=coursemgmt
Group=coursemgmt
WorkingDirectory=/opt/course-mgmt/server
EnvironmentFile=/etc/course-mgmt/server.env
ExecStart=/usr/bin/node server.js
Restart=on-failure
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now course-mgmt
sudo systemctl status course-mgmt
journalctl -u course-mgmt -f
```

### Nginx (Static Frontend + API Reverse Proxy)

The backend routes already include the `/api` prefix, so Nginx forwards `/api/` **without** rewriting it. `/etc/nginx/conf.d/course-mgmt.conf`:

```nginx
server {
    listen 80;
    server_name <domain-or-public-ip>;

    root /var/www/course-mgmt;
    index index.html;

    # The API accepts JSON bodies up to 10 MB (CSV roster imports)
    client_max_body_size 10m;

    # React Router (client-side routing) fallback
    location / {
        try_files $uri $uri/ /index.html;
    }

    # Forward /api/* unchanged to the Express service
    location /api/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host              $host;
        proxy_set_header X-Real-IP         $remote_addr;
        proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Cache fingerprinted build assets
    location /assets/ {
        expires 30d;
        add_header Cache-Control "public, immutable";
    }
}
```

```bash
sudo nginx -t && sudo systemctl reload nginx
```

Enable HTTPS with a certificate (for example `sudo certbot --nginx -d <domain>`) before exposing the system to real users. Because Nginx serves the UI and the API from one origin, browsers do not rely on the API's open CORS policy.

> Express can also serve the frontend itself: when `client/dist` exists next to `server/` (for example `/opt/course-mgmt/client/dist`), `node server.js` serves it with client-side-routing fallback. The layout above keeps the bundle in `/var/www/course-mgmt` and lets Nginx serve it, which is preferred in production (caching, TLS, compression).

### Verification

```bash
systemctl is-active course-mgmt                                   # active
curl -s http://127.0.0.1:3000/api/open/app-info                   # {"success":true,...} (on the server)
curl -s http://<host>/api/open/app-info                           # same response through Nginx
curl -s -o /dev/null -w "%{http_code}\n" http://<host>/           # 200 (React app)
curl -s -o /dev/null -w "%{http_code}\n" http://<host>/search     # 200 (SPA fallback)
curl -m 5 -s -o /dev/null -w "%{http_code}\n" http://<host>:3000/api/open/app-info   # must time out from the internet
```

### Release, Backup & Rollback

```bash
# Before each release: back up runtime data (the only state) and keep the current code
sudo tar -czf /var/backups/course-mgmt-data-$(date +%F).tar.gz -C /var/lib/course-mgmt data
sudo rm -rf /opt/course-mgmt/server.prev
sudo cp -a /opt/course-mgmt/server /opt/course-mgmt/server.prev

# Roll forward: repeat the "Install on the server" steps, then
sudo systemctl restart course-mgmt

# Roll back: restore the previous code (and the data backup if the data was affected)
sudo systemctl stop course-mgmt
sudo rm -rf /opt/course-mgmt/server
sudo mv /opt/course-mgmt/server.prev /opt/course-mgmt/server
# sudo tar -xzf /var/backups/course-mgmt-data-<date>.tar.gz -C /var/lib/course-mgmt
sudo systemctl start course-mgmt
```

Roll back the frontend by re-uploading the previous `client/dist` to `/var/www/course-mgmt/`. Because all state is in JSON files, schedule regular backups of `/var/lib/course-mgmt/data` (for example with cron or an EBS snapshot).

---

## Data Storage & Resilience

All persistence goes through `server/utils/dataManager.js`, which stores each collection as one JSON file:

- **Write procedure**: before writing, the current file is copied to `<name>.json.backup`; the new content is written to `<name>.json.tmp` and renamed over the original; the `.backup` copy is then deleted. If the write fails, the backup is restored. A `.backup` file therefore exists only transiently during a write (or after a failed one).
- **Missing files**: reading a missing collection returns an empty array. `courses.json` and `signupSheets.json` are created at startup; `signups.json` is created on the first write; `users.json` must be provisioned (see [Data Seeding](#data-seeding)).
- **Not transactional**: each request reads a whole file, modifies it in memory and writes it back. There is no locking, so concurrent writes to the same file can overwrite each other (last write wins). Run a **single** server instance and treat this storage as suitable for small deployments only.
- **Backups**: take regular copies of the whole `server/data/` directory (see [Release, Backup & Rollback](#release-backup--rollback)).

---

## Troubleshooting

| Symptom | Likely cause | Fix |
| :--- | :--- | :--- |
| `npm : File ...npm.ps1 cannot be loaded because running scripts is disabled` (Windows PowerShell) | PowerShell's execution policy blocks the `npm.ps1` wrapper | Run `npm.cmd ci` / `npm.cmd run dev` instead, use Command Prompt, or run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once |
| `node` / `npm` not recognized right after installing Node.js | The terminal was opened before the install and has an old PATH | Open a new terminal (or restart VS Code) |
| Creating or editing a course fails with `Course code must be 3 uppercase letters followed by 4 digits` | The course code is missing or not in the `ABC1234` format | Enter a code such as `SWE2025`; older courses without a code must be given one when edited |
| A course or sheet shows `N/A` as its code | The course was created before course codes existed | Edit the course and set a valid course code |
| Login always returns `Email or password is incorrect` | `server/data/users.json` is missing or the stored password is not a bcrypt hash | Create the file as described in [Data Seeding](#data-seeding) |
| After login every call returns `403 Password change required` | The user has `firstLogin: true` | Change the password on `/change-password`, or set `firstLogin` to `false` in `users.json` |
| `401` with `Invalid token` / `Token has expired` | Token expired (24 h) or `JWT_SECRET` changed between restarts | Log in again; keep `JWT_SECRET` stable |
| Server exits at startup with `JWT_SECRET environment variable must be set` | `NODE_ENV=production` without `JWT_SECRET` | Set `JWT_SECRET` in the service environment |
| Login returns `429 Too many failed login attempts` | Rate limit reached for that IP + email | Wait for the `Retry-After` period, or restart the server in development; tune `LOGIN_RATE_LIMIT_MAX` |
| All users share one rate-limit bucket behind Nginx | Proxy address seen instead of the client address | Set `TRUST_PROXY=1` |
| Browser blocks API calls from another origin | CORS is disabled by default | Serve UI and API from one origin, or set `CORS_ORIGIN` |
| `403` on grading routes for an admin | Grading routes require the exact `teacher` role | Use a `teacher` account |
| `404` for an endpoint that used to exist (e.g. `/api/open/auth/register`) | Placeholder endpoints were removed | Use the endpoints listed in [API Overview](#api-overview) |
| Dev UI shows network errors for `/api/...` | Backend not running, or `PORT` differs from the proxy target | Start the API on `3000` or update `client/vite.config.js` |
| `Error: Cannot find module 'bcrypt'` / bcrypt binding errors on the server | `node_modules` was copied from another OS | Run `npm ci --omit=dev` on the target machine |
| `EADDRINUSE: address already in use :::3000` | Another process uses the port | Stop it or set a different `PORT` (and update Nginx / the Vite proxy) |
| Nginx returns `502 Bad Gateway` | `course-mgmt` service is down or not on port `3000` | `systemctl status course-mgmt`, `journalctl -u course-mgmt -e` |
| Refreshing a deep link such as `/search` returns `404` in production | Missing SPA fallback in Nginx | Add `try_files $uri $uri/ /index.html;` to `location /` |
| CSV import fails with `413 Request Entity Too Large` | Nginx body limit | Set `client_max_body_size 10m;` |
| `EACCES` when writing data | The service user cannot write to the data directory | `chown -R coursemgmt:coursemgmt /var/lib/course-mgmt` |

---

## Known Limitations & Hardening Checklist

### Hardening applied

- [x] **Unauthenticated legacy endpoints removed** – the pre-split `/api/*` routes and the `/api/test-name-validation` test route (about 1,700 lines of duplicated code) are gone; unknown `/api` paths return a JSON `404`.
- [x] **Stub endpoints removed** – placeholder routes that returned a fake success now return `404`.
- [x] **JWT secret** – required when `NODE_ENV=production`; a development fallback exists only outside production and logs a warning.
- [x] **Security headers and CORS** – `helmet` is enabled; cross-origin access is off unless `CORS_ORIGIN` is set.
- [x] **Bind address** – `HOST` allows binding to loopback; `TRUST_PROXY` supports reverse proxies.
- [x] **Correct `401` for bad tokens** – missing, invalid and expired tokens return `401` (previously `403` for invalid/expired), so the client's session handling works; `403` is reserved for insufficient permissions.
- [x] **Login brute-force protection** – per IP + email and per IP rate limiting with `429`.
- [x] **Dead duplicate routes removed** – the unreachable second definitions of `POST /signups` and `DELETE /signups/:signupId`.
- [x] **Dependencies** – the unused `express-validator` was removed, `dotenv` and `helmet` are now used, and the lockfile was refreshed (`npm audit` reports 0 vulnerabilities).
- [x] **Static serving** – only the built `client/dist` is served (with SPA fallback); the client source tree is no longer exposed.
- [x] **Client fixes** – a failed login no longer reloads the page and wipes the error message, the home page now shows the application name from `app-info`, the "Lab Sign-up Manager" branding was replaced, and the student dashboard shows the same date as the Browse Slots page (the date was taken in UTC while the time was local, so it could be a day off outside UTC).
- [x] **Course code** – courses now carry a validated `courseCode`, so the "N/A" / "undefined" course codes in search results, sign-up dialogs and dashboards are gone for newly created courses.
- [x] **Log accuracy** – log lines use `email` (tokens carry no `username`).

### Remaining limitations

- [ ] **Tokens in `localStorage`** – readable by any script running on the page; consider httpOnly cookies.
- [ ] **File-based storage** – no locking or transactions and a single instance only; migrate to a database for multi-user or multi-instance use.
- [ ] **In-memory rate limiting** – counters live in process memory (reset on restart, not shared between instances).
- [ ] **Self-service account lifecycle** – there is no registration, password-reset-by-email or user create/delete; accounts are provisioned in `users.json` and managed (role, password reset) by admins.
- [ ] **Open access for authenticated users on student routes** – `/api/secure` student routes do not check the `student` role; any authenticated user can call them.
- [ ] **Minimal automated tests** – `npm test` in `server/` is a placeholder and the client has no test runner.
- [ ] **No LICENSE file** – `server/package.json` declares ISC, but no license text is included in the repository.

---

## Changelog

### 2026-12-02 – Bug fixes, security hardening and code cleanup （base on original course project）

**Bug fixes**

| Area | Problem | Fix |
| :--- | :--- | :--- |
| Authentication | Missing, invalid or expired tokens returned `403`, so the client's session handling (which reacts to `401`) never triggered | Return `401` for token problems; `403` is now reserved for insufficient permissions |
| Login page | A failed login triggered the global `401` handler, which reloaded the page and erased the error message | The handler ignores `/auth/login`; the error message stays visible |
| Home page | The title read a non-existent `appName` field, so it always showed hard-coded fallback text | Reads `name` from `GET /api/open/app-info` |
| Student dashboard and sheet details page | The date was calculated in UTC while the time was local, so the date could be one day off (for example December 3 instead of December 4 in UTC+8); on the public sheet details page slots were grouped under the wrong day | Both pages derive date and time from the slot's ISO timestamps in the viewer's local timezone (shared helpers in `client/src/utils/dateTime.js`); `GET /api/open/signup-sheets/:id` now also returns `start` and `end` |
| Course codes | Courses had no `courseCode` field and no validation, so search results, sign-up dialogs and dashboards showed `N/A` or `undefined` | Added a required, validated `courseCode` (`ABC1234`: 3 uppercase letters + 4 digits) to create/edit forms and API; the code is shown wherever a course is displayed and public search matches it case-insensitively |
| Logging | Auth and admin routes logged `user.username`, which tokens do not contain, so log lines showed `undefined` | Log lines use `email` |
| Static files | Express served the whole `client/` source folder and fell back to the Vite development `index.html` | Only the built `client/dist` is served, with a client-side-routing fallback; missing assets return `404` |
| Branding | Page titles and headings still read "Lab Sign-up Manager" | Replaced with "Course Management System" |

**Security hardening**

- Removed the unauthenticated pre-split `/api/*` endpoints (sign-up sheets, slots, sign-ups, grading, courses) and the `/api/test-name-validation` test route; unknown `/api` paths now return a JSON `404`.
- `JWT_SECRET` is required when `NODE_ENV=production` (the server refuses to start without it); a development fallback logs a warning.
- Enabled `helmet` security headers; CORS is disabled unless `CORS_ORIGIN` is set.
- Added the `HOST` (bind address) and `TRUST_PROXY` options for running behind a reverse proxy.
- Added login brute-force protection (`middleware/rateLimit.js`): per IP + email and per IP, HTTP `429` with `Retry-After`, tunable with `LOGIN_RATE_LIMIT_MAX` and `LOGIN_RATE_LIMIT_WINDOW_MS`.
- Malformed JSON bodies return `400` and oversized bodies `413` instead of an unhandled error.

**Code cleanup and optimization**

| File | Before | After | What changed |
| :--- | :--- | :--- | :--- |
| `server/server.js` | 1,839 lines | 147 lines | Rewritten as a thin entry point (middleware, routing, startup); the legacy routes and a duplicate copy of the validation, sanitizing and file I/O helpers were removed |
| `server/routes/secure.js` | 3,123 lines | 2,611 lines | Removed placeholder routes and the unreachable duplicate definitions of `POST /signups` and `DELETE /signups/:signupId` |
| `server/routes/admin.js` | 512 lines | 328 lines | Removed placeholder routes (user details/create/update/delete/status, course and sheet overviews, statistics, cleanup) |
| `server/routes/open.js` | 601 lines | 549 lines | Removed placeholder routes (register, logout, token validation, public course list) |

- Placeholder endpoints that returned a fake `success: true` ("Implementation pending") were removed, so API consumers get an honest `404`.
- The server now creates the `server/data/` directory and the empty `courses.json` / `signupSheets.json` at startup, and warns when `users.json` is missing.
- Dependencies: removed the unused `express-validator`; `dotenv` (optional `server/.env`) and `helmet` are now actually used. Lockfiles were refreshed with a non-breaking `npm audit fix` (`axios` in the client is now 1.21.1), and `npm audit` reports 0 vulnerabilities for both packages. `package.json` files did not change except for removing `express-validator`.

**Documentation**

- Rewrote this README against the code: corrected claims that were not true (for example `helmet`/`dotenv` usage, announcements, system statistics, the backup behaviour of the data layer), and added the data model, test-data note, data seeding, configuration variables, business rules, deployment layout, troubleshooting and this changelog.

**Client lint cleanup** (`npm run lint`: 8 errors and 8 warnings before, 0 now; behaviour unchanged)

| Problem | Fix |
| :--- | :--- |
| Unused code: `parseCSV` in `ImportCSVModal`, `formatDateTime` in `SheetDetailsPage`, unused `userRole` prop, `user` and `response` variables | Removed |
| Unnecessary regex escape in `utils/validation.js` | Removed the escape |
| `AuthContext` called `setState` inside an effect to restore the session, causing an extra render | The saved session is read synchronously when the provider is created, so the first render already knows who is signed in |
| `AuthContext.jsx` exported both a component and a hook, which breaks Fast Refresh | Split into `AuthContext.jsx` (provider), `AuthState.js` (context object) and `useAuth.js` (hook) |
| Eight `react-hooks/exhaustive-deps` warnings (`AuditHistoryModal`, `AdminUsersPage`, `GradingMode`, `SearchPage`, `SheetDetailsPage`, `StudentDashboard`) | Data-loading functions are wrapped in `useCallback` and listed as effect dependencies; values derived from other state (`filteredUsers`, `filteredSignups`) are computed with `useMemo` instead of being copied into state by an effect; `GradingMode` auto-selects the first sheet with a functional state update so it does not refetch; `SearchPage` keeps its mount-time URL parameters in a ref so the initial search still runs only once |

**Verification**

- 48 end-to-end API checks against a real server on Node.js 22 (authentication, role guards, rate limiting, headers, CORS, `.env` loading, production secret enforcement, and the full course → sheet → slots → sign-up → grade → cancel flow), run from a clean `npm ci`.
- Course-code API tests (8 invalid formats rejected, valid creation, duplicate detection, update, search) and browser tests of the student, teacher, admin, first-login and public-search flows.
- Client `vite build` succeeds and `npm run lint` reports **0 problems** (see "Client lint cleanup" below). The affected pages were re-tested in the browser: session persistence after reload, sign-up filters, admin user search/role filter/refresh, grading mode, public search with URL parameters, and the sheet details page, with no console errors and no repeated requests.

**Behaviour changes to be aware of**

- Removed legacy and placeholder endpoints now return `404`.
- `NODE_ENV=production` requires `JWT_SECRET`.
- Cross-origin requests are blocked by default (not an issue when the UI and API share an origin).
- Creating or editing a course requires a valid course code; courses created before this change must be given one when edited.

---

## License

The server package declares the [ISC License](https://opensource.org/licenses/ISC) in `server/package.json`; the repository does not include a separate LICENSE file.

