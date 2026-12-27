import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { User } from '../models/User.js';
import { Project } from '../models/Project.js';
import { ProjectMember } from '../models/ProjectMember.js';
import { Task } from '../models/Task.js';
import { CodeReview } from '../models/CodeReview.js';

const app = createApp();

describe('DevCollab REST API & Authorization Suite', () => {
  let adminToken: string;
  let devToken: string;
  let devUserId: string;
  let otherDevToken: string;
  let otherDevUserId: string;
  let testProjectId: string;
  let testTaskId: string;
  let testReviewId: string;

  beforeAll(async () => {
    await connectDatabase();

    // Clean test artifacts
    await User.deleteMany({ email: /@testcollab\.com$/ });
  });

  afterAll(async () => {
    // Cleanup test records
    if (testProjectId) {
      await Promise.all([
        Project.findByIdAndDelete(testProjectId),
        ProjectMember.deleteMany({ projectId: testProjectId }),
        Task.deleteMany({ projectId: testProjectId }),
        CodeReview.deleteMany({ projectId: testProjectId }),
      ]);
    }
    await User.deleteMany({ email: /@testcollab\.com$/ });
    await disconnectDatabase();
  });

  // 1. REGISTRATION & VALIDATION
  describe('User Registration', () => {
    it('should register a new user successfully with valid fields', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          name: 'Lead Developer',
          email: 'lead@testcollab.com',
          password: 'Password@123',
          confirmPassword: 'Password@123',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.accessToken).toBeDefined();
      expect(res.body.data.user.email).toBe('lead@testcollab.com');
      expect(res.body.data.user.passwordHash).toBeUndefined();

      devToken = res.body.data.accessToken;
      devUserId = res.body.data.user.id;
    });

    it('should reject registration with duplicate email address', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          name: 'Lead Duplicate',
          email: 'lead@testcollab.com',
          password: 'Password@123',
          confirmPassword: 'Password@123',
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
    });

    it('should reject registration when passwords do not match', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          name: 'Mismatch User',
          email: 'mismatch@testcollab.com',
          password: 'Password@123',
          confirmPassword: 'DifferentPassword@123',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should reject passwords that do not meet complexity requirements', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          name: 'Weak User',
          email: 'weak@testcollab.com',
          password: 'weakpassword',
          confirmPassword: 'weakpassword',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  // 2. LOGIN & AUTHENTICATION
  describe('User Login & Token Flow', () => {
    it('should log in with valid credentials and return access token', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'lead@testcollab.com',
          password: 'Password@123',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.accessToken).toBeDefined();
      expect(res.headers['set-cookie']).toBeDefined(); // HTTP-only cookie
    });

    it('should reject login with incorrect password', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'lead@testcollab.com',
          password: 'WrongPassword@999',
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('should reject login with non-existent email', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'nonexistent@testcollab.com',
          password: 'Password@123',
        });

      expect(res.status).toBe(401);
    });
  });

  // 3. AUTHENTICATION PROTECTION
  describe('Route Protection Middleware', () => {
    it('should deny access to protected routes without a token', async () => {
      const res = await request(app).get('/api/v1/auth/me');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('should deny access with a malformed token', async () => {
      const res = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', 'Bearer invalid_token_123');
      expect(res.status).toBe(401);
    });

    it('should grant access to protected route with valid token', async () => {
      const res = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${devToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data.user.email).toBe('lead@testcollab.com');
    });
  });

  // 4. PROJECT CREATION & RBAC
  describe('Project Management & Membership Roles', () => {
    it('should create project and automatically assign creator as OWNER', async () => {
      const res = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${devToken}`)
        .send({
          name: 'Automated Test Repository',
          description: 'Project created for test suite verification',
          visibility: 'PRIVATE',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.project.name).toBe('Automated Test Repository');

      testProjectId = res.body.data.project._id;

      // Verify membership
      const member = await ProjectMember.findOne({
        projectId: testProjectId,
        userId: devUserId,
      });
      expect(member).toBeDefined();
      expect(member?.role).toBe('OWNER');
    });

    it('should deny non-members from accessing private project details', async () => {
      // Register a second unrelated developer
      const otherRes = await request(app)
        .post('/api/v1/auth/register')
        .send({
          name: 'Other Developer',
          email: 'other@testcollab.com',
          password: 'Password@123',
          confirmPassword: 'Password@123',
        });
      otherDevToken = otherRes.body.data.accessToken;
      otherDevUserId = otherRes.body.data.user.id;

      const res = await request(app)
        .get(`/api/v1/projects/${testProjectId}`)
        .set('Authorization', `Bearer ${otherDevToken}`);

      expect(res.status).toBe(403);
    });
  });

  // 5. TASK CREATION & KANBAN PERSISTENCE
  describe('Task Management & Drag-Drop Persistence', () => {
    it('should allow project owner/developer to create a task', async () => {
      const res = await request(app)
        .post(`/api/v1/projects/${testProjectId}/tasks`)
        .set('Authorization', `Bearer ${devToken}`)
        .send({
          title: 'Implement unit testing with Vitest',
          description: 'Ensure comprehensive coverage of RBAC boundaries',
          priority: 'HIGH',
          status: 'TODO',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.task.title).toBe('Implement unit testing with Vitest');
      expect(res.body.data.task.status).toBe('TODO');

      testTaskId = res.body.data.task._id;
    });

    it('should persist task status change in database (Kanban move)', async () => {
      const res = await request(app)
        .patch(`/api/v1/tasks/${testTaskId}/status`)
        .set('Authorization', `Bearer ${devToken}`)
        .send({
          status: 'IN_PROGRESS',
          position: 1,
        });

      expect(res.status).toBe(200);
      expect(res.body.data.task.status).toBe('IN_PROGRESS');

      // Verify in MongoDB
      const dbTask = await Task.findById(testTaskId);
      expect(dbTask?.status).toBe('IN_PROGRESS');
    });
  });

  // 6. CODE REVIEWS
  describe('Code Review Module', () => {
    it('should create code review request with branch diff', async () => {
      const res = await request(app)
        .post(`/api/v1/projects/${testProjectId}/reviews`)
        .set('Authorization', `Bearer ${devToken}`)
        .send({
          title: 'feat: Vitest integration suite',
          description: 'Added backend unit & integration tests',
          sourceBranch: 'feat/test-suite',
          targetBranch: 'main',
          codeDiff: 'diff --git a/test.ts b/test.ts',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.review.status).toBe('PENDING');
      testReviewId = res.body.data.review._id;
    });

    it('should update review verdict to APPROVED', async () => {
      const res = await request(app)
        .patch(`/api/v1/reviews/${testReviewId}/status`)
        .set('Authorization', `Bearer ${devToken}`)
        .send({
          status: 'APPROVED',
          comment: 'All tests pass cleanly!',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.review.status).toBe('APPROVED');
    });
  });

  // 7. PLATFORM ROLE RESTRICTIONS
  describe('Platform Role Access Control', () => {
    it('should prevent regular users from accessing platform admin dashboard', async () => {
      const res = await request(app)
        .get('/api/v1/admin/dashboard')
        .set('Authorization', `Bearer ${devToken}`);

      expect(res.status).toBe(403);
    });

    it('should allow platform admin to access admin dashboard', async () => {
      // Login with seeded platform administrator
      const adminLoginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'admin@devcollab.io',
          password: 'Password@123',
        });

      adminToken = adminLoginRes.body.data.accessToken;

      const res = await request(app)
        .get('/api/v1/admin/dashboard')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.metrics).toBeDefined();
      expect(res.body.data.metrics.totalUsers).toBeGreaterThan(0);
    });
  });
});
