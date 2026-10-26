# BugForge REST API Specification

Comprehensive documentation for all endpoints provided by the **BugForge** backend platform.

---

## 1. Overview & General Standards

* **Base URL**: `http://localhost:5000/api`
* **Transport Protocol**: HTTPS (Production) / HTTP (Local Development)
* **Data Format**: `application/json` (unless uploading files with `multipart/form-data` or exporting CSV via `text/csv`)
* **Standard Response Envelope**:
  All JSON responses adhere to a consistent envelope structure:

  **Success Response (`2xx`)**:
  ```json
  {
    "success": true,
    "message": "Human-readable status summary",
    "data": { ... },
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 45,
      "pages": 3
    }
  }
  ```

  **Error Response (`4xx` / `5xx`)**:
  ```json
  {
    "success": false,
    "message": "Descriptive error message",
    "errors": [
      {
        "field": "email",
        "message": "Valid email address is required",
        "value": "invalid-str"
      }
    ]
  }
  ```

---

## 2. Authentication & Authorization

Protected endpoints require a JSON Web Token (JWT) supplied in the `Authorization` HTTP header:

```http
Authorization: Bearer <your_jwt_token>
```

### Roles Supported:
* **`STUDENT`**: Default role for participants. Grants access to student dashboard, round instructions, submitting bug reports and patches, viewing personal submissions, and viewing the leaderboard.
* **`ADMIN`**: Evaluators and event coordinators. Grants access to the admin dashboard, student management, event & round configuration, submission reviews, point assignments, and CSV exports.

---

## 3. Health & Diagnostic Endpoints

### 3.1 Service Health Check
* **Endpoint**: `GET /api/health`
* **Access**: Public
* **Description**: Verifies that the Express API server process is active and running.
* **Response `200 OK`**:
  ```json
  {
    "status": "UP",
    "service": "BugForge Backend API",
    "uptime": 1240,
    "timestamp": "2026-10-26T10:00:00.000Z"
  }
  ```

### 3.2 Database Health Check
* **Endpoint**: `GET /api/health/db`
* **Access**: Public
* **Description**: Evaluates MongoDB Atlas database connectivity without leaking credentials or internal connection strings.
* **Response `200 OK` (Connected)**:
  ```json
  {
    "status": "HEALTHY",
    "database": {
      "connected": true,
      "state": "connected",
      "name": "Registration_db"
    },
    "timestamp": "2026-10-26T10:00:00.000Z"
  }
  ```
* **Response `503 Service Unavailable` (Disconnected)**:
  ```json
  {
    "status": "UNAVAILABLE",
    "database": {
      "connected": false,
      "state": "disconnected",
      "name": null
    },
    "timestamp": "2026-10-26T10:00:00.000Z"
  }
  ```

---

## 4. Authentication Endpoints (`/api/auth`)

### 4.1 Student Registration
* **Endpoint**: `POST /api/auth/register`
* **Access**: Public (Rate-limited: 30 requests / 15 mins)
* **Description**: Registers a new participant. The role is strictly enforced server-side as `STUDENT`.
* **Request Body**:
  ```json
  {
    "name": "Sohil Khan",
    "email": "sohil.khan@student.college.edu",
    "password": "SecurePassword123!",
    "college": "National Institute of Technology",
    "department": "Computer Science & Engineering",
    "yearOfStudy": "3rd Year",
    "rollNumber": "2410123",
    "phone": "9876543210",
    "githubUsername": "sohil-dev"
  }
  ```
* **Validation Rules**:
  * `name`: Required, string, max 100 characters.
  * `email`: Required, valid email format, normalized lowercase.
  * `password`: Required, minimum 6 characters.
* **Response `201 Created`**:
  ```json
  {
    "success": true,
    "message": "Registration successful. Welcome to BugForge!",
    "data": {
      "user": {
        "id": "671cc81a5f6e8c001234abcd",
        "name": "Sohil Khan",
        "email": "sohil.khan@student.college.edu",
        "role": "STUDENT",
        "college": "National Institute of Technology",
        "department": "Computer Science & Engineering",
        "yearOfStudy": "3rd Year",
        "rollNumber": "2410123",
        "phone": "9876543210",
        "githubUsername": "sohil-dev",
        "createdAt": "2026-10-26T10:05:00.000Z"
      },
      "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
    }
  }
  ```

