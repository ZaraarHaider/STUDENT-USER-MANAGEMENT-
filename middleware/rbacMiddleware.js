const pool = require('../config/db');

const ALLOWED_ROLES = ['Admin', 'User'];
const ALLOWED_PERMISSIONS = [
    'users:read', 'users:create', 'users:update', 'users:delete',
    'users:read:own', 'users:update:own', 'users:password:change:own', 'roles:manage',
];

function requireRole(...allowedRoles) {
    return async (req, res, next) => {
        try {
            if (!req.user || !req.user.userId) {
                return res.status(401).json({
                    success: false,
                    message: 'Authentication required',
                });
            }

            const userRole = req.user.role;

            if (!allowedRoles.includes(userRole)) {
                return res.status(403).json({
                    success: false,
                    message: 'Insufficient role permissions',
                    requiredRoles: allowedRoles,
                });
            }

            next();
        } catch (error) {
            next(error);
        }
    };
}

function requirePermission(...requiredPermissions) {
    return async (req, res, next) => {
        try {
            if (!req.user || !req.user.userId) {
                return res.status(401).json({
                    success: false,
                    message: 'Authentication required',
                });
            }

            const [rows] = await pool.execute(
                `SELECT p.name AS permission_name
                 FROM users u
                 JOIN roles r ON u.role_id = r.id
                 JOIN role_permissions rp ON r.id = rp.role_id
                 JOIN permissions p ON rp.permission_id = p.id
                 WHERE u.id = ?`,
                [req.user.userId]
            );

            const userPermissions = rows.map((row) => row.permission_name);

            const hasPermission = requiredPermissions.some((perm) =>
                userPermissions.includes(perm)
            );

            if (!hasPermission) {
                return res.status(403).json({
                    success: false,
                    message: 'Insufficient permissions',
                    requiredPermissions,
                });
            }

            next();
        } catch (error) {
            next(error);
        }
    };
}

function canAccessUserResource(req, res, next) {
    return async (req, res, next) => {
        try {
            if (!req.user || !req.user.userId) {
                return res.status(401).json({
                    success: false,
                    message: 'Authentication required',
                });
            }

            const targetUserId = parseInt(req.params.id, 10);
            const requestingUserId = req.user.userId;
            const requestingUserRole = req.user.role;

            // Admins can access any user
            if (requestingUserRole === 'Admin') {
                return next();
            }

            // Users can only access their own resource
            if (targetUserId === requestingUserId) {
                return next();
            }

            return res.status(403).json({
                success: false,
                message: 'Access denied: you can only access your own resources',
            });
        } catch (error) {
            next(error);
        }
    };
}

module.exports = {
    requireRole,
    requirePermission,
    canAccessUserResource,
    ALLOWED_ROLES,
    ALLOWED_PERMISSIONS,
};