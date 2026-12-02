// Open API Routes (No authentication required)
const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const { generateToken } = require('../auth/jwt');
const dataManager = require('../utils/dataManager');

// ============================================================================
// Application Information Routes
// ============================================================================

/**
 * Get Application Information
 * 
 * @route GET /api/open/app-info
 * @access Public
 * @returns {Object} Application name, description, and features
 * 
 * @description
 * Returns basic application information for display on the start page.
 * This endpoint does not require authentication.
 * 
 * Test Coverage:
 * - Test 2.a.i: Provides application name
 * - Test 2.a.ii: Provides application description
 * 
 * @example
 * GET /api/open/app-info
 * Response:
 * {
 *   "success": true,
 *   "data": {
 *     "name": "Course Sign-Up System",
 *     "version": "1.0.0",
 *     "description": "A comprehensive web application...",
 *     "features": ["User authentication", "Course management", ...],
 *     "contactEmail": "support@course-signup.com"
 *   }
 * }
 */
router.get('/app-info', async (req, res) => {
    try {
        // Read application configuration
        const appConfig = await dataManager.readData('app-config');
        
        // Log access for monitoring
        console.log('[INFO] Application info accessed');
        
        // Return application information (exclude internal settings)
        res.json({
            success: true,
            data: {
                name: appConfig.name,
                version: appConfig.version,
                description: appConfig.description,
                features: appConfig.features,
                contactEmail: appConfig.contactEmail
            }
        });
        
    } catch (error) {
        console.error('[ERROR] Failed to retrieve application info:', error.message);
        
        res.status(500).json({
            success: false,
            error: 'Failed to retrieve application information'
        });
    }
});

// ============================================================================
// Signup Sheets Public Routes (Commit 2.2-2.3)
// ============================================================================

/**
 * Search Signup Sheets by Course Code
 * 
 * @route GET /api/open/signup-sheets/search
 * @access Public
 * @query {string} course - Course code in format "TERMCODE-SECTION" or "TERMCODE"
 * @returns {Object} List of matching signup sheets
 * 
 * @description
 * Searches for signup sheets by course code. Supports flexible formats:
 * - "202509-001" : Term 202509, Section 001
 * - "202509"     : Term 202509, Section 1 (default)
 * 
 * Migrated from Lab3: server.js lines 704-738
 * Enhanced with query parameter support and dataManager integration
 * 
 * Test Coverage:
 * - Test 2.b.i: Search by course code
 * - Test 2.b.ii: Display search results
 * 
 * @example
 * GET /api/open/signup-sheets/search?course=202509-001
 * Response:
 * {
 *   "success": true,
 *   "data": [...signup sheets...],
 *   "count": 2
 * }
 */
router.get('/signup-sheets/search', async (req, res) => {
    try {
        const courseParam = req.query.course;
        
        // Validate course parameter is required
        if (!courseParam || courseParam.trim() === '') {
            return res.status(400).json({ 
                success: false,
                error: 'course parameter is required (format: TERMCODE-SECTION or TERMCODE)',
                example: '/api/open/signup-sheets/search?course=202509-001'
            });
        }
        
        // Parse course code - support "202509-001" or "202509"
        const parts = courseParam.trim().split('-');
        const termCodeStr = parts[0];
        const sectionStr = parts.length > 1 ? parts[1] : '1';
        
        // Convert to numbers
        const termCode = parseInt(termCodeStr);
        const section = parseInt(sectionStr);
        
        // Validate termCode is a valid number
        if (isNaN(termCode)) {
            return res.status(400).json({ 
                success: false,
                error: 'termCode must be a valid number',
                received: termCodeStr
            });
        }
        
        // Validate section is a valid number
        if (isNaN(section)) {
            return res.status(400).json({ 
                success: false,
                error: 'section must be a valid number',
                received: sectionStr
            });
        }
        
        // Log search request
        console.log(`[INFO] Searching signup sheets: termCode=${termCode}, section=${section}`);
        
        // Read signup sheets data using dataManager
        const sheets = await dataManager.readData('signupSheets');
        
        // Filter by termCode and section (Lab3 logic)
        const results = sheets.filter(sheet => 
            sheet.termCode === termCode && sheet.section === section
        );
        
        console.log(`[INFO] Found ${results.length} signup sheet(s)`);
        
        // Return search results
        res.json({
            success: true,
            data: results,
            count: results.length,
            query: {
                termCode,
                section
            }
        });
        
    } catch (error) {
        console.error('[ERROR] Failed to search signup sheets:', error.message);
        
        res.status(500).json({ 
            success: false,
            error: 'Failed to search signup sheets'
        });
    }
});