### 4.2 User Login
* **Endpoint**: `POST /api/auth/login`
* **Access**: Public (Rate-limited: 30 requests / 15 mins)
* **Description**: Authenticates existing credentials and returns a signed JWT token.
* **Request Body**:
  ```json
  {
    "email": "sohil.khan@student.college.edu",
    "password": "SecurePassword123!"
  }
  ```
* **Response `200 OK`**:
  ```json
  {
    "success": true,
    "message": "Login successful.",
    "data": {
      "user": {
        "id": "671cc81a5f6e8c001234abcd",
        "name": "Sohil Khan",
        "email": "sohil.khan@student.college.edu",
        "role": "STUDENT",
        "college": "National Institute of Technology",
        "department": "Computer Science & Engineering"
      },
      "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
    }
  }
  ```
* **Response `401 Unauthorized`**:
  ```json
  {
    "success": false,
    "message": "Invalid email or password."
  }
  ```

### 4.3 Student Account Activation (from Event Registration)
* **Endpoint**: `POST /api/auth/activate`
* **Access**: Public (Rate-limited: 30 requests / 15 mins)
* **Description**: Securely activates a BugForge student account for participants with a confirmed event registration. Validates official credentials against confirmed registration records in the database. Sets the participant's secure password without exposing plaintext credentials.
* **Request Body**:
  ```json
  {
    "registrationId": "REG-847291-A4F2",
    "email": "rahul2410001@akgec.ac.in",
    "studentNumber": "2410001",
    "password": "SecureStudentPassword123!"
  }
  ```
* **Validation Rules**:
  * `registrationId`: Required, format `REG-xxxxxx-XXXX`
  * `email`: Required, valid AKGEC college email address
  * `studentNumber`: Required, matches official student number
  * `password`: Required, minimum 6 characters
* **Response `201 Created`**:
  ```json
  {
    "success": true,
    "message": "Student account activated successfully! Welcome to BugForge, Rahul Verma.",
    "data": {
      "user": {
        "id": "671cc81a5f6e8c001234abcd",
        "name": "Rahul Verma",
        "email": "rahul2410001@akgec.ac.in",
        "role": "STUDENT",
        "college": "AKGEC",
        "department": "Computer Science & Engineering",
        "rollNumber": "2410001",
        "phone": "9876543210",
        "registrationId": "REG-847291-A4F2",
        "registrationType": "team",
        "teamName": "CyberKnights",
        "isTeamLeader": true,
        "teammate": {
          "name": "Amit Sharma",
          "email": "amit2410002@akgec.ac.in",
          "studentNumber": "2410002"
        },
        "createdAt": "2026-10-26T10:05:00.000Z"
      },
      "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
    }
  }
  ```

### 4.4 Verify Registration Status (Read-Only Status Check)
* **Endpoint**: `POST /api/auth/verify-registration`
* **Access**: Public (Rate-limited: 30 requests / 15 mins)
* **Description**: Verifies whether an official event registration exists in the database and returns sanitized, masked metadata before the student activates their account.
* **Request Body**:
  ```json
  {
    "registrationId": "REG-847291-A4F2",
    "email": "rahul2410001@akgec.ac.in",
    "studentNumber": "2410001"
  }
  ```
* **Response `200 OK`**:
  ```json
  {
    "success": true,
    "message": "Registration details verified successfully.",
    "data": {
      "registrationId": "REG-847291-A4F2",
      "registrationType": "team",
      "teamName": "CyberKnights",
      "registrationStatus": "confirmed",
      "participant": {
        "fullName": "Rahul Verma",
        "collegeEmail": "rahul2410001@akgec.ac.in",
        "studentNumber": "2410001",
        "branch": "Computer Science & Engineering",
        "isLeader": true,
        "maskedPhone": "******3210"
      },
      "teammate": {
        "name": "Amit Sharma",
        "branch": "Information Technology"
      },
      "isAlreadyActivated": false
    }
  }
  ```

