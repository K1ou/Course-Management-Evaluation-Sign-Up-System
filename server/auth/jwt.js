// JWT utility functions for authentication
const jwt = require('jsonwebtoken');

// JWT Secret (In production, use environment variable)
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-this-in-production';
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
