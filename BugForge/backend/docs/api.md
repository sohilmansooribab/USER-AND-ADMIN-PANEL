# BugForge & Event Registration — API Reference (Postman Edition)

---

## General Standards

| Item | Detail |
| :--- | :--- |
| **BugForge Base URL** | `http://localhost:5000/api` |
| **Registration Base URL** | `http://localhost:3000/api` |
| **Default Content-Type** | `application/json` |
| **File Uploads** | `multipart/form-data` |
| **Auth Header** | `Authorization: Bearer <token>` |

### Success Envelope
```json
{ "success": true, "message": "...", "data": { ... }, "pagination": { "page": 1, "limit": 20, "total": 45, "pages": 3 } }
```

### Error Envelope
```json
{ "success": false, "message": "...", "errors": [{ "field": "fieldName", "message": "..." }] }
```

### Roles
| Role | Access |
| :--- | :--- |
| `STUDENT` | Dashboard, bug reports, patches, leaderboard |
| `ADMIN` | Everything above + event/round management, review queues, scoring, CSV export |

---

## 1. Root & Health

### 1.1 Server Root
- **`GET /`** (no base path) — Public
- **Response `200`**: `{ success, version, endpoints }`

---

### 1.2 Service Health
- **`GET /api/health`** — Public
- **Response `200`**: `{ status: "UP", uptime, timestamp }`

---

### 1.3 Database Health
- **`GET /api/health/db`** — Public
- **Response `200`**: `{ status: "HEALTHY", database: { connected, state, name } }`
- **Response `503`**: `{ status: "UNAVAILABLE", database: { connected: false } }`

---

## 2. Authentication — `/api/auth`

### 2.1 Student Self-Registration
- **`POST /api/auth/register`** — Public

**Body** (`application/json`):
```json
{
  "name": "Rahul Verma",
  "email": "rahul2410001@akgec.ac.in",
  "password": "SecurePassword123!",
  "college": "AKGEC",
  "department": "CSE",
  "yearOfStudy": "2nd Year",
  "rollNumber": "2410001",
  "phone": "9876543210",
  "githubUsername": "rahul-sec"
}
```

| Field | Type | Required |
| :--- | :--- | :---: |
| `name` | string (max 100) | ✅ |
| `email` | string (valid email) | ✅ |
| `password` | string (min 6 chars) | ✅ |
| `college` | string | ❌ |
| `department` | string | ❌ |
| `yearOfStudy` | string | ❌ |
| `rollNumber` | string | ❌ |
| `phone` | string | ❌ |
| `githubUsername` | string | ❌ |

**Response `201`**:
```json
{
  "success": true,
  "data": {
    "user": { "id", "name", "email", "role": "STUDENT", "registrationId", "token" },
    "token": "eyJ..."
  }
}
```

**Errors**: `400` (validation), `409` (email exists), `429` (rate limit)

> **Postman**: `POST` → `/api/auth/register`. Save `.data.token` to environment variable `{{token}}`.

---

### 2.2 Ticket Account Activation
- **`POST /api/auth/activate`** — Public

**Body**:
```json
{
  "registrationId": "REG-847291-A4F2",
  "email": "rahul2410001@akgec.ac.in",
  "studentNumber": "2410001",
  "password": "SecureStudentPassword123!"
}
```

| Field | Type | Required |
| :--- | :--- | :---: |
| `registrationId` | string (`REG-XXXXXX-XXXX`) | ✅ |
| `email` | string | ✅ |
| `studentNumber` | string (7–8 digits) | ✅ |
| `password` | string (min 6 chars) | ✅ |

**Response `201`**:
```json
{
  "success": true,
  "data": {
    "user": { "id", "name", "email", "role": "STUDENT", "registrationId", "teamName", "isTeamLeader", "teammate": {} },
    "token": "eyJ..."
  }
}
```

**Errors**: `400` (validation/mismatch), `409` (already activated), `429`

> **Postman**: `POST` → `/api/auth/activate`. Use valid ticket credentials. Expect `201`.

---

### 2.3 Verify Registration (Read-Only Check)
- **`POST /api/auth/verify-registration`** — Public

**Body**:
```json
{
  "registrationId": "REG-847291-A4F2",
  "email": "rahul2410001@akgec.ac.in",
  "studentNumber": "2410001"
}
```