### 4.5 Get Current Profile
* **Endpoint**: `GET /api/auth/me`
* **Access**: Authenticated (`STUDENT` or `ADMIN`)
* **Headers**: `Authorization: Bearer <token>`
* **Response `200 OK`**:
  ```json
  {
    "success": true,
    "message": "User profile retrieved.",
    "data": {
      "user": {
        "_id": "671cc81a5f6e8c001234abcd",
        "name": "Sohil Khan",
        "email": "sohil.khan@student.college.edu",
        "role": "STUDENT",
        "college": "National Institute of Technology",
        "department": "Computer Science & Engineering",
        "teamName": "CyberKnights",
        "registrationId": "REG-847291-A4F2",
        "bio": "Web Security Enthusiast",
        "githubUsername": "sohil-dev"
      }
    }
  }
  ```

### 4.6 Update Profile
* **Endpoint**: `PATCH /api/auth/me`
* **Access**: Authenticated
* **Allowed Fields**: `name`, `college`, `department`, `yearOfStudy`, `rollNumber`, `phone`, `bio`, `githubUsername`, `avatarUrl`. (Note: `role`, `email`, and `password` cannot be altered through this endpoint).
* **Response `200 OK`**: Returns updated user object.

---

## 5. Student Panel Endpoints (`/api/student`)

### 5.1 Student Dashboard Overview
* **Endpoint**: `GET /api/student/dashboard`
* **Access**: Authenticated (`STUDENT` or `ADMIN`)
* **Description**: Returns the active event, configured rounds, participant metrics, and recent submission history.
* **Response `200 OK`**:
  ```json
  {
    "success": true,
    "message": "Student dashboard retrieved successfully.",
    "data": {
      "event": {
        "_id": "671cc9000a1b2c005678ef01",
        "name": "BugForge 2026: Campus Security Sprint",
        "tagline": "Annual Inter-College Vulnerability Discovery Hackathon",
        "status": "LIVE",
        "targetApp": {
          "name": "CampusPortal v2.4",
          "url": "https://staging.campusportal.college.edu"
        }
      },
      "rounds": [
        {
          "_id": "671cc9111b2c3d007890ab12",
          "roundNumber": 1,
          "title": "Round 1: Vulnerability Hunting",
          "status": "ACTIVE",
          "deadline": "2026-10-26T18:00:00.000Z"
        }
      ],
      "stats": {
        "totalSubmissions": 5,
        "bugReportsCount": 4,
        "round2FixesCount": 1,
        "pendingReview": 2,
        "acceptedCount": 2,
        "rejectedCount": 0,
        "totalScore": 160,
        "leaderboardRank": 2
      },
      "recentBugs": [ ... ],
      "student": {
        "id": "671cc81a5f6e8c001234abcd",
        "name": "Sohil Khan",
        "role": "STUDENT"
      }
    }
  }
  ```

### 5.2 Participation Status
* **Endpoint**: `GET /api/student/status`
* **Access**: Authenticated
* **Response `200 OK`**:
  ```json
  {
    "success": true,
    "message": "Participation status retrieved.",
    "data": {
      "isRegistered": true,
      "role": "STUDENT",
      "activeEvent": {
        "id": "671cc9000a1b2c005678ef01",
        "name": "BugForge 2026: Campus Security Sprint",
        "status": "LIVE"
      },
      "hasSubmitted": true,
      "totalSubmissions": 5
    }
  }
  ```

---

## 6. Bug Hunting & Submission Endpoints (`/api/bugs`)

### 6.1 Submit Bug Report (Round 1)
* **Endpoint**: `POST /api/bugs`
* **Access**: Authenticated (`STUDENT` or `ADMIN`)
* **Content-Type**: `multipart/form-data` or `application/json`
* **Server-Side Checks**:
  1. Event must exist and have status `LIVE`.
  2. Round must exist and have status `ACTIVE`.
  3. Current timestamp must not exceed `round.deadline`.
  4. Duplicate submission check (same student + round + identical title or target URL).
