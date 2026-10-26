# BugForge Backend API nkj

Production-ready, secure REST API backend for **BugForge** — an inter-college bug-hunting, vulnerability discovery, and patch verification platform.

---

## 📚 Project Documentation Hub

In addition to this README, in-depth technical documentation is available in the [`docs/`](./docs) directory:

| Document | File Link | Description |
| :--- | :--- | :--- |
| **API Specification** | [docs/api.md](./docs/api.md) | Exhaustive REST API guide with schemas, parameters, response codes, and examples. |
| **Product Requirements** | [docs/prd.md](./docs/prd.md) | Vision, user personas, system workflows, ER diagrams, and scoring rules. |
| **Setup & Local Dev** | [docs/setup.md](./docs/setup.md) | Step-by-step local workstation setup, Atlas configuration, seeding, and troubleshooting. |
| **Deployment Guide** | [docs/deployment.md](./docs/deployment.md) | Production cloud hosting (Render, Docker, VPS, Nginx, PM2, and SSL). |
| **Testing & Verification** | [docs/test.md](./docs/test.md) | Test suite breakdown, execution guide, and manual end-to-end curl scenarios. |

---

## 1. Tech Stack
- **Runtime & Framework**: Node.js (v20+ / v22+), Express.js (ES Modules)
- **Database**: MongoDB Atlas / local MongoDB with Mongoose ODM
- **Authentication**: Stateless JSON Web Tokens (JWT) with `bcryptjs` password hashing (cost factor 10)
- **Security & Hardening**:
  - `helmet` security headers
  - `cors` origin-restricted configuration
  - `express-rate-limit` brute-force protection on auth endpoints
  - `express-validator` strict request schema validation
  - `multer` safe screenshot upload processing with MIME whitelist and sanitized filenames
  - Centralized error handling without stack traces in production
  - Server-side Role-Based Access Control (`STUDENT` vs `ADMIN`)
- **Testing**: Built-in Node test runner (`node --test`) with `supertest`

---

## 2. Directory Structure

```text
backend/
├── docs/                             # In-depth project documentation
│   ├── api.md                        # Complete API Reference & specifications
│   ├── prd.md                        # Product Requirements Document & ER model
│   ├── setup.md                      # Local development setup & database configuration
│   ├── deployment.md                 # Cloud, Docker & VPS production deployment guide
│   └── test.md                       # Test suite documentation & verification results
├── src/
│   ├── config/
│   │   └── db.js                     # Centralized MongoDB connection, graceful shutdown & health
│   ├── controllers/
│   │   ├── auth.controller.js        # Register, login, getMe, updateProfile
│   │   ├── student.controller.js     # Student dashboard & participation status
│   │   ├── bug.controller.js         # Submit bug reports, my submissions, detail view
│   │   ├── round.controller.js       # Round metadata & Round 2 patch submissions
│   │   ├── leaderboard.controller.js # Public / authenticated ranked leaderboard
│   │   └── admin.controller.js       # Event CRUD, student management, bug evaluation, CSV export
│   ├── middleware/
│   │   ├── auth.middleware.js        # JWT token verification & user lookup
│   │   ├── role.middleware.js        # Strict role-based authorization (requireAdmin, requireStudent)
│   │   ├── validate.middleware.js    # Express-validator error formatting
│   │   ├── upload.middleware.js      # Multer file validation (5MB max, MIME whitelist)
│   │   └── error.middleware.js       # 404 & Centralized exception handler
│   ├── models/
│   │   ├── User.js                   # Students & Admins schema with bcrypt hook
│   │   ├── Event.js                  # Hackathon event metadata & in/out-of-scope rules
│   │   ├── Round.js                  # Round 1 & Round 2 configurations & deadlines
│   │   ├── BugReport.js              # Bug submissions, severity, screenshots, review states
│   │   ├── Submission.js             # Round 2 code fixes, patch diffs, verification evidence
│   │   └── Score.js                  # Aggregated score model indexed for fast leaderboard
│   ├── routes/
│   │   ├── auth.routes.js            # /api/auth
│   │   ├── student.routes.js         # /api/student
│   │   ├── bug.routes.js             # /api/bugs
│   │   ├── round.routes.js           # /api/rounds
│   │   ├── leaderboard.routes.js     # /api/leaderboard
│   │   └── admin.routes.js           # /api/admin
│   ├── scripts/
│   │   └── seedAdmin.js              # Safe administrator setup driven by .env
│   ├── utils/
│   │   ├── jwt.js                    # Token signing and decoding
│   │   ├── response.js               # Standardized JSON response helpers
│   │   └── csvExporter.js            # CSV conversion with quote and comma escaping
│   ├── app.js                        # Express app assembly & middleware pipeline
│   └── server.js                     # HTTP server listener & DB connection trigger
├── tests/
│   └── api.test.js                   # Automated test suite (health, auth, RBAC, CSV)
├── uploads/                          # Screenshot file storage (gitignored)
├── .env.example                      # Environment template (no secrets)
├── .gitignore                        # Secret and artifact exclusion rules
├── package.json
└── README.md
```