**Response `200`**:
```json
{
  "success": true,
  "data": {
    "registrationId": "REG-847291-A4F2",
    "registrationType": "team",
    "teamName": "CyberKnights",
    "participant": { "fullName", "collegeEmail", "studentNumber", "branch", "isLeader", "maskedPhone": "******3210" },
    "teammate": { "name", "branch" },
    "isAlreadyActivated": false
  }
}
```

**Errors**: `400`, `404` (no matching registration), `429`

> **Postman**: Check `isAlreadyActivated` flag before proceeding to activate.

---

### 2.4 Login
- **`POST /api/auth/login`** — Public

**Body**:
```json
{
  "email": "admin@bugforge.college.edu",
  "password": "AdminSecurePassword123!"
}
```

**Response `200`**:
```json
{
  "success": true,
  "data": {
    "user": { "id", "name", "email", "role", "college", "registrationId", "teamName" },
    "token": "eyJ..."
  }
}
```

**Errors**: `400` (empty fields), `401` (wrong credentials), `403` (suspended account), `429`

> **Postman**: Save `.data.token` to `{{token}}` and `.data.user.role` to `{{role}}`.

---

### 2.5 Get Authenticated Profile
- **`GET /api/auth/me`** — `STUDENT` / `ADMIN`
- **Header**: `Authorization: Bearer {{token}}`

**Response `200`**:
```json
{
  "success": true,
  "data": {
    "user": { "_id", "name", "email", "role", "college", "department", "registrationId", "isBlocked" }
  }
}
```

**Errors**: `401` (missing/expired token), `404` (user deleted)

---

### 2.6 Update Profile
- **`PATCH /api/auth/me`** — `STUDENT` / `ADMIN`
- **Header**: `Authorization: Bearer {{token}}`

**Body** (any subset of editable fields):
```json
{
  "bio": "Web Security Auditor",
  "githubUsername": "rahul-bugforge",
  "avatarUrl": "https://avatars.githubusercontent.com/u/12345",
  "phone": "9876543210",
  "college": "AKGEC",
  "department": "CSE",
  "yearOfStudy": "3rd Year",
  "rollNumber": "2410001"
}
```

> `role`, `email`, and `password` are blocked from update via this endpoint.

**Response `200`**: Updated user object.

**Errors**: `400` (validation), `401`

---

## 3. Student Panel — `/api/student`

### 3.1 Student Dashboard
- **`GET /api/student/dashboard`** — `STUDENT` / `ADMIN`
- **Header**: `Authorization: Bearer {{token}}`

**Response `200`**:
```json
{
  "success": true,
  "data": {
    "event": { "_id", "name", "status", "targetApp": { "name", "url" } },
    "rounds": [{ "_id", "roundNumber", "title", "status", "deadline" }],
    "stats": {
      "totalSubmissions", "bugReportsCount", "round2FixesCount",
      "pendingReview", "acceptedCount", "rejectedCount",
      "totalScore", "leaderboardRank"
    },
    "recentBugs": [],
    "recentFixes": []
  }
}
```

**Errors**: `401`

---

### 3.2 Participation Status
- **`GET /api/student/status`** — `STUDENT` / `ADMIN`
- **Header**: `Authorization: Bearer {{token}}`

**Response `200`**:
```json
{
  "success": true,
  "data": {
    "isRegistered": true,
    "role": "STUDENT",
    "registrationId": "REG-847291-A4F2",
    "teamName": "CyberKnights",
    "registrationType": "team",
    "isTeamLeader": true,
    "activeEvent": { "id", "name", "status" },
    "hasSubmitted": true,
    "totalSubmissions": 5,
    "round1BugReportsCount": 4,
    "round2FixesCount": 1
  }
}
```

**Errors**: `401`

---

## 4. Bug Reports — `/api/bugs`

### 4.1 Submit Bug Report (Round 1)
- **`POST /api/bugs`** — `STUDENT` / `ADMIN`
- **Header**: `Authorization: Bearer {{token}}`
- **Content-Type**: `multipart/form-data`

**Form Fields**:

| Field | Type | Required |
| :--- | :--- | :---: |
| `eventId` | MongoId | ✅ |
| `roundId` | MongoId | ✅ |
| `title` | string (max 200) | ✅ |
| `category` | enum: `AUTHENTICATION`, `INJECTION`, `XSS`, `ACCESS_CONTROL`, `CSRF`, `IDOR`, `BUSINESS_LOGIC`, `OTHER` | ✅ |
| `severity` | enum: `CRITICAL`, `HIGH`, `MEDIUM`, `LOW`, `INFO` | ✅ |
| `targetUrl` | string | ✅ |
| `stepsToReproduce` | string | ✅ |
| `expectedResult` | string | ✅ |
| `actualResult` | string | ✅ |
| `screenshot` | file (PNG/JPEG/WebP, max 5 MB) | ❌ |

**Response `201`**:
```json
{
  "success": true,
  "data": {
    "bugReport": {
      "_id", "reportId": "BUG-4819", "title", "severity", "category",
      "status": "PENDING", "awardedPoints": 0,
      "screenshot": { "filename", "path", "size" },
      "createdAt"
    }
  }
}
```

**Errors**: `400` (validation/bad file type), `401`, `403` (event/round not active or deadline passed), `404`, `409` (duplicate report)

> **Postman**: Use `form-data` body tab. Attach file in `screenshot` field. Set Bearer Token in Authorization tab.

---

### 4.2 My Bug Reports
- **`GET /api/bugs/my`** — `STUDENT` / `ADMIN`
- **Header**: `Authorization: Bearer {{token}}`

**Query Params** (all optional):

| Param | Values |
| :--- | :--- |
| `status` | `PENDING`, `UNDER_REVIEW`, `ACCEPTED`, `REJECTED`, `DUPLICATE` |
| `severity` | `CRITICAL`, `HIGH`, `MEDIUM`, `LOW`, `INFO` |
| `roundId` | MongoId |
| `search` | string |
| `page` | integer (default: `1`) |
| `limit` | integer (default: `10`, max: `50`) |

**Response `200`**: `{ data: { reports: [...] }, pagination: { page, limit, total, pages } }`

**Errors**: `401`

---

### 4.3 Get Bug Report by ID
- **`GET /api/bugs/:id`** — `STUDENT` (own only) / `ADMIN`
- **Header**: `Authorization: Bearer {{token}}`

**Path Param**: `id` — MongoId of the bug report

**Response `200`**:
```json
{
  "success": true,
  "data": {
    "report": {
      "_id", "reportId", "title", "status", "awardedPoints",
      "adminFeedback", "student": { "name", "email" }
    }
  }
}
```

