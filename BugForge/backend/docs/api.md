# BugForge & Event Registration — Complete REST API Specification

Comprehensive, production-grade documentation for every API endpoint across both the **BugForge Security Hackathon Platform Backend** and the **Event Registration Microservice**.

---

## 1. Overview & General Standards

* **BugForge Backend Base URL**: `http://localhost:5000/api` (Local) / `https://bugforge-api.college.edu/api` (Production)
* **Registration Backend Base URL**: `http://localhost:3000/api` (Local) / `https://registration-api.college.edu/api` (Production)
* **Transport Protocols**: HTTP (Local Development) / HTTPS TLS 1.3 (Production)
* **Payload Encodings**:
  * Default: `application/json`
  * File Uploads: `multipart/form-data`
  * Tabular Exports: `text/csv`
* **Consistent Response Envelope (BugForge Backend)**:
  * **Success (`2xx`)**:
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
  * **Error (`4xx` / `5xx`)**:
    ```json
    {
      "success": false,
      "message": "Descriptive error message",
      "errors": [
        {
          "field": "fieldName",
          "message": "Field-specific validation failure message"
        }
      ]
    }
    ```

---

## 2. Authentication & Role-Based Access Control (RBAC)

Protected endpoints in the BugForge backend require a JSON Web Token (JWT) transmitted via the standard HTTP `Authorization` header:

```http
Authorization: Bearer <your_signed_jwt_token>
```

### Roles Supported:
* **`STUDENT`**: Default participant role. Grants access to student dashboard, round countdowns/scope, bug reporting (Round 1), patch submissions (Round 2), personal submission history, and leaderboard standing.
* **`ADMIN`**: Evaluator and coordinator role. Grants access to telemetry dashboard, student directory, event & round CRUD, submission review queues, scoring & point allocation, and CSV data export.

---

## 3. BugForge: Root & Diagnostic Endpoints

### 3.1 Server Root Greeting
* **Method & Path**: `GET /`
* **Purpose**: Root service indicator, API version identifier, and directory of public endpoints.
* **Base URL**: `http://localhost:5000`
* **Authentication**: None (Public)
* **Permitted Roles**: All / Unauthenticated
* **Headers**: `Accept: application/json`
* **Path Parameters**: None
* **Query Parameters**: None
* **Request Body**: None
* **Successful Response**:
  * **Status Code**: `200 OK`
  * **JSON Structure**:
    ```json
    {
      "success": true,
      "message": "BugForge Security Backend API Server is active.",
      "version": "1.0.0",
      "docs": "/api/health",
      "endpoints": {
        "health": "http://localhost:5000/api/health",
        "dbHealth": "http://localhost:5000/api/health/db",
        "leaderboard": "http://localhost:5000/api/leaderboard"
      }
    }
    ```
* **Error Responses**: None under normal operation.
* **File Upload**: Not applicable.
* **Rate Limits & Security**: None.
* **cURL Example**:
  ```bash
  curl -X GET http://localhost:5000/ \
    -H "Accept: application/json"
  ```
* **Postman Instructions**: Set method to `GET`, URL to `http://localhost:5000/`, send with no body. Verify status is `200 OK`.
* **Status**: **Implemented** in `src/app.js` | **Tested** (manual/browser).

---

### 3.2 Service Health Check
* **Method & Path**: `GET /api/health`
* **Purpose**: Lightweight liveness probe verifying that the Node.js Express process is running.
* **Base URL**: `http://localhost:5000/api`
* **Authentication**: None (Public)
* **Permitted Roles**: All / Unauthenticated
* **Headers**: `Accept: application/json`
* **Path Parameters**: None
* **Query Parameters**: None
* **Request Body**: None
* **Successful Response**:
  * **Status Code**: `200 OK`
  * **JSON Structure**:
    ```json
    {
      "status": "UP",
      "service": "BugForge Backend API",
      "uptime": 1420,
      "timestamp": "2026-10-27T10:00:00.000Z"
    }
    ```
* **Error Responses**: None under normal operation.
* **File Upload**: Not applicable.
* **Rate Limits & Security**: None.
* **cURL Example**:
  ```bash
  curl -X GET http://localhost:5000/api/health \
    -H "Accept: application/json"
  ```
* **Postman Instructions**: `GET` `http://localhost:5000/api/health`. Verify `status: "UP"`.
* **Status**: **Implemented** in `src/app.js` | **Tested** in `tests/api.test.js` (Suite 1).

---

### 3.3 Database Health Check
* **Method & Path**: `GET /api/health/db`
* **Purpose**: Evaluates MongoDB database connectivity and returns connection state without exposing credentials.
* **Base URL**: `http://localhost:5000/api`
* **Authentication**: None (Public)
* **Permitted Roles**: All / Unauthenticated
* **Headers**: `Accept: application/json`
* **Path Parameters**: None
* **Query Parameters**: None
* **Request Body**: None
* **Successful Response (Connected)**:
  * **Status Code**: `200 OK`
  * **JSON Structure**:
    ```json
    {
      "status": "HEALTHY",
      "database": {
        "connected": true,
        "state": "connected",
        "name": "bugforge_dev"
      },
      "timestamp": "2026-10-27T10:00:00.000Z"
    }
    ```
* **Error Response (Disconnected)**:
  * **Status Code**: `503 Service Unavailable`
  * **JSON Structure**:
    ```json
    {
      "status": "UNAVAILABLE",
      "database": {
        "connected": false,
        "state": "disconnected",
        "name": null
      },
      "timestamp": "2026-10-27T10:00:00.000Z"
    }
    ```
* **File Upload**: Not applicable.
* **Rate Limits & Security**: None. Credentials and hosts are stripped from response.
* **cURL Example**:
  ```bash
  curl -X GET http://localhost:5000/api/health/db \
    -H "Accept: application/json"
  ```
* **Postman Instructions**: `GET` `http://localhost:5000/api/health/db`. Inspect status code `200` or `503`.
* **Status**: **Implemented** in `src/app.js` | **Tested** in `tests/api.test.js` (Suite 1).

---

## 4. BugForge: Authentication & Activation Endpoints (`/api/auth`)

### 4.1 Student Self-Registration
* **Method & Path**: `POST /api/auth/register`
* **Purpose**: Self-service student registration. Forces `role: "STUDENT"`. Automatically links confirmed registration tickets if `email` matches an existing record in the registration database.
* **Base URL**: `http://localhost:5000/api`
* **Authentication**: None (Public)
* **Permitted Roles**: All
* **Headers**: `Content-Type: application/json`, `Accept: application/json`
* **Path Parameters**: None
* **Query Parameters**: None
* **Request Body**:
  * `name` (string, required): Full participant name (max 100 characters).
  * `email` (string, required): College or personal email address (valid email format, normalized lowercase).
  * `password` (string, required): Account password (minimum 6 characters).
  * `college` (string, optional): Institution name.
  * `department` (string, optional): Branch or department.
  * `yearOfStudy` (string, optional): Year of study (e.g. `"2nd Year"`).
  * `rollNumber` (string, optional): Student roll number.
  * `phone` (string, optional): Contact telephone number.
  * `githubUsername` (string, optional): GitHub handle.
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
* **Successful Response**:
  * **Status Code**: `201 Created`
  * **JSON Structure**:
    ```json
    {
      "success": true,
      "message": "Registration successful. Welcome to BugForge!",
      "data": {
        "user": {
          "id": "671cc81a5f6e8c001234abcd",
          "name": "Rahul Verma",
          "email": "rahul2410001@akgec.ac.in",
          "role": "STUDENT",
          "college": "AKGEC",
          "department": "CSE",
          "yearOfStudy": "2nd Year",
          "rollNumber": "2410001",
          "phone": "9876543210",
          "githubUsername": "rahul-sec",
          "registrationId": "REG-847291-A4F2",
          "registrationType": "team",
          "teamName": "CyberKnights",
          "isTeamLeader": true,
          "teammate": {
            "name": "Amit Sharma",
            "email": "amit2410002@akgec.ac.in",
            "studentNumber": "2410002"
          },
          "createdAt": "2026-10-27T10:00:00.000Z"
        },
        "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
      }
    }
    ```
* **Error Responses**:
  * `400 Bad Request`: Validation failure on missing fields, short password, or invalid email.
  * `409 Conflict`: `"An account with this email address already exists."`
  * `429 Too Many Requests`: Triggered when exceeding 30 requests per 15 minutes.
* **File Upload**: Not applicable.
* **Rate Limits & Security**: `authLimiter` (30 requests per 15 minutes per IP).
* **cURL Example**:
  ```bash
  curl -X POST http://localhost:5000/api/auth/register \
    -H "Content-Type: application/json" \
    -d '{
      "name": "Rahul Verma",
      "email": "rahul2410001@akgec.ac.in",
      "password": "SecurePassword123!"
    }'
  ```
* **Postman Instructions**: `POST` to `/api/auth/register`, raw JSON body, check `201 Created` and save token into environment variable `{{bugforge_token}}`.
* **Status**: **Implemented** in `src/controllers/auth.controller.js` | **Tested** for validation in `tests/api.test.js`.

---

### 4.2 Student Ticket Account Activation
* **Method & Path**: `POST /api/auth/activate`
* **Purpose**: Activates a BugForge participant account by verifying official registration ticket credentials (`registrationId`, `email`, `studentNumber`). Enforces strict match against confirmed records in MongoDB. Sets the participant's secure password.
* **Base URL**: `http://localhost:5000/api`
* **Authentication**: None (Public)
* **Permitted Roles**: All
* **Headers**: `Content-Type: application/json`, `Accept: application/json`
* **Path Parameters**: None
* **Query Parameters**: None
* **Request Body**:
  * `registrationId` (string, required): Official registration ticket ID matching `/^REG-[A-Z0-9-]+$/i` (e.g. `"REG-847291-A4F2"`).
  * `email` (string, required): Official student email.
  * `studentNumber` (string, required): Official 7 or 8-digit college student ID (e.g. `"2410001"`).
  * `password` (string, required): Desired account password (minimum 6 characters).
  ```json
  {
    "registrationId": "REG-847291-A4F2",
    "email": "rahul2410001@akgec.ac.in",
    "studentNumber": "2410001",
    "password": "SecureStudentPassword123!"
  }
  ```
