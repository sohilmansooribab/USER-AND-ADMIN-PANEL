# BugForge — Product Requirements Document (PRD)

**Project Name**: BugForge  
**Category**: Inter-College Cybersecurity & Bug-Hunting Hackathon Platform  
**Target Audience**: Engineering Students, Cybersecurity Clubs, Event Organizers, Code Reviewers  
**Version**: 1.0.0 (Production Ready)  
**Status**: Completed  

---

## 1. Executive Summary & Vision

**BugForge** is an enterprise-grade hackathon management and competition platform tailored specifically for collegiate cybersecurity bug-hunting events. Unlike generic hackathon portals that focus purely on project submissions, BugForge provides a structured, two-phase competitive workflow:

1. **Round 1 (Vulnerability Discovery & Exploitation)**: Participants hunt for security flaws, business logic oversights, access control bypasses, and functional regressions on a live staging target. They submit structured vulnerability reports accompanied by reproduction steps, severity assessments, and proof-of-concept (POC) screenshots.
2. **Round 2 (Patching & Remediation)**: Participants review verified issues, formulate code fixes, write regression test descriptions, and submit verifiable patches.

BugForge provides an administrative evaluation engine that enables judges to review reports, assign points, prevent duplicate awards, and stream live leaderboard rankings without compromising platform security.

---

## 2. User Personas

| Persona | Role | Key Objectives & Needs |
| :--- | :--- | :--- |
| **Student / Participant** | `STUDENT` | - Browse event targets and in-scope/out-of-scope boundaries.<br>- Submit structured bug reports with POC attachments before the countdown deadline.<br>- Track status of reports (Pending, In Review, Accepted, Rejected).<br>- Submit code patches during Round 2.<br>- Monitor live leaderboard standing and personal scores. |
| **Event Administrator** | `ADMIN` | - Configure events, define targets, and schedule Round 1 & Round 2 deadlines.<br>- Monitor event telemetry (registered participants, bug distribution, critical vulnerabilities).<br>- Moderate participants (suspend malicious accounts).<br>- Export results to CSV for college archives and prize distribution. |
| **Judge / Evaluator** | `ADMIN` | - Review submitted bug reports and examine screenshots.<br>- Verify reproducibility and determine validity.<br>- Detect duplicate reports and link them to original discoveries.<br>- Award points and provide actionable feedback.<br>- Automatically trigger score recalculations. |

---

## 3. System Architecture & Tech Stack

```text
┌─────────────────────────────────────────────────────────────┐
│                       Client Layer                          │
│     React + Vite SPA (Student Panel & Admin Panel)          │
└──────────────────────────────┬──────────────────────────────┘
                               │ HTTP / JSON / Multipart
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                 BugForge Backend (Node.js)                   │
│ ┌─────────────────────────────────────────────────────────┐ │
│ │ Security & Middlewares:                                 │ │
│ │  - Helmet (CSP, CORS, CORP)                             │ │
│ │  - Express Rate Limiter (Brute-Force Guard)             │ │
│ │  - JWT Auth Guard & Server-Side RBAC (STUDENT/ADMIN)    │ │
│ │  - Multer Screenshot Validator (MIME & 5MB Limit)       │ │
│ │  - Centralized Error Handler                            │ │
│ └─────────────────────────────────────────────────────────┘ │
│ ┌─────────────────────────────────────────────────────────┐ │
│ │ Core Modules:                                           │ │
│ │  - Auth Controller     - Student Controller             │ │
│ │  - Bug Controller      - Round Controller               │ │
│ │  - Admin Controller    - Leaderboard Engine             │ │
│ └─────────────────────────────────────────────────────────┘ │
└──────────────────────────────┬──────────────────────────────┘
                               │ Mongoose ODM
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                    MongoDB Atlas Cluster                    │
│   Collections: users, events, rounds, bugreports,           │
│                submissions, scores                          │
└─────────────────────────────────────────────────────────────┘
```

* **Backend Engine**: Node.js v20+ / v22+ with Express.js (ES Modules).
* **Database**: MongoDB Atlas using Mongoose ODM with strict validation and compound indexes.
* **Authentication**: Stateless JWT tokens signed with SHA-256 and bcryptjs password hashing (cost factor: 10).
* **File Upload**: Multer configured with disk storage, randomized UUID naming, and strict MIME whitelisting.

---

## 4. Functional Requirements

### Module 1: Authentication & Identity Management
* **FR-1.1**: Public self-registration must strictly create an account with role `STUDENT`. Under no circumstances can client input elevate an account to `ADMIN`.
* **FR-1.2**: Password must be hashed before persistence using `bcryptjs` with salt rounds = 10. Passwords must never be stored in plain text or returned in API responses.
* **FR-1.3**: Admin accounts can only be provisioned via the secure environment-driven script (`npm run seed:admin`).
* **FR-1.4**: Auth endpoints must be protected by an IP-based rate limiter (maximum 30 requests per 15 minutes).
* **FR-1.5**: Accounts flagged as `isBlocked: true` must be immediately denied access by the authentication middleware.

### Module 2: Event & Round Lifecycle
* **FR-2.1**: The platform supports multiple events with lifecycle states: `DRAFT`, `UPCOMING`, `LIVE`, `PAUSED`, `CONCLUDED`.
* **FR-2.2**: Each event comprises distinct rounds (Round 1: Vulnerability Discovery; Round 2: Vulnerability Patching).
* **FR-2.3**: Rounds must enforce hard deadlines server-side. If `now > round.deadline`, incoming submissions must be rejected with HTTP 403 Forbidden.
* **FR-2.4**: Target application parameters (target URL, sandbox version, in-scope rules, out-of-scope boundaries) must be accessible to authenticated participants.

