import test, { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../src/app.js';
import { generateToken, verifyToken } from '../src/utils/jwt.js';
import { convertToCSV } from '../src/utils/csvExporter.js';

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
      // When DB is disconnected, returns 503; when connected, returns 200
      assert.ok([200, 503].includes(res.status));
      assert.ok(['HEALTHY', 'UNAVAILABLE'].includes(res.body.status));
      assert.ok(res.body.database);
      assert.equal(typeof res.body.database.connected, 'boolean');
      // Ensure no credentials or connection string leaked in response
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
  // 4. Authentication Middleware & Token Verification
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
      const endpoints = ['/api/admin/dashboard', '/api/admin/students', '/api/admin/bugs'];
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
});