* **Parameters / Form Fields**:
  * `eventId` (Required, MongoId)
  * `roundId` (Required, MongoId)
  * `title` (Required, string, max 200 chars)
  * `category` (Required, enum: `AUTHENTICATION`, `ACCESS_CONTROL`, `INJECTION`, `XSS`, `CSRF`, `RATE_LIMIT`, `DATA_EXPOSURE`, `LOGIC_FLAW`, `MISCONFIGURATION`, `OTHER`)
  * `severity` (Required, enum: `CRITICAL`, `HIGH`, `MEDIUM`, `LOW`, `INFO`)
  * `targetUrl` (Required, string)
  * `stepsToReproduce` (Required, text)
  * `expectedResult` (Required, text)
  * `actualResult` (Required, text)
  * `screenshot` (Optional file: PNG, JPEG, or WebP; max 5MB)
* **Response `201 Created`**:
  ```json
  {
    "success": true,
    "message": "Bug report submitted successfully and queued for review.",
    "data": {
      "bugReport": {
        "_id": "671ccab5e2a14b0099887766",
        "reportId": "BUG-4819",
        "student": "671cc81a5f6e8c001234abcd",
        "title": "IDOR on Student Transcript Download API",
        "severity": "CRITICAL",
        "category": "ACCESS_CONTROL",
        "status": "PENDING",
        "awardedPoints": 0,
        "screenshot": {
          "filename": "screenshot-1730000000.png",
          "path": "/uploads/screenshot-1730000000.png",
          "size": 245000
        },
        "createdAt": "2026-10-26T11:00:00.000Z"
      }
    }
  }
  ```

