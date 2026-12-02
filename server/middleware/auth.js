// Authentication and Authorization Middleware
const { verifyToken } = require('../auth/jwt');

/**
 * Middleware to authenticate JWT token
 * Verifies the token and attaches user information to req.user
 */
const authenticateToken = (req, res, next) => {
    // Get token from Authorization header
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
        console.log('[Auth] No token provided');
        return res.status(401).json({ 
            success: false,
            error: 'Access token required' 
        });
    }

    try {
        // Verify token
        const decoded = verifyToken(token);
        req.user = decoded; // Attach user info to request
        
        console.log(`[Auth] Token verified for user: ${decoded.email} (${decoded.role})`);
        next();
    } catch (error) {
        console.log(`[Auth] Token verification failed: ${error.message}`);
        // 401: the credentials are missing/invalid/expired (403 is reserved for insufficient permissions)
        return res.status(401).json({ 
            success: false,
            error: error.message 
        });
    }
};

/**
 * Middleware to require specific role(s)
 * @param {String|Array} allowedRoles - Single role or array of allowed roles
 */
const requireRole = (allowedRoles) => {
    // Convert single role to array for consistency
    const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
    
    return (req, res, next) => {
        if (!req.user) {
            console.log('[Auth] No user information in request');
            return res.status(401).json({ 
                success: false,
                error: 'Authentication required' 
            });
        }

        const userRole = req.user.role;
        
        if (!roles.includes(userRole)) {
            console.log(`[Auth] Insufficient permissions. User role: ${userRole}, Required: ${roles.join(' or ')}`);
            return res.status(403).json({ 
                success: false,
                error: 'Insufficient permissions',
                details: `Required role: ${roles.join(' or ')}`
            });
        }

        console.log(`[Auth] Role check passed for ${userRole}`);
        next();
    };
};

/**
 * Middleware to require teacher role or higher
 */
const requireTeacher = requireRole(['teacher', 'admin']);

/**
 * Middleware to require admin role
 */
const requireAdmin = requireRole('admin');

/**
 * Optional authentication middleware
 * Verifies token if provided, but allows request to proceed even without token
 */
const optionalAuth = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        console.log('[Auth] No token provided (optional auth)');
        req.user = null;
        return next();
    }

    try {
        const decoded = verifyToken(token);
        req.user = decoded;
        console.log(`[Auth] Optional auth: Token verified for ${decoded.email}`);
    } catch (error) {
        console.log(`[Auth] Invalid token in optional auth: ${error.message}`);
        req.user = null;
    }
    
    next();
};

/**
 * Middleware to require password change for first login users
 * Must be used AFTER authenticateToken middleware
 * Allows access only to password change endpoint
 * 
 * CSV Test 1.c.ii: Users are not allowed to use any functionality 
 * that requires authentication without changing the initial password.
 */
const requirePasswordChange = async (req, res, next) => {
    try {
        // Skip check if no user (shouldn't happen after authenticateToken)
        if (!req.user) {
            return next();
        }
        
        // Read latest user data from database to get current firstLogin status
        // (JWT token payload doesn't update automatically)
        const dataManager = require('../utils/dataManager');
        const users = await dataManager.readData('users');
        const user = users.find(u => u.id === req.user.id);
        
        if (!user) {
            console.log(`[Auth] User not found in database: ${req.user.id}`);
            return res.status(404).json({
                success: false,
                error: 'User not found'
            });
        }
        
        // Skip check if user is not on first login
        if (!user.firstLogin) {
            return next();
        }
        
        // Allow access to password change endpoint
        if (req.path === '/profile/password' && req.method === 'PUT') {
            console.log(`[Auth] First login user accessing password change endpoint: ${user.email}`);
            return next();
        }
        
        // Block all other endpoints for first login users
        console.log(`[Auth] ⛔ Blocked first login user from ${req.method} ${req.path}: ${user.email}`);
        return res.status(403).json({
            success: false,
            error: 'Password change required',
            message: 'You must change your password before accessing other features',
            requirePasswordChange: true,
            firstLogin: true
        });
        
    } catch (error) {
        console.error(`[Auth] Error in requirePasswordChange middleware: ${error.message}`);
        return res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
};

module.exports = {
    authenticateToken,
    requireRole,
    requireTeacher,
    requireAdmin,
    optionalAuth,
    requirePasswordChange  // Export new middleware
};
