// Lab3 Validation Rules and Functions
// Migrated from server.js to maintain consistency with Lab3 constraints

const ValidationRules = {
    // Text validation patterns
    TEXT_PATTERNS: {
        name: /^[A-Za-z\s\-'\.]{1,50}$/,
        title: /^[A-Za-z0-9\s\-_:,\.!?]{1,100}$/,
        description: /^[A-Za-z0-9\s\-_:,\.!?\n\r]{0,500}$/,
        studentId: /^[A-Za-z0-9]{1,20}$/,
        email: /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
        assignmentType: /^(individual|group|exam|presentation)$/,
        // Group 5: Grading comments (support Unicode for multilingual)
        gradeComment: /^[\p{L}\p{N}\p{P}\p{Z}\p{S}\n\r]{1,500}$/u
    },
    
    // Number validation ranges (MUST be enforced)
    NUMBER_RANGES: {
        maxSignups: { min: 1, max: 100, default: 20 },
        grade: { min: 0, max: 999, default: 0 },
        textLength: { min: 0, max: 1000, default: 0 },
        comment: { min: 0, max: 500, default: 0 },
        termCode: { min: 1, max: 9999, default: 1 },      // MUST be 1-9999 (Lab3 original spec)
        section: { min: 1, max: 99, default: 1 },          // MUST be 1-99
        slotDuration: { min: 1, max: 240, default: 30 },
        numSlots: { min: 1, max: 99, default: 1 },
        maxMembers: { min: 1, max: 99, default: 1 },
        slotNumber: { min: 1, max: 99, default: 1 },
        // Group 5: Grading functionality
        mark: { min: 0, max: 100, default: 0 },           // Grade mark (0-100)
        bonus: { min: 0, max: 50, default: 0 },            // Bonus points
        penalty: { min: 0, max: 50, default: 0 }           // Penalty points
    },
    
    // Course-specific validation patterns
    COURSE_PATTERNS: {
        courseCode: /^[A-Z]{3}[0-9]{4}$/,                  // MUST be 3 uppercase letters + 4 digits, e.g. ABC1234
        courseName: /^[A-Za-z0-9\s\-_:,\.!?]{1,100}$/,    // 1-100 chars
        memberId: /^[A-Za-z0-9]{8}$/,                       // MUST be exactly 8 chars
        firstName: /^[\p{L}\p{M}\s\-'\.]{1,200}$/u,        // 1-200 chars, Unicode support
        lastName: /^[\p{L}\p{M}\s\-'\.]{1,200}$/u,         // 1-200 chars, Unicode support
        role: /^[A-Za-z]{1,10}$/                           // 1-10 chars, letters only
    }
};

/**
 * Validate and sanitize individual field
 * @param {*} value - The value to validate
 * @param {string} fieldName - The name of the field
 * @param {string} fieldType - The type of the field ('string', 'number', etc.)
 * @returns {Object} { isValid, value, errors }
 */
const validateAndSanitizeField = (value, fieldName, fieldType = 'string') => {
    const result = {
        isValid: true,
        value: value,
        errors: []
    };

    if (fieldType === 'string') {
        // Handle null/undefined
        if (value === null || value === undefined) {
            result.value = '';
            return result;
        }

        // Type check
        if (typeof value !== 'string') {
            result.value = String(value);
        }

        // XSS Protection: Remove scripts and HTML tags
        result.value = result.value.trim()
            .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
            .replace(/<[^>]*>/g, '');
        
        // Truncate if too long
        const maxLengths = {
            firstName: 200,
            lastName: 200,
            courseName: 100,
            assignmentName: 100,
            title: 100,
            description: 500,
            comment: 500,
            role: 10
        };
        
        if (maxLengths[fieldName] && result.value.length > maxLengths[fieldName]) {
            result.value = result.value.substring(0, maxLengths[fieldName]);
        }

        // Pattern validation
        const pattern = ValidationRules.TEXT_PATTERNS[fieldName] || ValidationRules.COURSE_PATTERNS[fieldName];
        if (pattern && !pattern.test(result.value)) {
            result.isValid = false;
            
            // Specific error messages
            if (fieldName === 'memberId') {
                result.errors.push(`Member ID must be exactly 8 alphanumeric characters`);
            } else if (fieldName === 'firstName' || fieldName === 'lastName') {
                result.errors.push(`${fieldName} must contain only letters (any language), spaces, hyphens, apostrophes, and periods (1-200 characters)`);
            } else if (fieldName === 'role') {
                result.errors.push(`Role must contain only letters (1-10 characters)`);
            } else if (fieldName === 'courseCode') {
                result.errors.push(`Course code must be 3 uppercase letters followed by 4 digits (e.g. ABC1234)`);
            } else if (fieldName === 'courseName') {
                result.errors.push(`Course name must contain only letters, numbers, spaces, and common punctuation (1-100 characters)`);
            } else {
                result.errors.push(`${fieldName} contains invalid characters or exceeds length limit`);
            }
            
            result.value = '';
        }

    } else if (fieldType === 'number') {
        // Handle null/undefined
        if (value === null || value === undefined || value === '') {
            const defaultValue = ValidationRules.NUMBER_RANGES[fieldName]?.default || 0;
            result.value = defaultValue;
            return result;
        }

        // Type conversion
        const numValue = Number(value);
        if (isNaN(numValue)) {
            result.isValid = false;
            
            // Specific error messages
            if (fieldName === 'termCode') {
                result.errors.push(`Term Code must be a valid number (1-9999)`);
            } else if (fieldName === 'section') {
                result.errors.push(`Section must be a valid number (1-99)`);
            } else {
                result.errors.push(`${fieldName} must be a valid number`);
            }
            
            result.value = ValidationRules.NUMBER_RANGES[fieldName]?.default || 0;
        } else {
            // Range validation
            const range = ValidationRules.NUMBER_RANGES[fieldName];
            if (range) {
                if (numValue < range.min || numValue > range.max) {
                    result.isValid = false;
                    
                    if (fieldName === 'termCode') {
                        result.errors.push(`Term Code must be between ${range.min} and ${range.max}`);
                    } else if (fieldName === 'section') {
                        result.errors.push(`Section must be between ${range.min} and ${range.max}`);
                    } else {
                        result.errors.push(`${fieldName} must be between ${range.min} and ${range.max}`);
                    }
                    
                    result.value = range.default;
                } else {
                    result.value = numValue;
                }
            } else {
                result.value = numValue;
            }
        }
    }

    return result;
};

/**
 * Validate course input data
 * Constraints: courseCode (3 uppercase letters + 4 digits, e.g. ABC1234), termCode (1-9999),
 * section (1-99), courseName (1-100 chars)
 */
const validateCourseInput = (input) => {
    const validation = {
        isValid: true,
        sanitizedData: {},
        errors: []
    };

    const fields = [
        { name: 'courseCode', type: 'string', required: true, pattern: 'courseCode' },
        { name: 'termCode', type: 'number', required: true },
        { name: 'courseName', type: 'string', required: true, pattern: 'courseName' },
        { name: 'section', type: 'number', required: false }
    ];

    fields.forEach(field => {
        const fieldResult = validateAndSanitizeField(input[field.name], field.pattern || field.name, field.type);
        
        if (field.required && (fieldResult.value === '' || fieldResult.value === null || (field.type === 'number' && isNaN(fieldResult.value)))) {
            validation.isValid = false;
            const emptyValue = field.type === 'number' ? NaN : '';
            const emptyFieldResult = validateAndSanitizeField(emptyValue, field.pattern || field.name, field.type);
            validation.errors.push(...emptyFieldResult.errors);
            validation.sanitizedData[field.name] = field.type === 'number' ? 
                (ValidationRules.NUMBER_RANGES[field.name]?.default || 0) : '';
        } else {
            validation.sanitizedData[field.name] = fieldResult.value;
            if (!fieldResult.isValid) {
                validation.isValid = false;
                validation.errors.push(...fieldResult.errors);
            }
        }
    });

    return validation;
};

/**
 * Validate course member input data
 * Lab3 constraints: memberId (8 chars), firstName/lastName (1-200 chars, Unicode), role (1-10 chars)
 */
const validateMemberInput = (member) => {
    const validation = {
        isValid: true,
        sanitizedData: {},
        errors: []
    };

    const fields = [
        { name: 'memberId', type: 'string', required: true, pattern: 'memberId' },
        { name: 'firstName', type: 'string', required: true, pattern: 'firstName' },
        { name: 'lastName', type: 'string', required: true, pattern: 'lastName' },
        { name: 'role', type: 'string', required: true, pattern: 'role' }
    ];

    fields.forEach(field => {
        const fieldResult = validateAndSanitizeField(member[field.name], field.pattern || field.name, field.type);
        
        if (field.required && (fieldResult.value === '' || fieldResult.value === null)) {
            validation.isValid = false;
            const emptyFieldResult = validateAndSanitizeField('', field.pattern || field.name, field.type);
            validation.errors.push(...emptyFieldResult.errors);
            validation.sanitizedData[field.name] = '';
        } else {
            validation.sanitizedData[field.name] = fieldResult.value;
            if (!fieldResult.isValid) {
                validation.isValid = false;
                validation.errors.push(...fieldResult.errors);
            }
        }
    });

    return validation;
};

/**
 * Sanitize input string (XSS protection)
 */
const sanitizeInput = (input) => {
    if (typeof input !== 'string') {
        return String(input);
    }
    
    return input.trim()
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
        .replace(/<[^>]*>/g, '');
};

/**
 * Generate unique ID
 */
const generateId = () => {
    return Date.now().toString(36) + Math.random().toString(36).substring(2);
};

/**
 * Validate signup sheet input (Lab3 reuse + Lab4 enhancements)
 * @param {Object} input - Signup sheet data
 * @returns {Object} { isValid, sanitizedData, errors }
 */
const validateSignupSheetInput = (input) => {
    const validation = {
        isValid: true,
        sanitizedData: {},
        errors: []
    };

    // Required fields with validation
    const fields = [
        { name: 'termCode', type: 'number', required: true },
        { name: 'section', type: 'number', required: false },
        { name: 'assignmentName', type: 'string', required: true, pattern: 'title' },
        { name: 'notBefore', type: 'date', required: false },
        { name: 'notAfter', type: 'date', required: false }
    ];

    fields.forEach(field => {
        const fieldResult = validateAndSanitizeField(input[field.name], field.name, field.type);
        
        // Check required fields
        if (field.required && (fieldResult.value === '' || fieldResult.value === null)) {
            validation.isValid = false;
            // Generate specific required field error message
            const emptyValue = field.type === 'number' ? NaN : '';
            const emptyFieldResult = validateAndSanitizeField(emptyValue, field.pattern || field.name, field.type);
            validation.errors.push(...emptyFieldResult.errors);
            // Use appropriate default values
            if (field.type === 'string') {
                validation.sanitizedData[field.name] = '';
            } else if (field.type === 'number') {
                validation.sanitizedData[field.name] = ValidationRules.NUMBER_RANGES[field.name]?.default || 0;
            }
        } else {
            validation.sanitizedData[field.name] = fieldResult.value;
            if (!fieldResult.isValid) {
                validation.isValid = false;
                validation.errors.push(...fieldResult.errors);
            }
        }
    });

    // Set default for optional section field
    if (!validation.sanitizedData.section || validation.sanitizedData.section === 0) {
        validation.sanitizedData.section = 1;
    }

    return validation;
};

/**
 * Validate slot input
 * @param {Object} input - Slot data (start, slotDuration, numSlots, maxMembers)
 * @returns {Object} { isValid, sanitizedData, errors }
 */
const validateSlotInput = (input) => {
    const validation = {
        isValid: true,
        sanitizedData: {},
        errors: []
    };

    // Validate start timestamp
    if (!input.start) {
        validation.isValid = false;
        validation.errors.push('start timestamp is required');
    } else {
        const startTime = new Date(input.start);
        if (isNaN(startTime.getTime())) {
            validation.isValid = false;
            validation.errors.push('start must be a valid timestamp');
        } else {
            validation.sanitizedData.start = startTime.toISOString();
        }
    }

    // Validate slot duration
    const slotDurationResult = validateAndSanitizeField(input.slotDuration, 'slotDuration', 'number');
    validation.sanitizedData.slotDuration = slotDurationResult.value;
    if (!slotDurationResult.isValid) {
        validation.isValid = false;
        validation.errors.push(...slotDurationResult.errors);
    }

    // Validate num slots
    const numSlotsResult = validateAndSanitizeField(input.numSlots, 'numSlots', 'number');
    validation.sanitizedData.numSlots = numSlotsResult.value;
    if (!numSlotsResult.isValid) {
        validation.isValid = false;
        validation.errors.push(...numSlotsResult.errors);
    }

    // Validate max members
    const maxMembersResult = validateAndSanitizeField(input.maxMembers, 'maxMembers', 'number');
    validation.sanitizedData.maxMembers = maxMembersResult.value;
    if (!maxMembersResult.isValid) {
        validation.isValid = false;
        validation.errors.push(...maxMembersResult.errors);
    }

    return validation;
};

/**
 * Check if new slots overlap with existing slots
 * @param {Array} existingSlots - Array of existing slots
 * @param {Array} newSlots - Array of new slots to check
 * @returns {Object} { hasOverlap, overlappingSlots }
 */
const checkSlotOverlap = (existingSlots, newSlots) => {
    const overlappingSlots = [];

    for (const newSlot of newSlots) {
        const newStart = new Date(newSlot.start).getTime();
        const newEnd = new Date(newSlot.end).getTime();

        for (const existingSlot of existingSlots) {
            const existingStart = new Date(existingSlot.start).getTime();
            const existingEnd = new Date(existingSlot.end).getTime();

            // Check if time ranges overlap
            if (newStart < existingEnd && newEnd > existingStart) {
                overlappingSlots.push({
                    newSlot: { start: newSlot.start, end: newSlot.end },
                    existingSlot: { slotNumber: existingSlot.slotNumber, start: existingSlot.start, end: existingSlot.end }
                });
            }
        }
    }

    return {
        hasOverlap: overlappingSlots.length > 0,
        overlappingSlots
    };
};

/**
 * Validate slot update input (allows partial updates)
 * Used for modifying existing slots where not all fields need to be provided
 * @param {Object} slotData - Slot data to validate
 * @param {string} [slotData.start] - Start time in ISO 8601 format (optional)
 * @param {number} [slotData.slotDuration] - Duration in minutes (optional)
 * @param {number} [slotData.maxMembers] - Maximum members allowed (optional)
 * @returns {Object} { valid: boolean, errors: string[], sanitized: Object }
 */
const validateSlotUpdateInput = (slotData) => {
    const errors = [];
    const sanitized = {};

    // Validate start time if provided
    if (slotData.start !== undefined) {
        if (typeof slotData.start !== 'string' || !slotData.start.trim()) {
            errors.push('Start time is required and must be a non-empty string');
        } else {
            const startDate = new Date(slotData.start);
            if (isNaN(startDate.getTime())) {
                errors.push('Start time must be a valid ISO 8601 timestamp');
            } else {
                sanitized.start = startDate.toISOString();
            }
        }
    }

    // Validate slotDuration if provided
    if (slotData.slotDuration !== undefined) {
        const durationValidation = validateAndSanitizeField(
            slotData.slotDuration,
            'slotDuration',
            'number'
        );
        if (!durationValidation.isValid) {
            errors.push(...durationValidation.errors);
        } else {
            sanitized.slotDuration = durationValidation.value;
        }
    }

    // Validate maxMembers if provided
    if (slotData.maxMembers !== undefined) {
        const maxMembersValidation = validateAndSanitizeField(
            slotData.maxMembers,
            'maxMembers',
            'number'
        );
        if (!maxMembersValidation.isValid) {
            errors.push(...maxMembersValidation.errors);
        } else {
            sanitized.maxMembers = maxMembersValidation.value;
        }
    }

    return {
        valid: errors.length === 0,
        errors,
        sanitized
    };
};

/**
 * Check if slot times overlap with existing slots (excluding a specific slot)
 * Used for slot modification where we need to check overlap but exclude the slot being modified
 * @param {Array} existingSlots - Array of existing slot objects
 * @param {string} start - Start time in ISO 8601 format
 * @param {number} slotDuration - Duration in minutes
 * @param {string} excludeSlotId - ID of slot to exclude from overlap check
 * @returns {Object} { hasOverlap: boolean, overlappingSlots: Array }
 */
const checkSlotOverlapExcluding = (existingSlots, start, slotDuration, excludeSlotId) => {
    const newStart = new Date(start);
    const newEnd = new Date(newStart.getTime() + slotDuration * 60000);
    
    const overlappingSlots = existingSlots.filter(slot => {
        // Skip the slot being modified
        if (slot.id === excludeSlotId) {
            return false;
        }
        
        const existingStart = new Date(slot.start);
        // Support both 'slotDuration' and 'duration' field names for compatibility
        const existingDuration = slot.slotDuration || slot.duration;
        const existingEnd = new Date(existingStart.getTime() + existingDuration * 60000);
        
        // Check for overlap: newStart < existingEnd AND newEnd > existingStart
        return newStart < existingEnd && newEnd > existingStart;
    });
    
    return {
        hasOverlap: overlappingSlots.length > 0,
        overlappingSlots
    };
};

/**
 * Group 5: Validate signup input (student registering for a slot)
 * @param {Object} signupData - { sheetId, slotId }
 * @returns {Object} { isValid, errors, sanitized }
 */
const validateSignupInput = (signupData) => {
    const errors = [];
    const sanitized = {};

    // Validate sheetId
    if (!signupData.sheetId || typeof signupData.sheetId !== 'string') {
        errors.push('Sheet ID is required');
    } else {
        sanitized.sheetId = signupData.sheetId.trim();
        if (sanitized.sheetId.length === 0) {
            errors.push('Sheet ID cannot be empty');
        }
    }

    // Validate slotId
    if (!signupData.slotId || typeof signupData.slotId !== 'string') {
        errors.push('Slot ID is required');
    } else {
        sanitized.slotId = signupData.slotId.trim();
        if (sanitized.slotId.length === 0) {
            errors.push('Slot ID cannot be empty');
        }
    }

    return {
        isValid: errors.length === 0,
        errors,
        sanitized
    };
};

/**
 * Group 5: Validate grade input (TA submitting/updating grade)
 * @param {Object} gradeData - { mark, bonus, penalty, comment }
 * @param {Boolean} isUpdate - Whether this is updating existing grade
 * @returns {Object} { isValid, errors, sanitized }
 */
const validateGradeInput = (gradeData, isUpdate = false) => {
    const errors = [];
    const sanitized = {};

    // Validate mark (required)
    const markValidation = validateAndSanitizeField(
        gradeData.mark,
        'mark',
        'number'
    );
    if (!markValidation.isValid) {
        errors.push(...markValidation.errors);
    } else {
        sanitized.mark = markValidation.value;
    }

    // Validate bonus (optional, default 0)
    if (gradeData.bonus !== undefined && gradeData.bonus !== null && gradeData.bonus !== '') {
        const bonusValidation = validateAndSanitizeField(
            gradeData.bonus,
            'bonus',
            'number'
        );
        if (!bonusValidation.isValid) {
            errors.push(...bonusValidation.errors);
        } else {
            sanitized.bonus = bonusValidation.value;
        }
    } else {
        sanitized.bonus = 0;
    }

    // Validate penalty (optional, default 0)
    if (gradeData.penalty !== undefined && gradeData.penalty !== null && gradeData.penalty !== '') {
        const penaltyValidation = validateAndSanitizeField(
            gradeData.penalty,
            'penalty',
            'number'
        );
        if (!penaltyValidation.isValid) {
            errors.push(...penaltyValidation.errors);
        } else {
            sanitized.penalty = penaltyValidation.value;
        }
    } else {
        sanitized.penalty = 0;
    }

    // Validate comment (required for updates, optional for new grades)
    if (isUpdate && (!gradeData.comment || gradeData.comment.trim() === '')) {
        errors.push('Comment is required when updating grades');
    } else if (gradeData.comment && gradeData.comment.trim() !== '') {
        // Sanitize comment
        let commentText = gradeData.comment.trim();
        
        // Length check - MUST reject if too long
        if (commentText.length > 500) {
            errors.push('Comment must be 500 characters or less');
        } else {
            // XSS protection
            commentText = commentText
                .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
                .replace(/<[^>]*>/g, '');
            
            sanitized.comment = commentText;
        }
    }

    // Calculate final mark
    if (sanitized.mark !== undefined) {
        sanitized.finalMark = Math.max(0, sanitized.mark + sanitized.bonus - sanitized.penalty);
    }

    return {
        isValid: errors.length === 0,
        errors,
        sanitized
    };
};

/**
 * Group 5: Check if a slot is available for signup
 * @param {Object} slot - The slot to check
 * @param {Array} signups - All signups for this slot
 * @param {String} userId - Student user ID
 * @returns {Object} { available, reason }
 */
const checkSlotAvailability = (slot, signups, userId, sheetId) => {
    const now = new Date();
    const slotStart = new Date(slot.start);
    const oneHourFromNow = new Date(now.getTime() + 60 * 60 * 1000);

    // Check if slot is at least 1 hour away (Requirement 4.c.iii)
    if (slotStart < oneHourFromNow) {
        return {
            isAvailable: false,
            reason: 'Slot is less than one hour away'
        };
    }

    // Check if user already signed up for THIS specific slot (Requirement 4.c.ii)
    const existingSignup = signups.find(
        s => s.userId === userId && s.slotId === slot.id && s.status === 'active'
    );
    if (existingSignup) {
        return {
            isAvailable: false,
            reason: 'Already signed up for this slot'
        };
    }

    // Check if slot is full (Requirement 4.c.iv)
    // Count active signups for this specific slot
    const activeSignups = signups.filter(s => s.slotId === slot.id && s.status === 'active');
    if (activeSignups.length >= slot.maxMembers) {
        return {
            isAvailable: false,
            reason: 'Slot is full'
        };
    }

    return { isAvailable: true };
};

/**
 * Group 5: Check if a signup can be cancelled
 * @param {Object} slot - The slot to check
 * @returns {Object} { canCancel, reason }
 */
const checkCancellationEligibility = (slot) => {
    const now = new Date();
    const slotStart = new Date(slot.start);
    const twoHoursFromNow = new Date(now.getTime() + 2 * 60 * 60 * 1000);

    // Check if slot is at least 2 hours away (Requirement 4.d.ii - Lab4 specification)
    if (slotStart < twoHoursFromNow) {
        return {
            canCancel: false,
            reason: 'Cannot cancel: Slot is less than two hours away'
        };
    }

    return { canCancel: true };
};

// ============================================================================
// Group 6: Admin User Management Validation
// ============================================================================

/**
 * Validate admin user role change request
 * @param {string} role - The new role to assign
 * @returns {object} Validation result with isValid flag and errors array
 */
function validateRoleChange(role) {
    const errors = [];
    const validRoles = ['student', 'teacher', 'admin'];

    // Check role is provided
    if (!role) {
        errors.push('Role is required');
    }

    // Check role is string
    if (role && typeof role !== 'string') {
        errors.push('Role must be a string');
    }

    // Check role is valid
    if (role && !validRoles.includes(role)) {
        errors.push(`Invalid role. Must be one of: ${validRoles.join(', ')}`);
    }

    return {
        isValid: errors.length === 0,
        errors,
        validRoles
    };
}

/**
 * Validate admin password reset request
 * @param {string} password - The new password
 * @returns {object} Validation result with isValid flag and errors array
 */
function validatePasswordReset(password) {
    const errors = [];

    // Check password is provided
    if (!password) {
        errors.push('Password is required');
    }

    // Check password is string
    if (password && typeof password !== 'string') {
        errors.push('Password must be a string');
    }

    // Check password length (minimum 8 characters)
    if (password && password.length < 8) {
        errors.push('Password must be at least 8 characters long');
    }

    // Check password maximum length (prevent DoS)
    if (password && password.length > 128) {
        errors.push('Password must not exceed 128 characters');
    }

    // Optional: Basic complexity check (at least one letter and one number)
    if (password && password.length >= 8) {
        const hasLetter = /[a-zA-Z]/.test(password);
        const hasNumber = /[0-9]/.test(password);
        
        if (!hasLetter || !hasNumber) {
            errors.push('Password must contain at least one letter and one number');
        }
    }

    return {
        isValid: errors.length === 0,
        errors
    };
}

module.exports = {
    ValidationRules,
    validateAndSanitizeField,
    validateCourseInput,
    validateMemberInput,
    validateSignupSheetInput,
    validateSlotInput,
    checkSlotOverlap,
    validateSlotUpdateInput,
    checkSlotOverlapExcluding,
    sanitizeInput,
    generateId,
    // Group 5: Student signup and grading validation
    validateSignupInput,
    validateGradeInput,
    checkSlotAvailability,
    checkCancellationEligibility,
    // Group 6: Admin user management validation
    validateRoleChange,
    validatePasswordReset
};