---

## 3. Environment Configuration (`.env`)

Create a local `.env` file in `BugForge/backend/.env` based on `.env.example`:

```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

# MongoDB Connection String (Atlas or Local)
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.mongodb.net/Registration_db?retryWrites=true&w=majority

# JWT Authentication
JWT_SECRET=super_secret_jwt_key_at_least_32_characters_long_here
JWT_EXPIRES_IN=1d

# Admin Initial Seed Credentials
ADMIN_NAME=BugForge Administrator
ADMIN_EMAIL=admin@bugforge.college.edu
ADMIN_PASSWORD=ChangeThisSecurePassword123!
ADMIN_COLLEGE=BugForge Security Team

# File Upload Configuration
MAX_FILE_SIZE_MB=5
```

> **Security Rules:**
> - Never commit `.env` to Git.
> - Never hardcode database credentials or JWT secrets in client code or repositories.
> - The application logs masked connection strings (`//***:***@...`) to prevent credential leakage in server logs.

---

## 4. Local Setup & Commands

### Install Dependencies
```bash
npm install
```

### Run Automated Tests
```bash
npm test
```

### Seed Initial Administrator Account
```bash
npm run seed:admin
```
*Creates or promotes an administrator account using `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `.env` without exposing passwords in code.*

### Start Server in Development Mode (with file watcher)
```bash
npm run dev
```

### Start Server in Production Mode
```bash
npm start
```

---

## 5. Complete API Reference

Base Path: `/api`

### Health Check Endpoints
| Method | Endpoint | Auth Required | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Returns service uptime and status |
| `GET` | `/api/health/db` | Public | Returns database connection state without leaking credentials |

---

### Authentication Endpoints (`/api/auth`)
| Method | Endpoint | Role | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register new student (`STUDENT` role strictly enforced) |
| `POST` | `/api/auth/login` | Public | Authenticate user & return JWT token |
| `GET` | `/api/auth/me` | Authenticated | Retrieve current user profile |
| `PATCH` | `/api/auth/me` | Authenticated | Update user editable profile details |

#### Registration Request Body
```json
{
  "name": "Sohil Khan",
  "email": "sohil@student.nit.edu",
  "password": "Password123!",
  "college": "National Institute of Technology",
  "department": "Computer Science & Engineering",
  "rollNumber": "CS23B1042",
  "phone": "+91 9876543210"
}
```

---

### Student Panel Endpoints (`/api/student`)
| Method | Endpoint | Role | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/student/dashboard` | `STUDENT`, `ADMIN` | Returns active event, rounds, personal bug stats, and recent submissions |
| `GET` | `/api/student/status` | `STUDENT`, `ADMIN` | Returns participation and registration status |

---

