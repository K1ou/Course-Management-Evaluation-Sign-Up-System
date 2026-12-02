// Secure API Routes (Authentication required)
const express = require('express');
const router = express.Router();
const { authenticateToken, requireTeacher, requirePasswordChange } = require('../middleware/auth');
const bcrypt = require('bcrypt');
const dataManager = require('../utils/dataManager');
const validation_utils = require('../utils/validation');
const { 
    validateCourseInput, 
    validateMemberInput, 
    generateId,
    validateSignupInput,
    validateGradeInput,
    checkSlotAvailability,
    checkCancellationEligibility
} = validation_utils;

// Apply authentication middleware to ALL routes in this router
router.use(authenticateToken);

// Apply first login password change requirement
// This middleware blocks access to all endpoints except password change
// for users with firstLogin=true (CSV Test 1.c.ii)
router.use(requirePasswordChange);

// ============================================================================
// User Profile Routes
// ============================================================================

// GET /api/secure/profile - Get current user profile
router.get('/profile', (req, res) => {
    console.log('[SECURE] GET /api/secure/profile');
    console.log('   User:', req.user);
    
    res.json({
        success: true,
        message: 'User profile endpoint - Implementation pending',
        data: req.user
    });
});

// PUT /api/secure/profile - Update user profile
router.put('/profile', (req, res) => {
    console.log('[SECURE] PUT /api/secure/profile');
    console.log('   User:', req.user);
    console.log('   Body:', req.body);
    
    res.json({
        success: true,
        message: 'Profile update endpoint - Implementation pending',
        data: { ...req.user, ...req.body }
    });
});

// PUT /api/secure/profile/password - Change password
router.put('/profile/password', async (req, res) => {
    console.log('[SECURE] PUT /api/secure/profile/password');
    console.log('   User:', req.user.email);
    
    try {
        const { currentPassword, newPassword, confirmPassword } = req.body;
        
        // ===== 1. Validate required fields =====
        if (!currentPassword) {
            return res.status(400).json({
                success: false,
                error: 'Current password is required',
                field: 'currentPassword'
            });
        }
        
        if (!newPassword) {
            return res.status(400).json({
                success: false,
                error: 'New password is required',
                field: 'newPassword'
            });
        }
        
        if (!confirmPassword) {
            return res.status(400).json({
                success: false,
                error: 'Password confirmation is required',
                field: 'confirmPassword'
            });
        }
        
        // ===== 2. Validate new password and confirmation match =====
        if (newPassword !== confirmPassword) {
            return res.status(400).json({
                success: false,
                error: 'New password and confirmation do not match',
                field: 'confirmPassword'
            });
        }
        
        // ===== 3. Validate new password is different from current password =====
        if (currentPassword === newPassword) {
            return res.status(400).json({
                success: false,
                error: 'New password must be different from current password',
                field: 'newPassword'
            });
        }
        
        // ===== 4. Validate new password strength (optional but recommended) =====
        if (newPassword.length < 8) {
            return res.status(400).json({
                success: false,
                error: 'New password must be at least 8 characters long',
                field: 'newPassword'
            });
        }
        
        // ===== 5. Get user from database =====
        const users = await dataManager.readData('users');
        const user = users.find(u => u.id === req.user.id);
        
        if (!user) {
            console.error('   [ERROR] User not found in database:', req.user.id);
            return res.status(404).json({
                success: false,
                error: 'User not found'
            });
        }
        
        // ===== 6. Verify current password =====
        const isCurrentPasswordValid = await bcrypt.compare(currentPassword, user.password);
        
        if (!isCurrentPasswordValid) {
            console.log('   [ERROR] Current password is incorrect');
            return res.status(401).json({
                success: false,
                error: 'Current password is incorrect',
                field: 'currentPassword'
            });
        }
        
        console.log('   [SUCCESS] Current password verified');
        
        // ===== 7. Hash new password =====
        const hashedNewPassword = await bcrypt.hash(newPassword, 10);
        console.log('   [SUCCESS] New password encrypted');
        
        // ===== 8. Update password in database =====
        const updatedUser = {
            ...user,
            password: hashedNewPassword,
            firstLogin: false,  // After password change, set firstLogin flag to false
            updatedAt: new Date().toISOString(),
            passwordChangedAt: new Date().toISOString()
        };
        
        await dataManager.updateById('users', user.id, updatedUser);
        console.log('   [SUCCESS] Password updated successfully in database');
        
        // ===== 9. Log audit trail =====
        await dataManager.addAuditLog({
            action: 'PASSWORD_CHANGED',
            userId: user.id,
            email: user.email,
            timestamp: new Date().toISOString(),
            details: {
                changedBy: 'self',
                wasFirstLogin: user.firstLogin
            }
        });
        
        // ===== 10. Return success response =====
        // Check if this was a first login password change (CSV Test 1.c.iii)
        const wasFirstLogin = user.firstLogin === true;
        
        if (wasFirstLogin) {
            console.log('   [INFO] First login password changed - user should log out');
        }
        
        res.json({
            success: true,
            message: wasFirstLogin 
                ? 'Password changed successfully. You will be logged out. Please log in again with your new password.'
                : 'Password changed successfully. Please log in with your new password.',
            data: {
                email: user.email,
                passwordChangedAt: updatedUser.passwordChangedAt,
                wasFirstLogin: wasFirstLogin,      // Indicate if this was first login
                requireLogout: wasFirstLogin        // Front-end should clear token and redirect to login
            }
        });
        
    } catch (error) {
        console.error('   [ERROR] Error changing password:', error);
        res.status(500).json({
            success: false,
            error: 'An error occurred while changing password',
            message: error.message
        });
    }
});

// ============================================================================
// Courses Routes (Student/Teacher Access)
// ============================================================================

// GET /api/secure/teachers - Get all teachers (for course creation dropdown)
/**
 * GET /api/secure/teachers - Get list of all teachers
 * Returns basic teacher information for dropdown selection
 * Accessible by teachers/TAs for course creation
 */
