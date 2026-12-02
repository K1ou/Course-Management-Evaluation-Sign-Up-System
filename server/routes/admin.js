// Admin API Routes (Admin privileges required)
const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const dataManager = require('../utils/dataManager');
const { validateRoleChange, validatePasswordReset } = require('../utils/validation');

// Salt rounds for password hashing (same as user registration)
const SALT_ROUNDS = 10;

// Apply authentication and admin authorization to ALL routes in this router
router.use(authenticateToken);
router.use(requireAdmin);

// ============================================================================
// User Management Routes
// ============================================================================

// GET /api/admin/users - List all users
router.get('/users', async (req, res) => {
    console.log(' [ADMIN] GET /api/admin/users');
    console.log('  Admin:', req.user);
    console.log('  Query params:', req.query);
    
    try {
        const users = await dataManager.readData('users');
        
        // Filter out sensitive data (password hashes)
        const sanitizedUsers = users.map(user => ({
            id: user.id,
            email: user.email,
            name: user.name || `${user.firstName} ${user.lastName}`,
            firstName: user.firstName,
            lastName: user.lastName,
            role: user.role,
            memberId: user.memberId,
            firstLogin: user.firstLogin,
            createdAt: user.createdAt,
            updatedAt: user.updatedAt
        }));
        
        res.json({
            success: true,
            message: 'Users retrieved successfully',
            data: sanitizedUsers
        });
    } catch (error) {
        console.error('Error fetching users:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch users',
            message: error.message
        });
    }
});

// GET /api/admin/users/:id - Get user details
router.get('/users/:id', (req, res) => {
    console.log(' [ADMIN] GET /api/admin/users/:id');
    console.log('  Admin:', req.user);
    console.log('  Params:', req.params);
    
    res.json({
        success: true,
        message: 'User details endpoint - Implementation pending',
        data: { id: req.params.id }
    });
});

// POST /api/admin/users - Create new user
router.post('/users', (req, res) => {
    console.log(' [ADMIN] POST /api/admin/users');
    console.log('  Admin:', req.user);
    console.log('  Body:', req.body);
    
    res.json({
        success: true,
        message: 'Create user endpoint - Implementation pending',
        data: { userId: 'new-user-id' }
    });
});

// PUT /api/admin/users/:id - Update user
router.put('/users/:id', (req, res) => {
    console.log('[ADMIN] PUT /api/admin/users/:id');
    console.log('  Admin:', req.user);
    console.log('  Params:', req.params);
    console.log('  Body:', req.body);
    
    res.json({
        success: true,
        message: 'Update user endpoint - Implementation pending',
        data: { id: req.params.id }
    });
});

// PUT /api/admin/users/:id/password - Reset user password (5.c - 2 points)
router.put('/users/:id/password', async (req, res) => {
    console.log(' [ADMIN] PUT /api/admin/users/:id/password');
    console.log('  Admin:', req.user.username);
    console.log('  Target User ID:', req.params.id);

    try {
        const userId = req.params.id;
        const { newPassword } = req.body;

        // Validate password
        const validation = validatePasswordReset(newPassword);
        if (!validation.isValid) {
            console.log(' Password validation failed:', validation.errors);
            return res.status(400).json({
                success: false,
                error: 'Invalid password',
                details: validation.errors
            });
        }

        // Read users
        const users = await dataManager.readData('users');
        
        // Find user
        const userIndex = users.findIndex(u => u.id === userId);
        if (userIndex === -1) {
            console.log(` User not found: ${userId}`);
            return res.status(404).json({
                success: false,
                error: 'User not found',
                details: `No user with ID ${userId}`
            });
        }

        const user = users[userIndex];

        console.log(`   Resetting password for: ${user.email} (${user.firstName} ${user.lastName})`);

        // Hash new password
        const hashedPassword = await bcrypt.hash(newPassword, SALT_ROUNDS);

        // Update user
        users[userIndex].password = hashedPassword;
        users[userIndex].firstLogin = true; // 🔑 Critical! Force password change on next login
        users[userIndex].updatedAt = new Date().toISOString();

        // Save users
        await dataManager.writeData('users', users);

        console.log(` Password reset successful: ${userId}`);
        console.log(`   firstLogin set to true - user must change password on next login`);

        res.json({
            success: true,
            message: 'Password reset successfully. User must change password on next login.',
            data: {
                userId: userId,
                email: user.email,
                firstName: user.firstName,
                lastName: user.lastName,
                firstLogin: true,
                updatedAt: users[userIndex].updatedAt
            }
        });

    } catch (error) {
        console.error(' Error resetting password:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to reset password',
            details: error.message
        });
    }
});