/**
 * Get Signup Sheet Details by ID
 * 
 * @route GET /api/open/signup-sheets/:id
 * @access Public
 * @param {string} id - Signup sheet ID
 * @returns {Object} Complete signup sheet with all slots and capacity info
 * 
 * @description
 * Retrieves detailed information for a specific signup sheet including:
 * - Basic sheet information (course, term, section)
 * - All time slots with start/end times
 * - Capacity information (maxMembers, current registrations)
 * - Availability status for each slot
 * 
 * Migrated from Lab3: server.js lines 548-565
 * Enhanced with detailed response format and capacity tracking
 * 
 * Test Coverage:
 * - Test 2.c: Display signup sheet details
 * 
 * @example
 * GET /api/open/signup-sheets/abc123
 * Response:
 * {
 *   "success": true,
 *   "data": {
 *     "id": "abc123",
 *     "courseCode": "ECE9065",
 *     "termCode": 202509,
 *     "section": 1,
 *     "slots": [
 *       {
 *         "id": "slot1",
 *         "start": "2025-01-15T10:00:00Z",
 *         "end": "2025-01-15T10:30:00Z",
 *         "maxMembers": 5,
 *         "registeredCount": 3,
 *         "available": true
 *       }
 *     ]
 *   }
 * }
 */
// Note: Old implementation removed. See enhanced version at line ~530
// which includes course/teacher/student information

// ============================================================================
// Authentication Routes
// ============================================================================

// POST /api/open/auth/register - Register new user
router.post('/auth/register', (req, res) => {
    console.log('[OPEN] POST /api/open/auth/register');
    console.log('  Body:', req.body);
    
    res.json({
        success: true,
        message: 'Registration endpoint - Implementation pending',
        data: { userId: 'test-user-id', username: req.body.username }
    });
});

// POST /api/open/auth/login - User login
/**
 * User Login
 * Implements: Test 1.a.i, 1.a.ii, 1.a.iii
 * 
 * @route POST /api/open/auth/login
 * @access Public
 * 
 * @param {string} email - User email
 * @param {string} password - User password
 * 
 * @returns {object} User info and JWT token
 */
router.post('/auth/login', async (req, res) => {
    console.log('[OPEN] POST /api/open/auth/login');
    
    try {
        const { email, password } = req.body;
        
        // Validate required fields
        if (!email || !password) {
            return res.status(400).json({
                success: false,
                error: 'Missing required fields',
                message: 'Email and password are required',
                fields: {
                    email: !email ? 'Email is required' : null,
                    password: !password ? 'Password is required' : null
                }
            });
        }
        
        // Validate email format
        const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
        if (!emailRegex.test(email)) {
            return res.status(400).json({
                success: false,
                error: 'Invalid email format',
                message: 'Please provide a valid email address'
            });
        }
        
        console.log('  Attempting login for:', email);
        
        // Find user by email
        const users = await dataManager.readData('users');
        const user = users.find(u => u.email.toLowerCase() === email.toLowerCase());
        
        if (!user) {
            console.log('   User not found');
            return res.status(401).json({
                success: false,
                error: 'Invalid credentials',
                message: 'Email or password is incorrect'
            });
        }
        
        // Verify password
        const isPasswordValid = await bcrypt.compare(password, user.password);
        
        if (!isPasswordValid) {
            console.log('   Invalid password');
            return res.status(401).json({
                success: false,
                error: 'Invalid credentials',
                message: 'Email or password is incorrect'
            });
        }
        
        console.log('   Authentication successful');
        console.log('  User role:', user.role);
        console.log('  First login:', user.firstLogin);
        
        // Generate JWT token
        const tokenPayload = {
            id: user.id,
            email: user.email,
            role: user.role,
            memberId: user.memberId,
            firstLogin: user.firstLogin
        };
        
        const token = generateToken(tokenPayload);
        
        // Prepare user data (exclude password)
        const userData = {
            id: user.id,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
            role: user.role,
            memberId: user.memberId,
            firstLogin: user.firstLogin
        };
        
        console.log('   Token generated successfully');
        
        // Check if password change is required
        if (user.firstLogin) {
            console.log('    First login detected - password change required');
        }
        
        // Return success response
        res.json({
            success: true,
            message: user.firstLogin 
                ? 'Login successful. Please change your password before accessing other features.' 
                : 'Login successful',
            data: {
                user: userData,
                token: token,
                expiresIn: '24h',
                requirePasswordChange: user.firstLogin  // Indicate if password change is required
            }
        });
        
    } catch (error) {
        console.error(' Login error:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: 'An error occurred during login'
        });
    }
});