router.get('/teachers', requireTeacher, async (req, res) => {
    console.log('[SECURE-TEACHER] GET /api/secure/teachers - Get Teachers List');
    console.log('   User:', req.user.email, `(${req.user.role})`);
    
    try {
        const users = await dataManager.readData('users');
        
        // Filter for teachers only and exclude sensitive data
        const teachers = users
            .filter(u => u.role === 'teacher')
            .map(t => ({
                id: t.id,
                name: t.name || `${t.firstName} ${t.lastName}`,
                email: t.email,
                memberId: t.memberId,
                firstName: t.firstName,
                lastName: t.lastName
            }));
        
        console.log(`   [SUCCESS] Found ${teachers.length} teachers`);
        
        res.json({
            success: true,
            message: `Found ${teachers.length} teachers`,
            data: teachers
        });
        
    } catch (error) {
        console.error('[ERROR] [SECURE-TEACHER] Error fetching teachers:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

// GET /api/secure/courses - Get user's enrolled courses
/**
 * GET /api/secure/courses - Get all courses for current TA
 * Returns courses created by the logged-in TA
 */
router.get('/courses', requireTeacher, async (req, res) => {
    console.log('[SECURE-TEACHER] GET /api/secure/courses - Get TA Courses');
    console.log('   User:', req.user.email, `(${req.user.role})`);
    
    try {
        const courses = await dataManager.readData('courses');
        
        // Filter courses created by this TA
        const taCourses = courses.filter(c => c.createdBy === req.user.id);
        
        console.log(`   [SUCCESS] Found ${taCourses.length} courses for TA ${req.user.email}`);
        
        res.json({
            success: true,
            message: `Found ${taCourses.length} courses`,
            data: taCourses
        });
        
    } catch (error) {
        console.error('[ERROR] [SECURE-TEACHER] Error fetching courses:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

// GET /api/secure/courses/:termCode/:section - Get detailed course info
router.get('/courses/:termCode/:section', (req, res) => {
    console.log('[SECURE] GET /api/secure/courses/:termCode/:section');
    console.log('   User:', req.user);
    console.log('   Params:', req.params);
    
    res.json({
        success: true,
        message: 'Course details endpoint - Implementation pending',
        data: { termCode: req.params.termCode, section: req.params.section }
    });
});

// GET /api/secure/courses/:termCode/:section/members - Get course members
router.get('/courses/:termCode/:section/members', (req, res) => {
    console.log('[SECURE] GET /api/secure/courses/:termCode/:section/members');
    console.log('   User:', req.user);
    console.log('   Params:', req.params);
    
    res.json({
        success: true,
        message: 'Course members endpoint - Implementation pending',
        data: []
    });
});

// POST /api/secure/courses/:termCode/:section/enroll - Enroll in course (student)
router.post('/courses/:termCode/:section/enroll', (req, res) => {
    console.log('[SECURE] POST /api/secure/courses/:termCode/:section/enroll');
    console.log('   User:', req.user);
    console.log('   Params:', req.params);
    
    res.json({
        success: true,
        message: 'Course enrollment endpoint - Implementation pending'
    });
});

// ============================================================================
// Sign-up Sheets Routes (Student Access)
// ============================================================================

// GET /api/secure/signup-sheets - Get available signup sheets
router.get('/signup-sheets', async (req, res) => {
    console.log('[SECURE] GET /api/secure/signup-sheets');
    console.log('   User:', req.user);
    
    try {
        const userId = req.user.id;
        const now = new Date();
        const oneHourFromNow = new Date(now.getTime() + 60 * 60 * 1000);

        // Read data
        const signupSheets = await dataManager.readData('signupSheets');
        const courses = await dataManager.readData('courses');
        const users = await dataManager.readData('users');
        const signups = await dataManager.readData('signups');

        // Get user's existing signups
        const userSignups = signups.filter(s => s.userId === userId && s.status === 'active');
        const userSignupSlotIds = new Set(userSignups.map(s => s.slotId));

        // Process all signup sheets
        const availableSheets = signupSheets.map(sheet => {
            const course = courses.find(c => c.id === sheet.courseId);
            const teacher = users.find(u => u.id === course?.teacherId);

            // Filter slots: at least 1 hour in the future
            const availableSlots = sheet.slots
                .filter(slot => {
                    const slotStart = new Date(slot.start);
                    return slotStart >= oneHourFromNow;
                })
                .map(slot => {
                    const slotStart = new Date(slot.start);
                    const slotEnd = new Date(slot.end);
                    const isFull = slot.signedUpMembers.length >= slot.maxMembers;
                    const alreadySignedUp = userSignupSlotIds.has(slot.id);

                    return {
                        id: slot.id,
                        slotNumber: slot.slotNumber,
                        start: slot.start,
                        end: slot.end,
                        startDateTime: slotStart.toISOString(),
                        endDateTime: slotEnd.toISOString(),
                        duration: slot.duration || 30,
                        maxMembers: slot.maxMembers,
                        currentMembers: slot.signedUpMembers.length,
                        availableSpots: slot.maxMembers - slot.signedUpMembers.length,
                        isFull,
                        alreadySignedUp,
                        canSignUp: !isFull && !alreadySignedUp
                    };
                });

            // Only include sheets that have available slots
            if (availableSlots.length === 0) {
                return null;
            }

            return {
                id: sheet.id,
                courseId: sheet.courseId,
                courseCode: sheet.courseCode || (course ? course.courseCode : 'N/A'),
                courseName: course ? course.courseName : 'Unknown Course',
                assignmentName: sheet.assignmentName || 'Untitled Assignment',
                teacherName: teacher ? teacher.name : 'Unknown Teacher',
                location: course ? course.location : 'TBD',
                termCode: sheet.termCode,
                section: sheet.section,
                slots: availableSlots
            };
        }).filter(sheet => sheet !== null); // Remove sheets with no available slots

        console.log(`   Found ${availableSheets.length} sheets with available slots`);

        res.json({
            sheets: availableSheets,
            currentTime: now.toISOString(),
            minimumSignupTime: oneHourFromNow.toISOString()
        });
    } catch (error) {
        console.error('[ERROR] Error fetching signup sheets:', error);
        res.status(500).json({
            error: 'Failed to fetch signup sheets',
            message: error.message
        });
    }
});

// ============================================================================
// GET /api/secure/teacher/signup-sheets - TA-specific: Get all signup sheets
// Phase 7 - Fix "blank sheet display" issue
// Difference from student endpoint:
// 1. Returns all sheets, including empty sheets without slots
// 2. Returns all slots without time filtering (TA needs to manage past slots)
// 3. Includes complete course information
// ============================================================================
router.get('/teacher/signup-sheets', async (req, res) => {
    console.log('[SECURE] GET /api/secure/teacher/signup-sheets (TA-specific endpoint)');
    console.log('   User:', req.user);
    
    try {
        const userId = req.user.id;

        // Read data
        const courses = await dataManager.readData('courses');
        const signupSheets = await dataManager.readData('signupSheets');

        // Find courses created by this TA (consistent with GET /api/secure/courses)
        const userCourses = courses.filter(course => 
            course.createdBy === userId
        );

        if (userCourses.length === 0) {
            console.log('   No courses found for this TA');
            return res.json({
                success: true,
                data: [],
                message: 'No courses found for this TA'
            });
        }

        console.log(`   Found ${userCourses.length} course(s) created by TA`);

        // Collect all signup sheets for user's courses
        const allSheets = [];
        
        for (const course of userCourses) {
            const courseSheets = signupSheets.filter(sheet => 
                sheet.courseId === course.id
            );

            courseSheets.forEach(sheet => {
                allSheets.push({
                    id: sheet.id,
                    courseId: sheet.courseId,
                    courseName: course.courseName,
                    courseTermCode: course.termCode,
                    courseSection: course.section,
                    title: sheet.assignmentName,  // Map assignmentName to title for frontend
                    assignmentName: sheet.assignmentName,
                    location: sheet.location || course.location || 'TBD',
                    termCode: sheet.termCode,
                    section: sheet.section,
                    notBefore: sheet.notBefore,
                    notAfter: sheet.notAfter,
                    // KEY: Include all slots even if empty array
                    slots: sheet.slots || [],
                    createdAt: sheet.createdAt,
                    updatedAt: sheet.updatedAt
                });
            });
        }

        console.log(`   Returning ${allSheets.length} signup sheet(s) (including empty sheets)`);

        res.json({
            success: true,
            data: allSheets,
            message: `Found ${allSheets.length} signup sheet(s)`
        });

    } catch (error) {
        console.error('[ERROR] Error fetching TA signup sheets:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

// GET /api/secure/signup-sheets/:id - Get signup sheet details
router.get('/signup-sheets/:id', (req, res) => {
    console.log('[SECURE] GET /api/secure/signup-sheets/:id');
    console.log('   User:', req.user);
    console.log('   Params:', req.params);
    
    res.json({
        success: true,
        message: 'Signup sheet details endpoint - Implementation pending',
        data: { id: req.params.id }
    });
});

// GET /api/secure/signup-sheets/:id/slots - Get available slots
router.get('/signup-sheets/:id/slots', (req, res) => {
    console.log('[SECURE] GET /api/secure/signup-sheets/:id/slots');
    console.log('   User:', req.user);
    console.log('   Params:', req.params);
    
    res.json({
        success: true,
        message: 'Signup sheet slots endpoint - Implementation pending',
        data: []
    });
});

// POST /api/secure/signups - Sign up for a slot
router.post('/signups', async (req, res) => {
    console.log('[SECURE] POST /api/secure/signups');
    console.log('   User:', req.user);
    console.log('   Body:', req.body);
    
    try {
        const userId = req.user.id;
        const { sheetId, slotId } = req.body;

        // Validate required fields
        if (!sheetId || !slotId) {
            return res.status(400).json({
                error: 'Missing required fields',
                message: 'Both sheetId and slotId are required'
            });
        }

        const now = new Date();
        const oneHourFromNow = new Date(now.getTime() + 60 * 60 * 1000);

        // Read data
        const signupSheets = await dataManager.readData('signupSheets');
        const signups = await dataManager.readData('signups');

        // Find the sheet and slot
        const sheet = signupSheets.find(s => s.id === sheetId);
        if (!sheet) {
            return res.status(404).json({
                error: 'Signup sheet not found',
                message: `Signup sheet with ID ${sheetId} does not exist`
            });
        }

        const slot = sheet.slots.find(s => s.id === slotId);
        if (!slot) {
            return res.status(404).json({
                error: 'Time slot not found',
                message: `Time slot with ID ${slotId} does not exist in this sheet`
            });
        }

        // Check if slot is at least 1 hour in the future
        const slotStart = new Date(slot.start);
        if (slotStart < oneHourFromNow) {
            return res.status(400).json({
                error: 'Signup too close to slot time',
                message: 'You must sign up at least 1 hour before the slot starts',
                slotStart: slotStart.toISOString(),
                minimumTime: oneHourFromNow.toISOString()
            });
        }

        // Check if user has already signed up for this slot
        const existingSignup = signups.find(s => 
            s.userId === userId && 
            s.slotId === slotId && 
            s.status === 'active'
        );
        if (existingSignup) {
            return res.status(400).json({
                error: 'Already signed up',
                message: 'You have already signed up for this time slot'
            });
        }

        // Check if slot is full
        if (slot.signedUpMembers.length >= slot.maxMembers) {
            return res.status(400).json({
                error: 'Slot is full',
                message: 'This time slot has reached its maximum capacity',
                currentMembers: slot.signedUpMembers.length,
                maxMembers: slot.maxMembers
            });
        }

        // Create new signup
        const newSignupId = `signup${String(signups.length + 1).padStart(3, '0')}`;
        const newSignup = {
            id: newSignupId,
            sheetId,
            slotId,
            userId,
            signupTime: now.toISOString(),
            status: 'active',
            grade: null,
            comment: null
        };

        // Add user to slot's signedUpMembers
        slot.signedUpMembers.push(userId);

        // Save updated data
        signups.push(newSignup);
        await dataManager.writeData('signups', signups);
        await dataManager.writeData('signupSheets', signupSheets);

        console.log(`[SUCCESS] User ${userId} successfully signed up for slot ${slotId}`);

        res.status(201).json({
            success: true,
            message: 'Successfully signed up for the time slot',
            signup: newSignup,
            slot: {
                id: slot.id,
                start: slot.start,
                end: slot.end,
                currentMembers: slot.signedUpMembers.length,
                maxMembers: slot.maxMembers
            }
        });
    } catch (error) {
        console.error('[ERROR] Error creating signup:', error);
        res.status(500).json({
            error: 'Failed to create signup',
            message: error.message
        });
    }
});

// DELETE /api/secure/signups/:id - Cancel signup
router.delete('/signups/:id', async (req, res) => {
    console.log('[SECURE] DELETE /api/secure/signups/:id');
    console.log('   User:', req.user);
    console.log('   Params:', req.params);
    
    try {
        const userId = req.user.id;
        const signupId = req.params.id;

        const now = new Date();
        const twoHoursFromNow = new Date(now.getTime() + 2 * 60 * 60 * 1000);

        // Read data
        const signupSheets = await dataManager.readData('signupSheets');
        const signups = await dataManager.readData('signups');

        // Find the signup
        const signup = signups.find(s => s.id === signupId);
        if (!signup) {
            return res.status(404).json({
                error: 'Signup not found',
                message: `Signup with ID ${signupId} does not exist`
            });
        }

        // Verify user owns this signup
        if (signup.userId !== userId) {
            return res.status(403).json({
                error: 'Unauthorized',
                message: 'You can only cancel your own signups'
            });
        }

        // Check if signup is already cancelled
        if (signup.status === 'cancelled') {
            return res.status(400).json({
                error: 'Already cancelled',
                message: 'This signup has already been cancelled'
            });
        }

        // Find the sheet and slot
        const sheet = signupSheets.find(s => s.id === signup.sheetId);
        if (!sheet) {
            return res.status(404).json({
                error: 'Signup sheet not found',
                message: 'The associated signup sheet no longer exists'
            });
        }

        const slot = sheet.slots.find(s => s.id === signup.slotId);
        if (!slot) {
            return res.status(404).json({
                error: 'Time slot not found',
                message: 'The associated time slot no longer exists'
            });
        }

        // Check if slot is at least 2 hours in the future
        const slotStart = new Date(slot.start);
        if (slotStart < twoHoursFromNow) {
            return res.status(400).json({
                error: 'Cancellation too close to slot time',
                message: 'You must cancel at least 2 hours before the slot starts',
                slotStart: slotStart.toISOString(),
                minimumTime: twoHoursFromNow.toISOString(),
                hoursRemaining: ((slotStart - now) / (60 * 60 * 1000)).toFixed(2)
            });
        }

        // Update signup status
        signup.status = 'cancelled';
        signup.cancelTime = now.toISOString();

        // Remove user from slot's signedUpMembers
        const memberIndex = slot.signedUpMembers.indexOf(userId);
        if (memberIndex > -1) {
            slot.signedUpMembers.splice(memberIndex, 1);
        }

        // Save updated data
        await dataManager.writeData('signups', signups);
        await dataManager.writeData('signupSheets', signupSheets);

        console.log(`[SUCCESS] User ${userId} successfully cancelled signup ${signupId}`);

        res.json({
            success: true,
            message: 'Successfully cancelled the signup',
            signup: {
                id: signup.id,
                status: signup.status,
                cancelTime: signup.cancelTime
            },
            slot: {
                id: slot.id,
                start: slot.start,
                currentMembers: slot.signedUpMembers.length,
                maxMembers: slot.maxMembers,
                availableSpots: slot.maxMembers - slot.signedUpMembers.length
            }
        });
    } catch (error) {
        console.error('[ERROR] Error cancelling signup:', error);
        res.status(500).json({
            error: 'Failed to cancel signup',
            message: error.message
        });
    }
});

// ============================================================================
// Grades Routes (Student View)
// ============================================================================

// GET /api/secure/grades/my-grades - Get user's grades
router.get('/grades/my-grades', (req, res) => {
    console.log('[SECURE] GET /api/secure/grades/my-grades');
    console.log('   User:', req.user);
    
    res.json({
        success: true,
        message: 'User grades endpoint - Implementation pending',
        data: []
    });
});

// GET /api/secure/grades/course/:termCode/:section - Get grades for a course
router.get('/grades/course/:termCode/:section', (req, res) => {
    console.log('[SECURE] GET /api/secure/grades/course/:termCode/:section');
    console.log('   User:', req.user);
    console.log('   Params:', req.params);
    
    res.json({
        success: true,
        message: 'Course grades endpoint - Implementation pending',
        data: []
    });
});

// ============================================================================
// Teacher-Specific Routes (Require teacher role)
// ============================================================================

// POST /api/secure/teacher/courses - Create new course
router.post('/teacher/courses', requireTeacher, (req, res) => {
    console.log('[SECURE-TEACHER] POST /api/secure/teacher/courses');
    console.log('   User:', req.user);
    console.log('   Body:', req.body);
    
    res.json({
        success: true,
        message: 'Create course endpoint - Implementation pending'
    });
});

// PUT /api/secure/teacher/courses/:termCode/:section - Update course
router.put('/teacher/courses/:termCode/:section', requireTeacher, (req, res) => {
    console.log('[SECURE-TEACHER] PUT /api/secure/teacher/courses/:termCode/:section');
    console.log('   User:', req.user);
    console.log('   Params:', req.params);
    console.log('   Body:', req.body);
    
    res.json({
        success: true,
        message: 'Update course endpoint - Implementation pending'
    });
});

// DELETE /api/secure/teacher/courses/:termCode/:section - Delete course
router.delete('/teacher/courses/:termCode/:section', requireTeacher, (req, res) => {
    console.log('[SECURE-TEACHER] DELETE /api/secure/teacher/courses/:termCode/:section');
    console.log('   User:', req.user);
    console.log('   Params:', req.params);
    
    res.json({
        success: true,
        message: 'Delete course endpoint - Implementation pending'
    });
});

// POST /api/secure/teacher/courses/:termCode/:section/members - Add members
router.post('/teacher/courses/:termCode/:section/members', requireTeacher, (req, res) => {
    console.log('[SECURE-TEACHER] POST /api/secure/teacher/courses/:termCode/:section/members');
    console.log('   User:', req.user);
    console.log('   Params:', req.params);
    console.log('   Body:', req.body);
    
    res.json({
        success: true,
        message: 'Add course members endpoint - Implementation pending'
    });
});

// DELETE /api/secure/teacher/courses/:termCode/:section/members - Remove members
router.delete('/teacher/courses/:termCode/:section/members', requireTeacher, (req, res) => {
    console.log('[SECURE-TEACHER] DELETE /api/secure/teacher/courses/:termCode/:section/members');
    console.log('   User:', req.user);
    console.log('   Params:', req.params);
    console.log('   Body:', req.body);
    
    res.json({
        success: true,
        message: 'Remove course members endpoint - Implementation pending'
    });
});

// POST /api/secure/teacher/signup-sheets - Create signup sheet
router.post('/teacher/signup-sheets', requireTeacher, (req, res) => {
    console.log('[SECURE-TEACHER] POST /api/secure/teacher/signup-sheets');
    console.log('   User:', req.user);
    console.log('   Body:', req.body);
    
    res.json({
        success: true,
        message: 'Create signup sheet endpoint - Implementation pending'
    });
});

// PUT /api/secure/teacher/signup-sheets/:id - Update signup sheet
router.put('/teacher/signup-sheets/:id', requireTeacher, (req, res) => {
    console.log('[SECURE-TEACHER] PUT /api/secure/teacher/signup-sheets/:id');
    console.log('   User:', req.user);
    console.log('   Params:', req.params);
    console.log('   Body:', req.body);
    
    res.json({
        success: true,
        message: 'Update signup sheet endpoint - Implementation pending'
    });
});

// DELETE /api/secure/teacher/signup-sheets/:id - Delete signup sheet
router.delete('/teacher/signup-sheets/:id', requireTeacher, (req, res) => {
    console.log('[SECURE-TEACHER] DELETE /api/secure/teacher/signup-sheets/:id');
    console.log('   User:', req.user);
    console.log('   Params:', req.params);
    
    res.json({
        success: true,
        message: 'Delete signup sheet endpoint - Implementation pending'
    });
});

// POST /api/secure/teacher/signup-sheets/:id/slots - Add time slots
router.post('/teacher/signup-sheets/:id/slots', requireTeacher, (req, res) => {
    console.log('[SECURE-TEACHER] POST /api/secure/teacher/signup-sheets/:id/slots');
    console.log('   User:', req.user);
    console.log('   Params:', req.params);
    console.log('   Body:', req.body);
    
    res.json({
        success: true,
        message: 'Add time slots endpoint - Implementation pending'
    });
});

// PUT /api/secure/teacher/signup-sheets/slots/:slotId - Modify slot
router.put('/teacher/signup-sheets/slots/:slotId', requireTeacher, (req, res) => {
    console.log('[SECURE-TEACHER] PUT /api/secure/teacher/signup-sheets/slots/:slotId');
    console.log('   User:', req.user);
    console.log('   Params:', req.params);
    console.log('   Body:', req.body);
    
    res.json({
        success: true,
        message: 'Modify slot endpoint - Implementation pending'
    });
});

// DELETE /api/secure/teacher/signup-sheets/slots/:slotId - Delete slot
router.delete('/teacher/signup-sheets/slots/:slotId', requireTeacher, (req, res) => {
    console.log('[SECURE-TEACHER] DELETE /api/secure/teacher/signup-sheets/slots/:slotId');
    console.log('   User:', req.user);
    console.log('   Params:', req.params);
    
    res.json({
        success: true,
        message: 'Delete slot endpoint - Implementation pending'
    });
});

// PUT /api/secure/teacher/grades/:userId - Grade student
router.put('/teacher/grades/:userId', requireTeacher, (req, res) => {
    console.log('[SECURE-TEACHER] PUT /api/secure/teacher/grades/:userId');
    console.log('   User:', req.user);
    console.log('   Params:', req.params);
    console.log('   Body:', req.body);
    
    res.json({
        success: true,
        message: 'Grade student endpoint - Implementation pending'
    });
});

// ============================================================================
// Course Management Routes (Stage 3 - Group 1+2: 16 points)
// Lab3 Constraints: termCode (1-9999), section (1-99), memberId (8 chars)
// ============================================================================

/**
 * 3.a - POST /api/secure/courses - Create new course (2 points)
 * Test items: 3.a.i (mechanism), 3.a.ii (validation), 3.a.iii (uniqueness)
 * Lab3 reuse: 100%
 * Accessible by: TAs and Admins
 */
router.post('/courses', requireTeacher, async (req, res) => {
    console.log('[SECURE-TEACHER] POST /api/secure/courses - Create Course');
    console.log('   User:', req.user.email, `(${req.user.role})`);
    
    try {
        const courseData = req.body;
        console.log('   Step 1: Starting validation...');
        
        // ===== 1. Validate course input (Lab3 validation) =====
        const validation = validateCourseInput(courseData);
        console.log('   Step 1: Validation result:', JSON.stringify(validation));
        
        if (!validation.isValid) {
            console.log('   [ERROR] Validation failed:', validation.errors);
            return res.status(400).json({
                success: false,
                error: 'Input validation failed',
                errors: validation.errors
            });
        }
        
        const { termCode, courseName, section } = validation.sanitizedData;
        console.log('   Step 2: Validated data - termCode:', termCode, 'section:', section, 'courseName:', courseName);
        
        // ===== 2. Check termCode + section + courseName uniqueness =====
        console.log('   Step 2: Reading courses data...');
        const courses = await dataManager.readData('courses');
        console.log('   Step 2: Found', courses.length, 'existing courses');
        
        const existingCourse = courses.find(c => 
            c.termCode === termCode && 
            c.section === section && 
            c.courseName === courseName
        );
        
        if (existingCourse) {
            console.log(`   [ERROR] Duplicate: termCode ${termCode}, section ${section}, courseName ${courseName}`);
            return res.status(409).json({
                success: false,
                error: 'Course already exists',
                message: `A course with termCode ${termCode}, section ${section}, and course name "${courseName}" already exists`
            });
        }
        
        console.log('   Step 3: No duplicate found, creating new course...');
        
        // ===== 3. Create new course =====
        const members = Array.isArray(courseData.members) ? courseData.members : [];
        const teacherId = courseData.teacherId || req.user.id;
        
        const newCourse = {
            id: generateId(),
            termCode,
            courseName,
            section,
            teacherId,
            members,
            createdBy: req.user.id,
            createdByRole: req.user.role,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        
        console.log('   Step 3: New course object created:', JSON.stringify(newCourse));
        
        courses.push(newCourse);
        console.log('   Step 4: Attempting to write data...');
        
        await dataManager.writeData('courses', courses);
        
        console.log(`   [SUCCESS] Course created: ${courseName} (term ${termCode}, section ${section})`);
        
        res.status(201).json({
            success: true,
            message: 'Course created successfully',
            data: newCourse
        });
        
    } catch (error) {
        console.error('[ERROR] [SECURE-TEACHER] Error creating course:', error);
        console.error('   Error stack:', error.stack);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * 3.d - POST /api/secure/courses/:id/members - Add members to course (3 points)
 * Test items: 3.d.i (mechanism), 3.d.ii (validation), 3.d.iii (duplicate check)
 * Lab3 reuse: 100% (lines 1544-1656 from server.js)
 */
router.post('/courses/:id/members', requireTeacher, async (req, res) => {
    console.log('[SECURE-TEACHER] POST /api/secure/courses/:id/members - Add Members');
    console.log('   User:', req.user.email, `(${req.user.role})`);
    console.log('   Course ID:', req.params.id);
    console.log('   Body:', req.body);
    
    try {
        const { id } = req.params;
        const { members } = req.body;
        
        // ===== 1. Validate request =====
        if (!members || !Array.isArray(members)) {
            return res.status(400).json({
                success: false,
                error: 'Invalid request',
                message: 'Request body must contain "members" array'
            });
        }
        
        if (members.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'Invalid request',
                message: 'Members array cannot be empty'
            });
        }
        
        // ===== 2. Find course =====
        const courses = await dataManager.readData('courses');
        const course = courses.find(c => c.id === id);
        
        if (!course) {
            console.log(`   [ERROR] Course not found: ${id}`);
            return res.status(404).json({
                success: false,
                error: 'Course not found',
                message: `Course with ID ${id} does not exist`
            });
        }
        
        // ===== 3. Validate all members =====
        const validationResults = [];
        const validMembers = [];
        
        for (let i = 0; i < members.length; i++) {
            const member = members[i];
            const validation = validateMemberInput(member);
            
            if (!validation.isValid) {
                validationResults.push({
                    index: i,
                    member: member,
                    errors: validation.errors
                });
            } else {
                // Check for duplicate within course
                const isDuplicate = course.members.some(m => 
                    m.memberId === validation.sanitizedData.memberId
                );
                
                if (isDuplicate) {
                    validationResults.push({
                        index: i,
                        member: member,
                        errors: [`Member with ID ${validation.sanitizedData.memberId} already exists in this course`]
                    });
                } else {
                    validMembers.push(validation.sanitizedData);
                }
            }
        }
        
        // ===== 4. Return validation errors if any =====
        if (validationResults.length > 0) {
            console.log(`   [ERROR] Validation failed for ${validationResults.length} member(s)`);
            return res.status(400).json({
                success: false,
                error: 'Member validation failed',
                details: validationResults
            });
        }
        
        // ===== 5. Add all valid members =====
        course.members.push(...validMembers);
        course.updatedAt = new Date().toISOString();
        
        await dataManager.writeData('courses', courses);
        
        console.log(`   [SUCCESS] Added ${validMembers.length} member(s) to course ${course.courseName}`);
        
        res.status(200).json({
            success: true,
            message: `Successfully added ${validMembers.length} member(s)`,
            data: {
                courseId: course.id,
                courseName: course.courseName,
                addedCount: validMembers.length,
                totalMembers: course.members.length
            }
        });
        
    } catch (error) {
        console.error('[ERROR] [SECURE-TEACHER] Error adding members:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * 3.c - DELETE /api/secure/courses/:id - Delete course (2 points)
 * Test items: 3.c.i (mechanism), 3.c.ii (signup sheet association check)
 * Lab3 reuse: 95% (lines 1490-1540 from server.js) + signup sheet check
 */
router.delete('/courses/:id', requireTeacher, async (req, res) => {
    console.log('[SECURE-TEACHER] DELETE /api/secure/courses/:id - Delete Course');
    console.log('   User:', req.user.email, `(${req.user.role})`);
    console.log('   Course ID:', req.params.id);
    
    try {
        const { id } = req.params;
        
        // ===== 1. Find course =====
        const courses = await dataManager.readData('courses');
        const courseIndex = courses.findIndex(c => c.id === id);
        
        if (courseIndex === -1) {
            console.log(`   [ERROR] Course not found: ${id}`);
            return res.status(404).json({
                success: false,
                error: 'Course not found',
                message: `Course with ID ${id} does not exist`
            });
        }
        
        const course = courses[courseIndex];
        
        // ===== 2. Check signup sheet associations (Business logic) =====
        const signupSheets = await dataManager.readData('signupSheets');
        const hasSignupSheets = signupSheets.some(sheet => sheet.courseId === id);
        
        if (hasSignupSheets) {
            console.log(`   [ERROR] Course has associated signup sheets`);
            return res.status(409).json({
                success: false,
                error: 'Cannot delete course',
                message: 'Course has associated signup sheets. Please delete all signup sheets first.'
            });
        }
        
        // ===== 3. Delete course =====
        courses.splice(courseIndex, 1);
        await dataManager.writeData('courses', courses);
        
        console.log(`   [SUCCESS] Course deleted: ${course.courseName} (term ${course.termCode}, section ${course.section})`);
        
        res.status(200).json({
            success: true,
            message: 'Course deleted successfully',
            data: {
                id: course.id,
                courseName: course.courseName,
                termCode: course.termCode,
                section: course.section
            }
        });
        
    } catch (error) {
        console.error('[ERROR] [SECURE-TEACHER] Error deleting course:');
        console.error('   Error name:', error.name);
        console.error('   Error message:', error.message);
        console.error('   Error stack:', error.stack);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * 3.e - DELETE /api/secure/courses/:id/members - Delete members from course (2 points)
 * Test items: 3.e.i (mechanism), 3.e.ii (validation), 3.e.iii (signup record check)
 * Lab3 reuse: 95% (lines 1705-1750 from server.js) + signup record check
 */
router.delete('/courses/:id/members', requireTeacher, async (req, res) => {
    console.log('[SECURE-TEACHER] DELETE /api/secure/courses/:id/members - Delete Members');
    console.log('   User:', req.user.email, `(${req.user.role})`);
    console.log('   Course ID:', req.params.id);
    console.log('   Body:', req.body);
    
    try {
        const { id } = req.params;
        const { memberIds } = req.body;
        
        // ===== 1. Validate request =====
        if (!memberIds || !Array.isArray(memberIds)) {
            return res.status(400).json({
                success: false,
                error: 'Invalid request',
                message: 'Request body must contain "memberIds" array'
            });
        }
        
        if (memberIds.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'Invalid request',
                message: 'MemberIds array cannot be empty'
            });
        }
        
        // ===== 2. Find course =====
        const courses = await dataManager.readData('courses');
        const course = courses.find(c => c.id === id);
        
        if (!course) {
            console.log(`   [ERROR] Course not found: ${id}`);
            return res.status(404).json({
                success: false,
                error: 'Course not found',
                message: `Course with ID ${id} does not exist`
            });
        }
        
        // ===== 3. Check signup records (Business logic) =====
        const signupSheets = await dataManager.readData('signupSheets');
        const courseSheets = signupSheets.filter(sheet => sheet.courseId === id);
        
        const membersWithSignups = [];
        for (const memberId of memberIds) {
            const hasSignups = courseSheets.some(sheet => 
                sheet.signups && sheet.signups.some(signup => signup.userId === memberId)
            );
            
            if (hasSignups) {
                membersWithSignups.push(memberId);
            }
        }
        
        if (membersWithSignups.length > 0) {
            console.log(`   [ERROR] Members have signup records: ${membersWithSignups.join(', ')}`);
            return res.status(409).json({
                success: false,
                error: 'Cannot delete members',
                message: 'Some members have signup records in this course',
                details: {
                    membersWithSignups: membersWithSignups
                }
            });
        }
        
        // ===== 4. Delete members =====
        const initialCount = course.members.length;
        course.members = course.members.filter(m => !memberIds.includes(m.memberId));
        const deletedCount = initialCount - course.members.length;
        
        if (deletedCount === 0) {
            console.log(`   [WARNING] No members found to delete`);
            return res.status(404).json({
                success: false,
                error: 'Members not found',
                message: 'None of the specified members exist in this course'
            });
        }
        
        course.updatedAt = new Date().toISOString();
        await dataManager.writeData('courses', courses);
        
        console.log(`   [SUCCESS] Deleted ${deletedCount} member(s) from course ${course.courseName}`);
        
        res.status(200).json({
            success: true,
            message: `Successfully deleted ${deletedCount} member(s)`,
            data: {
                courseId: course.id,
                courseName: course.courseName,
                deletedCount: deletedCount,
                remainingMembers: course.members.length
            }
        });
        
    } catch (error) {
        console.error('[ERROR] [SECURE-TEACHER] Error deleting members:');
        console.error('   Error name:', error.name);
        console.error('   Error message:', error.message);
        console.error('   Error stack:', error.stack);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * 3.b - PUT /api/secure/courses/:id - Modify course (2 points)
 * Test items: 3.b.i (mechanism), 3.b.ii (validation), 3.b.iii (association check), 3.b.iv (uniqueness)
 * Lab3 reuse: 30% (validation only) + new business logic
 */
router.put('/courses/:id', requireTeacher, async (req, res) => {
    console.log('[SECURE-TEACHER] PUT /api/secure/courses/:id - Modify Course');
    console.log('   User:', req.user.email, `(${req.user.role})`);
    console.log('   Course ID:', req.params.id);
    console.log('   Body:', JSON.stringify(req.body));
    
    try {
        const { id } = req.params;
        const updateData = req.body;
        
        console.log('   Step 1: Reading courses data...');
        
        // ===== 1. Find course =====
        const courses = await dataManager.readData('courses');
        console.log('   Step 1: Found', courses.length, 'courses');
        
        const course = courses.find(c => c.id === id);
        
        if (!course) {
            console.log(`   [ERROR] Course not found: ${id}`);
            return res.status(404).json({
                success: false,
                error: 'Course not found',
                message: `Course with ID ${id} does not exist`
            });
        }
        
        // ===== 2. Check signup sheet associations =====
        const signupSheets = await dataManager.readData('signupSheets');
        const hasSignupSheets = signupSheets.some(sheet => sheet.courseId === id);
        
        if (hasSignupSheets) {
            // If course has signup sheets, only allow courseName modification
            if (updateData.termCode !== undefined || updateData.section !== undefined) {
                console.log(`   [ERROR] Cannot modify termCode/section: course has signup sheets`);
                return res.status(409).json({
                    success: false,
                    error: 'Cannot modify course',
                    message: 'Course has associated signup sheets. Only courseName can be modified.'
                });
            }
        }
        
        // ===== 3. Validate input =====
        const validation = validateCourseInput({
            termCode: updateData.termCode !== undefined ? updateData.termCode : course.termCode,
            courseName: updateData.courseName !== undefined ? updateData.courseName : course.courseName,
            section: updateData.section !== undefined ? updateData.section : course.section
        });
        
        if (!validation.isValid) {
            console.log('   [ERROR] Validation failed:', validation.errors);
            return res.status(400).json({
                success: false,
                error: 'Invalid course data',
                details: validation.errors
            });
        }
        
        // ===== 4. Check uniqueness if termCode or section changed =====
        if (updateData.termCode !== undefined || updateData.section !== undefined) {
            const { termCode, section } = validation.sanitizedData;
            
            const duplicate = courses.find(c => 
                c.id !== id && c.termCode === termCode && c.section === section
            );
            
            if (duplicate) {
                console.log(`   [ERROR] Duplicate: termCode ${termCode}, section ${section}`);
                return res.status(409).json({
                    success: false,
                    error: 'Course already exists',
                    message: `Another course with termCode ${termCode} and section ${section} already exists`
                });
            }
        }
        
        // ===== 5. Update course =====
        if (updateData.termCode !== undefined) course.termCode = validation.sanitizedData.termCode;
        if (updateData.courseName !== undefined) course.courseName = validation.sanitizedData.courseName;
        if (updateData.section !== undefined) course.section = validation.sanitizedData.section;
        
        course.updatedAt = new Date().toISOString();
        course.updatedBy = req.user.id;
        course.updatedByRole = req.user.role;
        
        await dataManager.writeData('courses', courses);
        
        console.log(`   [SUCCESS] Course updated: ${course.courseName}`);
        
        res.status(200).json({
            success: true,
            message: 'Course updated successfully',
            data: course
        });
        
    } catch (error) {
        console.error('[ERROR] [SECURE-TEACHER] Error updating course:');
        console.error('   Error name:', error.name);
        console.error('   Error message:', error.message);
        console.error('   Error stack:', error.stack);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * 3.f - POST /api/secure/courses/:id/members/import - Import members from CSV (5 points)
 * Test items: 3.f.i (mechanism), 3.f.ii (validation), 3.f.iii (skip duplicates)
 * Lab3 reuse: 20% (validation only) + new CSV parsing
 */
router.post('/courses/:id/members/import', requireTeacher, async (req, res) => {
    console.log('[SECURE-TEACHER] POST /api/secure/courses/:id/members/import - Import CSV');
    console.log('   User:', req.user.email, `(${req.user.role})`);
    console.log('   Course ID:', req.params.id);
    console.log('   Body:', req.body);
    
    try {
        const { id } = req.params;
        const { csvData } = req.body;
        
        // ===== 1. Validate request =====
        if (!csvData || typeof csvData !== 'string') {
            return res.status(400).json({
                success: false,
                error: 'Invalid request',
                message: 'Request body must contain "csvData" as string'
            });
        }
        
        // ===== 2. Find course =====
        const courses = await dataManager.readData('courses');
        const course = courses.find(c => c.id === id);
        
        if (!course) {
            console.log(`   [ERROR] Course not found: ${id}`);
            return res.status(404).json({
                success: false,
                error: 'Course not found',
                message: `Course with ID ${id} does not exist`
            });
        }
        
        // ===== 3. Parse CSV =====
        const lines = csvData.trim().split('\n');
        
        if (lines.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'Invalid CSV',
                message: 'CSV data is empty'
            });
        }
        
        // Parse header
        const header = lines[0].split(',').map(h => h.trim());
        const requiredColumns = ['memberId', 'firstName', 'lastName', 'role'];
        const missingColumns = requiredColumns.filter(col => !header.includes(col));
        
        if (missingColumns.length > 0) {
            return res.status(400).json({
                success: false,
                error: 'Invalid CSV',
                message: `Missing required columns: ${missingColumns.join(', ')}`
            });
        }
        
        // Parse data rows
        const results = {
            total: lines.length - 1,
            added: 0,
            skipped: 0,
            errors: 0,
            details: []
        };
        
        for (let i = 1; i < lines.length; i++) {
            const line = lines[i].trim();
            if (!line) continue;
            
            const values = line.split(',').map(v => v.trim());
            const member = {};
            
            header.forEach((col, idx) => {
                member[col] = values[idx];
            });
            
            // Validate member
            const validation = validateMemberInput(member);
            
            if (!validation.isValid) {
                results.errors++;
                results.details.push({
                    line: i + 1,
                    member: member,
                    status: 'error',
                    errors: validation.errors
                });
                continue;
            }
            
            // Check for duplicate
            const isDuplicate = course.members.some(m => 
                m.memberId === validation.sanitizedData.memberId
            );
            
            if (isDuplicate) {
                results.skipped++;
                results.details.push({
                    line: i + 1,
                    member: validation.sanitizedData,
                    status: 'skipped',
                    reason: 'Member already exists in course'
                });
                continue;
            }
            
            // Add member
            course.members.push(validation.sanitizedData);
            results.added++;
            results.details.push({
                line: i + 1,
                member: validation.sanitizedData,
                status: 'added'
            });
        }
        
        // ===== 4. Save changes =====
        if (results.added > 0) {
            course.updatedAt = new Date().toISOString();
            await dataManager.writeData('courses', courses);
        }
        
        console.log(`   [SUCCESS] Import complete: ${results.added} added, ${results.skipped} skipped, ${results.errors} errors`);
        
        res.status(200).json({
            success: true,
            message: `Import complete: ${results.added} member(s) added`,
            data: {
                courseId: course.id,
                courseName: course.courseName,
                totalMembers: course.members.length,
                importResults: results
            }
        });
        
    } catch (error) {
        console.error('[ERROR] [SECURE-TEACHER] Error importing CSV:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

// ============================================================================
// GROUP 3: SIGNUP SHEET MANAGEMENT (9 points)
// ============================================================================

/**
 * 3.g - POST /api/secure/signup-sheets - Add signup sheet (2 points)
 * Test items: 3.g.i (select course), 3.g.ii (add sheet), 3.g.iii (uniqueness)
 * Lab3 reuse: 90% (POST /signup-sheets) + assignmentName uniqueness check
 */
router.post('/signup-sheets', requireTeacher, async (req, res) => {
    console.log('[SECURE-TEACHER] POST /api/secure/signup-sheets - Add Signup Sheet');
    console.log('   User:', req.user.email, `(${req.user.role})`);
    console.log('   Request Body:', JSON.stringify(req.body));
    console.log('   Request Body Keys:', Object.keys(req.body));
    console.log('   Request Body Values:', Object.values(req.body));
    console.log('   termCode type:', typeof req.body.termCode, 'value:', req.body.termCode);
    console.log('   section type:', typeof req.body.section, 'value:', req.body.section);
    console.log('   assignmentName type:', typeof req.body.assignmentName, 'value:', req.body.assignmentName);
    
    try {
        const sheetData = req.body;
        
        // ===== 1. Validate input =====
        const { validateSignupSheetInput } = require('../utils/validation');
        const validation = validateSignupSheetInput(sheetData);
        
        console.log('   Validation result:', JSON.stringify(validation));
        
        if (!validation.isValid) {
            console.log('   ERROR: Validation failed:', validation.errors);
            return res.status(400).json({
                success: false,
                error: 'Invalid signup sheet data',
                details: validation.errors
            });
        }
        
        const { termCode, section, assignmentName, notBefore, notAfter } = validation.sanitizedData;
        
        // ===== 2. Check if course exists =====
        const courses = await dataManager.readData('courses');
        const course = courses.find(c => c.termCode === termCode && c.section === section);
        
        if (!course) {
            console.log(`   [ERROR] Course not found: termCode ${termCode}, section ${section}`);
            return res.status(404).json({
                success: false,
                error: 'Course not found',
                message: `Course with term code ${termCode} and section ${section} does not exist`
            });
        }
        
        // ===== 3. Check assignmentName uniqueness (Lab4 NEW) =====
        const signupSheets = await dataManager.readData('signupSheets');
        const duplicateSheet = signupSheets.find(s => 
            s.termCode === termCode && 
            s.section === section && 
            s.assignmentName === assignmentName
        );
        
        if (duplicateSheet) {
            console.log(`   [ERROR] Duplicate assignment name: ${assignmentName}`);
            return res.status(409).json({
                success: false,
                error: 'Duplicate assignment name',
                message: `A signup sheet with assignment name "${assignmentName}" already exists for this course`
            });
        }
        
        // ===== 4. Create new signup sheet =====
        const { generateId } = require('../utils/validation');
        const newSheet = {
            id: generateId(),
            courseId: course.id, // Lab4: Link to course
            termCode,
            section,
            assignmentName,
            notBefore: notBefore || null,
            notAfter: notAfter || null,
            slots: [],
            createdBy: req.user.id,
            createdByRole: req.user.role,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        
        signupSheets.push(newSheet);
        await dataManager.writeData('signupSheets', signupSheets);
        
        console.log(`   [SUCCESS] Signup sheet created: ${assignmentName} (course: ${course.courseName})`);
        
        res.status(201).json({
            success: true,
            message: 'Signup sheet created successfully',
            data: newSheet
        });
        
    } catch (error) {
        console.error('[ERROR] [SECURE-TEACHER] Error creating signup sheet:');
        console.error('   Error name:', error.name);
        console.error('   Error message:', error.message);
        console.error('   Error stack:', error.stack);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * 3.h - DELETE /api/secure/signup-sheets/:id - Delete signup sheet (2 points)
 * Test items: 3.h.i (select sheet), 3.h.ii (delete), 3.h.iii (has signups check)
 * Lab3 reuse: 60% (DELETE /signup-sheets) + signup check
 */
router.delete('/signup-sheets/:id', requireTeacher, async (req, res) => {
    console.log('[SECURE-TEACHER] DELETE /api/secure/signup-sheets/:id - Delete Signup Sheet');
    console.log('   User:', req.user.email, `(${req.user.role})`);
    console.log('   Sheet ID:', req.params.id);
    
    try {
        const { id } = req.params;
        
        // ===== 1. Find signup sheet =====
        const signupSheets = await dataManager.readData('signupSheets');
        const sheetIndex = signupSheets.findIndex(s => s.id === id);
        
        if (sheetIndex === -1) {
            console.log(`   [ERROR] Signup sheet not found: ${id}`);
            return res.status(404).json({
                success: false,
                error: 'Signup sheet not found',
                message: `Signup sheet with ID ${id} does not exist`
            });
        }
        
        const sheet = signupSheets[sheetIndex];
        
        // ===== 2. Check if any slots have signups (Lab4 NEW) =====
        if (sheet.slots && sheet.slots.length > 0) {
            const hasSignups = sheet.slots.some(slot => 
                slot.signedUpMembers && slot.signedUpMembers.length > 0
            );
            
            if (hasSignups) {
                console.log(`   [ERROR] Cannot delete: sheet has slots with signups`);
                return res.status(409).json({
                    success: false,
                    error: 'Cannot delete signup sheet',
                    message: 'Signup sheet has slots with sign-ups. Please remove all sign-ups first.'
                });
            }
        }
        
        // ===== 3. Delete signup sheet =====
        signupSheets.splice(sheetIndex, 1);
        await dataManager.writeData('signupSheets', signupSheets);
        
        console.log(`   [SUCCESS] Signup sheet deleted: ${sheet.assignmentName}`);
        
        res.status(200).json({
            success: true,
            message: 'Signup sheet deleted successfully',
            data: {
                id: sheet.id,
                assignmentName: sheet.assignmentName,
                termCode: sheet.termCode,
                section: sheet.section
            }
        });
        
    } catch (error) {
        console.error('[ERROR] [SECURE-TEACHER] Error deleting signup sheet:');
        console.error('   Error name:', error.name);
        console.error('   Error message:', error.message);
        console.error('   Error stack:', error.stack);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * 3.i - POST /api/secure/signup-sheets/:id/slots - Add slots (5 points)
 * Test items: 3.i.i (select sheet), 3.i.ii (add slots), 3.i.iii (overlap check)
 * Lab3 reuse: 80% (POST /signup-sheets/:id/slots) + overlap detection
 */
router.post('/signup-sheets/:id/slots', requireTeacher, async (req, res) => {
    console.log('[SECURE-TEACHER] POST /api/secure/signup-sheets/:id/slots - Add Slots');
    console.log('   User:', req.user.email, `(${req.user.role})`);
    console.log('   Sheet ID:', req.params.id);
    console.log('   Body:', JSON.stringify(req.body));
    
    try {
        const { id } = req.params;
        const slotData = req.body;
        
        // ===== 1. Validate slot input =====
        const { validateSlotInput } = require('../utils/validation');
        const validation = validateSlotInput(slotData);
        
        if (!validation.isValid) {
            console.log('   [ERROR] Validation failed:', validation.errors);
            return res.status(400).json({
                success: false,
                error: 'Invalid slot data',
                details: validation.errors
            });
        }
        
        const { start, slotDuration, numSlots, maxMembers } = validation.sanitizedData;
        
        // ===== 2. Find signup sheet =====
        const signupSheets = await dataManager.readData('signupSheets');
        const sheet = signupSheets.find(s => s.id === id);
        
        if (!sheet) {
            console.log(`   [ERROR] Signup sheet not found: ${id}`);
            return res.status(404).json({
                success: false,
                error: 'Signup sheet not found',
                message: `Signup sheet with ID ${id} does not exist`
            });
        }
        
        // Initialize slots array if not exists
        if (!sheet.slots) {
            sheet.slots = [];
        }
        
        // ===== 3. Generate new slots =====
        const { generateId } = require('../utils/validation');
        const newSlots = [];
        const startTime = new Date(start);
        
        for (let i = 0; i < numSlots; i++) {
            const slotStart = new Date(startTime.getTime() + (i * slotDuration * 60 * 1000));
            const slotEnd = new Date(slotStart.getTime() + (slotDuration * 60 * 1000));
            
            const newSlot = {
                id: generateId(),
                slotNumber: sheet.slots.length + i + 1,
                start: slotStart.toISOString(),
                end: slotEnd.toISOString(),
                duration: slotDuration,
                maxMembers: maxMembers,
                signedUpMembers: [],
                createdAt: new Date().toISOString()
            };
            
            newSlots.push(newSlot);
        }
        
        // ===== 4. Check for time overlaps (Lab4 NEW) =====
        const { checkSlotOverlap } = require('../utils/validation');
        const overlapCheck = checkSlotOverlap(sheet.slots, newSlots);
        
        if (overlapCheck.hasOverlap) {
            console.log('   [ERROR] Slot time overlap detected');
            return res.status(409).json({
                success: false,
                error: 'Slot time overlap',
                message: 'One or more new slots overlap with existing slots',
                details: overlapCheck.overlappingSlots
            });
        }
        
        // ===== 5. Add slots to sheet =====
        sheet.slots.push(...newSlots);
        sheet.updatedAt = new Date().toISOString();
        await dataManager.writeData('signupSheets', signupSheets);
        
        console.log(`   [SUCCESS] Added ${numSlots} slot(s) to ${sheet.assignmentName}`);
        
        res.status(201).json({
            success: true,
            message: `Successfully added ${numSlots} slot(s)`,
            data: {
                sheetId: sheet.id,
                assignmentName: sheet.assignmentName,
                totalSlots: sheet.slots.length,
                addedSlots: newSlots
            }
        });
        
    } catch (error) {
        console.error('[ERROR] [SECURE-TEACHER] Error adding slots:');
        console.error('   Error name:', error.name);
        console.error('   Error message:', error.message);
        console.error('   Error stack:', error.stack);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
            message: error.message
        });
    }
});

// ============================================================================
// 3.j: Modify Slot in Signup Sheet
// ============================================================================

/**
 * PUT /api/secure/signup-sheets/:sheetId/slots/:slotId
 * Modify an existing slot in a signup sheet
 * Requirements:
 * - 3.j.i: Ability to select a slot for modification
 * - 3.j.ii: If new slot times overlap with other slots, modification must fail
 * - 3.j.iii: If new maxMembers < existing signup count, modification must fail
 * Auth: Teacher only
 */
router.put('/signup-sheets/:sheetId/slots/:slotId', requireTeacher, async (req, res) => {
    try {
        const { sheetId, slotId } = req.params;
        const updates = req.body;

        console.log(`[PUT /signup-sheets/${sheetId}/slots/${slotId}] Teacher: ${req.user.username}`);
        console.log('[PUT /signup-sheets/:sheetId/slots/:slotId] Updates:', updates);

        // Validate URL parameters
        if (!sheetId || !slotId) {
            return res.status(400).json({
                error: 'Bad request',
                message: 'sheetId and slotId are required'
            });
        }

        // Validate at least one field is provided for update
        if (!updates.start && updates.slotDuration === undefined && updates.maxMembers === undefined) {
            return res.status(400).json({
                error: 'Bad request',
                message: 'At least one field (start, slotDuration, maxMembers) must be provided for update'
            });
        }

        // Validate update input
        const validation = validation_utils.validateSlotUpdateInput(updates);
        if (!validation.valid) {
            return res.status(400).json({
                error: 'Validation failed',
                message: validation.errors.join('; ')
            });
        }

        // Read signup sheets data
        const signupSheets = await dataManager.readData('signupSheets');
        
        // Find the signup sheet
        const sheet = signupSheets.find(s => s.id === sheetId);
        if (!sheet) {
            return res.status(404).json({
                error: 'Not found',
                message: `Signup sheet with ID '${sheetId}' not found`
            });
        }

        // Find the slot
        const slotIndex = sheet.slots.findIndex(s => s.id === slotId);
        if (slotIndex === -1) {
            return res.status(404).json({
                error: 'Not found',
                message: `Slot with ID '${slotId}' not found in signup sheet '${sheetId}'`
            });
        }

        const currentSlot = sheet.slots[slotIndex];

        // Prepare updated slot (merge with existing values)
        // Note: Group 3 uses 'duration' field, but validation uses 'slotDuration'
        // Normalize to use both for compatibility
        const updatedSlot = {
            ...currentSlot,
            ...validation.sanitized
        };
        
        // Ensure duration field is synchronized with slotDuration for compatibility
        if (validation.sanitized.slotDuration !== undefined) {
            updatedSlot.duration = validation.sanitized.slotDuration;
        }

        // Recalculate end time if start or slotDuration changed
        if (validation.sanitized.start !== undefined || validation.sanitized.slotDuration !== undefined) {
            const slotStartTime = new Date(updatedSlot.start);
            const effectiveDuration = updatedSlot.slotDuration || updatedSlot.duration;
            const slotEndTime = new Date(slotStartTime.getTime() + (effectiveDuration * 60 * 1000));
            updatedSlot.end = slotEndTime.toISOString();
        }

        // Get the effective slot duration for overlap checking
        const effectiveSlotDuration = updatedSlot.slotDuration || updatedSlot.duration;

        // Check for time overlap if start or slotDuration is being updated
        if (updates.start !== undefined || updates.slotDuration !== undefined) {
            console.log('[PUT /signup-sheets/:sheetId/slots/:slotId] Checking overlap...');
            console.log('  updatedSlot:', { start: updatedSlot.start, duration: effectiveSlotDuration });
            console.log('  all slots:', sheet.slots.map(s => ({ id: s.id, start: s.start, duration: s.duration || s.slotDuration })));
            
            const overlapCheck = validation_utils.checkSlotOverlapExcluding(
                sheet.slots,
                updatedSlot.start,
                effectiveSlotDuration,
                slotId
            );

            console.log('  overlapCheck:', overlapCheck);

            if (overlapCheck.hasOverlap) {
                return res.status(409).json({
                    error: 'Conflict',
                    message: 'The new slot times overlap with existing slots',
                    overlappingSlots: overlapCheck.overlappingSlots.map(s => ({
                        id: s.id,
                        start: s.start,
                        slotDuration: s.slotDuration
                    }))
                });
            }
        }

        // Check signup count if maxMembers is being reduced (3.j.iii)
        if (updates.maxMembers !== undefined) {
            // Read signups data (defensive: Group 5 may not be implemented yet)
            let signups = [];
            try {
                signups = await dataManager.readData('signups');
            } catch (error) {
                console.log('[PUT /signup-sheets/:sheetId/slots/:slotId] signups.json not found, treating as no signups');
                signups = [];
            }

            // Count existing signups for this slot
            const slotSignups = signups.filter(signup => 
                signup.signupSheetId === sheetId && signup.slotId === slotId
            );
            const currentSignupCount = slotSignups.length;

            if (updatedSlot.maxMembers < currentSignupCount) {
                return res.status(409).json({
                    error: 'Conflict',
                    message: `Cannot reduce maxMembers to ${updatedSlot.maxMembers}: ${currentSignupCount} students are already signed up for this slot`,
                    currentSignupCount,
                    requestedMaxMembers: updatedSlot.maxMembers
                });
            }
        }

        // Update the slot
        sheet.slots[slotIndex] = updatedSlot;

        // Write updated data
        await dataManager.writeData('signupSheets', signupSheets);

        console.log(`[PUT /signup-sheets/${sheetId}/slots/${slotId}] Slot updated successfully`);

        res.status(200).json({
            message: 'Slot updated successfully',
            slot: updatedSlot
        });

    } catch (error) {
        console.error('[PUT /signup-sheets/:sheetId/slots/:slotId] Error:', error);
        res.status(500).json({
            error: 'Internal server error',
            message: error.message
        });
    }
});

// ============================================================================
// 3.k: Delete Slot from Signup Sheet
// ============================================================================

/**
 * DELETE /api/secure/signup-sheets/:sheetId/slots/:slotId
 * Delete a slot from a signup sheet
 * Requirements:
 * - 3.k.i: Ability to select a slot for deletion
 * - 3.k.ii: If there are existing signups, deletion must fail
 * Auth: Teacher only
 */
router.delete('/signup-sheets/:sheetId/slots/:slotId', requireTeacher, async (req, res) => {
    try {
        const { sheetId, slotId } = req.params;

        console.log(`[DELETE /signup-sheets/${sheetId}/slots/${slotId}] Teacher: ${req.user.username}`);

        // Validate URL parameters
        if (!sheetId || !slotId) {
            return res.status(400).json({
                error: 'Bad request',
                message: 'sheetId and slotId are required'
            });
        }

        // Read signup sheets data
        const signupSheets = await dataManager.readData('signupSheets');
        
        // Find the signup sheet
        const sheet = signupSheets.find(s => s.id === sheetId);
        if (!sheet) {
            return res.status(404).json({
                error: 'Not found',
                message: `Signup sheet with ID '${sheetId}' not found`
            });
        }

        // Find the slot
        const slotIndex = sheet.slots.findIndex(s => s.id === slotId);
        if (slotIndex === -1) {
            return res.status(404).json({
                error: 'Not found',
                message: `Slot with ID '${slotId}' not found in signup sheet '${sheetId}'`
            });
        }

        // Check if slot has any signups (3.k.ii)
        // Defensive: Group 5 may not be implemented yet
        let signups = [];
        try {
            signups = await dataManager.readData('signups');
        } catch (error) {
            console.log('[DELETE /signup-sheets/:sheetId/slots/:slotId] signups.json not found, treating as no signups');
            signups = [];
        }

        const slotSignups = signups.filter(signup => 
            signup.signupSheetId === sheetId && signup.slotId === slotId
        );

        if (slotSignups.length > 0) {
            return res.status(409).json({
                error: 'Conflict',
                message: `Cannot delete slot: ${slotSignups.length} student(s) are signed up for this slot`,
                signupCount: slotSignups.length
            });
        }

        // Delete the slot
        const deletedSlot = sheet.slots[slotIndex];
        sheet.slots.splice(slotIndex, 1);

        // Write updated data
        await dataManager.writeData('signupSheets', signupSheets);

        console.log(`[DELETE /signup-sheets/${sheetId}/slots/${slotId}] Slot deleted successfully`);

        res.status(200).json({
            message: 'Slot deleted successfully',
            deletedSlot: {
                id: deletedSlot.id,
                start: deletedSlot.start,
                slotDuration: deletedSlot.slotDuration,
                maxMembers: deletedSlot.maxMembers
            }
        });

    } catch (error) {
        console.error('[DELETE /signup-sheets/:sheetId/slots/:slotId] Error:', error);
        res.status(500).json({
            error: 'Internal server error',
            message: error.message
        });
    }
});

// ========================================
// GROUP 5: STUDENT SIGNUP API (4.a-4.d)
// ========================================

/**
 * POST /api/secure/signups
 * Student signs up for a time slot (4.c)
 * Requirements:
 * - Student must be a member of the course
 * - Slot must not be full (memberCount < maxMembers)
 * - Cannot sign up for same slot twice
 * - Must sign up at least 1 hour before slot start time
 * - Student can sign up for multiple slots (no time conflict check required)
 */
router.post('/signups', async (req, res) => {
    console.log('[POST /signups] Request body:', req.body);
    console.log('[POST /signups] Authenticated user:', req.user);

    try {
        const { sheetId, slotId } = req.body;
        const userId = req.user.email;

        // Validate input
        const validation = validateSignupInput({ sheetId, slotId });
        if (!validation.isValid) {
            console.log('[POST /signups] Validation failed:', validation.errors);
            return res.status(400).json({
                error: 'Invalid input',
                details: validation.errors
            });
        }

        // Read data
        const sheets = await dataManager.readData('signupSheets');
        const courses = await dataManager.readData('courses');
        const signupsData = await dataManager.readData('signups');
        const signups = signupsData.signups || [];

        // Find sheet
        const sheet = sheets.find(s => s.id === sheetId);
        if (!sheet) {
            console.log('[POST /signups] Sheet not found:', sheetId);
            return res.status(404).json({
                error: 'Sheet not found',
                details: [`Sheet with ID '${sheetId}' does not exist`]
            });
        }

        // Find course
        const course = courses.find(c => c.id === sheet.courseId);
        if (!course) {
            console.log('[POST /signups] Course not found:', sheet.courseId);
            return res.status(404).json({
                error: 'Course not found',
                details: [`Course with ID '${sheet.courseId}' does not exist`]
            });
        }

        // Check if user is a member of the course
        const isMember = course.members && course.members.includes(userId);
        if (!isMember) {
            console.log('[POST /signups] User not a member of course:', userId);
            return res.status(403).json({
                error: 'Forbidden',
                details: ['You must be a member of this course to sign up for slots']
            });
        }

        // Find slot
        const slot = sheet.slots.find(s => s.id === slotId);
        if (!slot) {
            console.log('[POST /signups] Slot not found:', slotId);
            return res.status(404).json({
                error: 'Slot not found',
                details: [`Slot with ID '${slotId}' does not exist in this sheet`]
            });
        }

        // Check slot availability (1-hour rule, duplicate, capacity)
        const availabilityCheck = checkSlotAvailability(slot, signups, userId, sheetId);
        if (!availabilityCheck.isAvailable) {
            console.log('[POST /signups] Slot not available:', availabilityCheck.reason);
            return res.status(409).json({
                error: 'Slot not available',
                details: [availabilityCheck.reason]
            });
        }

        // Create signup record
        const newSignup = {
            id: `signup_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            sheetId: sheetId,
            slotId: slotId,
            userId: userId,
            studentInfo: {
                firstName: req.user.firstName || '',
                lastName: req.user.lastName || '',
                userName: userId
            },
            signupTime: new Date().toISOString(),
            status: 'active',
            grade: null
        };

        // Update slot memberCount
        slot.memberCount = (slot.memberCount || 0) + 1;

        // Save data
        signups.push(newSignup);
        await dataManager.writeData('signups', { signups });
        await dataManager.writeData('signupSheets', sheets);

        console.log('[POST /signups] Signup created successfully:', newSignup.id);

        res.status(200).json({
            message: 'Successfully signed up for slot',
            signup: {
                id: newSignup.id,
                sheetId: newSignup.sheetId,
                slotId: newSignup.slotId,
                signupTime: newSignup.signupTime,
                slotInfo: {
                    start: slot.start,
                    duration: slot.slotDuration,
                    location: sheet.location || 'Not specified'
                }
            }
        });

    } catch (error) {
        console.error('[POST /signups] Error:', error);
        res.status(500).json({
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * DELETE /api/secure/signups/:signupId
 * Student cancels their signup (4.d)
 * Requirements:
 * - Student can only cancel their own signup
 * - Must cancel at least 2 hours before slot start time
 * - Updates slot memberCount
 */
router.delete('/signups/:signupId', async (req, res) => {
    console.log('[DELETE /signups/:signupId] Request params:', req.params);
    console.log('[DELETE /signups/:signupId] Authenticated user:', req.user);

    try {
        const { signupId } = req.params;
        const userId = req.user.email;

        // Read data
        const signupsData = await dataManager.readData('signups');
        const signups = signupsData.signups || [];
        const sheets = await dataManager.readData('signupSheets');

        // Find signup
        const signupIndex = signups.findIndex(s => s.id === signupId);
        if (signupIndex === -1) {
            console.log('[DELETE /signups/:signupId] Signup not found:', signupId);
            return res.status(404).json({
                error: 'Signup not found',
                details: [`Signup with ID '${signupId}' does not exist`]
            });
        }

        const signup = signups[signupIndex];

        // Check ownership
        if (signup.userId !== userId) {
            console.log('[DELETE /signups/:signupId] User does not own signup');
            return res.status(403).json({
                error: 'Forbidden',
                details: ['You can only cancel your own signups']
            });
        }

        // Check if already cancelled
        if (signup.status === 'cancelled') {
            console.log('[DELETE /signups/:signupId] Signup already cancelled');
            return res.status(409).json({
                error: 'Signup already cancelled',
                details: ['This signup has already been cancelled']
            });
        }

        // Find sheet and slot
        const sheet = sheets.find(s => s.id === signup.sheetId);
        if (!sheet) {
            console.log('[DELETE /signups/:signupId] Sheet not found:', signup.sheetId);
            return res.status(404).json({
                error: 'Sheet not found',
                details: [`Sheet with ID '${signup.sheetId}' does not exist`]
            });
        }

        const slot = sheet.slots.find(s => s.id === signup.slotId);
        if (!slot) {
            console.log('[DELETE /signups/:signupId] Slot not found:', signup.slotId);
            return res.status(404).json({
                error: 'Slot not found',
                details: [`Slot with ID '${signup.slotId}' does not exist`]
            });
        }

        // Check 2-hour cancellation rule
        const eligibilityCheck = checkCancellationEligibility(slot);
        if (!eligibilityCheck.canCancel) {
            console.log('[DELETE /signups/:signupId] Cancellation not allowed:', eligibilityCheck.reason);
            return res.status(409).json({
                error: 'Cancellation not allowed',
                details: [eligibilityCheck.reason]
            });
        }

        // Update signup status
        signup.status = 'cancelled';
        signup.cancelTime = new Date().toISOString();

        // Update slot memberCount
        slot.memberCount = Math.max(0, (slot.memberCount || 0) - 1);

        // Save data
        await dataManager.writeData('signups', { signups });
        await dataManager.writeData('signupSheets', sheets);

        console.log('[DELETE /signups/:signupId] Signup cancelled successfully:', signupId);

        res.status(200).json({
            message: 'Signup cancelled successfully',
            signup: {
                id: signup.id,
                status: signup.status,
                cancelTime: signup.cancelTime
            }
        });

    } catch (error) {
        console.error('[DELETE /signups/:signupId] Error:', error);
        res.status(500).json({
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * GET /api/secure/my-signups
 * View all signups for the current student (4.a)
 * Returns:
 * - All active and cancelled signups for the user
 * - Includes sheet info, slot info, and grade info
 */
router.get('/my-signups', async (req, res) => {
    console.log('[GET /my-signups] Authenticated user:', req.user);

    try {
        const userId = req.user.id; // Use user.id to match signups.json

        // Read data
        const signupsData = await dataManager.readData('signups');
        const signups = signupsData.signups || signupsData || []; // Handle both formats
        const sheets = await dataManager.readData('signupSheets');
        const courses = await dataManager.readData('courses');
        const users = await dataManager.readData('users'); // Read users for teacher info

        console.log('[GET /my-signups] User ID:', userId);
        console.log('[GET /my-signups] Total signups in DB:', signups.length);

        // Filter user's signups
        const userSignups = signups.filter(s => s.userId === userId);
        console.log('[GET /my-signups] User signups found:', userSignups.length);

        // Enrich with sheet and slot information
        const enrichedSignups = userSignups.map(signup => {
            const sheet = sheets.find(s => s.id === signup.sheetId);
            if (!sheet) {
                console.warn(`[WARN] Sheet not found for signup ${signup.id}`);
                return null;
            }

            const slot = sheet.slots.find(s => s.id === signup.slotId);
            if (!slot) {
                console.warn(`[WARN] Slot not found for signup ${signup.id}`);
                return null;
            }

            const course = courses.find(c => c.id === sheet.courseId);
            
            // Get teacher info
            const teacher = course ? users.find(u => u.id === course.teacherId) : null;

            return {
                id: signup.id,
                status: signup.status,
                signupTime: signup.signupTime,
                cancelTime: signup.cancelTime || null,
                sheet: {
                    id: sheet.id,
                    name: sheet.assignmentName || 'Untitled',
                    location: course ? course.location : 'Not specified',
                    courseId: sheet.courseId,
                    courseCode: sheet.courseCode || (course ? course.courseCode : 'N/A'), // Add courseCode
                    courseName: course ? course.courseName : 'Unknown',
                    teacherName: teacher ? teacher.name : 'Unknown Teacher' // Add teacherName
                },
                slot: {
                    id: slot.id,
                    start: slot.start,
                    duration: slot.duration || 30,
                    maxMembers: slot.maxMembers,
                    currentMembers: slot.signedUpMembers ? slot.signedUpMembers.length : 0
                },
                grade: signup.grade || null,
                comment: signup.comment || null // Add comment field
            };
        }).filter(s => s !== null);

        console.log('[GET /my-signups] Found signups:', enrichedSignups.length);

        res.status(200).json({
            signups: enrichedSignups
        });

    } catch (error) {
        console.error('[GET /my-signups] Error:', error);
        res.status(500).json({
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * GET /api/secure/available-slots
 * View all available slots for courses the student is a member of (4.b)
 * Query params:
 * - courseId (optional): Filter by specific course
 * Returns:
 * - All slots that are:
 *   - At least 1 hour in the future
 *   - Not full (memberCount < maxMembers)
 *   - Not already signed up by this user
 *   - In courses the user is a member of
 */
router.get('/available-slots', async (req, res) => {
    console.log('[GET /available-slots] Authenticated user:', req.user);
    console.log('[GET /available-slots] Query params:', req.query);

    try {
        const userId = req.user.email;
        const { courseId } = req.query;

        // Read data
        const sheets = await dataManager.readData('signupSheets');
        const courses = await dataManager.readData('courses');
        const signupsData = await dataManager.readData('signups');
        const signups = signupsData.signups || [];

        // Get user's active signups
        const userSignups = signups.filter(s => s.userId === userId && s.status === 'active');

        // Find courses user is a member of
        let userCourses = courses.filter(c => c.members && c.members.includes(userId));

        // Apply courseId filter if provided
        if (courseId) {
            userCourses = userCourses.filter(c => c.id === courseId);
        }

        const userCourseIds = userCourses.map(c => c.id);

        // Collect available slots
        const availableSlots = [];
        const now = new Date();
        const oneHourFromNow = new Date(now.getTime() + 60 * 60 * 1000);

        for (const sheet of sheets) {
            // Skip if not in user's courses
            if (!userCourseIds.includes(sheet.courseId)) continue;

            const course = courses.find(c => c.id === sheet.courseId);

            for (const slot of sheet.slots) {
                const slotStart = new Date(slot.start);

                // Check if slot is at least 1 hour in the future
                if (slotStart <= oneHourFromNow) continue;

                // Check if slot is not full
                const currentMembers = slot.memberCount || 0;
                if (currentMembers >= slot.maxMembers) continue;

                // Check if user already signed up for this slot
                const alreadySignedUp = userSignups.some(s => 
                    s.sheetId === sheet.id && s.slotId === slot.id
                );
                if (alreadySignedUp) continue;

                // Slot is available
                availableSlots.push({
                    sheet: {
                        id: sheet.id,
                        name: sheet.name,
                        location: sheet.location || 'Not specified',
                        courseId: sheet.courseId,
                        courseName: course ? course.name : 'Unknown'
                    },
                    slot: {
                        id: slot.id,
                        start: slot.start,
                        duration: slot.slotDuration,
                        maxMembers: slot.maxMembers,
                        currentMembers: currentMembers,
                        availableSpots: slot.maxMembers - currentMembers
                    }
                });
            }
        }

        // Sort by start time
        availableSlots.sort((a, b) => 
            new Date(a.slot.start) - new Date(b.slot.start)
        );

        console.log('[GET /available-slots] Found available slots:', availableSlots.length);

        res.status(200).json({
            availableSlots: availableSlots
        });

    } catch (error) {
        console.error('[GET /available-slots] Error:', error);
        res.status(500).json({
            error: 'Internal server error',
            message: error.message
        });
    }
});

// ========================================
// GROUP 5: GRADING MODE API (3.l-3.q)
// ========================================

/**
 * GET /api/secure/grading/sheets/:sheetId/current-slot
 * Get the current time slot for grading mode (3.l)
 * Logic:
 * - Find the slot where start <= now
 * - Return the last (most recent) slot that matches
 * - If no slot matches, return the first slot
 * - Include all signups with student names and grades
 */
router.get('/grading/sheets/:sheetId/current-slot', async (req, res) => {
    console.log('[GET /grading/sheets/:sheetId/current-slot] Request params:', req.params);
    console.log('[GET /grading/sheets/:sheetId/current-slot] Authenticated user:', req.user);

    try {
        const { sheetId } = req.params;

        // Check if user is TA (role check)
        if (req.user.role !== 'teacher') {
            console.log('[GET /grading/sheets/:sheetId/current-slot] User is not a TA');
            return res.status(403).json({
                error: 'Forbidden',
                details: ['Only TAs can access grading mode']
            });
        }

        // Read data
        const sheets = await dataManager.readData('signupSheets');
        const signupsData = await dataManager.readData('signups');
        // signups.json is an array, not an object with signups property
        const signups = Array.isArray(signupsData) ? signupsData : (signupsData.signups || []);

        // Find sheet
        const sheet = sheets.find(s => s.id === sheetId);
        if (!sheet) {
            console.log('[GET /grading/sheets/:sheetId/current-slot] Sheet not found:', sheetId);
            return res.status(404).json({
                error: 'Sheet not found',
                details: [`Sheet with ID '${sheetId}' does not exist`]
            });
        }

        // Sort slots by start time
        const sortedSlots = [...sheet.slots].sort((a, b) => 
            new Date(a.start) - new Date(b.start)
        );

        // Find current slot (last slot where start <= now, or first slot)
        const now = new Date();
        let currentSlot = sortedSlots[0]; // Default to first slot

        for (const slot of sortedSlots) {
            if (new Date(slot.start) <= now) {
                currentSlot = slot;
            } else {
                break;
            }
        }

        // Get signups for this slot
        const slotSignups = signups.filter(s => 
            s.sheetId === sheetId && 
            s.slotId === currentSlot.id && 
            s.status === 'active'
        );

        // Get user data to enrich signups with student info
        const users = await dataManager.readData('users');

        // Enrich signups with student info from users data
        const members = slotSignups.map(signup => {
            const student = users.find(u => u.id === signup.userId);
            const studentInfo = student ? {
                id: student.id,
                firstName: student.firstName,
                lastName: student.lastName,
                email: student.email,
                memberId: student.memberId,
                name: student.name || `${student.firstName} ${student.lastName}`
            } : {
                id: signup.userId,
                firstName: 'Unknown',
                lastName: 'Student',
                email: 'unknown@example.com',
                memberId: 'N/A',
                name: 'Unknown Student'
            };

            return {
                signupId: signup.id,
                studentInfo: studentInfo,
                signupTime: signup.signupTime,
                grade: signup.mark !== undefined && signup.mark !== null ? {
                    mark: signup.mark,
                    bonus: signup.bonus || 0,
                    penalty: signup.penalty || 0,
                    finalMark: signup.finalMark,
                    comment: signup.comment,
                    gradedBy: signup.gradedBy,
                    gradedTime: signup.gradedTime,
                    lastModifiedBy: signup.lastModifiedBy,
                    lastModified: signup.lastModified,
                    lastModifierName: signup.lastModifiedBy ? (users.find(u => u.id === signup.lastModifiedBy)?.name || signup.lastModifiedBy) : null
                } : null
            };
        });

        console.log('[GET /grading/sheets/:sheetId/current-slot] Current slot found:', currentSlot.id);
        console.log('[GET /grading/sheets/:sheetId/current-slot] Members count:', members.length);

        res.status(200).json({
            slot: {
                id: currentSlot.id,
                start: currentSlot.start,
                duration: currentSlot.slotDuration,
                maxMembers: currentSlot.maxMembers,
                currentMembers: currentSlot.memberCount || 0
            },
            members: members
        });

    } catch (error) {
        console.error('[GET /grading/sheets/:sheetId/current-slot] Error:', error);
        res.status(500).json({
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * GET /api/secure/grading/sheets/:sheetId/slots/:slotId
 * Get previous or next slot for grading mode navigation (3.m)
 * Query params:
 * - direction: "prev" or "next"
 * Returns:
 * - The previous or next slot based on start time
 * - Includes all signups with student names and grades
 */
router.get('/grading/sheets/:sheetId/slots/:slotId', async (req, res) => {
    console.log('[GET /grading/sheets/:sheetId/slots/:slotId] Request params:', req.params);
    console.log('[GET /grading/sheets/:sheetId/slots/:slotId] Query params:', req.query);
    console.log('[GET /grading/sheets/:sheetId/slots/:slotId] Authenticated user:', req.user);

    try {
        const { sheetId, slotId } = req.params;
        const { direction } = req.query;

        // Check if user is TA
        if (req.user.role !== 'teacher') {
            console.log('[GET /grading/sheets/:sheetId/slots/:slotId] User is not a TA');
            return res.status(403).json({
                error: 'Forbidden',
                details: ['Only TAs can access grading mode']
            });
        }

        // Validate direction
        if (!direction || (direction !== 'prev' && direction !== 'next')) {
            console.log('[GET /grading/sheets/:sheetId/slots/:slotId] Invalid direction:', direction);
            return res.status(400).json({
                error: 'Invalid direction',
                details: ['Direction must be either "prev" or "next"']
            });
        }

        // Read data
        const sheets = await dataManager.readData('signupSheets');
        const signupsData = await dataManager.readData('signups');
        // signups.json is an array, not an object with signups property
        const signups = Array.isArray(signupsData) ? signupsData : (signupsData.signups || []);

        // Find sheet
        const sheet = sheets.find(s => s.id === sheetId);
        if (!sheet) {
            console.log('[GET /grading/sheets/:sheetId/slots/:slotId] Sheet not found:', sheetId);
            return res.status(404).json({
                error: 'Sheet not found',
                details: [`Sheet with ID '${sheetId}' does not exist`]
            });
        }

        // Find current slot
        const currentSlotIndex = sheet.slots.findIndex(s => s.id === slotId);
        if (currentSlotIndex === -1) {
            console.log('[GET /grading/sheets/:sheetId/slots/:slotId] Slot not found:', slotId);
            return res.status(404).json({
                error: 'Slot not found',
                details: [`Slot with ID '${slotId}' does not exist in this sheet`]
            });
        }

        // Sort slots by start time
        const sortedSlots = [...sheet.slots].sort((a, b) => 
            new Date(a.start) - new Date(b.start)
        );

        // Find current slot in sorted array
        const sortedIndex = sortedSlots.findIndex(s => s.id === slotId);

        // Calculate target index
        let targetIndex;
        if (direction === 'prev') {
            targetIndex = sortedIndex - 1;
        } else {
            targetIndex = sortedIndex + 1;
        }

        // Check if target slot exists
        if (targetIndex < 0 || targetIndex >= sortedSlots.length) {
            console.log('[GET /grading/sheets/:sheetId/slots/:slotId] No slot available in direction:', direction);
            return res.status(404).json({
                error: 'No slot available',
                details: [`No ${direction} slot available`]
            });
        }

        const targetSlot = sortedSlots[targetIndex];

        // Get signups for target slot
        const slotSignups = signups.filter(s => 
            s.sheetId === sheetId && 
            s.slotId === targetSlot.id && 
            s.status === 'active'
        );

        // Get user data to enrich signups with student info
        const users = await dataManager.readData('users');

        // Enrich signups with student info from users data
        const members = slotSignups.map(signup => {
            const student = users.find(u => u.id === signup.userId);
            const studentInfo = student ? {
                id: student.id,
                firstName: student.firstName,
                lastName: student.lastName,
                email: student.email,
                memberId: student.memberId,
                name: student.name || `${student.firstName} ${student.lastName}`
            } : {
                id: signup.userId,
                firstName: 'Unknown',
                lastName: 'Student',
                email: 'unknown@example.com',
                memberId: 'N/A',
                name: 'Unknown Student'
            };

            return {
                signupId: signup.id,
                studentInfo: studentInfo,
                signupTime: signup.signupTime,
                grade: signup.mark !== undefined && signup.mark !== null ? {
                    mark: signup.mark,
                    bonus: signup.bonus || 0,
                    penalty: signup.penalty || 0,
                    finalMark: signup.finalMark,
                    comment: signup.comment,
                    gradedBy: signup.gradedBy,
                    gradedTime: signup.gradedTime,
                    lastModifiedBy: signup.lastModifiedBy,
                    lastModified: signup.lastModified,
                    lastModifierName: signup.lastModifiedBy ? (users.find(u => u.id === signup.lastModifiedBy)?.name || signup.lastModifiedBy) : null
                } : null
            };
        });

        console.log('[GET /grading/sheets/:sheetId/slots/:slotId] Target slot found:', targetSlot.id);
        console.log('[GET /grading/sheets/:sheetId/slots/:slotId] Members count:', members.length);

        res.status(200).json({
            slot: {
                id: targetSlot.id,
                start: targetSlot.start,
                duration: targetSlot.slotDuration,
                maxMembers: targetSlot.maxMembers,
                currentMembers: targetSlot.memberCount || 0
            },
            members: members
        });

    } catch (error) {
        console.error('[GET /grading/sheets/:sheetId/slots/:slotId] Error:', error);
        res.status(500).json({
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * PUT /api/secure/grading/grades/:signupId
 * Submit or update a grade for a signup (3.n, 3.o, 3.p)
 * Requirements:
 * - Only TAs can grade
 * - Mark, bonus, penalty must be valid numbers
 * - Comment is required when updating an existing grade (3.o.ii)
 * - Comment is appended to history (3.o.v)
 * - Calculate finalMark = max(0, mark + bonus - penalty)
 * - Warn if penalty > mark + bonus (Option B)
 * - Record audit info: lastModified, lastModifiedBy, lastModifierName (3.p)
 */
router.put('/grading/grades/:signupId', async (req, res) => {
    console.log('[PUT /grading/grades/:signupId] Request params:', req.params);
    console.log('[PUT /grading/grades/:signupId] Request body:', req.body);
    console.log('[PUT /grading/grades/:signupId] Authenticated user:', req.user);

    try {
        const { signupId } = req.params;
        const { mark, bonus, penalty, comment } = req.body;

        // Check if user is TA
        if (req.user.role !== 'teacher') {
            console.log('[PUT /grading/grades/:signupId] User is not a TA');
            return res.status(403).json({
                error: 'Forbidden',
                details: ['Only TAs can submit grades']
            });
        }

        // Read data
        const signupsData = await dataManager.readData('signups');
        // signups.json is an array, not an object with signups property
        const signups = Array.isArray(signupsData) ? signupsData : (signupsData.signups || []);

        // Find signup
        const signupIndex = signups.findIndex(s => s.id === signupId);
        if (signupIndex === -1) {
            console.log('[PUT /grading/grades/:signupId] Signup not found:', signupId);
            return res.status(404).json({
                error: 'Signup not found',
                details: [`Signup with ID '${signupId}' does not exist`]
            });
        }

        const signup = signups[signupIndex];

        // Check if signup is active
        if (signup.status !== 'active') {
            console.log('[PUT /grading/grades/:signupId] Signup is not active:', signup.status);
            return res.status(409).json({
                error: 'Signup not active',
                details: ['Cannot grade a cancelled signup']
            });
        }

        // Determine if this is an update (check if already has mark/finalMark)
        const isUpdate = (signup.mark !== null && signup.mark !== undefined) || 
                        (signup.finalMark !== null && signup.finalMark !== undefined);

        // Validate grade input
        console.log('[PUT /grading/grades/:signupId] Validating grade input:', { mark, bonus, penalty, comment, isUpdate });
        const validation = validateGradeInput({ mark, bonus, penalty, comment }, isUpdate);
        console.log('[PUT /grading/grades/:signupId] Validation result:', validation);
        if (!validation.isValid) {
            console.log('[PUT /grading/grades/:signupId] Validation failed:', validation.errors);
            return res.status(400).json({
                error: 'Invalid grade data',
                details: validation.errors
            });
        }

        // Calculate final mark
        const finalMark = Math.max(0, (mark || 0) + (bonus || 0) - (penalty || 0));

        // Check for penalty warning (Option B)
        const warnings = [];
        if (penalty > 0 && penalty > (mark + bonus)) {
            warnings.push(`Warning: Penalty (${penalty}) exceeds mark + bonus (${mark + bonus}). Final mark is 0.`);
        }

        // Prepare grader info
        const now = new Date().toISOString();
        const graderInfo = {
            id: req.user.id,
            email: req.user.email,
            name: `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim() || req.user.email
        };

        // Update signup with new grade (using flat structure to match existing data)
        signup.mark = mark !== undefined ? mark : (signup.mark || 0);
        signup.bonus = bonus !== undefined ? bonus : (signup.bonus || 0);
        signup.penalty = penalty !== undefined ? penalty : (signup.penalty || 0);
        signup.finalMark = finalMark;
        signup.gradedBy = graderInfo.id;
        signup.gradedTime = isUpdate ? (signup.gradedTime || now) : now;
        signup.lastModifiedBy = graderInfo.id;
        signup.lastModified = now;
        
        // Handle comment (append to existing or set new)
        if (comment) {
            if (signup.comment) {
                // Append new comment with timestamp
                signup.comment = `${signup.comment}\n[${now}] ${graderInfo.name}: ${comment}`;
            } else {
                signup.comment = comment;
            }
        }

        // Update the signup in the array
        signups[signupIndex] = signup;

        // Save data (signups.json is an array)
        await dataManager.writeData('signups', signups);

        console.log('[PUT /grading/grades/:signupId] Grade saved successfully:', signupId);

        const response = {
            message: isUpdate ? 'Grade updated successfully' : 'Grade submitted successfully',
            grade: {
                mark: signup.mark,
                bonus: signup.bonus,
                penalty: signup.penalty,
                finalMark: signup.finalMark,
                lastModified: signup.lastModified,
                comment: signup.comment
            }
        };

        if (warnings.length > 0) {
            response.warnings = warnings;
        }

        res.status(200).json(response);

    } catch (error) {
        console.error('[PUT /grading/grades/:signupId] Error:', error);
        res.status(500).json({
            error: 'Internal server error',
            message: error.message
        });
    }
});

/**
 * GET /api/secure/grading/audit/:signupId
 * Get audit history for a grade (3.q)
 * Returns:
 * - All grade information including comment history
 * - lastModified, lastModifiedBy, lastModifierName
 * - Full comment array with timestamps and grader info
 */
router.get('/grading/audit/:signupId', async (req, res) => {
    console.log('[GET /grading/audit/:signupId] Request params:', req.params);
    console.log('[GET /grading/audit/:signupId] Authenticated user:', req.user);

    try {
        const { signupId } = req.params;

        // Check if user is TA
        if (req.user.role !== 'teacher') {
            console.log('[GET /grading/audit/:signupId] User is not a TA');
            return res.status(403).json({
                error: 'Forbidden',
                details: ['Only TAs can access audit information']
            });
        }

        // Read data
        const signupsData = await dataManager.readData('signups');
        const signups = signupsData.signups || [];

        // Find signup
        const signup = signups.find(s => s.id === signupId);
        if (!signup) {
            console.log('[GET /grading/audit/:signupId] Signup not found:', signupId);
            return res.status(404).json({
                error: 'Signup not found',
                details: [`Signup with ID '${signupId}' does not exist`]
            });
        }

        // Check if grade exists
        if (!signup.grade) {
            console.log('[GET /grading/audit/:signupId] No grade found for signup:', signupId);
            return res.status(404).json({
                error: 'No grade found',
                details: ['This signup has not been graded yet']
            });
        }

        console.log('[GET /grading/audit/:signupId] Audit information retrieved');

        res.status(200).json({
            signupId: signup.id,
            studentInfo: signup.studentInfo,
            signupTime: signup.signupTime,
            grade: {
                mark: signup.grade.mark,
                bonus: signup.grade.bonus,
                penalty: signup.grade.penalty,
                finalMark: signup.grade.finalMark,
                lastModified: signup.grade.lastModified,
                lastModifiedBy: signup.grade.lastModifiedBy,
                lastModifierName: signup.grade.lastModifierName,
                comments: signup.grade.comments
            }
        });

    } catch (error) {
        console.error('[GET /grading/audit/:signupId] Error:', error);
        res.status(500).json({
            error: 'Internal server error',
            message: error.message
        });
    }
});

module.exports = router;
