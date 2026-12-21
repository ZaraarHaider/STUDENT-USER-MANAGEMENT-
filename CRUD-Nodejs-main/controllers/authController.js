const pool = require('../config/db');
const { generateAccessToken, generateRefreshToken, verifyRefreshToken, hashPassword, comparePassword } = require('../utils/jwt');

function setRefreshTokenCookie(res, token) {
    res.cookie('refreshToken', token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 7 * 24 * 60 * 60 * 1000,
        path: '/api/auth/refresh',
    });
}

function clearRefreshTokenCookie(res) {
    res.clearCookie('refreshToken', {
        path: '/api/auth/refresh',
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
    });
}

async function getUserById(userId) {
    const [rows] = await pool.execute(
        `SELECT u.id, u.name, u.email, u.role_id, u.is_active, u.created_at, u.updated_at,
                r.name AS role_name
         FROM users u
         LEFT JOIN roles r ON u.role_id = r.id
         WHERE u.id = ?`,
        [userId]
    );
    return rows[0];
}

async function getUserPermissions(userId) {
    const [rows] = await pool.execute(
        `SELECT p.name AS permission_name
         FROM users u
         JOIN roles r ON u.role_id = r.id
         JOIN role_permissions rp ON r.id = rp.role_id
         JOIN permissions p ON rp.permission_id = p.id
         WHERE u.id = ?`,
        [userId]
    );
    return rows.map((row) => row.permission_name);
}

exports.register = async (req, res, next) => {
    try {
        const { name, email, password } = req.body;

        const [existing] = await pool.execute('SELECT id FROM users WHERE email = ?', [email]);
        if (existing.length > 0) {
            return res.status(409).json({
                success: false,
                message: 'Email already exists!',
            });
        }

        const hashedPassword = await hashPassword(password);

        const [roleRows] = await pool.execute('SELECT id FROM roles WHERE name = ?', ['User']);
        const roleId = roleRows.length > 0 ? roleRows[0].id : null;

        const [result] = await pool.execute(
            `INSERT INTO users (name, email, password, role_id)
             VALUES (?, ?, ?, ?)`,
            [name, email, hashedPassword, roleId]
        );

        const user = await getUserById(result.insertId);
        const accessToken = generateAccessToken(user);
        const refreshToken = generateRefreshToken(user);

        const tokenHash = await hashPassword(refreshToken);
        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
        await pool.execute(
            `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
             VALUES (?, ?, ?)`,
            [result.insertId, tokenHash, expiresAt]
        );

        setRefreshTokenCookie(res, refreshToken);

        res.status(201).json({
            success: true,
            message: 'User registered successfully!',
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role_name || 'User',
            },
            accessToken,
        });
    } catch (error) {
        next(error);
    }
};

exports.login = async (req, res, next) => {
    try {
        const { email, password } = req.body;

        const [users] = await pool.execute(
            `SELECT u.id, u.name, u.email, u.password, u.role_id, u.is_active,
                    r.name AS role_name
             FROM users u
             LEFT JOIN roles r ON u.role_id = r.id
             WHERE u.email = ?`,
            [email]
        );

        if (users.length === 0 || !users[0].is_active) {
            return res.status(401).json({
                success: false,
                message: 'Invalid email or password',
            });
        }

        const user = users[0];
        const isValid = await comparePassword(password, user.password);
        if (!isValid) {
            return res.status(401).json({
                success: false,
                message: 'Invalid email or password',
            });
        }

        const accessToken = generateAccessToken(user);
        const refreshToken = generateRefreshToken(user);

        const tokenHash = await hashPassword(refreshToken);
        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
        await pool.execute(
            `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
             VALUES (?, ?, ?)`,
            [user.id, tokenHash, expiresAt]
        );

        setRefreshTokenCookie(res, refreshToken);

        const { password: _, ...userWithoutPassword } = user;

        res.status(200).json({
            success: true,
            message: 'Login successful!',
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role_name || 'User',
            },
            accessToken,
        });
    } catch (error) {
        next(error);
    }
};