**Errors**: `401`, `403` (viewing another student's report), `404`

---

## 5. Rounds & Patching — `/api/rounds`

### 5.1 List Rounds
- **`GET /api/rounds`** — Authenticated
- **Header**: `Authorization: Bearer {{token}}`

**Query Params** (optional):

| Param | Description |
| :--- | :--- |
| `eventId` | MongoId — defaults to active LIVE event |

**Response `200`**: `{ data: { rounds: [{ _id, roundNumber, title, status, deadline }] } }`

**Errors**: `401`

---

### 5.2 Round Details & Countdown
- **`GET /api/rounds/:id`** — Authenticated
- **Header**: `Authorization: Bearer {{token}}`

**Path Param**: `id` — MongoId

**Response `200`**:
```json
{
  "success": true,
  "data": {
    "round": { "_id", "roundNumber", "title", "status", "deadline" },
    "remainingSeconds": 3600,
    "isExpired": false
  }
}
```

**Errors**: `401`, `404`

---

### 5.3 Submit Round 2 Patch
- **`POST /api/rounds/patch`** — `STUDENT` / `ADMIN`
- **Header**: `Authorization: Bearer {{token}}`
- **Content-Type**: `multipart/form-data`

**Form Fields**:

| Field | Type | Required |
| :--- | :--- | :---: |
| `eventId` | MongoId | ✅ |
| `roundId` | MongoId (must be Round 2) | ✅ |
| `issueId` | string (e.g. `ISSUE-001`) | ✅ |
| `title` | string | ✅ |
| `fixDescription` | string | ✅ |
| `patchSnippet` | string (unified diff or code) | ❌ |
| `verificationSteps` | string | ❌ |
| `evidence` | file (PNG/JPEG/WebP, max 5 MB) | ❌ |

**Response `201`**:
```json
{
  "success": true,
  "data": {
    "submission": {
      "_id", "submissionId": "FIX-1042", "issueId", "title",
      "status": "PENDING", "awardedPoints": 0, "createdAt"
    }
  }
}
```

**Errors**: `400` (not Round 2 / validation), `401`, `403` (event/round not active), `404`, `409` (duplicate patch for same `issueId`)

> **Postman**: Use `form-data` body. Attach verification screenshot in `evidence` field.

---

### 5.4 My Round 2 Patches
- **`GET /api/rounds/my-patches`** — `STUDENT` / `ADMIN`
- **Header**: `Authorization: Bearer {{token}}`

**Query Params** (optional):

| Param | Values |
| :--- | :--- |
| `status` | `PENDING`, `UNDER_REVIEW`, `ACCEPTED`, `REJECTED` |
| `roundId` | MongoId |

**Response `200`**: `{ data: { patches: [{ _id, submissionId, issueId, title, status, awardedPoints }] } }`

**Errors**: `401`

---

## 6. Leaderboard — `/api/leaderboard`

### 6.1 Live Ranked Leaderboard
- **`GET /api/leaderboard`** — Public (token optional)
- **Header**: `Authorization: Bearer {{token}}` *(optional — adds `currentUserStanding`)*

**Query Params** (optional):

| Param | Description |
| :--- | :--- |
| `eventId` | MongoId — defaults to active LIVE event |
| `limit` | integer (default: `50`) |

**Response `200`**:
```json
{
  "success": true,
  "data": {
    "leaderboard": [
      {
        "rank": 1, "name": "Aarav Sharma", "teamName": "CyberKnights", "college": "AKGEC",
        "totalScore": 280, "acceptedBugsCount": 4, "criticalBugsCount": 2,
        "verifiedFixesCount": 1, "isCurrentStudent": false
      }
    ],
    "currentUserStanding": { "rank", "name", "totalScore" },
    "totalParticipants": 50
  }
}
```

---

## 7. Admin Panel — `/api/admin`

> **All admin endpoints require**: `Authorization: Bearer {{admin_token}}` with role `ADMIN`.

---

### 7.1 Admin Dashboard
- **`GET /api/admin/dashboard`** — `ADMIN`

**Response `200`**:
```json
{
  "success": true,
  "data": {
    "stats": {
      "totalStudents": 142, "totalEvents": 1,
      "activeEvent": { "id", "name", "status" },
      "totalBugs": 89, "pendingBugs": 14, "acceptedBugs": 62,
      "rejectedBugs": 9, "duplicateBugs": 4, "criticalBugs": 11,
      "totalFixes": 23, "pendingFixes": 5, "acceptedFixes": 18,
      "totalAwardedPoints": 5040
    }
  }
}
```

**Errors**: `401`, `403`

---

### 7.2 List Students
- **`GET /api/admin/students`** — `ADMIN`

**Query Params** (optional):

| Param | Description |
| :--- | :--- |
| `search` | name, email, rollNumber, teamName, registrationId |
| `college` | string |
| `teamName` | string |
| `isBlocked` | `"true"` or `"false"` |
| `page` | integer (default: `1`) |
| `limit` | integer (default: `20`, max: `100`) |

**Response `200`**: `{ data: { students: [...] }, pagination: { page, limit, total, pages } }`

**Errors**: `401`, `403`

---

### 7.3 Get Student by ID
- **`GET /api/admin/students/:id`** — `ADMIN`

**Path Param**: `id` — Student User MongoId

**Response `200`**:
```json
{
  "success": true,
  "data": {
    "student": { ... },
    "bugReports": [...],
    "fixes": [...],
    "scores": [...]
  }
}
```

**Errors**: `401`, `403`, `404`

---

### 7.4 View Confirmed Registrations
- **`GET /api/admin/registrations`** — `ADMIN`

**Query Params** (optional):

| Param | Description |
| :--- | :--- |
| `search` | registrationId, teamName, member emails |
| `type` | `"solo"` or `"team"` |
| `page` | integer (default: `1`) |
| `limit` | integer (default: `20`, max: `100`) |

**Response `200`**:
```json
{
  "success": true,
  "data": {
    "registrations": [{ "registrationId", "registrationType", "teamName", "registrationStatus", "members": [...] }],
    "total": 60, "page": 1, "limit": 20, "pages": 3
  }
}
```

**Errors**: `401`, `403`

> **Postman**: Test with a student token — expect `403`. Test with admin token — expect `200`.

---

### 7.5 List Events
- **`GET /api/admin/events`** — `ADMIN`

**Response `200`**: `{ data: { events: [...] } }`

**Errors**: `401`, `403`

---

### 7.6 Create Event
- **`POST /api/admin/events`** — `ADMIN`

**Body**:
```json
{
  "name": "BugForge Sprint 2026",
  "tagline": "Inter-College Vulnerability Hunting Challenge",
  "description": "...",
  "status": "LIVE",
  "targetApp": { "name": "Target Portal v1.0", "url": "https://staging.target.edu" },
  "inScope": ["/api/v1/*", "/auth/*"],
  "outOfScope": ["Third-party payment gateways", "DDoS attacks"],
  "startTime": "2026-10-27T08:00:00.000Z",
  "endTime": "2026-10-27T22:00:00.000Z"
}
```

| Field | Required |
| :--- | :---: |
| `name` | ✅ |
| `status` | ❌ (default: `DRAFT`) |
| All others | ❌ |

`status` values: `DRAFT`, `UPCOMING`, `LIVE`, `PAUSED`, `CONCLUDED`

**Response `201`**: `{ data: { event: { ... } } }`

**Errors**: `400` (missing name), `401`, `403`

---

### 7.7 Update Event
- **`PATCH /api/admin/events/:id`** — `ADMIN`

**Path Param**: `id` — Event MongoId

**Body**: Any subset of event fields (`name`, `tagline`, `description`, `targetApp`, `status`, `inScope`, `outOfScope`, `startTime`, `endTime`)

**Response `200`**: Updated event document.

**Errors**: `401`, `403`, `404`

---

### 7.8 Create Round
- **`POST /api/admin/rounds`** — `ADMIN`

**Body**:
```json
{
  "eventId": "671cc9000a1b2c005678ef01",
  "roundNumber": 1,
  "title": "Round 1: Vulnerability Discovery",
  "deadline": "2026-10-27T18:00:00.000Z",
  "instructions": "...",
  "status": "ACTIVE"
}
```

| Field | Required |
| :--- | :---: |
| `eventId` | ✅ |
| `roundNumber` | ✅ (`1` or `2`) |
| `title` | ✅ |
| `deadline` | ✅ (ISO date) |
| `instructions` | ❌ |
| `status` | ❌ (default: `UPCOMING`) |

**Response `201`**: `{ data: { round: { ... } } }`

**Errors**: `400`, `401`, `403`, `404`

---

### 7.9 Update Round
- **`PATCH /api/admin/rounds/:id`** — `ADMIN`

**Path Param**: `id` — Round MongoId

**Body**: Any subset of (`title`, `description`, `instructions`, `status`, `deadline`, `scoringConfig`)

`status` values: `UPCOMING`, `ACTIVE`, `COMPLETED`

**Response `200`**: Updated round document.

**Errors**: `401`, `403`, `404`

---

### 7.10 View All Bug Submissions
- **`GET /api/admin/bugs`** — `ADMIN`

**Query Params** (optional):

| Param | Values |
| :--- | :--- |
| `status` | `PENDING`, `UNDER_REVIEW`, `ACCEPTED`, `REJECTED`, `DUPLICATE` |
| `severity` | `CRITICAL`, `HIGH`, `MEDIUM`, `LOW`, `INFO` |
| `eventId` | MongoId |
| `roundId` | MongoId |
| `studentId` | MongoId |
| `search` | string |
| `page` | integer (default: `1`) |
| `limit` | integer (default: `20`, max: `100`) |

**Response `200`**: `{ data: { reports: [...] }, pagination: { ... } }`

**Errors**: `401`, `403`

---

### 7.11 Review & Score Bug Report
- **`PATCH /api/admin/bugs/:id/review`** — `ADMIN`

**Path Param**: `id` — BugReport MongoId

**Body**:
```json
{
  "status": "ACCEPTED",
  "awardedPoints": 100,
  "adminFeedback": "Critical vulnerability verified on staging sandbox.",
  "duplicateOf": null
}
```

| Field | Required | Notes |
| :--- | :---: | :--- |
| `status` | ✅ | `PENDING`, `UNDER_REVIEW`, `ACCEPTED`, `REJECTED`, `DUPLICATE` |
| `awardedPoints` | ❌ | Only counted when status is `ACCEPTED` |
| `adminFeedback` | ❌ | Reviewer comment shown to student |
| `duplicateOf` | ❌ | MongoId of original report (use when status is `DUPLICATE`) |

**Response `200`**:
```json
{
  "success": true,
  "data": {
    "report": { "_id", "status", "awardedPoints", "adminFeedback" },
    "studentScore": { "totalScore", "acceptedBugsCount", "criticalBugsCount", "lastScoreUpdatedAt" }
  }
}
```

**Errors**: `400` (invalid status or negative points), `401`, `403`, `404`

> **Postman**: Verify `studentScore.totalScore` reflects the awarded points.

---

### 7.12 View All Round 2 Submissions
- **`GET /api/admin/submissions`** — `ADMIN`

**Query Params** (optional): `status`, `eventId`, `roundId`, `studentId`, `search`, `page`, `limit`

**Response `200`**: `{ data: { submissions: [...] }, pagination: { ... } }`

**Errors**: `401`, `403`

---

### 7.13 Review & Score Patch Submission
- **`PATCH /api/admin/submissions/:id/review`** — `ADMIN`

**Path Param**: `id` — Submission MongoId

**Body**:
```json
{
  "status": "ACCEPTED",
  "awardedPoints": 80,
  "adminFeedback": "Remediation verified clean."
}
```

| Field | Required | Notes |
| :--- | :---: | :--- |
| `status` | ✅ | `PENDING`, `UNDER_REVIEW`, `ACCEPTED`, `REJECTED` |
| `awardedPoints` | ❌ | >= 0 |
| `adminFeedback` | ❌ | Reviewer comment |

**Response `200`**: `{ data: { submission: { ... }, studentScore: { ... } } }`

**Errors**: `400`, `401`, `403`, `404`

---

### 7.14 Export CSV
- **`GET /api/admin/export/csv`** — `ADMIN`

**Query Params**:

| Param | Values | Default |
| :--- | :--- | :--- |
| `type` | `"bugs"` or `"fixes"` | `"bugs"` |
| `eventId` | MongoId | *(all events)* |

**Response `200`**:
- `Content-Type: text/csv`
- `Content-Disposition: attachment; filename="bugforge_submissions_export.csv"`
- Body: CSV with quoted fields (Report ID, Student Name, Email, Team Name, Score, etc.)

**Errors**: `401`, `403`

> **Postman**: Click **Send and Download** to save the file locally.

---

## 8. Event Registration Microservice — `http://localhost:3000/api`

> This service runs independently on **port 3000** and manages participant ticket registrations.

---

### 8.1 Health Check
- **`GET /api/health`** — Public

**Response `200`**: `{ success: true, status: "healthy", uptime, database: { status: "connected" } }`

---

### 8.2 Generate College Email (POST)
- **`POST /api/otp/generate-email`** — Public

**Body**:
```json
{ "fullName": "Rahul Verma", "studentNumber": "2410001" }
```

**Response `200`**:
```json
{ "success": true, "data": { "collegeEmail": "rahul2410001@akgec.ac.in", "firstName": "Rahul", "studentNumber": "2410001" } }
```

**Errors**: `400` (invalid name or student number format)

---

### 8.3 Generate College Email (GET variant)
- **`GET /api/otp/generate-email?firstName=Rahul&studentNumber=2410001`** — Public

**Response `200`**: Same schema as 8.2.

---

### 8.4 Send OTP
- **`POST /api/otp/send`** — Public

**Body**:
```json
{
  "fullName": "Rahul Verma",
  "studentNumber": "2410001",
  "turnstileToken": "0.XXXXX..."
}
```

| Field | Required |
| :--- | :---: |
| `fullName` | ✅ |
| `studentNumber` | ✅ |
| `turnstileToken` | ✅ (Cloudflare Turnstile response) |

**Response `200`**:
```json
{ "success": true, "message": "OTP sent successfully to your college email.", "data": { "collegeEmail": "rahul2410001@akgec.ac.in", "expiresInSeconds": 300 } }
```

**Errors**: `400` (invalid params or Turnstile rejected), `429` (60s cooldown or 5 req/10 min), `503` (Brevo unreachable)

> **Postman**: Use the development Turnstile test key (see `.env.example`) when testing locally.

---

### 8.5 Resend OTP
- **`POST /api/otp/resend`** — Public

Same body, response, and errors as **8.4** (route alias).

---

### 8.6 Verify OTP
- **`POST /api/otp/verify`** — Public

**Body**:
```json
{ "email": "rahul2410001@akgec.ac.in", "otp": "491823" }
```

**Response `200`**:
```json
{ "success": true, "message": "College email verified successfully.", "data": { "verified": true, "email": "rahul2410001@akgec.ac.in" } }
```

**Errors**: `400` (wrong OTP or max 5 attempts reached), `404` (OTP expired), `429`

---

### 8.7 Verify OTP (alias)
- **`POST /api/otp/verify-otp`** — Public

Same as **8.6** (route alias).

---

### 8.8 Preview / Validate Registration
- **`POST /api/registrations/review`** — Public

**Body**:
```json
{
  "registrationType": "team",
  "teamName": "CyberKnights",
  "members": [
    {
      "fullName": "Rahul Verma",
      "studentNumber": "2410001",
      "collegeEmail": "rahul2410001@akgec.ac.in",
      "phone": "9876543210",
      "branch": "CSE",
      "residence": "Hosteller",
      "gender": "Male"
    },
    {
      "fullName": "Amit Sharma",
      "studentNumber": "2410002",
      "collegeEmail": "amit2410002@akgec.ac.in",
      "phone": "9876543211",
      "branch": "IT",
      "residence": "Day Scholar",
      "gender": "Male"
    }
  ]
}
```

**Field Rules**:
| Field | Constraint |
| :--- | :--- |
| `registrationType` | `"solo"` or `"team"` |
| `teamName` | required |
| `members` | exactly 1 for solo, exactly 2 for team |
| `fullName` | letters only |
| `studentNumber` | matches `/^(24\|25)\d{5,6}$/` |
| `collegeEmail` | must be OTP-verified first |
| `phone` | 10 digits, starts with 6–9 |
| `branch` | `CSE`, `IT`, `CSIT`, `AIML` |
| `residence` | `"Hosteller"` or `"Day Scholar"` |
| `gender` | `"Male"` or `"Female"` |

**Response `200`**: Validated payload echoed back.

**Errors**: `400` (validation failure or unverified email), `429`

> **Postman**: Use this to validate before calling the final submit endpoint (8.9).

---

### 8.9 Final Registration Submission
- **`POST /api/registrations`** — Public

**Body**: Identical to **8.8**.

**Response `201`**:
```json
{
  "success": true,
  "message": "Registration completed successfully.",
  "data": {
    "registrationId": "REG-847291-A4F2",
    "registrationType": "team",
    "teamName": "CyberKnights",
    "registrationStatus": "confirmed",
    "members": [...],
    "createdAt": "2026-10-27T10:00:00.000Z"
  }
}
```

**Errors**: `400`, `409` (studentNumber or collegeEmail already registered), `429`

> **Postman**: Save the returned `registrationId` — it is used to activate BugForge accounts via `/api/auth/activate`.

---

### 8.10 Get Registration Ticket by ID
- **`GET /api/registrations/:id`** — Public

**Path Param**: `id` — Registration ID (`REG-XXXXXX-XXXX`) or MongoDB ObjectId

**Response `200`**:
```json
{
  "success": true,
  "data": {
    "registrationId": "REG-847291-A4F2",
    "registrationType": "team",
    "teamName": "CyberKnights",
    "registrationStatus": "confirmed",
    "members": [...]
  }
}
```

**Errors**: `404` (not found), `429`

---

## HTTP Status Codes

| Code | Meaning | Common Trigger |
| :--- | :--- | :--- |
| `200` | OK | Successful GET / PATCH |
| `201` | Created | Account activated, bug submitted, event created |
| `400` | Bad Request | Missing fields, invalid format, schema failure |
| `401` | Unauthorized | Missing / expired / malformed JWT |
| `403` | Forbidden | Student on admin route; submission after deadline |
| `404` | Not Found | Bug report, round, student, or registration not found |
| `409` | Conflict | Email already registered; duplicate bug/patch submission |
| `429` | Too Many Requests | Rate limit hit |
| `500` | Server Error | Uncaught exception |
| `503` | Service Unavailable | MongoDB or Brevo unreachable |
