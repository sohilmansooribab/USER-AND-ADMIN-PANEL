import test, { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../src/app.js';
import { generateToken, verifyToken } from '../src/utils/jwt.js';
import { convertToCSV } from '../src/utils/csvExporter.js';
import { verifyParticipantRegistration } from '../src/services/registration.service.js';

describe('BugForge Backend API & Security Test Suite', () => {
  // --------------------------------------------------------------------------
  // 1. Health Check Endpoints
  // --------------------------------------------------------------------------
  describe('Health Checks', () => {
    it('GET /api/health should return UP status and service info', async () => {
      const res = await request(app).get('/api/health');
      assert.equal(res.status, 200);
      assert.equal(res.body.status, 'UP');
      assert.equal(res.body.service, 'BugForge Backend API');
      assert.ok(typeof res.body.uptime === 'number');
      assert.ok(res.body.timestamp);
    });

    it('GET /api/health/db should report database connectivity without exposing credentials', async () => {
      const res = await request(app).get('/api/health/db');
      assert.ok([200, 503].includes(res.status));
      assert.ok(['HEALTHY', 'UNAVAILABLE'].includes(res.body.status));
      assert.ok(res.body.database);
      assert.equal(typeof res.body.database.connected, 'boolean');
      const responseString = JSON.stringify(res.body);
      assert.ok(!responseString.includes('mongodb+srv://'));
      assert.ok(!responseString.includes('password'));
    });
  });

  // --------------------------------------------------------------------------
  // 2. 404 Route Not Found Handling
  // --------------------------------------------------------------------------
  describe('404 Handling', () => {
    it('should return 404 with structured JSON for nonexistent endpoints', async () => {
      const res = await request(app).get('/api/unmapped-endpoint-xyz');
      assert.equal(res.status, 404);
      assert.equal(res.body.success, false);
      assert.ok(res.body.message.includes('Route not found'));
    });
  });

  // --------------------------------------------------------------------------
  // 3. Request Validation
  // --------------------------------------------------------------------------
  describe('Authentication Validation', () => {
    it('POST /api/auth/register should reject empty payload with 400', async () => {
      const res = await request(app).post('/api/auth/register').send({});
      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
      assert.ok(Array.isArray(res.body.errors));
    });

    it('POST /api/auth/register should reject invalid email format', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Test Student',
        email: 'invalid-email-string',
        password: 'ValidPassword123!',
      });
      assert.equal(res.status, 400);
      const emailError = res.body.errors.find((e) => e.field === 'email');
      assert.ok(emailError);
    });

    it('POST /api/auth/register should reject password shorter than 6 characters', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Test Student',
        email: 'student@college.edu',
        password: '123',
      });
      assert.equal(res.status, 400);
      const pwdError = res.body.errors.find((e) => e.field === 'password');
      assert.ok(pwdError);
    });

    it('POST /api/auth/login should reject empty credentials with 400', async () => {
      const res = await request(app).post('/api/auth/login').send({});
      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
    });
  });

  // --------------------------------------------------------------------------
  // 4. Authentication Middleware & Token Security
  // --------------------------------------------------------------------------
  describe('Authentication & Token Security', () => {
    it('GET /api/auth/me should reject request without token with 401', async () => {
      const res = await request(app).get('/api/auth/me');
      assert.equal(res.status, 401);
      assert.equal(res.body.success, false);
      assert.ok(res.body.message.includes('No authorization token provided'));
    });

    it('GET /api/auth/me should reject malformed or fake token with 401', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid.jwt.token.string');
      assert.equal(res.status, 401);
      assert.equal(res.body.success, false);
    });

    it('GET /api/student/dashboard should reject unauthenticated request with 401', async () => {
      const res = await request(app).get('/api/student/dashboard');
      assert.equal(res.status, 401);
    });

    it('POST /api/bugs should reject unauthenticated request with 401', async () => {
      const res = await request(app).post('/api/bugs').send({});
      assert.equal(res.status, 401);
    });
  });

  // --------------------------------------------------------------------------
  // 5. Role-Based Authorization: Student vs Admin Privilege Separation
  // --------------------------------------------------------------------------
  describe('Role-Based Access Control (Admin vs Student)', () => {
    it('Admin endpoints should reject unauthenticated requests with 401', async () => {
      const endpoints = [
        '/api/admin/dashboard',
        '/api/admin/students',
        '/api/admin/bugs',
        '/api/admin/submissions',
        '/api/admin/registrations',
      ];
      for (const endpoint of endpoints) {
        const res = await request(app).get(endpoint);
        assert.equal(res.status, 401, `Failed on ${endpoint}`);
      }
    });

    it('JWT utility should generate and verify signed tokens correctly', () => {
      const payload = { id: '507f1f77bcf86cd799439011', email: 'test@student.edu', role: 'STUDENT' };
      const token = generateToken(payload);
      assert.ok(typeof token === 'string');

      const decoded = verifyToken(token);
      assert.equal(decoded.id, payload.id);
      assert.equal(decoded.email, payload.email);
      assert.equal(decoded.role, payload.role);
    });

    it('requireAdmin middleware should strictly reject STUDENT role with 403 Forbidden', async () => {
      const { requireAdmin } = await import('../src/middleware/role.middleware.js');
      const fakeReq = { user: { role: 'STUDENT', email: 'hacker@college.edu' } };
      let statusCode = null;
      let responseJson = null;
      const fakeRes = {
        status: (code) => {
          statusCode = code;
          return {
            json: (data) => {
              responseJson = data;
            },
          };
        },
      };
      const next = () => {
        assert.fail('next() should not be called for non-admin user');
      };

      requireAdmin(fakeReq, fakeRes, next);
      assert.equal(statusCode, 403);
      assert.equal(responseJson.success, false);
      assert.ok(responseJson.message.includes('Forbidden'));
    });

    it('requireAdmin middleware should call next() when user role is ADMIN', async () => {
      const { requireAdmin } = await import('../src/middleware/role.middleware.js');
      const fakeReq = { user: { role: 'ADMIN', email: 'admin@college.edu' } };
      let calledNext = false;
      const fakeRes = {};
      const next = () => {
        calledNext = true;
      };

      requireAdmin(fakeReq, fakeRes, next);
      assert.equal(calledNext, true);
    });
  });

  // --------------------------------------------------------------------------
  // 6. Public Leaderboard Route
  // --------------------------------------------------------------------------
  describe('Public / Participant Leaderboard', () => {
    it('GET /api/leaderboard should return 200 and leaderboard array', async () => {
      const res = await request(app).get('/api/leaderboard');
      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.ok(Array.isArray(res.body.data.leaderboard));
    });
  });

  // --------------------------------------------------------------------------
  // 7. CSV Export Utility
  // --------------------------------------------------------------------------
  describe('CSV Export Utility', () => {
    it('convertToCSV should format headers and escape commas and quotes properly', () => {
      const data = [
        { id: 'BUG-101', title: 'SQL Injection, with comma', score: 100 },
        { id: 'BUG-102', title: 'XSS with "quotes"', score: 60 },
      ];
      const fields = [
        { label: 'Report ID', value: 'id' },
        { label: 'Bug Title', value: 'title' },
        { label: 'Score', value: 'score' },
      ];

      const csv = convertToCSV(data, fields);
      assert.ok(csv.includes('"Report ID","Bug Title","Score"'));
      assert.ok(csv.includes('"BUG-101","SQL Injection, with comma","100"'));
      assert.ok(csv.includes('"BUG-102","XSS with ""quotes""","60"'));
    });
  });

  // --------------------------------------------------------------------------
  // 8. Student Account Activation & Verification Endpoints
  // --------------------------------------------------------------------------
  describe('Student Registration Activation & Verification', () => {
    it('POST /api/auth/activate should reject empty payload with 400', async () => {
      const res = await request(app).post('/api/auth/activate').send({});
      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
      assert.ok(Array.isArray(res.body.errors));
    });

    it('POST /api/auth/activate should reject malformed registrationId format', async () => {
      const res = await request(app).post('/api/auth/activate').send({
        registrationId: 'invalid-id-without-reg-prefix',
        email: 'rahul2410001@akgec.ac.in',
        studentNumber: '2410001',
        password: 'SecurePassword123!',
      });
      assert.equal(res.status, 400);
      const regIdErr = res.body.errors.find((e) => e.field === 'registrationId');
      assert.ok(regIdErr);
    });

    it('POST /api/auth/activate should reject passwords shorter than 6 characters', async () => {
      const res = await request(app).post('/api/auth/activate').send({
        registrationId: 'REG-847291-A4F2',
        email: 'rahul2410001@akgec.ac.in',
        studentNumber: '2410001',
        password: '123',
      });
      assert.equal(res.status, 400);
      const pwdErr = res.body.errors.find((e) => e.field === 'password');
      assert.ok(pwdErr);
    });

    it('POST /api/auth/activate should reject invalid email format', async () => {
      const res = await request(app).post('/api/auth/activate').send({
        registrationId: 'REG-847291-A4F2',
        email: 'not-a-valid-email',
        studentNumber: '2410001',
        password: 'SecurePassword123!',
      });
      assert.equal(res.status, 400);
      const emailErr = res.body.errors.find((e) => e.field === 'email');
      assert.ok(emailErr);
    });

    it('POST /api/auth/verify-registration should reject empty payload with 400', async () => {
      const res = await request(app).post('/api/auth/verify-registration').send({});
      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
      assert.ok(Array.isArray(res.body.errors));
    });
  });

  // --------------------------------------------------------------------------
  // 9. Registration Verification Logic
  // --------------------------------------------------------------------------
  describe('Registration Verification Logic', () => {
    it('verifyParticipantRegistration should fail safely when registrationId is missing or empty', async () => {
      const result = await verifyParticipantRegistration({
        registrationId: '',
        email: 'rahul2410001@akgec.ac.in',
        studentNumber: '2410001',
      });
      assert.equal(result.verified, false);
      assert.ok(result.message.includes('Registration ID is required'));
    });

    it('verifyParticipantRegistration should fail safely when email is missing or empty', async () => {
      const result = await verifyParticipantRegistration({
        registrationId: 'REG-123456-ABCD',
        email: '',
        studentNumber: '2410001',
      });
      assert.equal(result.verified, false);
      assert.ok(result.message.includes('College email is required'));
    });

    it('verifyParticipantRegistration should fail safely when studentNumber is missing', async () => {
      const result = await verifyParticipantRegistration({
        registrationId: 'REG-123456-ABCD',
        email: 'rahul2410001@akgec.ac.in',
        studentNumber: '',
      });
      assert.equal(result.verified, false);
      assert.ok(result.message.includes('Student number is required'));
    });
  });

  // --------------------------------------------------------------------------
  // 10. Round 2 Patch Submissions & Security
  // --------------------------------------------------------------------------
  describe('Round 2 Patch Submission Security', () => {
    it('GET /api/rounds/my-patches should reject unauthenticated request with 401', async () => {
      const res = await request(app).get('/api/rounds/my-patches');
      assert.equal(res.status, 401);
      assert.equal(res.body.success, false);
    });

    it('POST /api/rounds/patch should reject unauthenticated request with 401', async () => {
      const res = await request(app).post('/api/rounds/patch').send({});
      assert.equal(res.status, 401);
      assert.equal(res.body.success, false);
    });

    it('POST /api/rounds/patch should reject empty payload with 400', async () => {
      const token = generateToken({ id: '507f1f77bcf86cd799439011', email: 'student@akgec.ac.in', role: 'STUDENT' });
      const res = await request(app)
        .post('/api/rounds/patch')
        .set('Authorization', `Bearer ${token}`)
        .send({});
      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
      assert.ok(Array.isArray(res.body.errors));
    });
  });

  // --------------------------------------------------------------------------
  // 11. Admin Submissions Management & Registrations View
  // --------------------------------------------------------------------------
  describe('Admin Submissions Management & Registrations View', () => {
    it('GET /api/admin/submissions should reject unauthenticated requests with 401', async () => {
      const res = await request(app).get('/api/admin/submissions');
      assert.equal(res.status, 401);
    });

    it('PATCH /api/admin/submissions/:id/review should reject unauthenticated requests with 401', async () => {
      const res = await request(app).patch('/api/admin/submissions/507f1f77bcf86cd799439011/review').send({
        status: 'ACCEPTED',
        awardedPoints: 50,
      });
      assert.equal(res.status, 401);
    });

    it('GET /api/admin/registrations should reject unauthenticated requests with 401', async () => {
      const res = await request(app).get('/api/admin/registrations');
      assert.equal(res.status, 401);
    });

    it('GET /api/admin/registrations should reject STUDENT role with 403 Forbidden', async () => {
      const studentToken = generateToken({
        id: '507f1f77bcf86cd799439011',
        email: 'student@akgec.ac.in',
        role: 'STUDENT',
      });
      const res = await request(app)
        .get('/api/admin/registrations')
        .set('Authorization', `Bearer ${studentToken}`);
      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);
    });

    it('GET /api/admin/submissions should reject STUDENT role with 403 Forbidden', async () => {
      const studentToken = generateToken({
        id: '507f1f77bcf86cd799439011',
        email: 'student@akgec.ac.in',
        role: 'STUDENT',
      });
      const res = await request(app)
        .get('/api/admin/submissions')
        .set('Authorization', `Bearer ${studentToken}`);
      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);
    });
  });

  // --------------------------------------------------------------------------
  // 12. CSV Export for Fixes & Patches
  // --------------------------------------------------------------------------
  describe('CSV Export for Fixes & Patches', () => {
    it('convertToCSV should format fixes export with issueId and teamName columns', () => {
      const fixesData = [
        {
          submissionId: 'FIX-1001',
          issueId: 'BUG-AUTH-01',
          student: { name: 'Aarav Sharma', email: 'aarav@akgec.ac.in', teamName: 'CyberVanguard' },
          title: 'Patched session fixation vulnerability',
          status: 'ACCEPTED',
          awardedPoints: 80,
        },
      ];
      const fields = [
        { label: 'Fix ID', value: 'submissionId' },
        { label: 'Issue Ref', value: 'issueId' },
        { label: 'Student Name', value: (f) => f.student?.name || '' },
        { label: 'Team Name', value: (f) => f.student?.teamName || '' },
        { label: 'Status', value: 'status' },
        { label: 'Awarded Points', value: 'awardedPoints' },
      ];

      const csv = convertToCSV(fixesData, fields);
      assert.ok(csv.includes('"Fix ID","Issue Ref","Student Name","Team Name","Status","Awarded Points"'));
      assert.ok(csv.includes('"FIX-1001","BUG-AUTH-01","Aarav Sharma","CyberVanguard","ACCEPTED","80"'));
    });
  });
});
