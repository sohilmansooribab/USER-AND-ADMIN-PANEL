# BugForge — Testing Strategy & Verification Guide

This document covers the automated testing architecture, test execution instructions, and manual end-to-end verification workflows for the **BugForge** backend.

---

## 1. Testing Strategy

The BugForge test suite is designed around three core principles:

1. **Zero-Dependency Native Execution**: Powered by Node.js's built-in test runner (`node:test` and `node:assert/strict`) combined with `supertest`. No bulky third-party test runners or transpilations required.
2. **Defensive Security & RBAC Enforcement**: Tests explicitly assert that unauthenticated requests, malformed tokens, and students attempting to invoke admin routes are rejected with exact HTTP codes (`401 Unauthorized` or `403 Forbidden`).
3. **Database-Agnostic Isolation**: Tests run in-memory and execute cleanly even before an external MongoDB connection is configured, verifying graceful degradation behavior.

---

## 2. Running Automated Tests

Run the full automated test suite from the backend directory:

```powershell
cd "C:\STUDENT ADMIN PANEL\BugForge\backend"
npm test
```

### Spec Reporter Output (Detailed Hierarchy)
To run with human-readable spec reporting in your terminal:
```powershell
node --test --test-reporter=spec tests/api.test.js
```

---

## 3. Automated Test Suite Breakdown (`tests/api.test.js`)

The automated suite comprises **17 test cases across 8 sub-suites**:

### Suite 1: Health Checks
* `GET /api/health`: Confirms service status is `UP`, returns process uptime, and valid timestamp.
* `GET /api/health/db`: Confirms database status is reported without exposing credentials, connection strings, or passwords.

### Suite 2: 404 Route Not Found Handling
* Unmapped routes return `404 Not Found` with standard JSON `{ success: false, message: "Route not found..." }`.

### Suite 3: Request Validation
* `POST /api/auth/register`: Rejects empty payloads with `400 Bad Request` and structured validation error arrays.
* `POST /api/auth/register`: Rejects malformed email addresses (e.g. `invalid-email-string`).
* `POST /api/auth/register`: Rejects passwords shorter than 6 characters.
* `POST /api/auth/login`: Rejects empty credentials with `400 Bad Request`.

### Suite 4: Authentication & Token Security
* `GET /api/auth/me`: Rejects requests lacking an Authorization header with `401 Unauthorized`.
* `GET /api/auth/me`: Rejects invalid or forged JWT tokens with `401 Unauthorized`.
* `GET /api/student/dashboard`: Rejects unauthenticated callers with `401 Unauthorized`.
* `POST /api/bugs`: Rejects unauthenticated bug submissions with `401 Unauthorized`.

### Suite 5: Role-Based Access Control (Admin vs Student)
* Admin endpoints (`/api/admin/dashboard`, `/api/admin/students`, `/api/admin/bugs`): Reject unauthenticated calls with `401 Unauthorized`.
* JWT Utility: Asserts that payload signing and signature verification preserve `id`, `email`, and `role`.
* `requireAdmin` Middleware (Student Rejection): Strictly intercepts requests with `role: "STUDENT"` and returns `403 Forbidden`.
* `requireAdmin` Middleware (Admin Approval): Calls `next()` when user has `role: "ADMIN"`.

### Suite 6: Public / Participant Leaderboard
* `GET /api/leaderboard`: Returns `200 OK` and a structured array even when database is initial/empty.

### Suite 7: CSV Export Utility
* `convertToCSV`: Verifies that headers, data rows, quotes (`""`), and commas are properly escaped according to RFC 4180 standards.

---

## 4. Test Verification Report

```text
> bugforge-backend@1.0.0 test
> node --test tests/api.test.js

TAP version 13
# Subtest: BugForge Backend API & Security Test Suite
    # Subtest: Health Checks
        ok 1 - GET /api/health should return UP status and service info
        ok 2 - GET /api/health/db should report database connectivity without exposing credentials
    ok 1 - Health Checks
    # Subtest: 404 Handling
        ok 1 - should return 404 with structured JSON for nonexistent endpoints
    ok 2 - 404 Handling
    # Subtest: Authentication Validation
        ok 1 - POST /api/auth/register should reject empty payload with 400
        ok 2 - POST /api/auth/register should reject invalid email format
        ok 3 - POST /api/auth/register should reject password shorter than 6 characters
        ok 4 - POST /api/auth/login should reject empty credentials with 400
    ok 3 - Authentication Validation
    # Subtest: Authentication & Token Security
        ok 1 - GET /api/auth/me should reject request without token with 401
        ok 2 - GET /api/auth/me should reject malformed or fake token with 401
        ok 3 - GET /api/student/dashboard should reject unauthenticated request with 401
        ok 4 - POST /api/bugs should reject unauthenticated request with 401
    ok 4 - Authentication & Token Security
    # Subtest: Role-Based Access Control (Admin vs Student)
        ok 1 - Admin endpoints should reject unauthenticated requests with 401
        ok 2 - JWT utility should generate and verify signed tokens correctly
        ok 3 - requireAdmin middleware should strictly reject STUDENT role with 403 Forbidden
        ok 4 - requireAdmin middleware should call next() when user role is ADMIN
    ok 5 - Role-Based Access Control (Admin vs Student)
    # Subtest: Public / Participant Leaderboard
        ok 1 - GET /api/leaderboard should return 200 and leaderboard array
    ok 6 - Public / Participant Leaderboard
    # Subtest: CSV Export Utility
        ok 1 - convertToCSV should format headers and escape commas and quotes properly
    ok 7 - CSV Export Utility
ok 1 - BugForge Backend API & Security Test Suite

# tests 17
# suites 8
# pass 17
# fail 0
# cancelled 0
# duration_ms 4745.9255
```

**Status**: **100% Passed (17 / 17 tests, 0 failures)**.

---

## 5. Manual End-to-End Testing Guide (curl / Postman)

Once the local server is running with a live MongoDB instance, perform the following manual test flow:

### Step 1: Register a Student
```bash
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Alex Hunter",
    "email": "alex@college.edu",
    "password": "Password123!",
    "college": "AKGEC",
    "department": "CSE"
  }'
```
*Save the returned `data.token` as `$STUDENT_TOKEN`.*

### Step 2: Fetch Student Dashboard
```bash
curl -X GET http://localhost:5000/api/student/dashboard \
  -H "Authorization: Bearer $STUDENT_TOKEN"
```
*Confirms active rounds and personal score summary.*

### Step 3: Test Student Privilege Separation (Attempt Admin Endpoint)
```bash
curl -X GET http://localhost:5000/api/admin/dashboard \
  -H "Authorization: Bearer $STUDENT_TOKEN"
```
*Expected Output*: `403 Forbidden` (`"Forbidden. Access requires one of the following roles: [ADMIN]"`).

### Step 4: Login as Administrator
```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@bugforge.college.edu",
    "password": "YourAdminPasswordSetInEnv"
  }'
```
*Save the returned `data.token` as `$ADMIN_TOKEN`.*

### Step 5: Admin Evaluates Bug Submission
```bash
curl -X PATCH http://localhost:5000/api/admin/bugs/<BUG_ID>/review \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "status": "ACCEPTED",
    "awardedPoints": 60,
    "adminFeedback": "High impact flaw verified."
  }'
```
*Confirms status transitions to `ACCEPTED` and student's total score increases by 60 points.*

### Step 6: Export CSV Data
```bash
curl -X GET http://localhost:5000/api/admin/export/csv \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  --output submissions.csv
```
*Confirms a spreadsheet file `submissions.csv` downloads with all bug submissions.*