exports.refresh = async (req, res, next) => {
    try {
        const refreshToken = req.cookies.refreshToken;

        if (!refreshToken) {
            return res.status(401).json({
                success: false,
                message: 'Refresh token required',
            });
        }

        let decoded;
        try {
            decoded = verifyRefreshToken(refreshToken);
        } catch (error) {
            return res.status(401).json({
                success: false,
                message: 'Invalid or expired refresh token',
            });
        }

        const [tokens] = await pool.execute(
            `SELECT * FROM refresh_tokens
             WHERE user_id = ? AND revoked_at IS NULL AND expires_at > NOW()
             ORDER BY created_at DESC LIMIT 1`,
            [decoded.userId]
        );

        if (tokens.length === 0) {
            return res.status(401).json({
                success: false,
                message: 'Refresh token not found or revoked',
            });
        }

        const storedToken = tokens[0];

        if (storedToken.replaced_by_token_hash) {
            await pool.execute(
                `UPDATE refresh_tokens SET revoked_at = NOW()
                 WHERE user_id = ? AND revoked_at IS NULL`,
                [decoded.userId]
            );
            return res.status(401).json({
                success: false,
                message: 'Token reuse detected. All sessions revoked.',
            });
        }

        const isValid = await comparePassword(refreshToken, storedToken.token_hash);
        if (!isValid) {
            return res.status(401).json({
                success: false,
                message: 'Invalid refresh token',
            });
        }

        const user = await getUserById(decoded.userId);
        if (!user || !user.is_active) {
            return res.status(401).json({
                success: false,
                message: 'User not found or inactive',
            });
        }

        const newAccessToken = generateAccessToken(user);
        const newRefreshToken = generateRefreshToken(user);

        const newTokenHash = await hashPassword(newRefreshToken);
        const newExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
        await pool.execute(
            `UPDATE refresh_tokens
             SET revoked_at = NOW(), replaced_by_token_hash = ?
             WHERE id = ?`,
            [newTokenHash, storedToken.id]
        );

        await pool.execute(
            `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
             VALUES (?, ?, ?)`,
            [user.id, newTokenHash, newExpiresAt]
        );

        setRefreshTokenCookie(res, newRefreshToken);

        res.status(200).json({
            success: true,
            message: 'Token refreshed successfully',
            accessToken: newAccessToken,
        });
    } catch (error) {
        next(error);
    }
};

exports.logout = async (req, res, next) => {
    try {
        const refreshToken = req.cookies.refreshToken;

        if (refreshToken) {
            try {
                const decoded = verifyRefreshToken(refreshToken);
                await pool.execute(
                    `UPDATE refresh_tokens
                     SET revoked_at = NOW()
                     WHERE user_id = ? AND revoked_at IS NULL`,
                    [decoded.userId]
                );
            } catch (error) {
                // Token invalid - just clear cookie
            }
        }

        clearRefreshTokenCookie(res);

        res.status(200).json({
            success: true,
            message: 'Logged out successfully',
        });
    } catch (error) {
        next(error);
    }
};

exports.logoutAll = async (req, res, next) => {
    try {
        const refreshToken = req.cookies.refreshToken;

        if (refreshToken) {
            try {
                const decoded = verifyRefreshToken(refreshToken);
                await pool.execute(
                    `UPDATE refresh_tokens
                     SET revoked_at = NOW()
                     WHERE user_id = ? AND revoked_at IS NULL`,
                    [decoded.userId]
                );
            } catch (error) {
                // Token invalid
            }
        }

        clearRefreshTokenCookie(res);

        res.status(200).json({
            success: true,
            message: 'Logged out from all devices',
        });
    } catch (error) {
        next(error);
    }
};

exports.me = async (req, res, next) => {
    try {
        const user = await getUserById(req.user.userId);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found',
            });
        }

        const permissions = await getUserPermissions(user.id);

        res.status(200).json({
            success: true,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role_name || 'User',
                permissions,
                isActive: user.is_active,
            },
        });
    } catch (error) {
        next(error);
    }
};

exports.changePassword = async (req, res, next) => {
    try {
        const { currentPassword, newPassword } = req.body;
        const userId = req.user.userId;

        const [users] = await pool.execute(
            `SELECT id, password FROM users WHERE id = ?`,
            [userId]
        );

        if (users.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'User not found',
            });
        }

        const user = users[0];
        const isValid = await comparePassword(currentPassword, user.password);
        if (!isValid) {
            return res.status(401).json({
                success: false,
                message: 'Current password is incorrect',
            });
        }

        const hashedNewPassword = await hashPassword(newPassword);
        await pool.execute(
            `UPDATE users SET password = ? WHERE id = ?`,
            [hashedNewPassword, userId]
        );

        await pool.execute(
            `UPDATE refresh_tokens SET revoked_at = NOW()
             WHERE user_id = ? AND revoked_at IS NULL`,
            [userId]
        );

        clearRefreshTokenCookie(res);

        res.status(200).json({
            success: true,
            message: 'Password changed successfully. Please log in again.',
        });
    } catch (error) {
        next(error);
    }
};