* **Successful Response**:
  * **Status Code**: `201 Created`
  * **JSON Structure**:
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
          "department": "CSE",
          "rollNumber": "2410001",
          "phone": "9876543210",
          "registrationId": "REG-847291-A4F2",
          "registrationType": "team",
          "teamName": "CyberKnights",
          "isTeamLeader": true,
          "teammate": {
            "name": "Amit Sharma",
            "email": "amit2410002@akgec.ac.in",
            "studentNumber": "2410002",
            "branch": "IT"
          },
          "createdAt": "2026-10-27T10:00:00.000Z"
        },
        "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
      }
    }
    ```
* **Error Responses**:
  * `400 Bad Request`: Format validation failure or mismatched ticket records.
  * `409 Conflict`: `"An account for this college email is already activated. Please log in directly with your password."`
  * `429 Too Many Requests`: Rate limit exceeded.
* **File Upload**: Not applicable.
* **Rate Limits & Security**: `authLimiter` (30 req / 15 min).
* **cURL Example**:
  ```bash
  curl -X POST http://localhost:5000/api/auth/activate \
    -H "Content-Type: application/json" \
    -d '{
      "registrationId": "REG-847291-A4F2",
      "email": "rahul2410001@akgec.ac.in",
      "studentNumber": "2410001",
      "password": "SecureStudentPassword123!"
    }'
  ```
* **Postman Instructions**: `POST` to `/api/auth/activate` with valid ticket details. Expect `201 Created`.
* **Status**: **Implemented** in `src/controllers/auth.controller.js` | **Tested** in `tests/api.test.js` (Suite 8 & 9).

---

### 4.3 Verify Registration Status (Read-Only Check)
* **Method & Path**: `POST /api/auth/verify-registration`
* **Purpose**: Read-only verification of registration ticket details and activation status before the participant sets their password. Returns masked telephone and participant metadata.
* **Base URL**: `http://localhost:5000/api`
* **Authentication**: None (Public)
* **Permitted Roles**: All
* **Headers**: `Content-Type: application/json`
* **Path Parameters**: None
* **Query Parameters**: None
* **Request Body**:
  * `registrationId` (string, required)
  * `email` (string, required)
  * `studentNumber` (string, required)
  ```json
  {
    "registrationId": "REG-847291-A4F2",
    "email": "rahul2410001@akgec.ac.in",
    "studentNumber": "2410001"
  }
  ```
* **Successful Response**:
  * **Status Code**: `200 OK`
  * **JSON Structure**:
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
          "branch": "CSE",
          "isLeader": true,
          "maskedPhone": "******3210"
        },
        "teammate": {
          "name": "Amit Sharma",
          "branch": "IT"
        },
        "isAlreadyActivated": false
      }
    }
    ```
* **Error Responses**:
  * `400 Bad Request`: Validation failure.
  * `404 Not Found`: No confirmed registration matches provided credentials.
  * `429 Too Many Requests`: Rate limit exceeded.
* **File Upload**: Not applicable.
* **Rate Limits & Security**: `authLimiter` (30 req / 15 min). Phone numbers are masked (`******3210`).
* **cURL Example**:
  ```bash
  curl -X POST http://localhost:5000/api/auth/verify-registration \
    -H "Content-Type: application/json" \
    -d '{
      "registrationId": "REG-847291-A4F2",
      "email": "rahul2410001@akgec.ac.in",
      "studentNumber": "2410001"
    }'
  ```
* **Postman Instructions**: `POST` to `/api/auth/verify-registration`. Check `isAlreadyActivated` flag.
* **Status**: **Implemented** in `src/controllers/auth.controller.js` | **Tested** in `tests/api.test.js` (Suite 8).

---

### 4.4 User & Admin Login
* **Method & Path**: `POST /api/auth/login`
* **Purpose**: Authenticates participant or administrator credentials, validates account suspension status (`isBlocked`), and issues a signed JWT token.
* **Base URL**: `http://localhost:5000/api`
* **Authentication**: None (Public)
* **Permitted Roles**: All
* **Headers**: `Content-Type: application/json`
* **Path Parameters**: None
* **Query Parameters**: None
* **Request Body**:
  * `email` (string, required): Account email.
  * `password` (string, required): Account password.
  ```json
  {
    "email": "rahul2410001@akgec.ac.in",
    "password": "SecureStudentPassword123!"
  }
  ```
* **Successful Response**:
  * **Status Code**: `200 OK`
  * **JSON Structure**:
    ```json
    {
      "success": true,
      "message": "Login successful.",
      "data": {
        "user": {
          "id": "671cc81a5f6e8c001234abcd",
          "name": "Rahul Verma",
          "email": "rahul2410001@akgec.ac.in",
          "role": "STUDENT",
          "college": "AKGEC",
          "department": "CSE",
          "yearOfStudy": "2nd Year",
          "rollNumber": "2410001",
          "phone": "9876543210",
          "githubUsername": "rahul-sec",
          "avatarUrl": "",
          "registrationId": "REG-847291-A4F2",
          "registrationType": "team",
          "teamName": "CyberKnights",
          "isTeamLeader": true,
          "teammate": {},
          "createdAt": "2026-10-27T10:00:00.000Z"
        },
        "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
      }
    }
    ```
* **Error Responses**:
  * `400 Bad Request`: Empty email or password.
  * `401 Unauthorized`: `"Invalid email or password."`
  * `403 Forbidden`: `"This account has been suspended by an administrator."`
  * `429 Too Many Requests`: Rate limit exceeded.
* **File Upload**: Not applicable.
* **Rate Limits & Security**: `authLimiter` (30 req / 15 min). Password compared using `bcryptjs.compare`.
* **cURL Example**:
  ```bash
  curl -X POST http://localhost:5000/api/auth/login \
    -H "Content-Type: application/json" \
    -d '{
      "email": "admin@example.com",
      "password": "AdminSecurePassword123!"
    }'
  ```
* **Postman Instructions**: `POST` to `/api/auth/login`. Extract `.data.token` into Postman environment.
* **Status**: **Implemented** in `src/controllers/auth.controller.js` | **Tested** in `tests/api.test.js` (Suite 3).

---

### 4.5 Get Authenticated Profile
* **Method & Path**: `GET /api/auth/me`
* **Purpose**: Retrieves profile details of currently logged-in user.
* **Base URL**: `http://localhost:5000/api`
* **Authentication**: Required (`Authorization: Bearer <token>`)
* **Permitted Roles**: `STUDENT`, `ADMIN`
* **Headers**: `Authorization: Bearer <token>`, `Accept: application/json`
* **Path Parameters**: None
* **Query Parameters**: None
* **Request Body**: None
* **Successful Response**:
  * **Status Code**: `200 OK`
  * **JSON Structure**:
    ```json
    {
      "success": true,
      "message": "User profile retrieved.",
      "data": {
        "user": {
          "_id": "671cc81a5f6e8c001234abcd",
          "name": "Rahul Verma",
          "email": "rahul2410001@akgec.ac.in",
          "role": "STUDENT",
          "college": "AKGEC",
          "department": "CSE",
          "teamName": "CyberKnights",
          "registrationId": "REG-847291-A4F2",
          "isBlocked": false
        }
      }
    }
    ```
* **Error Responses**:
  * `401 Unauthorized`: Missing, expired, or malformed JWT token.
  * `404 Not Found`: User account no longer exists in database.
* **File Upload**: Not applicable.
* **Rate Limits & Security**: JWT verification enforced by `authenticate` middleware.
* **cURL Example**:
  ```bash
  curl -X GET http://localhost:5000/api/auth/me \
    -H "Authorization: Bearer YOUR_JWT_TOKEN"
  ```
* **Postman Instructions**: Add Bearer Token in Authorization tab, call `GET /api/auth/me`. Expect `200 OK`.
* **Status**: **Implemented** in `src/controllers/auth.controller.js` | **Tested** (401 guard) in `tests/api.test.js`.

---

### 4.6 Update Authenticated Profile
* **Method & Path**: `PATCH /api/auth/me`
* **Purpose**: Updates editable profile fields. Filters out immutable security properties (`role`, `email`, `password`).
* **Base URL**: `http://localhost:5000/api`
* **Authentication**: Required (`Authorization: Bearer <token>`)
* **Permitted Roles**: `STUDENT`, `ADMIN`
* **Headers**: `Authorization: Bearer <token>`, `Content-Type: application/json`
* **Path Parameters**: None
* **Query Parameters**: None
* **Request Body**:
  * Allowed keys: `name`, `college`, `department`, `yearOfStudy`, `rollNumber`, `phone`, `bio`, `githubUsername`, `avatarUrl`.
  ```json
  {
    "bio": "Specializing in binary exploitation and IDOR detection",
    "githubUsername": "rahul-bugforge",
    "avatarUrl": "https://avatars.githubusercontent.com/u/12345"
  }
  ```
* **Successful Response**:
  * **Status Code**: `200 OK`
  * **JSON Structure**:
    ```json
    {
      "success": true,
      "message": "Profile updated successfully.",
      "data": {
        "user": {
          "_id": "671cc81a5f6e8c001234abcd",
          "name": "Rahul Verma",
          "bio": "Specializing in binary exploitation and IDOR detection",
          "githubUsername": "rahul-bugforge"
        }
      }
    }
    ```
* **Error Responses**:
  * `401 Unauthorized`: Token missing or invalid.
  * `400 Bad Request`: Validation failure on updated attributes.
* **File Upload**: Not applicable.
* **Rate Limits & Security**: Whitelist prevents privilege escalation.
* **cURL Example**:
  ```bash
  curl -X PATCH http://localhost:5000/api/auth/me \
    -H "Authorization: Bearer YOUR_JWT_TOKEN" \
    -H "Content-Type: application/json" \
    -d '{"bio": "Web Security Auditor"}'
  ```
* **Postman Instructions**: Send `PATCH` to `/api/auth/me` with Bearer Token and JSON payload.
* **Status**: **Implemented** in `src/controllers/auth.controller.js` | **Untested** in automated test suite.

---

## 5. BugForge: Student Panel Endpoints (`/api/student`)

### 5.1 Student Dashboard Overview
* **Method & Path**: `GET /api/student/dashboard`
* **Purpose**: Aggregates comprehensive dashboard metrics: current LIVE event, active rounds, participant bug and patch counts, personal score, and leaderboard standing.
* **Base URL**: `http://localhost:5000/api`
* **Authentication**: Required (`Authorization: Bearer <token>`)
* **Permitted Roles**: `STUDENT`, `ADMIN`
* **Headers**: `Authorization: Bearer <token>`
* **Path Parameters**: None
* **Query Parameters**: None
* **Request Body**: None
* **Successful Response**:
  * **Status Code**: `200 OK`
  * **JSON Structure**:
    ```json
    {
      "success": true,
      "message": "Student dashboard retrieved successfully.",
      "data": {
        "event": {
          "_id": "671cc9000a1b2c005678ef01",
          "name": "BugForge 2026: Campus Security Sprint",
          "status": "LIVE",
          "targetApp": {
            "name": "CampusPortal v2.4",
            "url": "https://staging.target.edu"
          }
        },
        "rounds": [
          {
            "_id": "671cc9111b2c3d007890ab12",
            "roundNumber": 1,
            "title": "Round 1: Vulnerability Hunting",
            "status": "ACTIVE",
            "deadline": "2026-10-27T18:00:00.000Z"
          }
        ],
        "stats": {
          "totalSubmissions": 5,
          "bugReportsCount": 4,
          "round2FixesCount": 1,
          "pendingReview": 2,
          "acceptedCount": 2,
          "rejectedCount": 1,
          "acceptedBugsCount": 2,
          "acceptedFixesCount": 0,
          "totalScore": 140,
          "leaderboardRank": 3
        },
        "recentBugs": [ ... ],
        "recentFixes": [ ... ],
        "student": { ... }
      }
    }
    ```