### Bug Hunting Endpoints (`/api/bugs`)
| Method | Endpoint | Role | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/bugs` | `STUDENT`, `ADMIN` | Submit a bug report (supports `multipart/form-data` with `screenshot`) |
| `GET` | `/api/bugs/my` | `STUDENT`, `ADMIN` | List authenticated student's submissions (supports `status`, `severity`, `page`, `limit`) |
| `GET` | `/api/bugs/:id` | Authenticated | View submission details (students isolated to their own records; admins can view all) |

#### Bug Report Fields (`multipart/form-data` or JSON)
- `eventId`: ObjectId (Required)
- `roundId`: ObjectId (Required)
- `title`: String (Required, max 200 chars)
- `category`: `AUTHENTICATION` | `ACCESS_CONTROL` | `INJECTION` | `XSS` | `CSRF` | `RATE_LIMIT` | `DATA_EXPOSURE` | `LOGIC_FLAW` | `OTHER`
- `severity`: `CRITICAL` | `HIGH` | `MEDIUM` | `LOW` | `INFO`
- `targetUrl`: String (Required)
- `stepsToReproduce`: String (Required)
- `expectedResult`: String (Required)
- `actualResult`: String (Required)
- `screenshot`: File (Optional, max 5MB, PNG/JPG/WebP)

---

### Rounds & Patching Endpoints (`/api/rounds`)
| Method | Endpoint | Role | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/rounds` | Authenticated | List all rounds for the active event |
| `GET` | `/api/rounds/:id` | Authenticated | Get round instructions, deadline, and remaining seconds |
| `POST` | `/api/rounds/patch` | `STUDENT`, `ADMIN` | Submit Round 2 code patch/solution with optional evidence |

---

### Leaderboard Endpoint (`/api/leaderboard`)
| Method | Endpoint | Role | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/leaderboard` | Public / Optional Auth | Returns ranked participants sorted by score descending, highlighting current user standing |

---

### Admin Panel Endpoints (`/api/admin`)
*All admin endpoints require `Authorization: Bearer <token>` and `user.role === 'ADMIN'`. Students attempting to access these routes are rejected with HTTP 403 Forbidden.*

| Method | Endpoint | Role | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/admin/dashboard` | `ADMIN` | High-level event metrics, student counts, bug breakdown, and total points |
| `GET` | `/api/admin/students` | `ADMIN` | Paginated and searchable list of registered students |
| `GET` | `/api/admin/students/:id` | `ADMIN` | Detailed profile, submission history, and awarded scores of a student |
| `GET` | `/api/admin/events` | `ADMIN` | List all created events |
| `POST` | `/api/admin/events` | `ADMIN` | Create a new event with target URL, scope rules, and schedule |
| `PATCH` | `/api/admin/events/:id` | `ADMIN` | Update event status (`DRAFT`, `UPCOMING`, `LIVE`, `PAUSED`, `CONCLUDED`) |
| `POST` | `/api/admin/rounds` | `ADMIN` | Configure Round 1 or Round 2 with deadlines and scoring parameters |
| `PATCH` | `/api/admin/rounds/:id` | `ADMIN` | Update round instructions, status, or extend deadlines |
| `GET` | `/api/admin/bugs` | `ADMIN` | View all bug reports across all students with filters (`status`, `severity`, `search`) |
| `PATCH` | `/api/admin/bugs/:id/review` | `ADMIN` | Accept, reject, or mark duplicate, add feedback, and award points |
| `GET` | `/api/admin/export/csv` | `ADMIN` | Export bug reports and evaluations to a downloadable CSV spreadsheet |

#### Review Bug Report Payload (`PATCH /api/admin/bugs/:id/review`)
```json
{
  "status": "ACCEPTED",
  "awardedPoints": 100,
  "adminFeedback": "Critical vulnerability verified on staging sandbox. Great reproduction steps!"
}
```
*Note: Point awards automatically trigger an atomic recalculation of the student's `Score` record, preventing double-counting.*

---

## 6. Security Enforcement Summary

1. **Client Role Spoofing Prevented**: Public registration strictly forces `role = 'STUDENT'`. Admin accounts can only be initialized via `seedAdmin.js`.
2. **Student Submission Isolation**: Students can never access or modify other participants' submissions.
3. **Server-Enforced Deadlines**: Bug submissions and patches verify that the event is `LIVE`, the round is `ACTIVE`, and `new Date() <= round.deadline`.
4. **Duplicate Prevention**: Rejects duplicate reports from the same student for identical endpoints or titles in the same round.
5. **Secure File Storage**: Uploaded screenshots are validated against an allowed MIME whitelist (`image/png`, `image/jpeg`, `image/webp`), capped at 5MB, and stored with sanitized random UUID filenames to prevent path traversal and file collision attacks.
6. **Graceful Database Degradation**: If MongoDB Atlas is momentarily disconnected, the app stays running, reports `UNAVAILABLE` on `/api/health/db`, and fails fast without blocking requests.
