
require('dotenv').config();

const express = require('express');
const app = express();
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const cookieParser = require('cookie-parser');

const userRoutes = require('./routes/userRoutes');
const authRoutes = require('./routes/authRoutes');
const errorHandler = require('./middleware/errorHandler');
const { setupSwagger } = require('./swagger/swaggerConfig');

const pool = require('./config/db');
const { testConnection } = require('./config/db');

// Validate required environment variables
const requiredEnv = ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'];
for (const key of requiredEnv) {
    if (!process.env[key]) {
        console.error(`Missing required environment variable: ${key}`);
        process.exit(1);
    }
}

// Security middleware
app.use(helmet());
app.use(helmet.crossOriginResourcePolicy({ policy: 'cross-origin' }));

// CORS configuration
const allowedOrigins = (process.env.CORS_ORIGIN || '').split(',').map((o) => o.trim());
app.use(cors({
    origin: allowedOrigins.length > 0 ? allowedOrigins : true,
    credentials: true,
}));

// Rate limiting
const globalLimiter = rateLimit({
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 900000,
    max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
    message: {
        success: false,
        message: 'Too many requests, please try again later.',
    },
    standardHeaders: true,
    legacyHeaders: false,
});

const authLimiter = rateLimit({
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 900000,
    max: parseInt(process.env.AUTH_RATE_LIMIT_MAX_REQUESTS) || 10,
    message: {
        success: false,
        message: 'Too many authentication attempts, please try again later.',
    },
    standardHeaders: true,
    legacyHeaders: false,
});

app.use(cookieParser());
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());
app.use(express.json({ limit: '10kb' }));
app.use(express.static('public'));  // Serve frontend static files
app.use(globalLimiter);
app.use(globalLimiter);

// Health check endpoint
app.get('/health', async (req, res) => {
    let dbStatus = 'disconnected';
    try {
        const connection = await pool.getConnection();
        await connection.query('SELECT 1');
        connection.release();
        dbStatus = 'connected';
    } catch (error) {
        dbStatus = 'error';
    }

    res.status(dbStatus === 'connected' ? 200 : 503).json({
        success: dbStatus === 'connected',
        status: dbStatus === 'connected' ? 'ok' : 'degraded',
        timestamp: new Date().toISOString(),
        services: {
            database: dbStatus,
        },
    });
});

// Root endpoint
app.get('/', (req, res) => {
    res.json({
        success: true,
        message: 'User Management API is running!',
    });
});

// Auth routes (with stricter rate limiting)
app.use('/api/auth', authLimiter, authRoutes);

// User routes
app.use('/api/users', userRoutes);

// Swagger documentation
setupSwagger(app);

// 404 handler
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: 'Route not found',
    });
});

// Global error handler
app.use(errorHandler);

const PORT = process.env.PORT || 3000;

const server = app.listen(PORT, async () => {
    console.log(`Server running at http://localhost:${PORT}`);
    try {
        await testConnection();
    } catch (error) {
        console.error('Warning: Database connection failed at startup:', error.message);
    }
});

// Graceful DB connection - don't fail startup if DB is unavailable
(async () => {
    try {
        await testConnection();
        console.log('Database connected successfully.');
    } catch (error) {
        console.warn('Warning: Database connection failed at startup. API will run without database.');
        console.error(error.message);
    }
})();

process.on('SIGINT', () => {
    console.log('SIGINT received. Shutting down gracefully...');
    server.close(() => {
        console.log('HTTP server closed.');
        pool.end(() => {
            console.log('MySQL pool closed.');
            process.exit(0);
        });
    });
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});