// POST /api/open/auth/logout - User logout
router.post('/auth/logout', (req, res) => {
    console.log('[OPEN] POST /api/open/auth/logout');
    
    res.json({
        success: true,
        message: 'Logout endpoint - Implementation pending'
    });
});

// GET /api/open/auth/validate - Validate token
router.get('/auth/validate', (req, res) => {
    console.log('[OPEN] GET /api/open/auth/validate');
    console.log('  Authorization header:', req.headers['authorization']);
    
    res.json({
        success: true,
        message: 'Token validation endpoint - Implementation pending',
        data: { valid: false }
    });
});

// ============================================================================
// Public Information Routes
// ============================================================================

// GET /api/open/courses - List all active courses (public info only)
router.get('/courses', (req, res) => {
    console.log('[OPEN] GET /api/open/courses');
    console.log('  Query params:', req.query);
    
    res.json({
        success: true,
        message: 'Public courses list - Implementation pending',
        data: []
    });
});

// GET /api/open/courses/:termCode/:section - Get course details (public)
router.get('/courses/:termCode/:section', (req, res) => {
    console.log('[OPEN] GET /api/open/courses/:termCode/:section');
    console.log('  Params:', req.params);
    
    res.json({
        success: true,
        message: 'Public course details - Implementation pending',
        data: { termCode: req.params.termCode, section: req.params.section }
    });
});

// GET /api/open/signup-sheets - List all active signup sheets (public view)
router.get('/signup-sheets', async (req, res) => {
    try {
        console.log('[OPEN] GET /api/open/signup-sheets');
        console.log('  Query params:', req.query);
        
        const { courseCode, teacherName } = req.query;
        
        // Read signup sheets data
        const sheets = await dataManager.readData('signupSheets');
        
        // Read courses data to get teacher information
        const courses = await dataManager.readData('courses');
        
        // Read users data to get teacher names
        const users = await dataManager.readData('users');
        
        // Filter sheets based on query parameters
        let filteredSheets = sheets;
        
        // Filter by courseCode if provided
        if (courseCode && courseCode.trim() !== '') {
            const searchCode = courseCode.trim().toLowerCase().replace(/\s+/g, ''); // Remove all spaces
            filteredSheets = filteredSheets.filter(sheet => {
                if (!sheet.courseCode) return false;
                const sheetCode = sheet.courseCode.toLowerCase().replace(/\s+/g, ''); // Remove all spaces
                return sheetCode.includes(searchCode);
            });
        }
        
        // Filter by teacherName if provided
        if (teacherName && teacherName.trim() !== '') {
            const searchName = teacherName.trim().toLowerCase();
            
            // Find teacher IDs matching the search name
            const matchingTeachers = users.filter(user => 
                user.role === 'teacher' && 
                user.name && 
                user.name.toLowerCase().includes(searchName)
            ).map(user => user.id);
            
            // Filter sheets by teacher ID through courseId
            filteredSheets = filteredSheets.filter(sheet => {
                const course = courses.find(c => c.id === sheet.courseId);
                return course && matchingTeachers.includes(course.teacherId);
            });
        }
        
        // Enhance sheets with additional information
        const enhancedSheets = filteredSheets.map(sheet => {
            const course = courses.find(c => c.id === sheet.courseId);
            const teacher = course ? users.find(u => u.id === course.teacherId) : null;
            
            // Debug logging
            if (!course) {
                console.log(`[WARN] No course found for sheet ${sheet.id}, courseId: ${sheet.courseId}`);
                console.log(`[DEBUG] Available courses:`, courses.map(c => c.id));
            }
            if (course && !teacher) {
                console.log(`[WARN] No teacher found for course ${course.id}, teacherId: ${course.teacherId}`);
                console.log(`[DEBUG] Available teachers:`, users.filter(u => u.role === 'teacher').map(u => u.id));
            }
            
            // Calculate slot statistics
            const totalSlots = sheet.slots ? sheet.slots.length : 0;
            const occupiedSlots = sheet.slots ? sheet.slots.filter(slot => 
                slot.signedUpMembers && slot.signedUpMembers.length > 0
            ).length : 0;
            const availableSlots = totalSlots - occupiedSlots;
            
            return {
                sheetId: sheet.id,
                title: sheet.assignmentName || 'Untitled Sheet',
                courseCode: sheet.courseCode || 'N/A',
                courseName: course ? course.courseName : 'Unknown Course',
                teacherName: teacher ? teacher.name : 'Unknown Teacher',
                location: course ? course.location : 'TBD',
                createdAt: sheet.createdAt || new Date().toISOString(),
                totalSlots,
                availableSlots,
                occupiedSlots
            };
        });
        
        console.log(`[INFO] Returning ${enhancedSheets.length} signup sheets`);
        
        res.json({
            success: true,
            data: {
                sheets: enhancedSheets
            }
        });
        
    } catch (error) {
        console.error('[ERROR] Failed to fetch signup sheets:', error.message);
        
        res.status(500).json({
            success: false,
            error: 'Failed to fetch signup sheets'
        });
    }
});