* **Error Responses**:
  * `401 Unauthorized`: Unauthenticated caller.
* **File Upload**: Not applicable.
* **Rate Limits & Security**: Filtered by caller's user ID.
* **cURL Example**:
  ```bash
  curl -X GET http://localhost:5000/api/student/dashboard \
    -H "Authorization: Bearer YOUR_STUDENT_TOKEN"
  ```
* **Postman Instructions**: `GET` `/api/student/dashboard` with student token. Verify populated statistics.
* **Status**: **Implemented** in `src/controllers/student.controller.js` | **Tested** (401 guard) in `tests/api.test.js`.

---

### 5.2 Student Participation Status
* **Method & Path**: `GET /api/student/status`
* **Purpose**: Returns concise participation telemetry: ticket linkage, team name, leader status, active event summary, and whether participant has submitted reports.
* **Base URL**: `http://localhost:5000/api`
* **Authentication**: Required (`Authorization: Bearer <token>`)
* **Permitted Roles**: `STUDENT`, `ADMIN`
* **Headers**: `Authorization: Bearer <token>`
* **Path Parameters**: None
* **Query Parameters**: None
* **Request Body**: None
* **Successful Response**:
  * **Status Code**: `200 OK`
  * **JSON Structure**:
    ```json
    {
      "success": true,
      "message": "Participation status retrieved.",
      "data": {
        "isRegistered": true,
        "role": "STUDENT",
        "registrationId": "REG-847291-A4F2",
        "teamName": "CyberKnights",
        "registrationType": "team",
        "isTeamLeader": true,
        "teammate": { ... },
        "activeEvent": {
          "id": "671cc9000a1b2c005678ef01",
          "name": "BugForge 2026",
          "status": "LIVE"
        },
        "hasSubmitted": true,
        "totalSubmissions": 5,
        "round1BugReportsCount": 4,
        "round2FixesCount": 1
      }
    }
    ```
* **Error Responses**:
  * `401 Unauthorized`: Missing or invalid token.
* **File Upload**: Not applicable.
* **Rate Limits & Security**: Fast read-only query.
* **cURL Example**:
  ```bash
  curl -X GET http://localhost:5000/api/student/status \
    -H "Authorization: Bearer YOUR_STUDENT_TOKEN"
  ```
* **Postman Instructions**: `GET` `/api/student/status`. Verify `isRegistered: true`.
* **Status**: **Implemented** in `src/controllers/student.controller.js` | **Untested** in automated test suite.

---

## 6. BugForge: Bug Hunting & Submission Endpoints (`/api/bugs`)

### 6.1 Submit Bug Report (Round 1)
* **Method & Path**: `POST /api/bugs`
* **Purpose**: Submits Round 1 vulnerability report. Server enforces LIVE event status, ACTIVE round status, submission deadline, and duplicate submission checks.
* **Base URL**: `http://localhost:5000/api`
* **Authentication**: Required (`Authorization: Bearer <token>`)
* **Permitted Roles**: `STUDENT`, `ADMIN`
* **Headers**: `Authorization: Bearer <token>`, `Content-Type: multipart/form-data` (or `application/json` without screenshot)
* **Path Parameters**: None
* **Query Parameters**: None
* **Request Body / Form Fields**:
  * `eventId` (MongoId, required): ID of current LIVE event.
  * `roundId` (MongoId, required): ID of active Round 1.
  * `title` (string, required): Concise vulnerability title (max 200 chars).
  * `category` (string, required): Vulnerability category (e.g. `AUTHENTICATION`, `INJECTION`, `XSS`, `ACCESS_CONTROL`).
  * `severity` (string, required): One of `CRITICAL`, `HIGH`, `MEDIUM`, `LOW`, `INFO`.
  * `targetUrl` (string, required): Affected URL path or API route.
  * `stepsToReproduce` (string, required): Detailed reproduction steps.
  * `expectedResult` (string, required): Expected secure application behavior.
  * `actualResult` (string, required): Observed vulnerable application behavior.
  * `screenshot` (file, optional): Proof-of-concept screenshot image.
* **File Upload Requirements**:
  * Form Field Key: `screenshot`
  * Allowed MIME Types: `image/png`, `image/jpeg`, `image/jpg`, `image/webp`
  * Maximum Size: 5MB (configured via `MAX_FILE_SIZE_MB`)
  * Storage Destination: Stored with unique timestamped filename under `/uploads` directory.
* **Successful Response**:
  * **Status Code**: `201 Created`
  * **JSON Structure**:
    ```json
    {
      "success": true,
      "message": "Bug report submitted successfully and queued for review.",
      "data": {
        "bugReport": {
          "_id": "671ccab5e2a14b0099887766",
          "reportId": "BUG-4819",
          "student": "671cc81a5f6e8c001234abcd",
          "title": "SQL Injection in User Search Parameter",
          "severity": "CRITICAL",
          "category": "INJECTION",
          "status": "PENDING",
          "awardedPoints": 0,
          "screenshot": {
            "filename": "screenshot-1730000000.png",
            "path": "/uploads/screenshot-1730000000.png",
            "size": 245000
          },
          "createdAt": "2026-10-27T10:00:00.000Z"
        }
      }
    }
    ```
* **Error Responses**:
  * `400 Bad Request`: Validation failure on required fields or unsupported file format.
  * `401 Unauthorized`: Unauthenticated caller.
  * `403 Forbidden`: Event is not `LIVE`, Round is not `ACTIVE`, or deadline has elapsed.
  * `404 Not Found`: Event or Round does not exist.
  * `409 Conflict`: Duplicate report detected (same student, same round, identical title or endpoint).
* **Rate Limits & Security**: Duplicate check prevents ballot stuffing; filename sanitization blocks path traversal.
* **cURL Example**:
  ```bash
  curl -X POST http://localhost:5000/api/bugs \
    -H "Authorization: Bearer YOUR_STUDENT_TOKEN" \
    -F "eventId=671cc9000a1b2c005678ef01" \
    -F "roundId=671cc9111b2c3d007890ab12" \
    -F "title=Broken Object Level Auth on Student Profile" \
    -F "category=ACCESS_CONTROL" \
    -F "severity=HIGH" \
    -F "targetUrl=/api/student/profile/123" \
    -F "stepsToReproduce=1. Login as user A. 2. Fetch user B ID." \
    -F "expectedResult=403 Forbidden" \
    -F "actualResult=200 OK with full data" \
    -F "screenshot=@/path/to/evidence.png"
  ```
* **Postman Instructions**: Use `form-data` body, attach file in `screenshot` field, set Bearer Token. Expect `201 Created`.
* **Status**: **Implemented** in `src/controllers/bug.controller.js` | **Tested** (401 guard) in `tests/api.test.js`.

---

### 6.2 Get Authenticated Student's Bug Reports
* **Method & Path**: `GET /api/bugs/my`
* **Purpose**: Retrieves a paginated list of vulnerability reports submitted by the calling student.
* **Base URL**: `http://localhost:5000/api`
* **Authentication**: Required (`Authorization: Bearer <token>`)
* **Permitted Roles**: `STUDENT`, `ADMIN`
* **Headers**: `Authorization: Bearer <token>`
* **Path Parameters**: None
* **Query Parameters**:
  * `status` (string, optional): Filter by `PENDING`, `UNDER_REVIEW`, `ACCEPTED`, `REJECTED`, `DUPLICATE`.
  * `severity` (string, optional): Filter by `CRITICAL`, `HIGH`, `MEDIUM`, `LOW`, `INFO`.
  * `roundId` (MongoId, optional): Filter by round.
  * `search` (string, optional): Text match on title, reportId, or targetUrl.
  * `page` (integer, optional): Page index (default: `1`).
  * `limit` (integer, optional): Page size (default: `10`, max: `50`).
* **Successful Response**:
  * **Status Code**: `200 OK`
  * **JSON Structure**:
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
* **Error Responses**:
  * `401 Unauthorized`: Token missing or expired.
* **File Upload**: Not applicable.
* **Rate Limits & Security**: Scoped strictly to `student: req.user._id` preventing unauthorized cross-student snooping.
* **cURL Example**:
  ```bash
  curl -X GET "http://localhost:5000/api/bugs/my?status=ACCEPTED" \
    -H "Authorization: Bearer YOUR_STUDENT_TOKEN"
  ```
* **Postman Instructions**: `GET` `/api/bugs/my?page=1&limit=10`.
* **Status**: **Implemented** in `src/controllers/bug.controller.js` | **Untested** in automated test suite.

---

### 6.3 Get Bug Report by ID
* **Method & Path**: `GET /api/bugs/:id`
* **Purpose**: Retrieves full details of a specific bug report including review notes and awarded points.
* **Base URL**: `http://localhost:5000/api`
* **Authentication**: Required (`Authorization: Bearer <token>`)
* **Permitted Roles**: `STUDENT` (own submissions only), `ADMIN` (all submissions)
* **Headers**: `Authorization: Bearer <token>`
* **Path Parameters**:
  * `id` (MongoId, required): Bug report document ID.
* **Query Parameters**: None
* **Request Body**: None
* **Successful Response**:
  * **Status Code**: `200 OK`
  * **JSON Structure**:
    ```json
    {
      "success": true,
      "message": "Bug report details retrieved.",
      "data": {
        "report": {
          "_id": "671ccab5e2a14b0099887766",
          "reportId": "BUG-4819",
          "title": "SQL Injection in User Search Parameter",
          "status": "ACCEPTED",
          "awardedPoints": 100,
          "adminFeedback": "Verified and validated on staging.",
          "student": {
            "name": "Rahul Verma",
            "email": "rahul2410001@akgec.ac.in"
          }
        }
      }
    }
    ```