### Module 3: Bug Hunting & Submission Workflow
* **FR-3.1**: Participants submit bug reports with required fields:
  * Title, Category, Severity (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`, `INFO`), Target Endpoint, Steps to Reproduce, Expected Result, Actual Result.
* **FR-3.2**: Optional proof-of-concept screenshot attachment:
  * Whitelisted formats: PNG, JPEG, WebP.
  * Maximum size: 5MB.
  * Filenames are sanitized and assigned unique identifiers to prevent path traversal and file overwrites.
* **FR-3.3**: Automated duplicate check: If a student submits a report with an identical title or target endpoint in the same round, the system returns HTTP 409 Conflict.
* **FR-3.4**: Students can only view their own bug reports. Cross-student submission snooping is blocked server-side.

### Module 4: Evaluation & Scoring Engine
* **FR-4.1**: Admins and judges can transition submission status through:
  * `PENDING` -> `UNDER_REVIEW` -> `ACCEPTED` / `REJECTED` / `DUPLICATE`.
* **FR-4.2**: Duplicate reports can link to the original report (`duplicateOf: ObjectId`).
* **FR-4.3**: Points awarded during review trigger an atomic recalculation of the participant's `Score` record:
  $$\text{Total Score} = \sum \text{Accepted Bug Points} + \sum \text{Accepted Patch Points}$$
* **FR-4.4**: Prevents double-counting and stale aggregates by rebuilding the student's score from primary accepted documents.

### Module 5: Leaderboard Engine
* **FR-5.1**: Ranked view showing Rank, Participant Name, College, Bugs Accepted, Critical Bugs Count, Verified Fixes, and Total Score.
* **FR-5.2**: Sorting order: Primary: `totalScore` descending; Secondary (tie-breaker): `lastScoreUpdatedAt` ascending (earlier score wins tie).
* **FR-5.3**: Authenticated students receive a personalized `currentUserStanding` object alongside the leaderboard.
* **FR-5.4**: If no event is live or no submissions exist, returns an empty array with zero-state metadata without throwing 500 errors.

### Module 6: Administrative Operations & Auditing
* **FR-6.1**: Admin dashboard aggregates real-time event stats: total students, total submissions, pending queues, critical bug counts, and total points.
* **FR-6.2**: Student directory with search, college filter, and block/unblock capabilities.
* **FR-6.3**: Complete export of all submissions and evaluation remarks to an RFC-compliant CSV spreadsheet.

---

## 5. Data Model & Entity Relationship

```mermaid
erDiagram
    USER ||--o{ BUGREPORT : submits
    USER ||--o{ SUBMISSION : creates
    USER ||--o{ SCORE : maintains
    EVENT ||--|{ ROUND : contains
    EVENT ||--o{ BUGREPORT : targets
    EVENT ||--o{ SCORE : aggregates
    ROUND ||--o{ BUGREPORT : collects
    ROUND ||--o{ SUBMISSION : receives

    USER {
        ObjectId _id
        string name
        string email
        string password
        string role "STUDENT | ADMIN"
        string college
        string rollNumber
        boolean isBlocked
    }

    EVENT {
        ObjectId _id
        string name
        string status "DRAFT | UPCOMING | LIVE | PAUSED | CONCLUDED"
        object targetApp
        string[] inScope
        string[] outOfScope
        Date startTime
        Date endTime
    }

    ROUND {
        ObjectId _id
        ObjectId event
        number roundNumber "1 | 2"
        string title
        string status "UPCOMING | ACTIVE | COMPLETED"
        Date deadline
        object scoringConfig
    }

    BUGREPORT {
        ObjectId _id
        string reportId "BUG-XXXX"
        ObjectId student
        ObjectId event
        ObjectId round
        string title
        string severity "CRITICAL | HIGH | MEDIUM | LOW | INFO"
        string status "PENDING | UNDER_REVIEW | ACCEPTED | REJECTED | DUPLICATE"
        number awardedPoints
        object screenshot
    }

    SCORE {
        ObjectId _id
        ObjectId student
        ObjectId event
        number totalScore
        number acceptedBugsCount
        number criticalBugsCount
        Date lastScoreUpdatedAt
    }
```

---

## 6. Non-Functional Requirements (NFR)

* **Security**:
  * Passwords hashed with bcryptjs (salt rounds = 10).
  * JWT expiration enforced (1 day default).
  * Content Security Policy (CSP) and Cross-Origin Resource Policy configured via Helmet.
  * No stack traces or internal file system paths exposed in production error responses.
* **Performance**:
  * Sub-100ms response time for health, dashboard, and leaderboard reads.
  * Database queries backed by compound indexes (`{ event: 1, totalScore: -1 }`, `{ student: 1, createdAt: -1 }`).
* **Resilience**:
  * Graceful degradation when MongoDB Atlas is disconnected. Mongoose buffer commands disabled to fail fast rather than hanging incoming connections.
  * Clean process termination on `SIGINT` / `SIGTERM` with database pool draining.
* **Data Integrity**:
  * Unique index on User email.
  * Unique compound index on `{ student: 1, event: 1 }` in Score collection.

---

## 7. Success Metrics
1. **Zero Privilege Escalation**: 100% of unauthorized attempts to invoke admin endpoints return 401 or 403.
2. **Deterministic Scoring**: 100% accuracy in score calculations with zero double-counting.
3. **Audit Readiness**: Instant generation of RFC-compliant CSV export for post-event verification.
