
const pool = require('../config/db');
const bcrypt = require('bcryptjs');

// Validation error handler middleware
function handleValidationErrors(req, res, next) {
    const { validationResult } = require('express-validator');
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
        return res.status(400).json({
            success: false,
            errors: errors.array(),
        });
    }

    next();
}

// CREATE USER
exports.createUser = async (req, res, next) => {
    try {
        const { name, email, password } = req.body;

        const hashedPassword = await bcrypt.hash(password, 12);

        const [result] = await pool.execute(
            `INSERT INTO users (name, email, password)
             VALUES (?, ?, ?)`,
            [name, email, hashedPassword]
        );

        res.status(201).json({
            success: true,
            message: 'User created successfully!',
            user: {
                id: result.insertId,
                name,
                email,
            },
        });

    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                success: false,
                message: 'Email already exists!',
            });
        }

        next(error);
    }
};

// GET ALL USERS with pagination, search, sorting
exports.getAllUsers = async (req, res, next) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const search = req.query.search || '';
        const sortBy = req.query.sortBy || 'created_at';
        const order = req.query.order === 'asc' ? 'ASC' : 'DESC';

        const offset = (page - 1) * limit;

        let countQuery = 'SELECT COUNT(*) AS total FROM users';
        let dataQuery = `
            SELECT id, name, email, created_at
            FROM users
        `;
        const queryParams = [];

        if (search) {
            const searchCondition = ' WHERE name LIKE ? OR email LIKE ?';
            countQuery += searchCondition;
            dataQuery += searchCondition;
            const searchTerm = `%${search}%`;
            queryParams.push(searchTerm, searchTerm);
        }

        const [countResult] = await pool.execute(countQuery, queryParams);
        const totalUsers = countResult[0].total;

        dataQuery += ` ORDER BY ${sortBy} ${order} LIMIT ? OFFSET ?`;
        queryParams.push(limit, offset);

        const [users] = await pool.execute(dataQuery, queryParams);

        const totalPages = Math.ceil(totalUsers / limit);

        res.status(200).json({
            success: true,
            users,
            currentPage: page,
            totalPages,
            totalUsers,
            limit,
        });
    } catch (error) {
        next(error);
    }
};

// GET USER BY ID
exports.getUserById = async (req, res, next) => {
    try {
        const [users] = await pool.execute(
            'SELECT id, name, email, created_at FROM users WHERE id = ?',
            [req.params.id]
        );

        if (users.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'User not found',
            });
        }

        res.status(200).json({
            success: true,
            user: users[0],
        });
    } catch (error) {
        next(error);
    }
};

// UPDATE USER
exports.updateUser = async (req, res, next) => {
    try {
        const { name, email } = req.body;

        const [result] = await pool.execute(
            'UPDATE users SET name = ?, email = ? WHERE id = ?',
            [name, email, req.params.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'User not found',
            });
        }

        res.status(200).json({
            success: true,
            message: 'User updated successfully!',
        });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                success: false,
                message: 'Email already exists!',
            });
        }
        next(error);
    }
};

// DELETE USER
exports.deleteUser = async (req, res, next) => {
    try {
        const [result] = await pool.execute(
            'DELETE FROM users WHERE id = ?',
            [req.params.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'User not found',
            });
        }

        res.status(200).json({
            success: true,
            message: 'User deleted successfully!',
        });
    } catch (error) {
        next(error);
    }
};