// GET /api/open/signup-sheets/:id - Get signup sheet details (public)
router.get('/signup-sheets/:id', async (req, res) => {
    try {
        const sheetId = req.params.id;
        console.log('[OPEN] GET /api/open/signup-sheets/:id');
        console.log('  Params:', req.params);
        
        // Read data
        const sheets = await dataManager.readData('signupSheets');
        const courses = await dataManager.readData('courses');
        const users = await dataManager.readData('users');
        const signups = await dataManager.readData('signups');
        
        // Find the sheet
        const sheet = sheets.find(s => s.id === sheetId);
        
        if (!sheet) {
            return res.status(404).json({
                success: false,
                error: 'Signup sheet not found'
            });
        }
        
        // Get related data
        const course = courses.find(c => c.id === sheet.courseId);
        const teacher = course ? users.find(u => u.id === course.teacherId) : null;
        
        // Enhance sheet information
        const enhancedSheet = {
            sheetId: sheet.id,
            title: sheet.assignmentName || 'Untitled Sheet',
            courseCode: sheet.courseCode || 'N/A',
            courseName: course ? course.courseName : 'Unknown Course',
            teacherName: teacher ? teacher.name : 'Unknown Teacher',
            location: course ? course.location : 'TBD',
            createdAt: sheet.createdAt || new Date().toISOString()
        };
        
        // Enhance slots with student information
        const enhancedSlots = sheet.slots ? sheet.slots.map(slot => {
            // Find signup for this slot
            const signup = signups.find(s => s.slotId === slot.id);
            const student = signup ? users.find(u => u.id === signup.userId) : null;
            
            // Extract date and time
            const startDate = new Date(slot.start);
            const endDate = new Date(slot.end);
            
            return {
                slotId: slot.id,
                slotDate: startDate.toISOString().split('T')[0],
                startTime: startDate.toTimeString().slice(0, 5),
                endTime: endDate.toTimeString().slice(0, 5),
                studentId: signup ? signup.userId : null,
                studentName: student ? student.name : null,
                studentEmail: student ? student.email : null,
                grade: signup ? signup.grade : null,
                comment: signup ? signup.comment : null
            };
        }) : [];
        
        console.log(`[INFO] Returning sheet with ${enhancedSlots.length} slots`);
        
        res.json({
            success: true,
            data: {
                sheet: enhancedSheet,
                slots: enhancedSlots
            }
        });
        
    } catch (error) {
        console.error('[ERROR] Failed to fetch signup sheet details:', error.message);
        
        res.status(500).json({
            success: false,
            error: 'Failed to fetch signup sheet details'
        });
    }
});

module.exports = router;
