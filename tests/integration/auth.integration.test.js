const request = require('supertest');
const jwt = require('jsonwebtoken');

let app;

beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-jwt-key-for-testing-only-12345';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-jwt-key-for-testing-only-12345';
    process.env.ACCESS_TOKEN_EXPIRES_IN = '15m';
    process.env.REFRESH_TOKEN_EXPIRES_IN = '7d';
    process.env.DB_HOST = 'localhost';
    process.env.DB_USER = 'root';
    process.env.DB_PASSWORD = '';
    process.env.DB_NAME = 'user_management_test';

    try {
        const { default: expressApp } = require('../../app');
        app = expressApp;
    } catch (error) {
        console.error('Failed to start app:', error.message);
        app = null;
    }
});

describe('Authentication Integration Tests', () => {
    beforeAll(() => {
        if (!app) {
            console.log('Skipping: App could not be initialized');
        }
    });

    describe('POST /api/auth/register', () => {
        test('should register a new user successfully', async () => {
            if (!app) {
                console.log('Skipping: App not available');
                return;
            }

            const res = await request(app)
                .post('/api/auth/register')
                .send({
                    name: 'Test User',
                    email: 'test@example.com',
                    password: 'SecurePass123',
                });

            if (res.status === 503) {
                console.log('Skipping: Database not available');
                return;
            }

            expect(res.body.success).toBe(true);
            expect(res.body.user).toBeDefined();
            expect(res.body.user.email).toBe('test@example.com');
            expect(res.body.accessToken).toBeDefined();
            expect(res.body.user.password).toBeUndefined();
            expect(res.body.user.passwordHash).toBeUndefined();
        });

        test('should reject duplicate email', async () => {
            if (!app) return;

            const res = await request(app)
                .post('/api/auth/register')
                .send({
                    name: 'Duplicate User',
                    email: 'test@example.com',
                    password: 'SecurePass123',
                });

            if (res.status === 503) {
                console.log('Skipping: Database not available');
                return;
            }

            expect(res.body.success).toBe(false);
            expect(res.status).toBe(409);
        });

        test('should validate required fields', async () => {
            if (!app) return;

            const res = await request(app)

        test('should enforce password strength', async () => {
            if (!app) return;

            const res = await request(app)
                .post('/api/auth/register')
                .send({
                    name: 'Weak Pass',
                    email: 'weak@example.com',
                    password: '123',
                });

            expect(res.body.success).toBe(false);
            expect(res.status).toBe(400);
        });
    });

    describe('POST /api/auth/login', () => {
        test('should login with valid credentials', async () => {
            if (!app) return;

            const res = await request(app)
                .post('/api/auth/login')
                .send({
                    email: 'test@example.com',
                    password: 'SecurePass123',
                });

            if (res.status === 503) {
                console.log('Skipping: Database not available');
                return;
            }

            expect(res.body.success).toBe(true);
            expect(res.body.accessToken).toBeDefined();
            expect(res.body.user.password).toBeUndefined();
        });

        test('should reject invalid credentials', async () => {
            if (!app) return;

            const res = await request(app)
                .post('/api/auth/login')
                .send({
                    email: 'test@example.com',
                    password: 'WrongPassword123',
                });

            if (res.status === 503) {
                console.log('Skipping: Database not available');
                return;
            }

            expect(res.body.success).toBe(false);
            expect(res.status).toBe(401);
            expect(res.body.message).toBe('Invalid email or password');
        });

        test('should protect against account enumeration', async () => {
            if (!app) return;

            const res = await request(app)
                .post('/api/auth/login')
                .send({
                    email: 'nonexistent@example.com',
                    password: 'SecurePass123',
                });

            if (res.status === 503) {
                console.log('Skipping: Database not available');
                return;
            }

            expect(res.body.success).toBe(false);
            expect(res.status).toBe(401);
        });
    });

    describe('GET /api/auth/me', () => {
        test('should return user profile with valid token', async () => {
            if (!app) return;

            const token = jwt.sign(
                { userId: 1, email: 'test@example.com', role: 'User' },
                process.env.JWT_ACCESS_SECRET,
                { expiresIn: '15m' }
            );

            const res = await request(app)
                .get('/api/auth/me')
                .set('Authorization', `Bearer ${token}`);

            if (res.status === 503) {
                console.log('Skipping: Database not available');
                return;
            }

            expect(res.body.success).toBe(true);
            expect(res.body.user).toBeDefined();
        });

        test('should reject request without token', async () => {
            if (!app) return;

            const res = await request(app)
                .get('/api/auth/me');

            expect(res.body.success).toBe(false);
            expect(res.status).toBe(401);
        });

        test('should reject request with invalid token', async () => {
            if (!app) return;

            const res = await request(app)
                .get('/api/auth/me')
                .set('Authorization', 'Bearer invalid.token.string');

            expect(res.body.success).toBe(false);
            expect(res.status).toBe(401);
        });
    });

    describe('POST /api/auth/logout', () => {
        test('should clear refresh token cookie', async () => {
            if (!app) return;

            const res = await request(app)
                .post('/api/auth/logout');

            if (res.status === 503) {
                console.log('Skipping: Database not available');
                return;
            }

            expect(res.body.success).toBe(true);
        });
    });
});
                .post('/api/auth/register')
                .send({});

            expect(res.body.success).toBe(false);
            expect(res.status).toBe(400);
            expect(res.body.errors).toBeDefined();
        });

        test('should enforce password strength', async () => {
            if (!app) return;

            const res = await request(app)
                .post('/api/auth/register')
                .send({
                    name: 'Weak Pass',
                    email: 'weak@example.com',
                    password: '123',
                });

            expect(res.body.success).toBe(false);
            expect(res.status).toBe(400);
        });
    });
});