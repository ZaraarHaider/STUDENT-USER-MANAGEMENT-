const {
    generateAccessToken,
    generateRefreshToken,
    verifyAccessToken,
    verifyRefreshToken,
    hashPassword,
    comparePassword,
} = require('../../utils/jwt');

process.env.JWT_ACCESS_SECRET = 'test-access-secret-jwt-key-for-testing-only-12345';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-jwt-key-for-testing-only-12345';
process.env.ACCESS_TOKEN_EXPIRES_IN = '15m';
process.env.REFRESH_TOKEN_EXPIRES_IN = '7d';

describe('JWT Utilities', () => {
    const testUser = {
        id: 1,
        email: 'test@example.com',
        role: 'User',
    };

    describe('generateAccessToken', () => {
        test('should generate a valid access token', () => {
            const token = generateAccessToken(testUser);
            expect(typeof token).toBe('string');
            expect(token.length).toBeGreaterThan(0);
        });

        test('should contain user data in payload', () => {
            const token = generateAccessToken(testUser);
            const decoded = verifyAccessToken(token);
            expect(decoded.userId).toBe(testUser.id);
            expect(decoded.email).toBe(testUser.email);
            expect(decoded.role).toBe(testUser.role);
        });
    });

    describe('generateRefreshToken', () => {
        test('should generate a valid refresh token', () => {
            const token = generateRefreshToken(testUser);
            expect(typeof token).toBe('string');
            expect(token.length).toBeGreaterThan(0);
        });

        test('should contain userId and type in payload', () => {
            const token = generateRefreshToken(testUser);
            const decoded = verifyRefreshToken(token);
            expect(decoded.userId).toBe(testUser.id);
            expect(decoded.type).toBe('refresh');
        });
    });

    describe('verifyAccessToken', () => {
        test('should verify a valid token', () => {
            const token = generateAccessToken(testUser);
            const decoded = verifyAccessToken(token);
            expect(decoded).toBeDefined();
        });

        test('should reject an invalid token', () => {
            expect(() => verifyAccessToken('invalid.token.string')).toThrow();
        });

        test('should reject an expired token', () => {
            const jwt = require('jsonwebtoken');
            const expiredToken = jwt.sign(
                { userId: testUser.id },
                process.env.JWT_ACCESS_SECRET,
                { expiresIn: '-1s' }
            );
            expect(() => verifyAccessToken(expiredToken)).toThrow();
        });
    });

    describe('verifyRefreshToken', () => {
        test('should verify a valid refresh token', () => {
            const token = generateRefreshToken(testUser);
            const decoded = verifyRefreshToken(token);
            expect(decoded).toBeDefined();
        });

        test('should reject an invalid refresh token', () => {
            expect(() => verifyRefreshToken('invalid.token.string')).toThrow();
        });
    });

    describe('hashPassword', () => {
        test('should hash a password', async () => {
            const hashed = await hashPassword('SecurePass123');
            expect(typeof hashed).toBe('string');
            expect(hashed).not.toBe('SecurePass123');
            expect(hashed.length).toBeGreaterThan(0);
        });

        test('should produce different hashes for same password', async () => {
            const hash1 = await hashPassword('SecurePass123');
            const hash2 = await hashPassword('SecurePass123');
            expect(hash1).not.toBe(hash2);
        });
    });

    describe('comparePassword', () => {
        test('should return true for matching password', async () => {
            const hashed = await hashPassword('SecurePass123');
            const isMatch = await comparePassword('SecurePass123', hashed);
            expect(isMatch).toBe(true);
        });

        test('should return false for non-matching password', async () => {
            const hashed = await hashPassword('SecurePass123');
            const isMatch = await comparePassword('WrongPass123', hashed);
            expect(isMatch).toBe(false);
        });
    });
});