* **Error Responses**:
  * `401 Unauthorized`: Unauthenticated.
  * `403 Forbidden`: `"You do not have permission to view this bug report."` (student attempting to view peer's report).
  * `404 Not Found`: Report ID does not exist.
* **File Upload**: Not applicable.
* **Rate Limits & Security**: RBAC + resource-level ownership guard.
* **cURL Example**:
  ```bash
  curl -X GET http://localhost:5000/api/bugs/671ccab5e2a14b0099887766 \
    -H "Authorization: Bearer YOUR_TOKEN"
  ```
* **Postman Instructions**: `GET` `/api/bugs/:id`. Verify student cannot access report owned by another student.
* **Status**: **Implemented** in `src/controllers/bug.controller.js` | **Untested** in automated test suite.

---

## 7. BugForge: Rounds & Patching Endpoints (`/api/rounds`)

### 7.1 List Active Event Rounds
* **Method & Path**: `GET /api/rounds`
* **Purpose**: Lists all rounds configured for the active LIVE event or specified event ID.
* **Base URL**: `http://localhost:5000/api`
* **Authentication**: Required (`Authorization: Bearer <token>`)
* **Permitted Roles**: All authenticated users
* **Headers**: `Authorization: Bearer <token>`
* **Path Parameters**: None
* **Query Parameters**:
  * `eventId` (MongoId, optional): Defaults to active LIVE event.
* **Request Body**: None
* **Successful Response**:
  * **Status Code**: `200 OK`
  * **JSON Structure**:
    ```json
    {
      "success": true,
      "message": "Rounds retrieved.",
      "data": {
        "rounds": [
          {
            "_id": "671cc9111b2c3d007890ab12",
            "roundNumber": 1,
            "title": "Round 1: Vulnerability Hunting",
            "status": "ACTIVE",
            "deadline": "2026-10-27T18:00:00.000Z"
          },
          {
            "_id": "671cc9222c3d4e008901bc23",
            "roundNumber": 2,
            "title": "Round 2: Patching & Remediation",
            "status": "UPCOMING",
            "deadline": "2026-10-27T21:00:00.000Z"
          }
        ]
      }
    }
    ```
* **Error Responses**:
  * `401 Unauthorized`: Unauthenticated.
* **File Upload**: Not applicable.
* **Rate Limits & Security**: Standard read query.
* **cURL Example**:
  ```bash
  curl -X GET http://localhost:5000/api/rounds \
    -H "Authorization: Bearer YOUR_TOKEN"
  ```
* **Postman Instructions**: `GET` `/api/rounds`.
* **Status**: **Implemented** in `src/controllers/round.controller.js` | **Untested** in automated test suite.

---

### 7.2 Get Round Details & Countdown Timer
* **Method & Path**: `GET /api/rounds/:id`
* **Purpose**: Retrieves round details, deadline countdown calculation in seconds (`remainingSeconds`), and `isExpired` boolean flag.
* **Base URL**: `http://localhost:5000/api`
* **Authentication**: Required (`Authorization: Bearer <token>`)
* **Permitted Roles**: All authenticated users
* **Headers**: `Authorization: Bearer <token>`
* **Path Parameters**:
  * `id` (MongoId, required): Round document ID.
* **Query Parameters**: None
* **Request Body**: None
* **Successful Response**:
  * **Status Code**: `200 OK`
  * **JSON Structure**:
    ```json
    {
      "success": true,
      "message": "Round details retrieved.",
      "data": {
        "round": {
          "_id": "671cc9111b2c3d007890ab12",
          "roundNumber": 1,
          "title": "Round 1: Vulnerability Hunting",
          "status": "ACTIVE",
          "deadline": "2026-10-27T18:00:00.000Z"
        },
        "remainingSeconds": 3600,
        "isExpired": false
      }
    }
    ```
* **Error Responses**:
  * `401 Unauthorized`: Unauthenticated.
  * `404 Not Found`: Round does not exist.
* **File Upload**: Not applicable.
* **Rate Limits & Security**: Server calculates remaining time to prevent client-side clock tampering.
* **cURL Example**:
  ```bash
  curl -X GET http://localhost:5000/api/rounds/671cc9111b2c3d007890ab12 \
    -H "Authorization: Bearer YOUR_TOKEN"
  ```
* **Postman Instructions**: `GET` `/api/rounds/:id`. Verify `remainingSeconds` counts down.
* **Status**: **Implemented** in `src/controllers/round.controller.js` | **Untested** in automated test suite.

---

### 7.3 Submit Round 2 Code Fix / Patch
* **Method & Path**: `POST /api/rounds/patch`
* **Purpose**: Submits Round 2 code patch / remediation solution. Validates that the round is `roundNumber === 2`, status is `ACTIVE`, event is `LIVE`, deadline has not passed, and student has not previously submitted a patch for the same `issueId`.
* **Base URL**: `http://localhost:5000/api`
* **Authentication**: Required (`Authorization: Bearer <token>`)
* **Permitted Roles**: `STUDENT`, `ADMIN`
* **Headers**: `Authorization: Bearer <token>`, `Content-Type: multipart/form-data` or `application/json`
* **Path Parameters**: None
* **Query Parameters**: None
* **Request Body / Form Fields**:
  * `eventId` (MongoId, required): Event ID.
  * `roundId` (MongoId, required): Round ID (must have `roundNumber === 2`).
  * `issueId` (string, required): Reference identifier of issue being patched (e.g. `"ISSUE-001"`).
  * `title` (string, required): Patch title.
  * `fixDescription` (string, required): Explanation of root cause and implemented fix.
  * `patchSnippet` (string, optional): Unified diff or code snippet.
  * `verificationSteps` (string, optional): Steps to verify the vulnerability is remediated.
  * `evidence` (file, optional): Verification log or screenshot.
* **File Upload Requirements**:
  * Form Field Key: `evidence`
  * Allowed Types: PNG, JPEG, WebP (max 5MB)
* **Successful Response**:
  * **Status Code**: `201 Created`
  * **JSON Structure**:
    ```json
    {
      "success": true,
      "message": "Round 2 patch submitted successfully and queued for evaluation.",
      "data": {
        "submission": {
          "_id": "671ccbb6f3b25c0011223344",
          "submissionId": "FIX-1042",
          "student": "671cc81a5f6e8c001234abcd",
          "issueId": "ISSUE-001",
          "title": "Parameterized SQL Query Remediation",
          "status": "PENDING",
          "awardedPoints": 0,
          "createdAt": "2026-10-27T10:00:00.000Z"
        }
      }
    }
    ```
* **Error Responses**:
  * `400 Bad Request`: Validation failure or roundNumber is not 2.
  * `401 Unauthorized`: Unauthenticated.
  * `403 Forbidden`: Event or Round inactive, or deadline passed.
  * `404 Not Found`: Event or Round missing.
  * `409 Conflict`: Duplicate patch submission for the same issue ID.
* **Rate Limits & Security**: One patch submission per issue ID per student.
* **cURL Example**:
  ```bash
  curl -X POST http://localhost:5000/api/rounds/patch \
    -H "Authorization: Bearer YOUR_STUDENT_TOKEN" \
    -F "eventId=671cc9000a1b2c005678ef01" \
    -F "roundId=671cc9222c3d4e008901bc23" \
    -F "issueId=ISSUE-001" \
    -F "title=Parameterized SQL fix" \
    -F "fixDescription=Replaced raw concatenation with prepared statements." \
    -F "patchSnippet=diff --git a/user.js b/user.js..."
  ```
* **Postman Instructions**: `POST` to `/api/rounds/patch` using form-data.
* **Status**: **Implemented** in `src/controllers/round.controller.js` | **Tested** (401 & 400 validation) in `tests/api.test.js` (Suite 10).

---

### 7.4 Get Authenticated Student's Round 2 Patches
* **Method & Path**: `GET /api/rounds/my-patches`
* **Purpose**: Retrieves all Round 2 patch solutions submitted by the calling student.
* **Base URL**: `http://localhost:5000/api`
* **Authentication**: Required (`Authorization: Bearer <token>`)
* **Permitted Roles**: `STUDENT`, `ADMIN`
* **Headers**: `Authorization: Bearer <token>`
* **Path Parameters**: None
* **Query Parameters**:
  * `status` (string, optional): Filter by `PENDING`, `UNDER_REVIEW`, `ACCEPTED`, `REJECTED`.
  * `roundId` (MongoId, optional): Filter by round.
* **Request Body**: None
* **Successful Response**:
  * **Status Code**: `200 OK`
  * **JSON Structure**:
    ```json
    {
      "success": true,
      "message": "Round 2 patch submissions retrieved.",
      "data": {
        "patches": [
          {
            "_id": "671ccbb6f3b25c0011223344",
            "submissionId": "FIX-1042",
            "issueId": "ISSUE-001",
            "title": "Parameterized SQL fix",
            "status": "ACCEPTED",
            "awardedPoints": 80
          }
        ]
      }
    }
    ```
* **Error Responses**:
  * `401 Unauthorized`: Unauthenticated.
* **File Upload**: Not applicable.
* **Rate Limits & Security**: Scoped to authenticated user.
* **cURL Example**:
  ```bash
  curl -X GET http://localhost:5000/api/rounds/my-patches \
    -H "Authorization: Bearer YOUR_STUDENT_TOKEN"
  ```
* **Postman Instructions**: `GET` `/api/rounds/my-patches`. Expect `200 OK`.
* **Status**: **Implemented** in `src/controllers/round.controller.js` | **Tested** (401 guard) in `tests/api.test.js` (Suite 10).

---

## 8. BugForge: Leaderboard Endpoint (`/api/leaderboard`)

### 8.1 Live Ranked Leaderboard
* **Method & Path**: `GET /api/leaderboard`
* **Purpose**: Returns ranked event leaderboard. Sorts by `totalScore` descending, using `lastScoreUpdatedAt` ascending as a deterministic tie-breaker. Calculates and returns `currentUserStanding` if caller provides a valid Bearer token.
* **Base URL**: `http://localhost:5000/api`
* **Authentication**: Public / Optional Authentication
* **Permitted Roles**: All / Unauthenticated
* **Headers**: `Authorization: Bearer <token>` (Optional)
* **Path Parameters**: None
* **Query Parameters**:
  * `eventId` (MongoId, optional): Target event ID (defaults to active LIVE event).
  * `limit` (integer, optional): Maximum entries returned (default: `50`).
* **Request Body**: None
* **Successful Response**:
  * **Status Code**: `200 OK`
  * **JSON Structure**:
    ```json
    {
      "success": true,
      "message": "Leaderboard retrieved successfully.",
      "data": {
        "leaderboard": [
          {
            "rank": 1,
            "studentId": "671aa1112223334445556677",
            "name": "Aarav Sharma",
            "teamName": "CyberKnights",
            "college": "AKGEC",
            "department": "CSE",
            "avatarUrl": "",
            "totalScore": 280,
            "acceptedBugsCount": 4,
            "criticalBugsCount": 2,
            "verifiedFixesCount": 1,
            "lastScoreUpdatedAt": "2026-10-27T11:00:00.000Z",
            "isCurrentStudent": false
          },
          {
            "rank": 2,
            "studentId": "671cc81a5f6e8c001234abcd",
            "name": "Rahul Verma",
            "teamName": "CyberKnights",
            "college": "AKGEC",
            "department": "CSE",
            "avatarUrl": "",
            "totalScore": 140,
            "acceptedBugsCount": 2,
            "criticalBugsCount": 1,
            "verifiedFixesCount": 0,
            "lastScoreUpdatedAt": "2026-10-27T11:15:00.000Z",
            "isCurrentStudent": true
          }
        ],
        "currentUserStanding": {
          "rank": 2,
          "studentId": "671cc81a5f6e8c001234abcd",
          "name": "Rahul Verma",
          "totalScore": 140,
          "isCurrentStudent": true
        },
        "totalParticipants": 2
      }
    }
    ```
* **Error Responses**: Handled gracefully. If database is offline, returns empty array (`200 OK`) instead of crashing.
* **File Upload**: Not applicable.
* **Rate Limits & Security**: Public cached read endpoint.
* **cURL Example**:
  ```bash
  curl -X GET "http://localhost:5000/api/leaderboard?limit=25" \
    -H "Accept: application/json"
  ```
* **Postman Instructions**: `GET` `/api/leaderboard`. Verify rankings order.
* **Status**: **Implemented** in `src/controllers/leaderboard.controller.js` | **Tested** in `tests/api.test.js` (Suite 6).

---

## 9. BugForge: Admin Panel Endpoints (`/api/admin`)

*All `/api/admin/*` endpoints strictly require `Authorization: Bearer <admin_token>` with role `ADMIN`.*

### 9.1 Admin Dashboard Telemetry
* **Method & Path**: `GET /api/admin/dashboard`
* **Purpose**: Telemetry aggregation: total students, total events, LIVE event metadata, bug report queue distribution, critical vulnerabilities accepted, and total points awarded.
* **Base URL**: `http://localhost:5000/api`
* **Authentication**: Required (`ADMIN` role only)
* **Headers**: `Authorization: Bearer <admin_token>`
* **Path Parameters**: None
* **Query Parameters**: None
* **Request Body**: None
* **Successful Response**:
  * **Status Code**: `200 OK`
  * **JSON Structure**:
    ```json
    {
      "success": true,
      "message": "Admin dashboard statistics retrieved.",
      "data": {
        "stats": {
          "totalStudents": 142,
          "totalEvents": 1,
          "activeEvent": {
            "id": "671cc9000a1b2c005678ef01",
            "name": "BugForge 2026",
            "status": "LIVE"
          },
          "totalBugs": 89,
          "pendingBugs": 14,
          "acceptedBugs": 62,
          "rejectedBugs": 9,
          "duplicateBugs": 4,
          "criticalBugs": 11,
          "totalFixes": 23,
          "pendingFixes": 5,
          "acceptedFixes": 18,
          "totalAwardedBugPoints": 3600,
          "totalAwardedFixPoints": 1440,
          "totalAwardedPoints": 5040
        }
      }
    }
    ```
* **Error Responses**:
  * `401 Unauthorized`: Token missing or invalid.
  * `403 Forbidden`: User has `STUDENT` role.
* **File Upload**: Not applicable.
* **Rate Limits & Security**: Protected by `requireAdmin` middleware.
* **cURL Example**:
  ```bash
  curl -X GET http://localhost:5000/api/admin/dashboard \
    -H "Authorization: Bearer YOUR_ADMIN_TOKEN"
  ```
* **Postman Instructions**: `GET` `/api/admin/dashboard` using admin token. Expect `200 OK`.
* **Status**: **Implemented** in `src/controllers/admin.controller.js` | **Tested** (401 & 403 guard) in `tests/api.test.js`.

---

### 9.2 List & Filter Students
* **Method & Path**: `GET /api/admin/students`
* **Purpose**: Paginated student directory with search and college filtering.
* **Base URL**: `http://localhost:5000/api`
* **Authentication**: Required (`ADMIN` role only)
* **Headers**: `Authorization: Bearer <admin_token>`
* **Path Parameters**: None
* **Query Parameters**:
  * `search` (string, optional): Search by name, email, rollNumber, teamName, registrationId.
  * `college` (string, optional): Filter by college name.
  * `teamName` (string, optional): Filter by team.
  * `isBlocked` (boolean string, optional): `"true"` or `"false"`.
  * `page` (integer, optional): Default `1`.
  * `limit` (integer, optional): Default `20`, max `100`.
* **Request Body**: None
* **Successful Response**:
  * **Status Code**: `200 OK`
  * **JSON Structure**:
    ```json
    {
      "success": true,
      "message": "Students list retrieved.",
      "data": {
        "students": [ ... ]
      },
      "pagination": {
        "page": 1,
        "limit": 20,
        "total": 142,
        "pages": 8
      }
    }
    ```
* **Error Responses**: `401 Unauthorized`, `403 Forbidden`.
* **File Upload**: Not applicable.
* **Rate Limits & Security**: `requireAdmin` enforcement.
* **cURL Example**:
  ```bash
  curl -X GET "http://localhost:5000/api/admin/students?search=rahul" \
    -H "Authorization: Bearer YOUR_ADMIN_TOKEN"
  ```
* **Postman Instructions**: `GET` `/api/admin/students`.
* **Status**: **Implemented** in `src/controllers/admin.controller.js` | **Tested** (401 guard) in `tests/api.test.js`.

---

### 9.3 Get Student Profile & History by ID
* **Method & Path**: `GET /api/admin/students/:id`
* **Purpose**: Returns complete student dossier: profile, all submitted bug reports, patch submissions, and event score records.
* **Base URL**: `http://localhost:5000/api`
* **Authentication**: Required (`ADMIN` role only)
* **Headers**: `Authorization: Bearer <admin_token>`
* **Path Parameters**:
  * `id` (MongoId, required): Student User ID.
* **Query Parameters**: None
* **Request Body**: None
* **Successful Response**:
  * **Status Code**: `200 OK`
  * **JSON Structure**:
    ```json
    {
      "success": true,
      "message": "Student details retrieved.",
      "data": {
        "student": { ... },
        "bugReports": [ ... ],
        "fixes": [ ... ],
        "scores": [ ... ]
      }
    }
    ```
* **Error Responses**: `401 Unauthorized`, `403 Forbidden`, `404 Not Found`.
* **File Upload**: Not applicable.
* **Rate Limits & Security**: `requireAdmin`.
* **cURL Example**:
  ```bash
  curl -X GET http://localhost:5000/api/admin/students/671cc81a5f6e8c001234abcd \
    -H "Authorization: Bearer YOUR_ADMIN_TOKEN"
  ```
* **Postman Instructions**: `GET` `/api/admin/students/:id`.
* **Status**: **Implemented** in `src/controllers/admin.controller.js` | **Untested** in automated test suite.

---

### 9.4 View Confirmed Registrations
* **Method & Path**: `GET /api/admin/registrations`
* **Purpose**: Queries the registration database and lists all verified event tickets (`REG-XXXXXX-XXXX`).
* **Base URL**: `http://localhost:5000/api`
* **Authentication**: Required (`ADMIN` role only)
* **Headers**: `Authorization: Bearer <admin_token>`
* **Path Parameters**: None
* **Query Parameters**:
  * `search` (string, optional): Matches registrationId, teamName, or member emails.
  * `type` (string, optional): `"solo"` or `"team"`.
  * `page` (integer, optional): Default `1`.
  * `limit` (integer, optional): Default `20`, max `100`.
* **Request Body**: None
* **Successful Response**:
  * **Status Code**: `200 OK`
  * **JSON Structure**:
    ```json
    {
      "success": true,
      "message": "Confirmed event registrations retrieved.",
      "data": {
        "registrations": [
          {
            "registrationId": "REG-847291-A4F2",
            "registrationType": "team",
            "teamName": "CyberKnights",
            "registrationStatus": "confirmed",
            "members": [ ... ]
          }
        ],
        "total": 60,
        "page": 1,
        "limit": 20,
        "pages": 3
      }
    }
    ```
* **Error Responses**: `401 Unauthorized`, `403 Forbidden` (strictly verified against student callers).
* **File Upload**: Not applicable.
* **Rate Limits & Security**: `requireAdmin` enforcement.
* **cURL Example**:
  ```bash
  curl -X GET "http://localhost:5000/api/admin/registrations?type=team" \
    -H "Authorization: Bearer YOUR_ADMIN_TOKEN"
  ```
* **Postman Instructions**: Test with both student token (expect `403`) and admin token (expect `200`).
* **Status**: **Implemented** in `src/controllers/admin.controller.js` | **Tested** (401 & 403 RBAC) in `tests/api.test.js` (Suite 11).

---

### 9.5 List All Events
* **Method & Path**: `GET /api/admin/events`
* **Purpose**: Lists all hackathon events.
* **Base URL**: `http://localhost:5000/api`
* **Authentication**: Required (`ADMIN` role only)
* **Headers**: `Authorization: Bearer <admin_token>`
* **Path Parameters**: None
* **Query Parameters**: None
* **Request Body**: None
* **Successful Response**:
  * **Status Code**: `200 OK`
  * **JSON Structure**: Returns `{ "success": true, "message": "Events list retrieved.", "data": { "events": [ ... ] } }`.
* **Error Responses**: `401 Unauthorized`, `403 Forbidden`.
* **File Upload**: Not applicable.
* **Rate Limits & Security**: `requireAdmin`.
* **cURL Example**:
  ```bash
  curl -X GET http://localhost:5000/api/admin/events \
    -H "Authorization: Bearer YOUR_ADMIN_TOKEN"
  ```
* **Postman Instructions**: `GET` `/api/admin/events`.
* **Status**: **Implemented** in `src/controllers/admin.controller.js` | **Untested** in automated test suite.

---

### 9.6 Create Event
* **Method & Path**: `POST /api/admin/events`
* **Purpose**: Creates a new hackathon competition event.
* **Base URL**: `http://localhost:5000/api`
* **Authentication**: Required (`ADMIN` role only)
* **Headers**: `Authorization: Bearer <admin_token>`, `Content-Type: application/json`
* **Path Parameters**: None
* **Query Parameters**: None
* **Request Body**:
  * `name` (string, required): Event name.
  * `tagline` (string, optional)
  * `description` (string, optional)
  * `targetApp` (object, optional): `{ "name": "Staging Target", "url": "https://staging.edu" }`.
  * `status` (string, optional): `DRAFT`, `UPCOMING`, `LIVE`, `PAUSED`, `CONCLUDED` (default: `DRAFT`).
  * `inScope` (array of strings, optional): In-scope URLs or components.
  * `outOfScope` (array of strings, optional): Forbidden targets (e.g. DoS, physical security).
  * `startTime` (ISO Date, optional)
  * `endTime` (ISO Date, optional)
  ```json
  {
    "name": "BugForge Sprint 2026",
    "tagline": "Inter-College Vulnerability Hunting Challenge",
    "status": "LIVE",
    "targetApp": {
      "name": "Target Portal v1.0",
      "url": "https://staging.target.edu"
    },
    "inScope": ["/api/v1/*", "/auth/*"],
    "outOfScope": ["Third-party payment gateways", "DDoS attacks"]
  }
  ```
* **Successful Response**:
  * **Status Code**: `201 Created`
  * **JSON Structure**: Returns `{ "success": true, "message": "Event created successfully.", "data": { "event": { ... } } }`.
* **Error Responses**: `400 Bad Request` (Missing name), `401 Unauthorized`, `403 Forbidden`.
* **File Upload**: Not applicable.
* **Rate Limits & Security**: `requireAdmin`.
* **cURL Example**:
  ```bash
  curl -X POST http://localhost:5000/api/admin/events \
    -H "Authorization: Bearer YOUR_ADMIN_TOKEN" \
    -H "Content-Type: application/json" \
    -d '{"name": "BugForge 2026", "status": "LIVE"}'
  ```
* **Postman Instructions**: `POST` to `/api/admin/events`.
* **Status**: **Implemented** in `src/controllers/admin.controller.js` | **Untested** in automated test suite.

---

### 9.7 Update Event
* **Method & Path**: `PATCH /api/admin/events/:id`
* **Purpose**: Updates event parameters or lifecycle state (e.g. transition from `UPCOMING` to `LIVE` or `CONCLUDED`).
* **Base URL**: `http://localhost:5000/api`
* **Authentication**: Required (`ADMIN` role only)
* **Headers**: `Authorization: Bearer <admin_token>`, `Content-Type: application/json`
* **Path Parameters**:
  * `id` (MongoId, required): Event ID.
* **Query Parameters**: None
* **Request Body**: Any allowed event fields (`name`, `tagline`, `description`, `targetApp`, `status`, `inScope`, `outOfScope`, `startTime`, `endTime`).
* **Successful Response**:
  * **Status Code**: `200 OK`
  * **JSON Structure**: Returns updated event document.
* **Error Responses**: `401 Unauthorized`, `403 Forbidden`, `404 Not Found`.
* **File Upload**: Not applicable.
* **Rate Limits & Security**: `requireAdmin`.
* **cURL Example**:
  ```bash
  curl -X PATCH http://localhost:5000/api/admin/events/671cc9000a1b2c005678ef01 \
    -H "Authorization: Bearer YOUR_ADMIN_TOKEN" \
    -H "Content-Type: application/json" \
    -d '{"status": "CONCLUDED"}'
  ```
* **Postman Instructions**: `PATCH` `/api/admin/events/:id`.
* **Status**: **Implemented** in `src/controllers/admin.controller.js` | **Untested** in automated test suite.

---

### 9.8 Create Round
* **Method & Path**: `POST /api/admin/rounds`
* **Purpose**: Creates Round 1 (Vulnerability Discovery) or Round 2 (Patching) under an event.
* **Base URL**: `http://localhost:5000/api`
* **Authentication**: Required (`ADMIN` role only)
* **Headers**: `Authorization: Bearer <admin_token>`, `Content-Type: application/json`
* **Path Parameters**: None
* **Query Parameters**: None
* **Request Body**:
  * `eventId` (MongoId, required): Parent event ID.
  * `roundNumber` (integer, required): `1` or `2`.
  * `title` (string, required): Round title.
  * `deadline` (ISO Date string, required): Submission cutoff date.
  * `instructions` (string, optional)
  * `status` (string, optional): `UPCOMING`, `ACTIVE`, `COMPLETED` (default: `UPCOMING`).
  * `scoringConfig` (object, optional)
  ```json
  {
    "eventId": "671cc9000a1b2c005678ef01",
    "roundNumber": 1,
    "title": "Round 1: Vulnerability Discovery",
    "deadline": "2026-10-27T18:00:00.000Z",
    "status": "ACTIVE"
  }
  ```
* **Successful Response**:
  * **Status Code**: `201 Created`
  * **JSON Structure**: Returns `{ "success": true, "message": "Round created successfully.", "data": { "round": { ... } } }`.
* **Error Responses**: `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`.
* **File Upload**: Not applicable.
* **Rate Limits & Security**: `requireAdmin`.
* **cURL Example**:
  ```bash
  curl -X POST http://localhost:5000/api/admin/rounds \
    -H "Authorization: Bearer YOUR_ADMIN_TOKEN" \
    -H "Content-Type: application/json" \
    -d '{
      "eventId": "671cc9000a1b2c005678ef01",
      "roundNumber": 1,
      "title": "Round 1: Bug Hunting",
      "deadline": "2026-10-27T18:00:00.000Z"
    }'
  ```
* **Postman Instructions**: `POST` to `/api/admin/rounds`.
* **Status**: **Implemented** in `src/controllers/admin.controller.js` | **Untested** in automated test suite.

---

### 9.9 Update Round
* **Method & Path**: `PATCH /api/admin/rounds/:id`
* **Purpose**: Updates round deadline, title, status (`ACTIVE`/`COMPLETED`), or instructions.
* **Base URL**: `http://localhost:5000/api`
* **Authentication**: Required (`ADMIN` role only)
* **Headers**: `Authorization: Bearer <admin_token>`, `Content-Type: application/json`
* **Path Parameters**:
  * `id` (MongoId, required): Round ID.
* **Query Parameters**: None
* **Request Body**: Subset of allowed round fields (`title`, `description`, `instructions`, `status`, `deadline`, `scoringConfig`).
* **Successful Response**:
  * **Status Code**: `200 OK`
  * **JSON Structure**: Returns updated round.
* **Error Responses**: `401 Unauthorized`, `403 Forbidden`, `404 Not Found`.
* **File Upload**: Not applicable.
* **Rate Limits & Security**: `requireAdmin`.
* **cURL Example**:
  ```bash
  curl -X PATCH http://localhost:5000/api/admin/rounds/671cc9111b2c3d007890ab12 \
    -H "Authorization: Bearer YOUR_ADMIN_TOKEN" \
    -H "Content-Type: application/json" \
    -d '{"status": "COMPLETED"}'
  ```
* **Postman Instructions**: `PATCH` `/api/admin/rounds/:id`.
* **Status**: **Implemented** in `src/controllers/admin.controller.js` | **Untested** in automated test suite.

---

### 9.10 View All Bug Submissions
* **Method & Path**: `GET /api/admin/bugs`
* **Purpose**: Review queue for all participant bug submissions with multi-dimensional filtering.
* **Base URL**: `http://localhost:5000/api`
* **Authentication**: Required (`ADMIN` role only)
* **Headers**: `Authorization: Bearer <admin_token>`
* **Path Parameters**: None
* **Query Parameters**:
  * `status`: `PENDING`, `UNDER_REVIEW`, `ACCEPTED`, `REJECTED`, `DUPLICATE`.
  * `severity`: `CRITICAL`, `HIGH`, `MEDIUM`, `LOW`, `INFO`.
  * `eventId`: MongoId.
  * `roundId`: MongoId.
  * `studentId`: MongoId.
  * `search`: string.
  * `page`: integer (default `1`).
  * `limit`: integer (default `20`, max `100`).
* **Request Body**: None
* **Successful Response**:
  * **Status Code**: `200 OK`
  * **JSON Structure**: Returns `{ "reports": [ ... ] }` with populated student, round, and event metadata.
* **Error Responses**: `401 Unauthorized`, `403 Forbidden`.
* **File Upload**: Not applicable.
* **Rate Limits & Security**: `requireAdmin`.
* **cURL Example**:
  ```bash
  curl -X GET "http://localhost:5000/api/admin/bugs?status=PENDING" \
    -H "Authorization: Bearer YOUR_ADMIN_TOKEN"
  ```
* **Postman Instructions**: `GET` `/api/admin/bugs`.
* **Status**: **Implemented** in `src/controllers/admin.controller.js` | **Tested** (401 guard) in `tests/api.test.js`.

---

### 9.11 Review & Score Bug Submission
* **Method & Path**: `PATCH /api/admin/bugs/:id/review`
* **Purpose**: Evaluates a bug report. Sets review status, awards points, records evaluator feedback, optionally links duplicate reports (`duplicateOf`), and atomically recalculates the student's leaderboard score.
* **Base URL**: `http://localhost:5000/api`
* **Authentication**: Required (`ADMIN` role only)
* **Headers**: `Authorization: Bearer <admin_token>`, `Content-Type: application/json`
* **Path Parameters**:
  * `id` (MongoId, required): Bug report ID.
* **Query Parameters**: None
* **Request Body**:
  * `status` (string, required): One of `PENDING`, `UNDER_REVIEW`, `ACCEPTED`, `REJECTED`, `DUPLICATE`.
  * `awardedPoints` (integer, optional): Points to grant (default: `0`). Points are only preserved if status is `ACCEPTED`.
  * `adminFeedback` (string, optional): Actionable reviewer feedback.
  * `duplicateOf` (MongoId, optional): ID of canonical report if marked `DUPLICATE`.
  ```json
  {
    "status": "ACCEPTED",
    "awardedPoints": 100,
    "adminFeedback": "Critical vulnerability verified on staging sandbox. Maximum severity points awarded.",
    "duplicateOf": null
  }
  ```
* **Successful Response**:
  * **Status Code**: `200 OK`
  * **JSON Structure**:
    ```json
    {
      "success": true,
      "message": "Bug report reviewed and score updated.",
      "data": {
        "report": {
          "_id": "671ccab5e2a14b0099887766",
          "status": "ACCEPTED",
          "awardedPoints": 100,
          "adminFeedback": "Critical vulnerability verified on staging sandbox. Maximum severity points awarded."
        },
        "studentScore": {
          "totalScore": 220,
          "acceptedBugsCount": 2,
          "criticalBugsCount": 1,
          "lastScoreUpdatedAt": "2026-10-27T10:00:00.000Z"
        }
      }
    }
    ```
* **Error Responses**: `400 Bad Request` (Invalid status or negative points), `401 Unauthorized`, `403 Forbidden`, `404 Not Found`.
* **File Upload**: Not applicable.
* **Rate Limits & Security**: Atomically rebuilds `Score` record from primary accepted reports to eliminate race conditions and double-counting.
* **cURL Example**:
  ```bash
  curl -X PATCH http://localhost:5000/api/admin/bugs/671ccab5e2a14b0099887766/review \
    -H "Authorization: Bearer YOUR_ADMIN_TOKEN" \
    -H "Content-Type: application/json" \
    -d '{
      "status": "ACCEPTED",
      "awardedPoints": 100,
      "adminFeedback": "Verified."
    }'
  ```
* **Postman Instructions**: `PATCH` to `/api/admin/bugs/:id/review`. Verify `studentScore.totalScore` reflects awarded points.
* **Status**: **Implemented** in `src/controllers/admin.controller.js` | **Untested** in automated test suite.

---

### 9.12 View All Round 2 Patch Submissions
* **Method & Path**: `GET /api/admin/submissions`
* **Purpose**: Evaluator queue of Round 2 code patches across all participants with status and issue filters.
* **Base URL**: `http://localhost:5000/api`
* **Authentication**: Required (`ADMIN` role only)
* **Headers**: `Authorization: Bearer <admin_token>`
* **Path Parameters**: None
* **Query Parameters**: `status`, `eventId`, `roundId`, `studentId`, `search`, `page`, `limit`.
* **Request Body**: None
* **Successful Response**:
  * **Status Code**: `200 OK`
  * **JSON Structure**: Returns `{ "submissions": [ ... ] }` and pagination envelope.
* **Error Responses**: `401 Unauthorized`, `403 Forbidden`.
* **File Upload**: Not applicable.
* **Rate Limits & Security**: `requireAdmin` enforcement.
* **cURL Example**:
  ```bash
  curl -X GET http://localhost:5000/api/admin/submissions \
    -H "Authorization: Bearer YOUR_ADMIN_TOKEN"
  ```
* **Postman Instructions**: `GET` `/api/admin/submissions`.
* **Status**: **Implemented** in `src/controllers/admin.controller.js` | **Tested** (401 & 403 RBAC) in `tests/api.test.js` (Suite 11).

---

### 9.13 Review & Score Round 2 Patch Submission
* **Method & Path**: `PATCH /api/admin/submissions/:id/review`
* **Purpose**: Evaluates a Round 2 code fix, awards patch points, and atomically updates the student's score.
* **Base URL**: `http://localhost:5000/api`
* **Authentication**: Required (`ADMIN` role only)
* **Headers**: `Authorization: Bearer <admin_token>`, `Content-Type: application/json`
* **Path Parameters**:
  * `id` (MongoId, required): Submission ID.
* **Query Parameters**: None
* **Request Body**:
  * `status` (string, required): One of `PENDING`, `UNDER_REVIEW`, `ACCEPTED`, `REJECTED`.
  * `awardedPoints` (integer, optional): Points (>= 0).
  * `adminFeedback` (string, optional): Review comments.
  ```json
  {
    "status": "ACCEPTED",
    "awardedPoints": 80,
    "adminFeedback": "Remediation verified clean. Input sanitization prevents secondary exploitation."
  }
  ```
* **Successful Response**:
  * **Status Code**: `200 OK`
  * **JSON Structure**: Returns evaluated submission and updated `studentScore`.
* **Error Responses**: `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`.
* **File Upload**: Not applicable.
* **Rate Limits & Security**: Atomic score recalculation via `recalculateStudentScore`.
* **cURL Example**:
  ```bash
  curl -X PATCH http://localhost:5000/api/admin/submissions/671ccbb6f3b25c0011223344/review \
    -H "Authorization: Bearer YOUR_ADMIN_TOKEN" \
    -H "Content-Type: application/json" \
    -d '{"status": "ACCEPTED", "awardedPoints": 80}'
  ```
* **Postman Instructions**: `PATCH` `/api/admin/submissions/:id/review`.
* **Status**: **Implemented** in `src/controllers/admin.controller.js` | **Tested** (401 guard) in `tests/api.test.js` (Suite 11).

---

### 9.14 Export Submissions to CSV
* **Method & Path**: `GET /api/admin/export/csv`
* **Purpose**: Generates and streams an RFC-compliant CSV spreadsheet containing full submissions data, reviewer feedback, and timestamps. Supports exporting either Bug Reports or Round 2 Patches.
* **Base URL**: `http://localhost:5000/api`
* **Authentication**: Required (`ADMIN` role only)
* **Headers**: `Authorization: Bearer <admin_token>`
* **Path Parameters**: None
* **Query Parameters**:
  * `eventId` (MongoId, optional): Filter by event.
  * `type` (string, optional): `"bugs"` (default) or `"fixes"`.
* **Request Body**: None
* **Successful Response**:
  * **Status Code**: `200 OK`
  * **Headers**:
    ```http
    Content-Type: text/csv
    Content-Disposition: attachment; filename="bugforge_submissions_export.csv"
    ```
  * **Body**: Comma-separated text with quoted fields (e.g. `"Report ID","Student Name","Email","Team Name","Score"...`).
* **Error Responses**: `401 Unauthorized`, `403 Forbidden`.
* **File Upload**: Not applicable.
* **Rate Limits & Security**: Quotes and commas are sanitized using `convertToCSV` to prevent formula injection.
* **cURL Example**:
  ```bash
  curl -X GET "http://localhost:5000/api/admin/export/csv?type=bugs" \
    -H "Authorization: Bearer YOUR_ADMIN_TOKEN" \
    -o bugforge_export.csv
  ```
* **Postman Instructions**: `GET` `/api/admin/export/csv?type=bugs`. Choose "Send and Download".
* **Status**: **Implemented** in `src/controllers/admin.controller.js` | **Tested** (Unit test) in `tests/api.test.js` (Suite 7 & 12).

---

## 10. Event Registration Microservice Endpoints (`Registration-Form-For-Event`)

*The following endpoints run on the standalone Registration Microservice (`http://localhost:3000` / `/api`). They populate the authoritative `registrations` collection consumed by BugForge.*

### 10.1 Registration Service Health Check
* **Method & Path**: `GET /api/health`
* **Purpose**: Returns registration microservice uptime and database state.
* **Base URL**: `http://localhost:3000/api`
* **Authentication**: None (Public)
* **Permitted Roles**: All
* **Headers**: `Accept: application/json`
* **Path Parameters**: None
* **Query Parameters**: None
* **Request Body**: None
* **Successful Response**:
  * **Status Code**: `200 OK`
  * **JSON Structure**:
    ```json
    {
      "success": true,
      "status": "healthy",
      "uptime": 240,
      "timestamp": "2026-10-27T10:00:00.000Z",
      "database": {
        "status": "connected"
      }
    }
    ```
* **Error Responses**: None.
* **File Upload**: Not applicable.
* **Rate Limits & Security**: None.
* **cURL Example**:
  ```bash
  curl -X GET http://localhost:3000/api/health
  ```
* **Postman Instructions**: `GET` `http://localhost:3000/api/health`.
* **Status**: **Implemented** in `Registration-Form-For-Event/backend/src/routes/healthRoutes.js` | **Tested** (Standalone).

---

### 10.2 Generate College Email (POST)
* **Method & Path**: `POST /api/otp/generate-email`
* **Purpose**: Predictively generates official AKGEC student email address (`<firstName><studentNumber>@akgec.ac.in`) based on student name and ID without sending an OTP.
* **Base URL**: `http://localhost:3000/api`
* **Authentication**: None (Public)
* **Permitted Roles**: All
* **Headers**: `Content-Type: application/json`
* **Path Parameters**: None
* **Query Parameters**: None
* **Request Body**:
  * `fullName` (string, required): Full student name.
  * `studentNumber` (string, required): Valid student number matching `/^(?:24|25)\d{5,6}$/`.
  ```json
  {
    "fullName": "Rahul Verma",
    "studentNumber": "2410001"
  }
  ```
* **Successful Response**:
  * **Status Code**: `200 OK`
  * **JSON Structure**:
    ```json
    {
      "success": true,
      "data": {
        "collegeEmail": "rahul2410001@akgec.ac.in",
        "firstName": "Rahul",
        "studentNumber": "2410001"
      }
    }
    ```
* **Error Responses**: `400 Bad Request` (Invalid name or student number).
* **File Upload**: Not applicable.
* **Rate Limits & Security**: `otpSendLimiter` (5 req / 10 min).
* **cURL Example**:
  ```bash
  curl -X POST http://localhost:3000/api/otp/generate-email \
    -H "Content-Type: application/json" \
    -d '{"fullName": "Rahul Verma", "studentNumber": "2410001"}'
  ```
* **Postman Instructions**: `POST` to `http://localhost:3000/api/otp/generate-email`.
* **Status**: **Implemented** in `Registration-Form-For-Event/backend/src/controllers/otpController.js` | **Tested** (Standalone).

---

### 10.3 Generate College Email (GET Variant)
* **Method & Path**: `GET /api/otp/generate-email`
* **Purpose**: Query parameter variant of the email generator endpoint.
* **Base URL**: `http://localhost:3000/api`
* **Authentication**: None (Public)
* **Permitted Roles**: All
* **Headers**: `Accept: application/json`
* **Path Parameters**: None
* **Query Parameters**:
  * `firstName` (or `fullName`): Student name.
  * `studentNumber`: Student number.
* **Request Body**: None
* **Successful Response**:
  * **Status Code**: `200 OK` (Same schema as POST variant).
* **Error Responses**: `400 Bad Request`.
* **File Upload**: Not applicable.
* **Rate Limits & Security**: `otpSendLimiter`.
* **cURL Example**:
  ```bash
  curl -X GET "http://localhost:3000/api/otp/generate-email?firstName=Rahul&studentNumber=2410001"
  ```
* **Postman Instructions**: `GET` `http://localhost:3000/api/otp/generate-email?firstName=Rahul&studentNumber=2410001`.
* **Status**: **Implemented** in `Registration-Form-For-Event/backend/src/routes/otpRoutes.js` (Route variant) | **Tested** (Standalone).

---

### 10.4 Send Verification OTP
* **Method & Path**: `POST /api/otp/send`
* **Purpose**: Generates a cryptographically random 6-digit OTP, stores its SHA-256 hash in MongoDB with a 5-minute TTL, and dispatches an email via Brevo REST API v3.
* **Base URL**: `http://localhost:3000/api`
* **Authentication**: None (Public)
* **Permitted Roles**: All
* **Headers**: `Content-Type: application/json`
* **Path Parameters**: None
* **Query Parameters**: None
* **Request Body**:
  * `fullName` (string, required): Full student name.
  * `studentNumber` (string, required): AKGEC student number.
  * `turnstileToken` (string, required): Cloudflare Turnstile CAPTCHA response token.
  ```json
  {
    "fullName": "Rahul Verma",
    "studentNumber": "2410001",
    "turnstileToken": "0.XXXXX.YYYYY"
  }
  ```
* **Successful Response**:
  * **Status Code**: `200 OK`
  * **JSON Structure**:
    ```json
    {
      "success": true,
      "message": "OTP sent successfully to your college email.",
      "data": {
        "collegeEmail": "rahul2410001@akgec.ac.in",
        "expiresInSeconds": 300
      }
    }
    ```
* **Error Responses**:
  * `400 Bad Request`: Invalid parameters or Cloudflare Turnstile CAPTCHA rejected.
  * `429 Too Many Requests`: Triggered if resend cooldown (60 seconds) or IP rate limit (5 requests / 10 minutes) is violated.
  * `503 Service Unavailable`: MongoDB or Brevo API unreachable.
* **File Upload**: Not applicable.
* **Rate Limits & Security**: Cloudflare Turnstile token validation; 60s cooldown; SHA-256 OTP hashing (plain OTPs are never stored in database or logs).
* **cURL Example**:
  ```bash
  curl -X POST http://localhost:3000/api/otp/send \
    -H "Content-Type: application/json" \
    -d '{
      "fullName": "Rahul Verma",
      "studentNumber": "2410001",
      "turnstileToken": "MANUAL_TEST_TOKEN"
    }'
  ```
* **Postman Instructions**: `POST` to `/api/otp/send`. Requires valid `turnstileToken` (or development environment key).
* **Status**: **Implemented** in `Registration-Form-For-Event/backend/src/controllers/otpController.js` | **Tested** (Standalone).

---

### 10.5 Resend Verification OTP (Duplicate Alias)
* **Method & Path**: `POST /api/otp/resend`
* **Purpose**: Duplicate alias route pointing to the exact same controller handler (`sendOtp`) as `/api/otp/send`.
* **Base URL**: `http://localhost:3000/api`
* **Authentication**: None (Public)
* **Permitted Roles**: All
* **Headers**: `Content-Type: application/json`
* **Path Parameters**: None
* **Query Parameters**: None
* **Request Body / Response**: Identical to `POST /api/otp/send`.
* **Status**: **Implemented** (Route alias in `src/routes/otpRoutes.js:38`).

---

### 10.6 Verify 6-Digit Email OTP
* **Method & Path**: `POST /api/otp/verify`
* **Purpose**: Compares user-submitted 6-digit code against SHA-256 hash in Otp document. If valid, marks the email as verified for 30 minutes, allowing event registration submission.
* **Base URL**: `http://localhost:3000/api`
* **Authentication**: None (Public)
* **Permitted Roles**: All
* **Headers**: `Content-Type: application/json`
* **Path Parameters**: None
* **Query Parameters**: None
* **Request Body**:
  * `email` (string, required): College email address.
  * `otp` (string, required): Exactly 6 numeric digits.
  ```json
  {
    "email": "rahul2410001@akgec.ac.in",
    "otp": "491823"
  }
  ```
* **Successful Response**:
  * **Status Code**: `200 OK`
  * **JSON Structure**:
    ```json
    {
      "success": true,
      "message": "College email verified successfully.",
      "data": {
        "verified": true,
        "email": "rahul2410001@akgec.ac.in"
      }
    }
    ```
* **Error Responses**:
  * `400 Bad Request`: Incorrect OTP code (attempts incremented) or maximum attempts (5) reached.
  * `404 Not Found`: OTP expired or not requested.
  * `429 Too Many Requests`: `otpVerifyLimiter` (10 verification attempts per 10 min per IP).
* **File Upload**: Not applicable.
* **Rate Limits & Security**: Max 5 attempts per OTP code before automatic invalidation.
* **cURL Example**:
  ```bash
  curl -X POST http://localhost:3000/api/otp/verify \
    -H "Content-Type: application/json" \
    -d '{
      "email": "rahul2410001@akgec.ac.in",
      "otp": "123456"
    }'
  ```
* **Postman Instructions**: `POST` to `/api/otp/verify`.
* **Status**: **Implemented** in `Registration-Form-For-Event/backend/src/controllers/otpController.js` | **Tested** (Standalone).

---

### 10.7 Verify OTP (Duplicate Alias)
* **Method & Path**: `POST /api/otp/verify-otp`
* **Purpose**: Duplicate alias route pointing to the exact same controller handler (`verifyOtp`) as `/api/otp/verify`.
* **Base URL**: `http://localhost:3000/api`
* **Authentication**: None (Public)
* **Permitted Roles**: All
* **Headers**: `Content-Type: application/json`
* **Request Body / Response**: Identical to `POST /api/otp/verify`.
* **Status**: **Implemented** (Route alias in `src/routes/otpRoutes.js:48`).

---

### 10.8 Stage 3 Registration Preview Validation
* **Method & Path**: `POST /api/registrations/review`
* **Purpose**: Validates complete solo or team registration payload in Stage 3 of wizard before committing to database. Verifies email OTP verification status.
* **Base URL**: `http://localhost:3000/api`
* **Authentication**: None (Public)
* **Permitted Roles**: All
* **Headers**: `Content-Type: application/json`
* **Path Parameters**: None
* **Query Parameters**: None
* **Request Body**:
  * `registrationType` (string, required): `"solo"` or `"team"`.
  * `teamName` (string, required): Team or participant handle.
  * `members` (array of objects, required): Exactly 1 member if solo; exactly 2 members if team. Each member requires:
    * `fullName` (string): Letters only.
    * `studentNumber` (string): Matches `/^(?:24|25)\d{5,6}$/`.
    * `collegeEmail` (string): Pre-verified college email.
    * `phone` (string): 10 digits starting with 6-9.
    * `branch` (string): Whitelisted branch (e.g. `CSE`, `IT`, `CSIT`, `AIML`).
    * `residence` (string): `"Hosteller"` or `"Day Scholar"`.
    * `gender` (string): `"Male"` or `"Female"`.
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
* **Successful Response**:
  * **Status Code**: `200 OK`
  * **JSON Structure**:
    ```json
    {
      "success": true,
      "message": "Registration data is valid for review.",
      "data": {
        "registrationType": "team",
        "teamName": "CyberKnights",
        "members": [ ... ]
      }
    }
    ```
* **Error Responses**:
  * `400 Bad Request`: Schema validation failure or unverified email address.
  * `429 Too Many Requests`: `registrationLimiter` (15 requests / 15 minutes).
* **File Upload**: Not applicable.
* **Rate Limits & Security**: Input sanitization strips XSS vectors and NoSQL operator injections (`$`, `.`).
* **cURL Example**:
  ```bash
  curl -X POST http://localhost:3000/api/registrations/review \
    -H "Content-Type: application/json" \
    -d '{ ... }'
  ```
* **Postman Instructions**: `POST` to `/api/registrations/review`.
* **Status**: **Implemented** in `Registration-Form-For-Event/backend/src/controllers/registrationController.js` | **Tested** (Standalone).

---

### 10.9 Final Ticket Registration Submission
* **Method & Path**: `POST /api/registrations`
* **Purpose**: Commits solo or team registration to the database. Generates unique ticket ID (`REG-XXXXXX-XXXX`), saves document in `registrations` collection, and dispatches confirmation emails via Brevo.
* **Base URL**: `http://localhost:3000/api`
* **Authentication**: None (Public)
* **Permitted Roles**: All
* **Headers**: `Content-Type: application/json`
* **Path Parameters**: None
* **Query Parameters**: None
* **Request Body**: Identical to `POST /api/registrations/review`.
* **Successful Response**:
  * **Status Code**: `201 Created`
  * **JSON Structure**:
    ```json
    {
      "success": true,
      "message": "Registration completed successfully.",
      "data": {
        "registrationId": "REG-847291-A4F2",
        "registrationType": "team",
        "teamName": "CyberKnights",
        "registrationStatus": "confirmed",
        "members": [ ... ],
        "createdAt": "2026-10-27T10:00:00.000Z"
      }
    }
    ```
* **Error Responses**:
  * `400 Bad Request`: Schema validation failure.
  * `409 Conflict`: Unique constraint violation (`studentNumber` or `collegeEmail` already registered).
  * `429 Too Many Requests`: Rate limit exceeded.
* **File Upload**: Not applicable.
* **Rate Limits & Security**: Database unique indexes prevent double registrations.
* **cURL Example**:
  ```bash
  curl -X POST http://localhost:3000/api/registrations \
    -H "Content-Type: application/json" \
    -d '{ ... }'
  ```
* **Postman Instructions**: `POST` to `/api/registrations`. Verify generated `registrationId`.
* **Status**: **Implemented** in `Registration-Form-For-Event/backend/src/controllers/registrationController.js` | **Tested** (Authoritative source DB for BugForge).

---

### 10.10 Get Registration Ticket Details by ID
* **Method & Path**: `GET /api/registrations/:id`
* **Purpose**: Retrieves confirmed registration receipt / ticket details by `registrationId` (format `REG-XXXXXX-XXXX`) or MongoDB ObjectId.
* **Base URL**: `http://localhost:3000/api`
* **Authentication**: None (Public)
* **Permitted Roles**: All
* **Headers**: `Accept: application/json`
* **Path Parameters**:
  * `id` (string, required): Registration ticket ID (e.g. `"REG-847291-A4F2"`) or 24-character hex ObjectId.
* **Query Parameters**: None
* **Request Body**: None
* **Successful Response**:
  * **Status Code**: `200 OK`
  * **JSON Structure**:
    ```json
    {
      "success": true,
      "data": {
        "registrationId": "REG-847291-A4F2",
        "registrationType": "team",
        "teamName": "CyberKnights",
        "registrationStatus": "confirmed",
        "members": [ ... ]
      }
    }
    ```
* **Error Responses**:
  * `404 Not Found`: `"No registration found with the provided ID."`
  * `429 Too Many Requests`: Rate limit exceeded.
* **File Upload**: Not applicable.
* **Rate Limits & Security**: `registrationLimiter` (15 req / 15 min).
* **cURL Example**:
  ```bash
  curl -X GET http://localhost:3000/api/registrations/REG-847291-A4F2
  ```
* **Postman Instructions**: `GET` `http://localhost:3000/api/registrations/REG-847291-A4F2`.
* **Status**: **Implemented** in `Registration-Form-For-Event/backend/src/controllers/registrationController.js` | **Tested** (Standalone).

---

## 11. HTTP Status Code Conventions

| Status Code | Meaning | Common Scenario in BugForge |
| :--- | :--- | :--- |
| `200 OK` | Request succeeded | Successful GET query, profile update, evaluation patch |
| `201 Created` | Resource created | Account activation, bug report submission, event creation |
| `400 Bad Request` | Client validation error | Missing parameters, malformed ticket ID, invalid severity enum |
| `401 Unauthorized` | Authentication required | Missing, expired, or forged Bearer token |
| `403 Forbidden` | Access denied | Student accessing admin route, or submitting after deadline |
| `404 Not Found` | Resource missing | Bug report, round, student, or registration ticket not found |
| `409 Conflict` | Unique conflict | Email already registered, or duplicate bug report submission |
| `429 Too Many Requests`| Rate limit exceeded | Exceeded 30 auth requests or 5 OTP dispatches per window |
| `500 Server Error` | Uncaught server exception | Internal server exception (stack trace hidden in production) |
| `503 Service Unavailable`| Infrastructure failure | MongoDB disconnected or Brevo SMTP unreachable |

---

## 12. API Verification & Testing Matrix

| Suite / Component | Total Endpoints | Fully Implemented | Automated Test Covered | Status Notes |
| :--- | :---: | :---: | :---: | :--- |
| **BugForge: Core & Health** | 3 | 3 | 3 | `GET /`, `/api/health`, `/api/health/db` verified |
| **BugForge: Auth & Activation** | 6 | 6 | 5 | `/register`, `/activate`, `/verify-registration`, `/login`, `/me` tested |
| **BugForge: Student Panel** | 2 | 2 | 1 | `/dashboard` tested for 401; `/status` verified from code |
| **BugForge: Bug Reports** | 3 | 3 | 1 | `/bugs` tested for 401; upload & duplicate checks verified from code |
| **BugForge: Rounds & Patches** | 4 | 4 | 2 | `/my-patches` and `/patch` tested for 401 & validation |
| **BugForge: Leaderboard** | 1 | 1 | 1 | `/leaderboard` tested for 200 OK and array sorting |
| **BugForge: Admin Panel** | 14 | 14 | 6 | Telemetry, students, registrations, CSV unit test verified |
| **Registration Microservice** | 10 | 10 | 0 in BugForge runner | Standalone service; 2 duplicate route aliases documented |
| **Total Endpoints Documented** | **43** | **43** | **19** | All 43 routes cross-checked against source controllers |
