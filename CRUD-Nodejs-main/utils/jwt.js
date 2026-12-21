const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

function generateAccessToken(user) {
    const payload = {
        userId: user.id,
        email: user.email,
        role: user.role || 'User',
    };
    return jwt.sign(payload, process.env.JWT_ACCESS_SECRET, {
        expiresIn: process.env.ACCESS_TOKEN_EXPIRES_IN || '15m',
        issuer: 'usermanagementapi',
        audience: 'usermanagementapi-client',
    });
}

function generateRefreshToken(user) {
    const payload = {
        userId: user.id,
        type: 'refresh',
    };
    return jwt.sign(payload, process.env.JWT_REFRESH_SECRET, {
        expiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || '7d',
        issuer: 'usermanagementapi',
        audience: 'usermanagementapi-client',
    });
}

function verifyAccessToken(token) {
    return jwt.verify(token, process.env.JWT_ACCESS_SECRET, {
        issuer: 'usermanagementapi',
        audience: 'usermanagementapi-client',
    });
}

function verifyRefreshToken(token) {
    return jwt.verify(token, process.env.JWT_REFRESH_SECRET, {
        issuer: 'usermanagementapi',
        audience: 'usermanagementapi-client',
    });
}

async function hashPassword(password) {
    const saltRounds = 12;
    return bcrypt.hash(password, saltRounds);
}

async function comparePassword(plainPassword, hashedPassword) {
    return bcrypt.compare(plainPassword, hashedPassword);
}

module.exports = {
    generateAccessToken,
    generateRefreshToken,
    verifyAccessToken,
    verifyRefreshToken,
    hashPassword,
    comparePassword,
};