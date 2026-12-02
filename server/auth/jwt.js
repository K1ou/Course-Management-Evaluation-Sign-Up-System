// JWT utility functions for authentication
const jwt = require('jsonwebtoken');

// JWT secret: must be provided via the JWT_SECRET environment variable.
// A fixed fallback is allowed only outside production, for local development.
const DEV_FALLBACK_SECRET = 'dev-only-insecure-secret-do-not-use-in-production';
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

if (!process.env.JWT_SECRET) {
    if (IS_PRODUCTION) {
        throw new Error('JWT_SECRET environment variable must be set when NODE_ENV=production');
    }
    console.warn('[WARN] JWT_SECRET is not set; using an insecure development secret. Set JWT_SECRET before deploying.');
}

const JWT_SECRET = process.env.JWT_SECRET || DEV_FALLBACK_SECRET;
const JWT_EXPIRES_IN = '24h'; // Token expiration time

/**
 * Generate JWT token for a user
 * @param {Object} payload - User data to encode in token
 * @returns {String} JWT token
 */
const generateToken = (payload) => {
    try {
        const token = jwt.sign(payload, JWT_SECRET, {
            expiresIn: JWT_EXPIRES_IN
        });
        return token;
    } catch (error) {
        console.error('Error generating token:', error);
        throw new Error('Token generation failed');
    }
};

/**
 * Verify and decode JWT token
 * @param {String} token - JWT token to verify
 * @returns {Object} Decoded token payload
 */
const verifyToken = (token) => {
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        return decoded;
    } catch (error) {
        if (error.name === 'TokenExpiredError') {
            throw new Error('Token has expired');
        } else if (error.name === 'JsonWebTokenError') {
            throw new Error('Invalid token');
        } else {
            throw new Error('Token verification failed');
        }
    }
};

/**
 * Generate a test token for development/testing
 * @param {Object} userData - User data for the test token
 * @returns {String} Test JWT token
 */
const generateTestToken = (userData = {}) => {
    const defaultUser = {
        userId: 'test-user-id',
        username: 'testuser',
        role: 'student',
        email: 'test@example.com',
        ...userData
    };
    
    return generateToken(defaultUser);
};

module.exports = {
    generateToken,
    verifyToken,
    generateTestToken,
    JWT_SECRET
};