### 6.2 Get Authenticated Student Submissions
* **Endpoint**: `GET /api/bugs/my`
* **Access**: Authenticated
* **Query Parameters**:
  * `status`: Filter by status (`PENDING`, `UNDER_REVIEW`, `ACCEPTED`, `REJECTED`, `DUPLICATE`)
  * `severity`: Filter by severity (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`, `INFO`)
  * `roundId`: Filter by specific round ID
  * `search`: Case-insensitive text search across title, reportId, targetUrl
  * `page`: Integer (default: `1`)
  * `limit`: Integer (default: `10`, max: `50`)
* **Response `200 OK`**:
  ```json
  {
    "success": true,
    "message": "Bug reports retrieved.",
    "data": {
      "reports": [ ... ]
    },
    "pagination": {
      "page": 1,
      "limit": 10,
      "total": 4,
      "pages": 1
    }
  }
  ```

### 6.3 Get Bug Report by ID
* **Endpoint**: `GET /api/bugs/:id`
* **Access**: Authenticated
* **Authorization Rule**: Students can only access their own submissions. Admins can view any submission.
* **Response `200 OK`**: Complete populated report document.

---

## 7. Rounds & Patching Endpoints (`/api/rounds`)

### 7.1 List Active Rounds
* **Endpoint**: `GET /api/rounds`
* **Access**: Authenticated
* **Query Parameters**: `eventId` (optional; defaults to active event)
* **Response `200 OK`**: Array of rounds configured for the event.

### 7.2 Get Round Details
* **Endpoint**: `GET /api/rounds/:id`
* **Access**: Authenticated
* **Response `200 OK`**:
  ```json
  {
    "success": true,
    "message": "Round details retrieved.",
    "data": {
      "round": {
        "_id": "671cc9111b2c3d007890ab12",
        "roundNumber": 2,
        "title": "Round 2: Patching & Remediation",
        "status": "ACTIVE",
        "deadline": "2026-10-26T21:00:00.000Z"
      },
      "remainingSeconds": 7200,
      "isExpired": false
    }
  }
  ```

### 7.3 Submit Round 2 Code Fix / Patch
* **Endpoint**: `POST /api/rounds/patch`
* **Access**: Authenticated (`STUDENT` or `ADMIN`)
* **Content-Type**: `multipart/form-data` or `application/json`
* **Parameters / Fields**:
  * `eventId`: ObjectId (Required)
  * `roundId`: ObjectId (Required)
  * `issueId`: String (Required, e.g. `"ISSUE-001"`)
  * `title`: String (Required)
  * `fixDescription`: String (Required)
  * `patchSnippet`: String (Code diff / patch)
  * `verificationSteps`: String
  * `evidence`: File (Optional verification screenshot/log)
* **Response `201 Created`**: Returns created `Submission` record with status `PENDING`.

### 7.4 Get Authenticated Student Patch Submissions
* **Endpoint**: `GET /api/rounds/my-patches`
* **Access**: Authenticated
* **Description**: Returns all Round 2 code fix submissions created by the authenticated student.
* **Query Parameters**: `status`, `roundId`
* **Response `200 OK`**: Array of personal patch submissions with review statuses and feedback.

---

## 8. Leaderboard Endpoint (`/api/leaderboard`)

* **Endpoint**: `GET /api/leaderboard`
* **Access**: Public / Optional Authentication
* **Query Parameters**:
  * `eventId`: ObjectId (Optional; defaults to live event)
  * `limit`: Integer (default: `50`)
* **Behavior**:
  * Sorts by `totalScore` descending, tie-breaking by `lastScoreUpdatedAt` ascending.
  * If the caller provides a valid Student JWT token, `currentUserStanding` is calculated and populated with their rank.
* **Response `200 OK`**:
  ```json
  {
    "success": true,
    "message": "Leaderboard retrieved successfully.",
    "data": {
      "leaderboard": [
        {
          "rank": 1,
          "studentId": "671aa...",
          "name": "Aarav Sharma",
          "college": "Delhi Technological University",
          "totalScore": 385,
          "acceptedBugsCount": 5,
          "criticalBugsCount": 2,
          "verifiedFixesCount": 2,
          "isCurrentStudent": false
        },
        {
          "rank": 2,
          "studentId": "671cc81a5f6e8c001234abcd",
          "name": "Sohil Khan",
          "college": "National Institute of Technology",
          "totalScore": 220,
          "acceptedBugsCount": 3,
          "criticalBugsCount": 1,
          "verifiedFixesCount": 1,
          "isCurrentStudent": true
        }
      ],
      "currentUserStanding": {
        "rank": 2,
        "name": "Sohil Khan",
        "totalScore": 220
      },
      "totalParticipants": 28
    }
  }
  ```

---

## 9. Admin Panel Endpoints (`/api/admin`)

*All `/api/admin/*` endpoints strictly require `Authorization: Bearer <admin_jwt_token>` with `role: "ADMIN"`.*

### 9.1 Dashboard Statistics
* **Endpoint**: `GET /api/admin/dashboard`
* **Access**: `ADMIN`
* **Response `200 OK`**:
  ```json
  {
    "success": true,
    "message": "Admin dashboard statistics retrieved.",
    "data": {
      "stats": {
        "totalStudents": 142,
        "totalEvents": 2,
        "activeEvent": {
          "id": "671cc9000a1b2c005678ef01",
          "name": "BugForge 2026: Campus Security Sprint",
          "status": "LIVE"
        },
        "totalBugs": 89,
        "pendingBugs": 14,
        "acceptedBugs": 62,
        "rejectedBugs": 9,
        "duplicateBugs": 4,
        "criticalBugs": 11,
        "totalFixes": 23,
        "totalAwardedPoints": 4820
      }
    }
  }
  ```

### 9.2 List Students
* **Endpoint**: `GET /api/admin/students`
* **Access**: `ADMIN`
* **Query Parameters**: `search`, `college`, `page`, `limit`, `isBlocked`
* **Response `200 OK`**: Paginated student list.

### 9.3 Get Student Details
* **Endpoint**: `GET /api/admin/students/:id`
* **Access**: `ADMIN`
* **Response `200 OK`**: Complete profile, all submitted bug reports, patch submissions, and event score records.

### 9.4 Event Management
* **List Events**: `GET /api/admin/events`
* **Create Event**: `POST /api/admin/events`
  * Body: `name`, `tagline`, `description`, `targetApp`, `status`, `inScope`, `outOfScope`, `startTime`, `endTime`
* **Update Event**: `PATCH /api/admin/events/:id`
  * Body: Any subset of event fields (e.g. `status: "CONCLUDED"`).

### 9.5 Round Management
* **Create Round**: `POST /api/admin/rounds`
  * Body: `eventId`, `roundNumber`, `title`, `instructions`, `status`, `deadline`, `scoringConfig`
* **Update Round**: `PATCH /api/admin/rounds/:id`
  * Body: `title`, `instructions`, `status`, `deadline`, `scoringConfig`

### 9.6 View All Submissions
* **Endpoint**: `GET /api/admin/bugs`
* **Access**: `ADMIN`
* **Query Parameters**: `status`, `severity`, `eventId`, `roundId`, `studentId`, `search`, `page`, `limit`
* **Response `200 OK`**: Paginated bug reports across all students.

### 9.7 Review & Score Submission
* **Endpoint**: `PATCH /api/admin/bugs/:id/review`
* **Access**: `ADMIN`
* **Description**: Evaluates a submission, sets status, awards points, and atomically recalculates the student's total score.
* **Request Body**:
  ```json
  {
    "status": "ACCEPTED",
    "awardedPoints": 100,
    "adminFeedback": "Critical IDOR confirmed on staging environment. Full points awarded.",
    "duplicateOf": null
  }
  ```
* **Allowed Statuses**: `PENDING`, `UNDER_REVIEW`, `ACCEPTED`, `REJECTED`, `DUPLICATE`
* **Response `200 OK`**:
  ```json
  {
    "success": true,
    "message": "Bug report reviewed and score updated.",
    "data": {
      "report": { ... },
      "studentScore": {
        "student": "671cc81a5f6e8c001234abcd",
        "totalScore": 220,
        "acceptedBugsCount": 3,
        "criticalBugsCount": 1,
        "lastScoreUpdatedAt": "2026-10-26T12:00:00.000Z"
      }
    }
  }
  ```

### 9.8 View Round 2 Patch Submissions
* **Endpoint**: `GET /api/admin/submissions`
* **Access**: `ADMIN`
* **Query Parameters**: `status`, `eventId`, `roundId`, `studentId`, `search`, `page`, `limit`
* **Response `200 OK`**: Paginated Round 2 patch submissions across all students.

### 9.9 Review Round 2 Patch Submission
* **Endpoint**: `PATCH /api/admin/submissions/:id/review`
* **Access**: `ADMIN`
* **Description**: Evaluates a Round 2 patch submission, sets status, awards points, and atomically recalculates the student's total event score.
* **Request Body**:
  ```json
  {
    "status": "ACCEPTED",
    "awardedPoints": 80,
    "adminFeedback": "Correct remediation verified. Input sanitized and CSRF protection confirmed."
  }
  ```
* **Allowed Statuses**: `PENDING`, `UNDER_REVIEW`, `ACCEPTED`, `REJECTED`
* **Response `200 OK`**: Returns evaluated submission and updated studentScore record.

### 9.10 View Confirmed Registrations
* **Endpoint**: `GET /api/admin/registrations`
* **Access**: `ADMIN`
* **Query Parameters**: `search`, `type` (`solo` | `team`), `page`, `limit`
* **Response `200 OK`**: Paginated confirmed registrations from the event registration collection.

### 9.11 Export Submissions to CSV
* **Endpoint**: `GET /api/admin/export/csv`
* **Access**: `ADMIN`
* **Query Parameters**:
  * `eventId`: ObjectId (Optional)
  * `type`: `"bugs"` (default) or `"fixes"` (Round 2 code patches)
* **Response Headers**:
  ```http
  Content-Type: text/csv
  Content-Disposition: attachment; filename="bugforge_submissions_export.csv"
  ```
* **Response Body**: Comma-separated spreadsheet with Report/Submission ID, Student Name, Email, Team Name, Registration ID, College, Roll Number, Title, Status, Awarded Points, Admin Feedback, and Timestamps.

---

## 10. HTTP Status Code Conventions

| Status Code | Meaning | Common Scenario |
| :--- | :--- | :--- |
| `200 OK` | Request succeeded | Successful GET, PATCH, or login |
| `201 Created` | Resource created | Successful registration, bug report, or round creation |
| `400 Bad Request` | Validation failure | Missing fields, invalid email format, short password |
| `401 Unauthorized` | Authentication required | Missing or invalid Bearer token |
| `403 Forbidden` | Access denied | Student accessing Admin route, or submitting after deadline |
| `404 Not Found` | Resource missing | Bug report, round, or user not found |
| `409 Conflict` | State conflict | Duplicate email on registration, or duplicate bug submission |
| `429 Too Many Requests` | Rate limit exceeded | Exceeded 30 auth requests per 15-minute window |
| `500 Server Error` | Unexpected error | Internal server failure |
| `503 Service Unavailable` | Service degradation | MongoDB Atlas unreachable |