// DELETE /api/admin/users/:id - Delete user
router.delete('/users/:id', (req, res) => {
    console.log('[ADMIN] DELETE /api/admin/users/:id');
    console.log('  Admin:', req.user);
    console.log('  Params:', req.params);
    
    res.json({
        success: true,
        message: 'Delete user endpoint - Implementation pending'
    });
});

// PUT /api/admin/users/:id/role - Change user role (5.b - 3 points)
router.put('/users/:id/role', async (req, res) => {
    console.log(' [ADMIN] PUT /api/admin/users/:id/role');
    console.log('  Admin:', req.user.username);
    console.log('  Target User ID:', req.params.id);
    console.log('  New Role:', req.body.role);

    try {
        const userId = req.params.id;
        const { role: newRole } = req.body;

        // Validate role
        const validation = validateRoleChange(newRole);
        if (!validation.isValid) {
            console.log(' Role validation failed:', validation.errors);
            return res.status(400).json({
                success: false,
                error: 'Invalid role',
                details: validation.errors
            });
        }

        // Read users
        const users = await dataManager.readData('users');
        
        // Find user
        const userIndex = users.findIndex(u => u.id === userId);
        if (userIndex === -1) {
            console.log(` User not found: ${userId}`);
            return res.status(404).json({
                success: false,
                error: 'User not found',
                details: `No user with ID ${userId}`
            });
        }

        const user = users[userIndex];
        const oldRole = user.role;

        console.log(`   Changing role for: ${user.email} (${user.firstName} ${user.lastName})`);
        console.log(`   From: ${oldRole} → To: ${newRole}`);

        // Check if role is actually changing
        if (oldRole === newRole) {
            console.log(`  Role unchanged: User already has role '${newRole}'`);
            return res.status(400).json({
                success: false,
                error: 'Role unchanged',
                details: `User already has role '${newRole}'`
            });
        }

        // Update role
        users[userIndex].role = newRole;
        users[userIndex].updatedAt = new Date().toISOString();

        // Save users
        await dataManager.writeData('users', users);

        console.log(` Role changed successfully: ${userId} (${oldRole} → ${newRole})`);

        res.json({
            success: true,
            message: 'User role updated successfully',
            data: {
                userId: userId,
                email: user.email,
                firstName: user.firstName,
                lastName: user.lastName,
                oldRole: oldRole,
                newRole: newRole,
                updatedAt: users[userIndex].updatedAt
            }
        });

    } catch (error) {
        console.error(' Error changing user role:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to change user role',
            details: error.message
        });
    }
});

// PUT /api/admin/users/:id/status - Activate/deactivate user
router.put('/users/:id/status', (req, res) => {
    console.log(' [ADMIN] PUT /api/admin/users/:id/status');
    console.log('  Admin:', req.user);
    console.log('  Params:', req.params);
    console.log('  Body:', req.body);
    
    res.json({
        success: true,
        message: 'Change user status endpoint - Implementation pending',
        data: { userId: req.params.id, isActive: req.body.isActive }
    });
});

// ============================================================================
// System Management Routes
// ============================================================================

// GET /api/admin/courses - Get all courses (including inactive)
router.get('/courses', (req, res) => {
    console.log(' [ADMIN] GET /api/admin/courses');
    console.log('  Admin:', req.user);
    console.log('  Query params:', req.query);
    
    res.json({
        success: true,
        message: 'All courses endpoint - Implementation pending',
        data: []
    });
});

// DELETE /api/admin/courses/:termCode/:section - Force delete course
router.delete('/courses/:termCode/:section', (req, res) => {
    console.log('[ADMIN] DELETE /api/admin/courses/:termCode/:section');
    console.log('  Admin:', req.user);
    console.log('  Params:', req.params);
    
    res.json({
        success: true,
        message: 'Force delete course endpoint - Implementation pending'
    });
});

// GET /api/admin/signup-sheets - Get all signup sheets (including inactive)
router.get('/signup-sheets', (req, res) => {
    console.log(' [ADMIN] GET /api/admin/signup-sheets');
    console.log('  Admin:', req.user);
    console.log('  Query params:', req.query);
    
    res.json({
        success: true,
        message: 'All signup sheets endpoint - Implementation pending',
        data: []
    });
});

// DELETE /api/admin/signup-sheets/:id - Force delete signup sheet
router.delete('/signup-sheets/:id', (req, res) => {
    console.log('[ADMIN] DELETE /api/admin/signup-sheets/:id');
    console.log('  Admin:', req.user);
    console.log('  Params:', req.params);
    
    res.json({
        success: true,
        message: 'Force delete signup sheet endpoint - Implementation pending'
    });
});

