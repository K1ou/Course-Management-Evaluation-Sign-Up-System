# Course Management & Evaluation Sign-Up System

> **Note**: This project is a local implementation archive of a personal coursework project.

A full-stack web application designed for academic environments to streamline course administration, presentation/evaluation appointment scheduling, and real-time grading. The platform features role-based workflows for students, teaching staff, and administrators, backed by a secure RESTful API and a responsive React single-page interface.

---

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
  - [Student Portal](#student-portal)
  - [Teaching Staff / Instructor Portal](#teaching-staff--instructor-portal)
  - [Administrator Portal](#administrator-portal)
  - [Public & Discovery Access](#public--discovery-access)
- [System Architecture](#system-architecture)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [API Overview](#api-overview)
  - [Public Endpoints (`/api/open`)](#public-endpoints-apiopen)
  - [Secure Endpoints (`/api/secure`)](#secure-endpoints-apisecure)
  - [Admin Endpoints (`/api/admin`)](#admin-endpoints-apiadmin)
- [Security & Authentication](#security--authentication)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Backend Setup](#backend-setup)
  - [Frontend Setup](#frontend-setup)
  - [Running the Application](#running-the-application)
- [Data Storage & Resilience](#data-storage--resilience)
- [License](#license)

---

## Overview

In academic environments, scheduling student presentations, milestone reviews, and lab demonstrations often introduces administrative overhead and scheduling conflicts. This Course Management System centralizes and automates:

- **Course & Roster Management**: Organizing courses, term codes, sections, and member enrollments.
- **Dynamic Sign-up Sheets**: Configuring time slots with customizable durations, capacity limits, and advance booking policies.
- **Appointment Booking & Conflict Prevention**: Enabling students to discover and reserve available slots while preventing double bookings.
- **Integrated Grading Mode**: Providing instructors with a focused interface to evaluate student presentations, record grades, provide feedback, and audit history.
- **Role-Based Access Control (RBAC)**: Enforcing granular authorization across students, instructors/teaching assistants, and system administrators.

---

## Key Features

### Student Portal
- **Personalized Dashboard**: View active course enrollments, current appointment bookings, and recent announcements.
- **Time Slot Booking**: Browse available evaluation and presentation slots by course and section, with real-time capacity feedback.
- **Booking Management**: Reserve slots and cancel existing bookings in accordance with advance cancellation policies.
- **Academic Progress**: Check published grades, evaluation scores, and instructor feedback comments.

### Teaching Staff / Instructor Portal
- **Course Administration**: Create, modify, and manage courses, term offerings, and class sections.
- **Roster Management**: Add and remove enrolled students individually or import entire rosters in bulk via CSV files.
- **Sign-up Sheet Generator**: Create and schedule evaluation sheets with configurable start times, slot durations, total slots, and member capacities.
- **Slot Management**: Dynamically adjust slot details, open new slots, or remove slots based on scheduling needs.
- **Interactive Grading Mode**:
  - Live session tracking with "current slot" detection.
  - Dedicated grading interface to record numeric grades and constructive feedback.
  - Comprehensive audit logging for all grading operations and grade revisions.

### Administrator Portal
- **User Management**: View system users, update personal information, and inspect account statuses.
- **Role Assignment**: Grant or adjust role privileges (`student`, `teacher`, `admin`).
- **Credential Governance**: Administrative password resets and initial login credential management.
- **System Maintenance**: Monitor high-level system usage statistics and perform data cleanup tasks.

### Public & Discovery Access
- **System Overview**: Public landing page displaying system status, versioning, and feature descriptions.
- **Course & Sheet Discovery**: Search public course offerings and active sign-up sheets by course code, keyword, or schedule without logging in.

---

## System Architecture

The project is structured as a decoupled client-server architecture:

```
┌────────────────────────────────────────────────────────┐
│                   React 19 SPA (Vite)                  │
│  - React Router v7 (Public & Protected RBAC Routes)    │
│  - Axios Client (JWT Request/Response Interceptors)    │
│  - Auth Context (State Persistence & Session Tracking) │
└───────────────────────────┬────────────────────────────┘
                            │ HTTP / REST (JSON)
                            │ Proxied via Vite (/api)
┌───────────────────────────▼────────────────────────────┐
│                  Node.js / Express API                 │
│  - Security: Helmet, CORS, Input Sanitization          │
│  - Auth: JWT Generation/Verification, bcrypt Hashing   │
│  - Middleware: Role Authorization & Policy Guards      │
│  - Routers: Open, Secure, Admin                        │
└───────────────────────────┬────────────────────────────┘
                            │ Atomic File Operations
┌───────────────────────────▼────────────────────────────┐
│               Data Persistence Layer                   │
│  - JSON-based storage with automated .backup recovery  │
│  - Collections: users, courses, signupSheets, grades   │
└────────────────────────────────────────────────────────┘
```

---

## Technology Stack

### Frontend
- **Framework**: React 19 (`react`, `react-dom`)
- **Build Tool**: Vite 7
- **Routing**: React Router DOM v7
- **HTTP Client**: Axios with automatic JWT injection and response interceptors
- **Styling**: Component-scoped CSS modules

### Backend
- **Runtime**: Node.js
- **Web Framework**: Express.js 4
- **Authentication**: JSON Web Tokens (`jsonwebtoken`), password hashing with `bcrypt` (10 salt rounds)
- **Security & Middleware**: `helmet`, `cors`, `express-validator`, custom regex sanitizers
- **Environment Management**: `dotenv`

---

## Project Structure

```plaintext
.
├── client/                     # Frontend application (React + Vite)
│   ├── public/                 # Static public assets
│   ├── src/
│   │   ├── components/         # Reusable UI components & modals
│   │   │   ├── AuditHistoryModal.jsx    # Grading history modal
│   │   │   ├── CancelConfirmModal.jsx   # Booking cancellation confirmation
│   │   │   ├── CreateCourseModal.jsx    # Course creation modal
│   │   │   ├── GradeEntryModal.jsx      # Grading input modal
│   │   │   ├── ImportCSVModal.jsx       # Bulk roster CSV import
│   │   │   ├── ProtectedRoute.jsx       # Client-side RBAC route guard
│   │   │   └── ...
│   │   ├── context/
│   │   │   └── AuthContext.jsx          # Session state & authentication provider
│   │   ├── pages/                       # Application view pages
│   │   │   ├── AdminUsersPage.jsx       # Admin user management
│   │   │   ├── BrowseSlots.jsx          # Student slot discovery & booking
│   │   │   ├── Dashboard.jsx            # Dynamic role-redirect dashboard
│   │   │   ├── GradingMode.jsx          # Instructor real-time grading interface
│   │   │   ├── HomePage.jsx             # Public landing page
│   │   │   ├── LoginPage.jsx            # User authentication page
│   │   │   ├── SearchPage.jsx           # Public search & discovery
│   │   │   ├── SheetDetailsPage.jsx     # Sign-up sheet schedule breakdown
│   │   │   ├── StudentDashboard.jsx     # Student overview
│   │   │   └── TADashboard.jsx          # Instructor & course management view
│   │   ├── services/
│   │   │   └── api.js                   # Axios HTTP services & interceptors
│   │   ├── App.jsx                      # Route definitions
│   │   └── main.jsx                     # Application entry point
│   ├── package.json
│   └── vite.config.js                   # Vite config with backend proxy setup
│
├── server/                     # Backend REST API (Node.js + Express)
│   ├── auth/
│   │   └── jwt.js                       # JWT generation and token verification
│   ├── data/                            # Persistent JSON data stores
│   │   └── app-config.json              # System configuration and limits
│   ├── middleware/
│   │   └── auth.js                      # Token authentication & RBAC middleware
│   ├── routes/
│   │   ├── open.js                      # Public endpoints (auth, search, app-info)
│   │   ├── secure.js                    # Authenticated endpoints (student & teacher)
│   │   └── admin.js                     # Administrator-only endpoints
│   ├── utils/
│   │   ├── dataManager.js               # Unified atomic JSON storage manager
│   │   └── validation.js                # Regex-based sanitizers & schema validators
│   ├── package.json
│   └── server.js                        # Express server entry point
│
└── README.md
```

---

## API Overview

### Public Endpoints (`/api/open`)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/app-info` | Retrieve system version, status, and description |
| `GET` | `/courses` | List publicly visible courses |
| `GET` | `/courses/:termCode/:section` | Retrieve specific course details |
| `GET` | `/signup-sheets` | List available sign-up sheets |
| `GET` | `/signup-sheets/search` | Search sheets by keyword, course, or date |
| `GET` | `/signup-sheets/:id` | Get details and slot breakdown for a sheet |
| `POST` | `/auth/login` | Authenticate user and issue JWT token |
| `POST` | `/auth/register` | Register a new user account |
| `GET` | `/auth/validate` | Validate an existing authentication token |

### Secure Endpoints (`/api/secure`)
*(Requires Bearer JWT token in `Authorization` header)*

| Method | Endpoint | Role | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/profile` | Any | Fetch authenticated user profile |
| `PUT` | `/profile/password` | Any | Update password (enforces first-login requirement) |
| `GET` | `/my-signups` | Student | List active bookings for the current user |
| `GET` | `/available-slots` | Student | Find open booking slots across enrolled courses |
| `POST` | `/signups` | Student | Reserve an evaluation time slot |
| `DELETE` | `/signups/:signupId` | Student | Cancel a reserved time slot |
| `GET` | `/grades/my-grades` | Student | View grades and feedback |
| `GET` | `/courses` | Teacher | List managed courses |
| `POST` | `/courses` | Teacher | Create a new course offering |
| `POST` | `/courses/:id/members/import` | Teacher | Bulk import course members via CSV |
| `POST` | `/signup-sheets` | Teacher | Create a new sign-up sheet |
| `PUT` | `/signup-sheets/:sheetId/slots/:slotId` | Teacher | Update slot timing or capacity |
| `GET` | `/grading/sheets/:sheetId/current-slot` | Teacher | Get the active slot in progress |
| `PUT` | `/grading/grades/:signupId` | Teacher | Submit evaluation marks and feedback |
| `GET` | `/grading/audit/:signupId` | Teacher | View revision and audit logs for grades |

### Admin Endpoints (`/api/admin`)
*(Requires Bearer JWT token with `admin` role)*

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/users` | List all registered users (sanitized) |
| `PUT` | `/users/:id/role` | Update user access role (`student`, `teacher`, `admin`) |
| `PUT` | `/users/:id/password` | Reset a user's password |
| `DELETE` | `/users/:id` | Remove a user account |
| `GET` | `/stats` | View system analytics and storage statistics |
| `POST` | `/cleanup` | Run database cleanup routines |

---

## Security & Authentication

- **Stateless Tokens**: User sessions are authenticated using JSON Web Tokens (JWT) with a 24-hour expiration window.
- **Credential Protection**: Passwords are encrypted before persistence using `bcrypt` with a work factor of 10.
- **Forced First-Login Password Change**: Initial or temporary accounts have a `firstLogin` flag enabled. The `requirePasswordChange` middleware intercepts all authenticated requests and restricts access exclusively to `/api/secure/profile/password` until the password is updated.
- **Multi-Layer Route Guards**:
  - *Client Side*: `ProtectedRoute` verifies user authentication and matching role parameters prior to rendering views, redirecting unauthorized requests to `/login` or `/unauthorized`.
  - *Server Side*: Express middlewares (`authenticateToken`, `requireTeacher`, `requireAdmin`) validate incoming tokens and enforce role permissions per endpoint.
- **Input Sanitization**: Request bodies are validated using strict Unicode-compatible regex rules and range restrictions for names, descriptions, numbers, and identifiers to prevent injection attacks and corrupt records.
- **HTTP Headers & CORS**: `helmet` headers protect against clickjacking, cross-site scripting (XSS), and MIME sniffing.

---

## Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) (v18.0.0 or higher recommended)
- [npm](https://www.npmjs.com/) (v9.0.0 or higher)

### Backend Setup
1. Open a terminal and navigate to the `server` directory:
   ```bash
   cd server
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. *(Optional)* Configure environment variables in a `.env` file inside `server/`:
   ```env
   PORT=3000
   JWT_SECRET=your_custom_jwt_secret_key_here
   ```

### Frontend Setup
1. In a separate terminal window, navigate to the `client` directory:
   ```bash
   cd client
   ```
2. Install dependencies:
   ```bash
   npm install
   ```

### Running the Application

1. **Start the Backend Server**:
   ```bash
   # From the server directory
   npm run dev      # Runs with nodemon for hot reload
   # or
   npm start        # Standard Node execution
   ```
   The backend API will be running on `http://localhost:3000`.

2. **Start the Frontend Development Server**:
   ```bash
   # From the client directory
   npm run dev
   ```
   The Vite dev server will launch (typically at `http://localhost:5173`). API requests to `/api` are automatically proxied to `http://localhost:3000`.

3. **Build for Production**:
   ```bash
   # From the client directory
   npm run build
   ```
   This generates an optimized static build in the `client/dist` directory.

---

## Data Storage & Resilience

The backend uses a resilient, atomic file-based data layer (`dataManager.js`):
- **Atomic File Operations**: Prevents data corruption during simultaneous read/write cycles.
- **Automatic Backups**: Creates a `.backup` snapshot before updating any collection (`users.json`, `courses.json`, `signupSheets.json`, etc.).
- **Automatic Initialization**: Missing collection files are automatically created on demand.

---

## License

This project is open-source and available under the [ISC License](https://opensource.org/licenses/ISC).

