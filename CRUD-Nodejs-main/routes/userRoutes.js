
const express = require('express');
const { body, query } = require('express-validator');

const router = express.Router();

const userController = require('../controllers/userController');
const { authenticateToken } = require('../middleware/authMiddleware');
const { requireRole, requirePermission, canAccessUserResource } = require('../middleware/rbacMiddleware');

// Validation rules
const createUserValidation = [
    body('name')
        .trim()
        .notEmpty()
        .withMessage('Name is required')
        .isLength({ max: 100 })
        .withMessage('Name cannot exceed 100 characters'),

    body('email')
        .trim()
        .isEmail()
        .withMessage('Valid email is required')
        .normalizeEmail(),

    body('password')
        .isString()
        .isLength({ min: 8 })
        .withMessage('Password must be at least 8 characters'),
];

const updateUserValidation = [
    body('name')
        .optional()
        .trim()
        .isLength({ max: 100 })
        .withMessage('Name cannot exceed 100 characters'),

    body('email')
        .optional()
        .trim()
        .isEmail()
        .withMessage('Valid email is required')
        .normalizeEmail(),
];

const paginationValidation = [
    query('page')
        .optional()
        .isInt({ min: 1 })
        .withMessage('Page must be a positive integer'),

    query('limit')
        .optional()
        .isInt({ min: 1, max: 100 })
        .withMessage('Limit must be between 1 and 100'),

    query('search')
        .optional()
        .trim()
        .isLength({ max: 100 })
        .withMessage('Search term cannot exceed 100 characters'),

    query('sortBy')
        .optional()
        .isIn(['id', 'name', 'email', 'created_at'])
        .withMessage('Invalid sort field'),

    query('order')
        .optional()
        .isIn(['asc', 'desc'])
        .withMessage('Order must be asc or desc'),
];

// Public health check is in app.js

// User routes (protected)
router.use(authenticateToken);

// GET all users with pagination, search, sorting
router.get(
    '/',
    paginationValidation,
    requirePermission('users:read'),
    userController.getAllUsers
);

// GET user by ID
router.get(
    '/:id',
    canAccessUserResource,
    userController.getUserById
);

// CREATE USER (admin only)
router.post(
    '/',
    createUserValidation,
    requireRole('Admin'),
    userController.createUser
);

// UPDATE USER
router.put(
    '/:id',
    canAccessUserResource,
    updateUserValidation,
    requirePermission('users:update:own'),
    userController.updateUser
);

// DELETE USER (admin only)
router.delete(
    '/:id',
    canAccessUserResource,
    requireRole('Admin'),
    userController.deleteUser
);

module.exports = router;