// ============================================================================
// Course Management Routes (Admin-only)
// ============================================================================

/**
 * POST /api/admin/courses - Create new course (Admin-only)
 * Moved from /api/secure/courses (TA no longer has permission)
 * Admin can create courses and assign them to teachers
 */
router.post('/courses', async (req, res) => {
    console.log(' [ADMIN] POST /api/admin/courses - Create Course');
    console.log('  Admin:', req.user.email, `(${req.user.role})`);
    console.log('  Body:', JSON.stringify(req.body));
    
    try {
        const courseData = req.body;
        
        // Import validation function
        const { validateCourseInput, generateId } = require('../utils/validation');
        
        // ===== 1. Validate course input =====
        const validation = validateCourseInput(courseData);
        
        if (!validation.isValid) {
            console.log('  [ERROR] Validation failed:', validation.errors);
            return res.status(400).json({
                success: false,
                error: 'Input validation failed',
                errors: validation.errors
            });
        }
        
        const { termCode, courseName, section } = validation.sanitizedData;
        
        // ===== 2. Check uniqueness =====
        const courses = await dataManager.readData('courses');
        
        const existingCourse = courses.find(c => 
            c.termCode === termCode && 
            c.section === section && 
            c.courseName === courseName
        );
        
        if (existingCourse) {
            return res.status(409).json({
                success: false,
                error: 'Course already exists',
                message: `A course with termCode ${termCode}, section ${section}, and course name "${courseName}" already exists`
            });
        }
        
        // ===== 3. Validate teacherId if provided =====
        let teacherId = courseData.teacherId;
        
        if (teacherId) {
            const users = await dataManager.readData('users');
            const teacher = users.find(u => u.id === teacherId && u.role === 'teacher');
            
            if (!teacher) {
                return res.status(400).json({
                    success: false,
                    error: 'Invalid teacher',
                    message: `Teacher with ID ${teacherId} not found or user is not a teacher`
                });
            }
        } else {
            // Default to admin as creator if no teacher specified
            teacherId = req.user.id;
        }
        
        // ===== 4. Create new course =====
        const members = Array.isArray(courseData.members) ? courseData.members : [];
        
        const newCourse = {
            id: generateId(),
            termCode,
            courseName,
            section,
            teacherId,                       // Assigned teacher
            members,
            createdBy: req.user.id,          // Admin who created it
            createdByRole: req.user.role,    // 'admin'
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        
        courses.push(newCourse);
        await dataManager.writeData('courses', courses);
        
        console.log(`   [SUCCESS] Course created: ${courseName} (term ${termCode}, section ${section})`);
        console.log(`   Assigned to teacher: ${teacherId}`);
        
        res.status(201).json({
            success: true,
            message: 'Course created successfully',
            data: newCourse
        });
        
    } catch (error) {
        console.error('[ERROR] [ADMIN] Error creating course:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * PUT /api/admin/courses/:id - Update course (Admin-only)
 * Future implementation for admin course management
 */
router.put('/courses/:id', async (req, res) => {
    console.log('[ADMIN] PUT /api/admin/courses/:id');
    console.log('  Admin:', req.user);
    console.log('  Course ID:', req.params.id);
    console.log('  Body:', req.body);
    
    res.status(501).json({
        success: false,
        message: 'Course update endpoint - Implementation pending'
    });
});

/**
 * DELETE /api/admin/courses/:id - Delete course (Admin-only)
 * Future implementation for admin course management
 */
router.delete('/courses/:id', async (req, res) => {
    console.log('[ADMIN] DELETE /api/admin/courses/:id');
    console.log('  Admin:', req.user);
    console.log('  Course ID:', req.params.id);
    
    res.status(501).json({
        success: false,
        message: 'Course deletion endpoint - Implementation pending'
    });
});

// ============================================================================
// System Management Routes
// ============================================================================

// GET /api/admin/stats - Get system statistics
router.get('/stats', (req, res) => {
    console.log(' [ADMIN] GET /api/admin/stats');
    console.log('  Admin:', req.user);
    
    res.json({
        success: true,
        message: 'System statistics endpoint - Implementation pending',
        data: {
            totalUsers: 0,
            totalCourses: 0,
            totalSignupSheets: 0,
            totalSignups: 0
        }
    });
});

// POST /api/admin/cleanup - Run data cleanup tasks
router.post('/cleanup', (req, res) => {
    console.log(' [ADMIN] POST /api/admin/cleanup');
    console.log('  Admin:', req.user);
    console.log('  Body:', req.body);
    
    res.json({
        success: true,
        message: 'Data cleanup endpoint - Implementation pending',
        data: { itemsCleaned: 0 }
    });
});

module.exports = router;
