const express = require('express');
const path = require('path');
const fs = require('fs').promises;
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

// Data file paths
const DATA_FILE = path.join(__dirname, 'data', 'signupSheets.json');
const COURSES_FILE = path.join(__dirname, 'data', 'courses.json');

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Import route modules
const openRoutes = require('./routes/open');
const secureRoutes = require('./routes/secure');
const adminRoutes = require('./routes/admin');

// Serve static files from client directory
app.use(express.static(path.join(__dirname, '../client')));

// Enhanced Input Validation and Sanitization
// X = uppercase letters A-Z, N = numbers 1-9, 0 = default for numbers, "" = default for text

const ValidationRules = {
    // Text validation patterns (X represents A-Z)
    TEXT_PATTERNS: {
        name: /^[A-Za-z\s\-'\.]{1,50}$/,           // Names with common characters
        title: /^[A-Za-z0-9\s\-_:,\.!?]{1,100}$/,  // Assignment titles
        description: /^[A-Za-z0-9\s\-_:,\.!?\n\r]{0,500}$/, // Descriptions
        studentId: /^[A-Za-z0-9]{1,20}$/,          // Student IDs
        email: /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
        assignmentType: /^(individual|group|exam|presentation)$/
    },
    
    // Number validation ranges (N represents 1-9, with specific ranges)
    NUMBER_RANGES: {
        maxSignups: { min: 1, max: 100, default: 20 },
        grade: { min: 0, max: 999, default: 0 },
        textLength: { min: 0, max: 1000, default: 0 },
        comment: { min: 0, max: 500, default: 0 },
        termCode: { min: 1, max: 9999, default: 1 },
        section: { min: 1, max: 99, default: 1 },
        slotDuration: { min: 1, max: 240, default: 30 },    // slot duration in minutes
        numSlots: { min: 1, max: 99, default: 1 },          // number of slots
        maxMembers: { min: 1, max: 99, default: 1 },        // max members per slot
        slotNumber: { min: 1, max: 99, default: 1 }         // slot number for signup
    },
    
    // Course-specific validation patterns
    COURSE_PATTERNS: {
        courseName: /^[A-Za-z0-9\s\-_:,\.!?]{1,100}$/,  // Course names
        memberId: /^[A-Za-z0-9]{8}$/,                     // 8 character member ID
        firstName: /^[\p{L}\p{M}\s\-'\.]{1,200}$/u,       // First names (Unicode letters, marks, spaces, and common punctuation)
        lastName: /^[\p{L}\p{M}\s\-'\.]{1,200}$/u,        // Last names (Unicode letters, marks, and common punctuation)
        role: /^[A-Za-z]{1,10}$/                          // Role (max 10 chars)
    }
};

// Validate and sanitize individual field
const validateAndSanitizeField = (value, fieldName, fieldType = 'string') => {
    const result = {
        isValid: true,
        value: value,
        errors: []
    };

    if (fieldType === 'string') {
        // Handle null/undefined - use empty string as default
        if (value === null || value === undefined) {
            result.value = '';
            return result;
        }

        // Type check
        if (typeof value !== 'string') {
            result.value = String(value);
        }

        // Basic sanitization
        result.value = result.value.trim()
            .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '') // Remove scripts
            .replace(/<[^>]*>/g, ''); // Remove HTML tags
        
        // Truncate strings that are too long based on field type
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

        // Pattern validation - check both TEXT_PATTERNS and COURSE_PATTERNS
        const pattern = ValidationRules.TEXT_PATTERNS[fieldName] || ValidationRules.COURSE_PATTERNS[fieldName];
        if (pattern && !pattern.test(result.value)) {
            result.isValid = false;
            
            // Specific error messages based on field type
            if (fieldName === 'memberId') {
                result.errors.push(`Member ID must be exactly 8 alphanumeric characters`);
            } else if (fieldName === 'firstName' || fieldName === 'lastName') {
                result.errors.push(`${fieldName} must contain only letters (any language), spaces, hyphens, apostrophes, and periods (1-200 characters)`);
            } else if (fieldName === 'role') {
                result.errors.push(`Role must contain only letters (1-10 characters)`);
            } else if (fieldName === 'courseName') {
                result.errors.push(`Course name must contain only letters, numbers, spaces, and common punctuation (1-100 characters)`);
            } else if (fieldName === 'assignmentName' || fieldName === 'title') {
                result.errors.push(`Assignment name must contain only letters, numbers, spaces, and common punctuation (1-100 characters)`);
            } else if (fieldName === 'description') {
                result.errors.push(`Description must contain only letters, numbers, spaces, and common punctuation (up to 500 characters)`);
            } else if (fieldName === 'email') {
                result.errors.push(`Email must be in valid format (example@domain.com)`);
            } else {
                result.errors.push(`${fieldName} contains invalid characters or exceeds length limit`);
            }
            
            // Use default empty string for invalid text
            result.value = '';
        }

    } else if (fieldType === 'number') {
        // Handle null/undefined - use 0 as default
        if (value === null || value === undefined || value === '') {
            const defaultValue = ValidationRules.NUMBER_RANGES[fieldName]?.default || 0;
            result.value = defaultValue;
            return result;
        }

        // Type conversion and validation
        const numValue = Number(value);
        if (isNaN(numValue)) {
            result.isValid = false;
            
            // Specific error messages for different number fields
            if (fieldName === 'termCode') {
                result.errors.push(`Term Code must be a valid number (1-9999)`);
            } else if (fieldName === 'section') {
                result.errors.push(`Section must be a valid number (1-99)`);
            } else if (fieldName === 'grade') {
                result.errors.push(`Grade must be a valid number (0-999)`);
            } else if (fieldName === 'slotDuration') {
                result.errors.push(`Slot Duration must be a valid number in minutes (1-240)`);
            } else if (fieldName === 'numSlots') {
                result.errors.push(`Number of Slots must be a valid number (1-99)`);
            } else if (fieldName === 'maxMembers') {
                result.errors.push(`Max Members must be a valid number (1-99)`);
            } else if (fieldName === 'slotNumber') {
                result.errors.push(`Slot Number must be a valid number (1-99)`);
            } else {
                result.errors.push(`${fieldName} must be a valid number`);
            }
            
            result.value = ValidationRules.NUMBER_RANGES[fieldName]?.default || 0;
        } else {
            const range = ValidationRules.NUMBER_RANGES[fieldName];
            if (range) {
                if (numValue < range.min || numValue > range.max) {
                    result.isValid = false;
                    
                    // Specific range error messages
                    if (fieldName === 'termCode') {
                        result.errors.push(`Term Code must be between ${range.min} and ${range.max}`);
                    } else if (fieldName === 'section') {
                        result.errors.push(`Section must be between ${range.min} and ${range.max}`);
                    } else if (fieldName === 'grade') {
                        result.errors.push(`Grade must be between ${range.min} and ${range.max}`);
                    } else if (fieldName === 'slotDuration') {
                        result.errors.push(`Slot Duration must be between ${range.min} and ${range.max} minutes`);
                    } else if (fieldName === 'numSlots') {
                        result.errors.push(`Number of Slots must be between ${range.min} and ${range.max}`);
                    } else if (fieldName === 'maxMembers') {
                        result.errors.push(`Max Members must be between ${range.min} and ${range.max}`);
                    } else if (fieldName === 'slotNumber') {
                        result.errors.push(`Slot Number must be between ${range.min} and ${range.max}`);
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

    } else if (fieldType === 'date') {
        // Handle null/undefined
        if (value === null || value === undefined || value === '') {
            result.value = null;
            return result;
        }

        const dateValue = new Date(value);
        if (isNaN(dateValue.getTime())) {
            result.isValid = false;
            result.errors.push(`${fieldName} must be a valid date`);
            result.value = null;
        } else {
            result.value = dateValue.toISOString();
        }

    } else if (fieldType === 'boolean') {
        // Handle null/undefined - use false as default
        if (value === null || value === undefined) {
            result.value = false;
            return result;
        }
        result.value = Boolean(value);
    }

    return result;
};

// Comprehensive input validation for signup sheet
const validateSignupSheetInput = (input) => {
    const validation = {
        isValid: true,
        sanitizedData: {},
        errors: []
    };

    // Required fields with validation - updated according to new requirements
    const fields = [
        { name: 'termCode', type: 'number', required: true },           // Required: term code
        { name: 'section', type: 'number', required: false },           // Optional: section (default 1)
        { name: 'assignmentName', type: 'string', required: true, pattern: 'title' }, // Required: assignment name (100 char)
        { name: 'notBefore', type: 'date', required: false },           // Optional: not-before timestamp
        { name: 'notAfter', type: 'date', required: false },            // Optional: not-after timestamp
        // Legacy fields for backward compatibility
        { name: 'title', type: 'string', required: false, pattern: 'title' },
        { name: 'description', type: 'string', required: false },
        { name: 'maxSignups', type: 'number', required: false },
        { name: 'deadline', type: 'date', required: false },
        { name: 'assignmentType', type: 'string', required: false }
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

    // Set defaults for optional fields
    if (!validation.sanitizedData.assignmentType) {
        validation.sanitizedData.assignmentType = 'individual';
    }

    return validation;
};

// Comprehensive input validation for signup data
const validateSignupInput = (input) => {
    const validation = {
        isValid: true,
        sanitizedData: {},
        errors: []
    };

    const fields = [
        { name: 'studentName', type: 'string', required: true, pattern: 'name' },
        { name: 'studentId', type: 'string', required: true, pattern: 'studentId' },
        { name: 'email', type: 'string', required: true, pattern: 'email' }
    ];

    fields.forEach(field => {
        const fieldResult = validateAndSanitizeField(input[field.name], field.pattern || field.name, field.type);
        
        if (field.required && (fieldResult.value === '' || fieldResult.value === null)) {
            validation.isValid = false;
            // Generate specific required field error message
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

// Comprehensive input validation for grade data
const validateGradeInput = (input) => {
    const validation = {
        isValid: true,
        sanitizedData: {},
        errors: []
    };

    const fields = [
        { name: 'grade', type: 'number', required: true },
        { name: 'feedback', type: 'string', required: false, pattern: 'description' }
    ];

    fields.forEach(field => {
        const fieldResult = validateAndSanitizeField(input[field.name], field.pattern || field.name, field.type);
        
        if (field.required && (fieldResult.value === '' || fieldResult.value === null || (field.type === 'number' && isNaN(fieldResult.value)))) {
            validation.isValid = false;
            // Generate specific required field error message
            const emptyValue = field.type === 'number' ? NaN : '';
            const emptyFieldResult = validateAndSanitizeField(emptyValue, field.pattern || field.name, field.type);
            validation.errors.push(...emptyFieldResult.errors);
            validation.sanitizedData[field.name] = field.type === 'number' ? 0 : '';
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

// Data cleanup function to prevent empty objects
const cleanupData = (obj) => {
    if (obj === null || obj === undefined) return null;
    if (typeof obj === 'object' && !Array.isArray(obj) && Object.keys(obj).length === 0) return null;
    if (obj === '') return null;
    return obj;
};

// Validate course data
const validateCourseInput = (input) => {
    const validation = {
        isValid: true,
        sanitizedData: {},
        errors: []
    };

    const fields = [
        { name: 'termCode', type: 'number', required: true },
        { name: 'courseName', type: 'string', required: true, pattern: 'courseName' },
        { name: 'section', type: 'number', required: false }
    ];

    fields.forEach(field => {
        const fieldResult = validateAndSanitizeField(input[field.name], field.pattern || field.name, field.type);
        
        if (field.required && (fieldResult.value === '' || fieldResult.value === null || (field.type === 'number' && isNaN(fieldResult.value)))) {
            validation.isValid = false;
            // Generate specific required field error message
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

// Validate course member data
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
            // Generate specific required field error message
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

// Legacy compatibility - enhanced sanitize function
const sanitizeInput = (input) => {
    if (typeof input !== 'string') {
        if (input === null || input === undefined) return '';
        return String(input);
    }
    return input.trim()
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
        .replace(/<[^>]*>/g, '')
        .substring(0, 1000);
};

// Recursive sanitization for objects with enhanced validation
const sanitizeObject = (obj) => {
    if (obj === null || obj === undefined) return {};
    if (typeof obj === 'string') return sanitizeInput(obj);
    if (typeof obj === 'number') return isNaN(obj) ? 0 : obj;
    if (typeof obj === 'boolean') return Boolean(obj);
    if (Array.isArray(obj)) return obj.map(sanitizeObject);
    if (typeof obj === 'object') {
        const sanitized = {};
        for (const [key, value] of Object.entries(obj)) {
            sanitized[key] = sanitizeObject(value);
        }
        return sanitized;
    }
    return obj;
};

// Initialize data file
const initializeDataFile = async () => {
    try {
        await fs.access(DATA_FILE);
    } catch (error) {
        // Create directory if it doesn't exist
        const dir = path.dirname(DATA_FILE);
        try {
            await fs.access(dir);
        } catch {
            await fs.mkdir(dir, { recursive: true });
        }
        // Create empty data file
        await fs.writeFile(DATA_FILE, JSON.stringify([], null, 2));
    }
};

// Read data from file
const readData = async () => {
    try {
        const data = await fs.readFile(DATA_FILE, 'utf8');
        const parsed = JSON.parse(data);
        return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
        console.error('Error reading data:', error);
        return [];
    }
};

// Write data to file
const writeData = async (data) => {
    try {
        const sanitizedData = sanitizeObject(data);
        await fs.writeFile(DATA_FILE, JSON.stringify(sanitizedData, null, 2));
        return true;
    } catch (error) {
        console.error('Error writing data:', error);
        return false;
    }
};

// Read courses data from file
const readCoursesData = async () => {
    try {
        const data = await fs.readFile(COURSES_FILE, 'utf8');
        const parsed = JSON.parse(data);
        return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
        console.log('No existing courses file, starting with empty array');
        return [];
    }
};

// Write courses data to file
const writeCoursesData = async (data) => {
    try {
        const sanitizedData = sanitizeObject(data);
        await fs.writeFile(COURSES_FILE, JSON.stringify(sanitizedData, null, 2));
        return true;
    } catch (error) {
        console.error('Error writing courses data:', error);
        return false;
    }
};

// Generate unique ID
const generateId = () => {
    return Date.now().toString() + Math.random().toString(36).substr(2, 9);
};

// Legacy validation function - now uses enhanced validation
const validateSignupSheet = (sheet) => {
    const validation = validateSignupSheetInput(sheet);
    return validation.errors;
};

// ============================================================================
// New API Routes (Lab 4) - Three-tier architecture with JWT authentication
// ============================================================================

// Mount the new route modules
app.use('/api/open', openRoutes);      // Public endpoints (no authentication)
app.use('/api/secure', secureRoutes);  // Authenticated endpoints (JWT required)
app.use('/api/admin', adminRoutes);    // Admin-only endpoints (JWT + admin role)

console.log('Mounted Lab 4 API routes:');
console.log('  /api/open/* - Public access (no auth)');
console.log('  /api/secure/* - Authenticated access (JWT required)');
console.log('  /api/admin/* - Admin access (JWT + admin role)');

// ============================================================================
// Legacy API Routes (Lab 3) - Will be migrated to new structure
// ============================================================================

// API Routes

// a) GET /api/signup-sheets - Get all signup sheets
app.get('/api/signup-sheets', async (req, res) => {
    try {
        const sheets = await readData();
        res.json(sheets);
    } catch (error) {
        console.error('Error fetching signup sheets:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// GET /api/signup-sheets/:id - Get specific signup sheet
app.get('/api/signup-sheets/:id', async (req, res) => {
    try {
        const sheets = await readData();
        const sheet = sheets.find(s => s.id === req.params.id);
        
        if (!sheet) {
            return res.status(404).json({ error: 'Signup sheet not found' });
        }
        
        res.json(sheet);
    } catch (error) {
        console.error('Error fetching signup sheet:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// POST /api/signup-sheets - Create new signup sheet
app.post('/api/signup-sheets', async (req, res) => {
    try {
        const sheetData = req.body;
        
        // Enhanced input validation and sanitization
        const validation = validateSignupSheetInput(sheetData);
        if (!validation.isValid) {
            return res.status(400).json({ 
                error: 'Input validation failed',
                errors: validation.errors
            });
        }
        
        // Create new sheet with validated and sanitized data
        const newSheet = {
            id: generateId(), // Unique numeric ID
            termCode: validation.sanitizedData.termCode,
            section: validation.sanitizedData.section || 1, // Default to 1 if not provided
            assignmentName: validation.sanitizedData.assignmentName || validation.sanitizedData.title, // New field or fallback
            notBefore: validation.sanitizedData.notBefore,
            notAfter: validation.sanitizedData.notAfter,
            // Legacy fields for backward compatibility
            title: validation.sanitizedData.assignmentName || validation.sanitizedData.title,
            description: validation.sanitizedData.description,
            maxSignups: validation.sanitizedData.maxSignups || 20,
            deadline: validation.sanitizedData.deadline,
            assignmentType: validation.sanitizedData.assignmentType,
            slots: [], // New slots array for time slots
            signups: [],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        
        const sheets = await readData();
        sheets.push(newSheet);
        
        const success = await writeData(sheets);
        if (!success) {
            return res.status(500).json({ error: 'Failed to save signup sheet' });
        }
        
        res.status(201).json(newSheet);
    } catch (error) {
        console.error('Error creating signup sheet:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// PUT /api/signup-sheets/:id - Update signup sheet
app.put('/api/signup-sheets/:id', async (req, res) => {
    try {
        const sheetId = sanitizeInput(req.params.id);
        const updateData = req.body;
        
        const sheets = await readData();
        const sheetIndex = sheets.findIndex(s => s.id === sheetId);
        
        if (sheetIndex === -1) {
            return res.status(404).json({ error: 'Signup sheet not found' });
        }
        
        // Enhanced validation for update data
        const validation = validateSignupSheetInput(updateData);
        if (!validation.isValid) {
            return res.status(400).json({ 
                error: 'Input validation failed',
                errors: validation.errors
            });
        }
        
        // Update sheet with validated data
        const updatedSheet = {
            ...sheets[sheetIndex],
            title: validation.sanitizedData.title,
            description: validation.sanitizedData.description,
            maxSignups: validation.sanitizedData.maxSignups,
            deadline: validation.sanitizedData.deadline,
            assignmentType: validation.sanitizedData.assignmentType,
            id: sheetId, // Ensure ID doesn't change
            updatedAt: new Date().toISOString()
        };
        
        sheets[sheetIndex] = updatedSheet;
        
        const success = await writeData(sheets);
        if (!success) {
            return res.status(500).json({ error: 'Failed to update signup sheet' });
        }
        
        res.json(updatedSheet);
    } catch (error) {
        console.error('Error updating signup sheet:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// b) DELETE /api/signup-sheets/:id - Delete a signup sheet
app.delete('/api/signup-sheets/:id', async (req, res) => {
    try {
        const sheetId = sanitizeInput(req.params.id);
        
        // Validate sheetId is required
        if (!sheetId || sheetId.trim() === '') {
            return res.status(400).json({ 
                error: 'signup sheet ID is required' 
            });
        }
        
        const sheets = await readData();
        const initialLength = sheets.length;
        
        const filteredSheets = sheets.filter(s => s.id !== sheetId);
        
        if (filteredSheets.length === initialLength) {
            return res.status(404).json({ error: 'Signup sheet not found' });
        }
        
        const success = await writeData(filteredSheets);
        if (!success) {
            return res.status(500).json({ error: 'Failed to delete signup sheet' });
        }
        
        res.json({ message: 'Signup sheet deleted successfully' });
    } catch (error) {
        console.error('Error deleting signup sheet:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Legacy API removed - replaced by slot-based signup

// Legacy grade update API removed - will be replaced by slot-based grading

// Legacy DELETE API removed - replaced by slot-based member deletion

// ===== ENHANCED SIGNUP SHEET API =====

// c) GET /api/signup-sheets/course/:termCode/:section? - Get signup sheets for a course
app.get('/api/signup-sheets/course/:termCode/:section?', async (req, res) => {
    try {
        const termCodeParam = sanitizeInput(req.params.termCode);
        const sectionParam = sanitizeInput(req.params.section);
        
        // Validate termCode is required
        if (!termCodeParam || termCodeParam.trim() === '') {
            return res.status(400).json({ 
                error: 'termCode is required' 
            });
        }
        
        const termCode = parseInt(termCodeParam);
        const section = sectionParam ? parseInt(sectionParam) : 1;
        
        // Validate termCode is a valid number
        if (isNaN(termCode)) {
            return res.status(400).json({ 
                error: 'termCode must be a valid number' 
            });
        }
        
        const sheets = await readData();
        const courseSheets = sheets.filter(sheet => 
            sheet.termCode === termCode && sheet.section === section
        );
        
        res.json(courseSheets);
    } catch (error) {
        console.error('Error getting course signup sheets:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// d) POST /api/signup-sheets/:id/slots - Add slots for a signup sheet
app.post('/api/signup-sheets/:id/slots', async (req, res) => {
    try {
        const sheetId = sanitizeInput(req.params.id);
        
        // Validate sheetId is required
        if (!sheetId || sheetId.trim() === '') {
            return res.status(400).json({ 
                error: 'signup sheet ID is required' 
            });
        }
        
        const { start, slotDuration, numSlots, maxMembers } = req.body;
        
        // Validate required fields
        if (!start) {
            return res.status(400).json({ error: 'start timestamp is required' });
        }
        if (!slotDuration) {
            return res.status(400).json({ error: 'slot-duration is required' });
        }
        if (!numSlots) {
            return res.status(400).json({ error: 'num-slots is required' });
        }
        if (!maxMembers) {
            return res.status(400).json({ error: 'max members is required' });
        }
        
        // Validate field values
        const slotDurationNum = parseInt(slotDuration);
        const numSlotsNum = parseInt(numSlots);
        const maxMembersNum = parseInt(maxMembers);
        
        if (isNaN(slotDurationNum) || slotDurationNum < 1 || slotDurationNum > 240) {
            return res.status(400).json({ error: 'slot-duration must be between 1-240 minutes' });
        }
        if (isNaN(numSlotsNum) || numSlotsNum < 1 || numSlotsNum > 99) {
            return res.status(400).json({ error: 'num-slots must be between 1-99' });
        }
        if (isNaN(maxMembersNum) || maxMembersNum < 1 || maxMembersNum > 99) {
            return res.status(400).json({ error: 'max members must be between 1-99' });
        }
        
        // Validate start timestamp
        const startTime = new Date(start);
        if (isNaN(startTime.getTime())) {
            return res.status(400).json({ error: 'start must be a valid timestamp' });
        }
        
        const sheets = await readData();
        const sheet = sheets.find(s => s.id === sheetId);
        
        if (!sheet) {
            return res.status(404).json({ error: 'Signup sheet not found' });
        }
        
        // Initialize slots array if not exists
        if (!sheet.slots) {
            sheet.slots = [];
        }
        
        // Generate slots
        const newSlots = [];
        for (let i = 0; i < numSlotsNum; i++) {
            const slotStart = new Date(startTime.getTime() + (i * slotDurationNum * 60 * 1000));
            const slotEnd = new Date(slotStart.getTime() + (slotDurationNum * 60 * 1000));
            
            const newSlot = {
                id: generateId(), // Unique numeric ID for each slot
                slotNumber: sheet.slots.length + i + 1,
                start: slotStart.toISOString(),
                end: slotEnd.toISOString(),
                duration: slotDurationNum,
                maxMembers: maxMembersNum,
                signedUpMembers: [],
                createdAt: new Date().toISOString()
            };
            
            sheet.slots.push(newSlot);
            newSlots.push(newSlot);
        }
        
        sheet.updatedAt = new Date().toISOString();
        
        const success = await writeData(sheets);
        if (!success) {
            return res.status(500).json({ error: 'Failed to add slots' });
        }
        
        res.status(201).json({ 
            message: `Successfully added ${numSlotsNum} slots`,
            addedSlots: newSlots.length,
            slots: newSlots
        });
    } catch (error) {
        console.error('Error adding slots:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// e) GET /api/signup-sheets/:id/slots - Get slots for a signup sheet
app.get('/api/signup-sheets/:id/slots', async (req, res) => {
    try {
        const sheetId = sanitizeInput(req.params.id);
        
        // Validate sheetId is required
        if (!sheetId || sheetId.trim() === '') {
            return res.status(400).json({ 
                error: 'signup sheet ID is required' 
            });
        }
        
        const sheets = await readData();
        const sheet = sheets.find(s => s.id === sheetId);
        
        if (!sheet) {
            return res.status(404).json({ error: 'Signup sheet not found' });
        }
        
        res.json(sheet.slots || []);
    } catch (error) {
        console.error('Error getting slots:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// f) PUT /api/signup-sheets/slots/:slotId - Modify a slot
app.put('/api/signup-sheets/slots/:slotId', async (req, res) => {
    try {
        const slotId = sanitizeInput(req.params.slotId);
        
        // Validate slotId is required
        if (!slotId || slotId.trim() === '') {
            return res.status(400).json({ 
                error: 'slot ID is required' 
            });
        }
        
        const updateData = req.body;
        
        // Validate that at least one parameter is provided
        const validParams = ['start', 'duration', 'maxMembers'];
        const hasValidParam = validParams.some(param => updateData[param] !== undefined);
        
        if (!hasValidParam) {
            return res.status(400).json({ 
                error: 'At least one slot parameter must be provided (start, duration, or maxMembers)' 
            });
        }
        
        const sheets = await readData();
        
        // Find the sheet and slot
        let targetSheet = null;
        let targetSlot = null;
        
        for (const sheet of sheets) {
            if (sheet.slots) {
                const slot = sheet.slots.find(s => s.id === slotId);
                if (slot) {
                    targetSheet = sheet;
                    targetSlot = slot;
                    break;
                }
            }
        }
        
        if (!targetSlot) {
            return res.status(404).json({ error: 'Slot not found' });
        }
        
        // Check if members have signed up
        const memberIds = targetSlot.signedUpMembers || [];
        
        // Update slot parameters
        if (updateData.start) {
            const startTime = new Date(updateData.start);
            if (isNaN(startTime.getTime())) {
                return res.status(400).json({ error: 'start must be a valid timestamp' });
            }
            targetSlot.start = startTime.toISOString();
        }
        
        if (updateData.duration) {
            const duration = parseInt(updateData.duration);
            if (isNaN(duration) || duration < 1 || duration > 240) {
                return res.status(400).json({ error: 'duration must be between 1-240 minutes' });
            }
            targetSlot.duration = duration;
            
            // Update end time if start and duration are both available
            if (targetSlot.start) {
                const startTime = new Date(targetSlot.start);
                const endTime = new Date(startTime.getTime() + (duration * 60 * 1000));
                targetSlot.end = endTime.toISOString();
            }
        }
        
        if (updateData.maxMembers) {
            const maxMembers = parseInt(updateData.maxMembers);
            if (isNaN(maxMembers) || maxMembers < 1 || maxMembers > 99) {
                return res.status(400).json({ error: 'maxMembers must be between 1-99' });
            }
            targetSlot.maxMembers = maxMembers;
        }
        
        targetSlot.updatedAt = new Date().toISOString();
        targetSheet.updatedAt = new Date().toISOString();
        
        const success = await writeData(sheets);
        if (!success) {
            return res.status(500).json({ error: 'Failed to update slot' });
        }
        
        // Return member IDs if members have signed up
        const response = {
            message: 'Slot updated successfully',
            slot: targetSlot
        };
        
        if (memberIds.length > 0) {
            response.memberIds = memberIds;
        }
        
        res.json(response);
    } catch (error) {
        console.error('Error updating slot:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// DELETE /api/signup-sheets/slots/:slotId - Delete a time slot
app.delete('/api/signup-sheets/slots/:slotId', async (req, res) => {
    try {
        const slotId = sanitizeInput(req.params.slotId);
        
        // Validate slotId is required
        if (!slotId || slotId.trim() === '') {
            return res.status(400).json({ 
                error: 'slot ID is required' 
            });
        }
        
        const sheets = await readData();
        let targetSheet = null;
        let targetSlotIndex = -1;
        
        // Find the sheet and slot
        for (const sheet of sheets) {
            if (sheet.slots && Array.isArray(sheet.slots)) {
                const slotIndex = sheet.slots.findIndex(slot => slot.id === slotId);
                if (slotIndex !== -1) {
                    targetSheet = sheet;
                    targetSlotIndex = slotIndex;
                    break;
                }
            }
        }
        
        if (!targetSheet || targetSlotIndex === -1) {
            return res.status(404).json({ error: 'Slot not found' });
        }
        
        const targetSlot = targetSheet.slots[targetSlotIndex];
        
        // Check if slot has signed up members
        if (targetSlot.signedUpMembers && targetSlot.signedUpMembers.length > 0) {
            return res.status(400).json({ 
                error: 'Cannot delete slot with signed up members. Please remove all members first.' 
            });
        }
        
        // Remove the slot from the array
        targetSheet.slots.splice(targetSlotIndex, 1);
        targetSheet.updatedAt = new Date().toISOString();
        
        const success = await writeData(sheets);
        if (!success) {
            return res.status(500).json({ error: 'Failed to delete slot' });
        }
        
        res.json({ 
            message: 'Slot deleted successfully',
            deletedSlot: targetSlot
        });
    } catch (error) {
        console.error('Error deleting slot:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// g) POST /api/signup-sheets/:id/signup - Sign up for an assignment
app.post('/api/signup-sheets/:id/signup', async (req, res) => {
    try {
        const sheetId = sanitizeInput(req.params.id);
        
        // Validate sheetId is required
        if (!sheetId || sheetId.trim() === '') {
            return res.status(400).json({ 
                error: 'signup sheet ID is required' 
            });
        }
        
        const { slotNumber, memberId } = req.body;
        
        // Validate required fields
        if (!slotNumber) {
            return res.status(400).json({ error: 'slot number is required' });
        }
        if (!memberId) {
            return res.status(400).json({ error: 'member ID is required' });
        }
        
        const slotNum = parseInt(slotNumber);
        if (isNaN(slotNum) || slotNum < 1 || slotNum > 99) {
            return res.status(400).json({ error: 'slot number must be between 1-99' });
        }
        
        const sheets = await readData();
        const sheet = sheets.find(s => s.id === sheetId);
        
        if (!sheet) {
            return res.status(404).json({ error: 'Signup sheet not found' });
        }
        
        if (!sheet.slots) {
            return res.status(404).json({ error: 'No slots available for this signup sheet' });
        }
        
        // Find the slot by slot number
        const slot = sheet.slots.find(s => s.slotNumber === slotNum);
        if (!slot) {
            return res.status(404).json({ error: `Slot ${slotNum} not found` });
        }
        
        // Initialize signedUpMembers if not exists
        if (!slot.signedUpMembers) {
            slot.signedUpMembers = [];
        }
        
        // Check if member has already signed up for this slot
        if (slot.signedUpMembers.includes(memberId)) {
            return res.status(409).json({ 
                error: 'Member has already signed up for this slot' 
            });
        }
        
        // Check if member has signed up for any slot in this sheet
        const hasSignedUp = sheet.slots.some(s => 
            s.signedUpMembers && s.signedUpMembers.includes(memberId)
        );
        
        if (hasSignedUp) {
            return res.status(409).json({ 
                error: 'Member has already signed up for another slot in this assignment' 
            });
        }
        
        // Check if slot is full
        if (slot.signedUpMembers.length >= slot.maxMembers) {
            return res.status(409).json({ 
                error: 'Slot is full' 
            });
        }
        
        // Add member to slot
        slot.signedUpMembers.push(memberId);
        slot.updatedAt = new Date().toISOString();
        sheet.updatedAt = new Date().toISOString();
        
        const success = await writeData(sheets);
        if (!success) {
            return res.status(500).json({ error: 'Failed to sign up' });
        }
        
        res.status(201).json({ 
            message: 'Successfully signed up',
            slot: {
                id: slot.id,
                slotNumber: slot.slotNumber,
                start: slot.start,
                end: slot.end,
                signedUpMembers: slot.signedUpMembers.length,
                maxMembers: slot.maxMembers
            }
        });
    } catch (error) {
        console.error('Error signing up:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// h) DELETE /api/signup-sheets/:id/signup/:memberId - Delete a sign-up
app.delete('/api/signup-sheets/:id/signup/:memberId', async (req, res) => {
    try {
        const sheetId = sanitizeInput(req.params.id);
        const memberId = sanitizeInput(req.params.memberId);
        
        // Validate required parameters
        if (!sheetId || sheetId.trim() === '') {
            return res.status(400).json({ 
                error: 'signup sheet ID is required' 
            });
        }
        if (!memberId || memberId.trim() === '') {
            return res.status(400).json({ 
                error: 'member ID is required' 
            });
        }
        
        const sheets = await readData();
        const sheet = sheets.find(s => s.id === sheetId);
        
        if (!sheet) {
            return res.status(404).json({ error: 'Signup sheet not found' });
        }
        
        if (!sheet.slots) {
            return res.status(404).json({ error: 'No slots found for this signup sheet' });
        }
        
        // Find the slot that contains the member
        let targetSlot = null;
        for (const slot of sheet.slots) {
            if (slot.signedUpMembers && slot.signedUpMembers.includes(memberId)) {
                targetSlot = slot;
                break;
            }
        }
        
        if (!targetSlot) {
            return res.status(404).json({ error: 'Member signup not found' });
        }
        
        // Remove member from slot
        const initialLength = targetSlot.signedUpMembers.length;
        targetSlot.signedUpMembers = targetSlot.signedUpMembers.filter(id => id !== memberId);
        
        if (targetSlot.signedUpMembers.length === initialLength) {
            return res.status(404).json({ error: 'Member signup not found' });
        }
        
        targetSlot.updatedAt = new Date().toISOString();
        sheet.updatedAt = new Date().toISOString();
        
        const success = await writeData(sheets);
        if (!success) {
            return res.status(500).json({ error: 'Failed to delete signup' });
        }
        
        res.json({ 
            message: 'Signup deleted successfully',
            slot: {
                id: targetSlot.id,
                slotNumber: targetSlot.slotNumber,
                start: targetSlot.start,
                end: targetSlot.end,
                signedUpMembers: targetSlot.signedUpMembers.length,
                maxMembers: targetSlot.maxMembers
            }
        });
    } catch (error) {
        console.error('Error deleting signup:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// ===== GRADING MANAGEMENT API =====

// a) GET /api/grading/slots/:slotId/members - Get list of members for a given slot
app.get('/api/grading/slots/:slotId/members', async (req, res) => {
    try {
        const slotId = sanitizeInput(req.params.slotId);
        
        // Validate slotId is required
        if (!slotId || slotId.trim() === '') {
            return res.status(400).json({ 
                error: 'slot ID is required' 
            });
        }
        
        const sheets = await readData();
        
        // Find the sheet and slot that contains the given slotId
        let targetSheet = null;
        let targetSlot = null;
        
        for (const sheet of sheets) {
            if (sheet.slots) {
                const slot = sheet.slots.find(s => s.id === slotId);
                if (slot) {
                    targetSheet = sheet;
                    targetSlot = slot;
                    break;
                }
            }
        }
        
        if (!targetSlot) {
            return res.status(404).json({ error: 'Slot not found' });
        }
        
        // Get all members in this slot with their grading data
        const members = [];
        if (targetSlot.signedUpMembers && targetSlot.signedUpMembers.length > 0) {
            for (const memberId of targetSlot.signedUpMembers) {
                // Get grading data if exists
                let grade = null;
                let comment = null;
                let lastUpdated = null;
                
                if (targetSheet.grading && targetSheet.grading[memberId]) {
                    const gradingData = targetSheet.grading[memberId];
                    grade = gradingData.grade;
                    comment = gradingData.comment;
                    lastUpdated = gradingData.lastUpdated;
                }
                
                members.push({
                    memberId: memberId,
                    slotId: targetSlot.id,
                    slotNumber: targetSlot.slotNumber,
                    signupSheetId: targetSheet.id,
                    assignmentName: targetSheet.assignmentName,
                    grade: grade,
                    comment: comment,
                    lastUpdated: lastUpdated
                });
            }
        }
        
        res.json({
            slot: {
                id: targetSlot.id,
                slotNumber: targetSlot.slotNumber,
                start: targetSlot.start,
                end: targetSlot.end,
                maxMembers: targetSlot.maxMembers,
                signupSheetId: targetSheet.id,
                assignmentName: targetSheet.assignmentName
            },
            members: members,
            totalMembers: members.length
        });
    } catch (error) {
        console.error('Error getting slot members:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// b) PUT /api/grading/members/:memberId - Enter or modify grade and comment for a member
app.put('/api/grading/members/:memberId', async (req, res) => {
    try {
        const memberId = sanitizeInput(req.params.memberId);
        
        // Validate memberId is required
        if (!memberId || memberId.trim() === '') {
            return res.status(400).json({ 
                error: 'member ID is required' 
            });
        }
        
        const { signupSheetId, grade, comment } = req.body;
        
        // Validate required fields
        if (!signupSheetId) {
            return res.status(400).json({ error: 'signup sheet ID is required' });
        }
        if (grade === undefined || grade === null) {
            return res.status(400).json({ error: 'grade is required' });
        }
        if (!comment) {
            return res.status(400).json({ error: 'comment is required' });
        }
        
        // Validate grade range
        const gradeNum = parseInt(grade);
        if (isNaN(gradeNum) || gradeNum < 0 || gradeNum > 999) {
            return res.status(400).json({ error: 'grade must be between 0-999' });
        }
        
        // Validate comment length
        const commentStr = String(comment);
        if (commentStr.length > 500) {
            return res.status(400).json({ error: 'comment must be 500 characters or less' });
        }
        
        const sheets = await readData();
        const sheet = sheets.find(s => s.id === signupSheetId);
        
        if (!sheet) {
            return res.status(404).json({ error: 'Signup sheet not found' });
        }
        
        // Find the member in any slot of this signup sheet
        let memberSlot = null;
        let memberFound = false;
        
        if (sheet.slots) {
            for (const slot of sheet.slots) {
                if (slot.signedUpMembers && slot.signedUpMembers.includes(memberId)) {
                    memberSlot = slot;
                    memberFound = true;
                    break;
                }
            }
        }
        
        if (!memberFound) {
            return res.status(404).json({ 
                error: 'Member not found in this signup sheet' 
            });
        }
        
        // Initialize grading data if not exists
        if (!sheet.grading) {
            sheet.grading = {};
        }
        
        // Check if grade already exists for this member
        let originalGrade = null;
        let existingComment = '';
        
        if (sheet.grading[memberId]) {
            originalGrade = sheet.grading[memberId].grade;
            existingComment = sheet.grading[memberId].comment || '';
        }
        
        // Append comment to existing comment
        const newComment = existingComment ? `${existingComment}\n${commentStr}` : commentStr;
        
        // Update or create grading entry
        sheet.grading[memberId] = {
            memberId: memberId,
            grade: gradeNum,
            comment: newComment,
            slotId: memberSlot.id,
            slotNumber: memberSlot.slotNumber,
            lastUpdated: new Date().toISOString()
        };
        
        sheet.updatedAt = new Date().toISOString();
        
        const success = await writeData(sheets);
        if (!success) {
            return res.status(500).json({ error: 'Failed to save grade' });
        }
        
        const response = {
            message: 'Grade and comment saved successfully',
            grading: sheet.grading[memberId]
        };
        
        // If original grade exists, include it in response
        if (originalGrade !== null) {
            response.originalGrade = originalGrade;
        }
        
        res.json(response);
    } catch (error) {
        console.error('Error saving grade:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// ===== COURSE MANAGEMENT API =====

// a) POST /api/courses - Create a course
app.post('/api/courses', async (req, res) => {
    try {
        const courseData = req.body;
        
        // Validate input
        const validation = validateCourseInput(courseData);
        if (!validation.isValid) {
            return res.status(400).json({ 
                error: 'Input validation failed',
                errors: validation.errors
            });
        }

        const { termCode, courseName, section = 1 } = validation.sanitizedData;
        
        const courses = await readCoursesData();
        
        // Check if course with same termCode and section already exists
        const existingCourse = courses.find(c => c.termCode === termCode && c.section === section);
        if (existingCourse) {
            return res.status(409).json({ 
                error: `Course with term code ${termCode} and section ${section} already exists` 
            });
        }
        
        // Create new course
        const newCourse = {
            id: generateId(),
            termCode,
            courseName: sanitizeInput(courseName),
            section,
            members: [],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        
        courses.push(newCourse);
        
        const success = await writeCoursesData(courses);
        if (!success) {
            return res.status(500).json({ error: 'Failed to save course' });
        }
        
        res.status(201).json({ message: 'Course created successfully', course: newCourse });
    } catch (error) {
        console.error('Error creating course:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// b) GET /api/courses - Get the list of courses
app.get('/api/courses', async (req, res) => {
    try {
        const courses = await readCoursesData();
        res.json(courses);
    } catch (error) {
        console.error('Error getting courses:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// c) DELETE /api/courses/:termCode/:section? - Delete a course
app.delete('/api/courses/:termCode/:section?', async (req, res) => {
    try {
        const termCodeParam = sanitizeInput(req.params.termCode);
        const sectionParam = sanitizeInput(req.params.section);
        
        // Validate termCode is required
        if (!termCodeParam || termCodeParam.trim() === '') {
            return res.status(400).json({ 
                error: 'termCode is required' 
            });
        }
        
        const termCode = parseInt(termCodeParam);
        const section = sectionParam ? parseInt(sectionParam) : 1;
        
        // Validate termCode is a valid number
        if (isNaN(termCode)) {
            return res.status(400).json({ 
                error: 'termCode must be a valid number' 
            });
        }
        
        // Validate section is a valid number if provided
        if (sectionParam && isNaN(section)) {
            return res.status(400).json({ 
                error: 'section must be a valid number' 
            });
        }
        
        const courses = await readCoursesData();
        const courseIndex = courses.findIndex(c => c.termCode === termCode && c.section === section);
        
        if (courseIndex === -1) {
            return res.status(404).json({ 
                error: `Course with term code ${termCode} and section ${section} doesn't exist` 
            });
        }
        
        courses.splice(courseIndex, 1);
        
        const success = await writeCoursesData(courses);
        if (!success) {
            return res.status(500).json({ error: 'Failed to delete course' });
        }
        
        res.json({ message: 'Course deleted successfully' });
    } catch (error) {
        console.error('Error deleting course:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// d) POST /api/courses/:termCode/:section?/members - Add members to a course
app.post('/api/courses/:termCode/:section?/members', async (req, res) => {
    try {
        const termCodeParam = sanitizeInput(req.params.termCode);
        const sectionParam = sanitizeInput(req.params.section);
        
        // Validate termCode is required
        if (!termCodeParam || termCodeParam.trim() === '') {
            return res.status(400).json({ 
                error: 'termCode is required' 
            });
        }
        
        const termCode = parseInt(termCodeParam);
        const section = sectionParam ? parseInt(sectionParam) : 1;
        
        // Validate termCode is a valid number
        if (isNaN(termCode)) {
            return res.status(400).json({ 
                error: 'termCode must be a valid number' 
            });
        }
        
        const { members } = req.body;
        
        // Validate members list is required
        if (!members) {
            return res.status(400).json({ error: 'Members list is required' });
        }
        
        if (!Array.isArray(members)) {
            return res.status(400).json({ error: 'Members must be an array' });
        }
        
        if (members.length === 0) {
            return res.status(400).json({ error: 'Members array cannot be empty' });
        }
        
        const courses = await readCoursesData();
        const course = courses.find(c => c.termCode === termCode && c.section === section);
        
        if (!course) {
            return res.status(404).json({ 
                error: `Course with term code ${termCode} and section ${section} doesn't exist` 
            });
        }
        
        // First, validate all members and collect validation errors
        const validationErrors = [];
        const validMembers = [];
        
        for (const member of members) {
            const validation = validateMemberInput(member);
            if (!validation.isValid) {
                console.log('Validation failed for member:', member, 'Errors:', validation.errors);
                validationErrors.push(...validation.errors);
            } else {
                validMembers.push(validation.sanitizedData);
            }
        }
        
        // If there are validation errors, return them immediately
        if (validationErrors.length > 0) {
            return res.status(400).json({
                error: 'Input validation failed',
                errors: validationErrors
            });
        }
        
        const addedMembers = [];
        const ignoredIds = [];
        
        for (const memberData of validMembers) {
            const { memberId, firstName, lastName, role } = memberData;
            
            // Check if member already exists
            if (course.members.some(m => m.memberId === memberId)) {
                ignoredIds.push(memberId);
                continue;
            }
            
            // Add new member
            const newMember = {
                memberId,
                firstName: sanitizeInput(firstName),
                lastName: sanitizeInput(lastName),
                role: sanitizeInput(role),
                joinedAt: new Date().toISOString()
            };
            
            course.members.push(newMember);
            addedMembers.push(newMember);
        }
        
        course.updatedAt = new Date().toISOString();
        
        const success = await writeCoursesData(courses);
        if (!success) {
            return res.status(500).json({ error: 'Failed to save members' });
        }
        
        res.status(201).json({ 
            message: 'Members processed successfully',
            addedCount: addedMembers.length,
            addedMembers,
            ignoredIds
        });
    } catch (error) {
        console.error('Error adding members:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// e) GET /api/courses/:termCode/:section?/members - Get list of members
app.get('/api/courses/:termCode/:section?/members', async (req, res) => {
    try {
        const termCodeParam = sanitizeInput(req.params.termCode);
        const sectionParam = sanitizeInput(req.params.section);
        
        // Validate termCode is required
        if (!termCodeParam || termCodeParam.trim() === '') {
            return res.status(400).json({ 
                error: 'termCode is required' 
            });
        }
        
        const termCode = parseInt(termCodeParam);
        const section = sectionParam ? parseInt(sectionParam) : 1;
        
        // Validate termCode is a valid number
        if (isNaN(termCode)) {
            return res.status(400).json({ 
                error: 'termCode must be a valid number' 
            });
        }
        
        const role = sanitizeInput(req.query.role) || '';
        
        const courses = await readCoursesData();
        const course = courses.find(c => c.termCode === termCode && c.section === section);
        
        if (!course) {
            return res.status(404).json({ 
                error: `Course with term code ${termCode} and section ${section} doesn't exist` 
            });
        }
        
        let members = course.members;
        
        // Filter by role if provided
        if (role) {
            members = members.filter(m => m.role.toLowerCase() === role.toLowerCase());
        }
        
        res.json(members);
    } catch (error) {
        console.error('Error getting members:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// f) DELETE /api/courses/:termCode/:section?/members - Delete list of members
app.delete('/api/courses/:termCode/:section?/members', async (req, res) => {
    try {
        const termCodeParam = sanitizeInput(req.params.termCode);
        const sectionParam = sanitizeInput(req.params.section);
        
        // Validate termCode is required
        if (!termCodeParam || termCodeParam.trim() === '') {
            return res.status(400).json({ 
                error: 'termCode is required' 
            });
        }
        
        const termCode = parseInt(termCodeParam);
        const section = sectionParam ? parseInt(sectionParam) : 1;
        
        // Validate termCode is a valid number
        if (isNaN(termCode)) {
            return res.status(400).json({ 
                error: 'termCode must be a valid number' 
            });
        }
        
        const { memberIds } = req.body;
        
        // Validate memberIds list is required
        if (!memberIds) {
            return res.status(400).json({ error: 'Member IDs list is required' });
        }
        
        if (!Array.isArray(memberIds)) {
            return res.status(400).json({ error: 'Member IDs must be an array' });
        }
        
        if (memberIds.length === 0) {
            return res.status(400).json({ error: 'Member IDs array cannot be empty' });
        }
        
        const courses = await readCoursesData();
        const course = courses.find(c => c.termCode === termCode && c.section === section);
        
        if (!course) {
            return res.status(404).json({ 
                error: `Course with term code ${termCode} and section ${section} doesn't exist` 
            });
        }
        
        const initialCount = course.members.length;
        course.members = course.members.filter(m => !memberIds.includes(m.memberId));
        const deletedCount = initialCount - course.members.length;
        
        course.updatedAt = new Date().toISOString();
        
        const success = await writeCoursesData(courses);
        if (!success) {
            return res.status(500).json({ error: 'Failed to delete members' });
        }
        
        res.json({ 
            message: 'Members deleted successfully',
            deletedCount
        });
    } catch (error) {
        console.error('Error deleting members:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Serve the main application
app.get('*', (req, res) => {
    if (!req.path.startsWith('/api/')) {
        res.sendFile(path.join(__dirname, '../client', 'index.html'));
    } else {
        res.status(404).json({ error: 'API endpoint not found' });
    }
});

// Initialize data files
const initializeDataFiles = async () => {
    // Initialize signup sheets data file
    await initializeDataFile();
    
    // Initialize courses data file
    try {
        await fs.access(COURSES_FILE);
    } catch {
        console.log('Creating courses data file...');
        await writeCoursesData([]);
    }
};

// Initialize and start server
const startServer = async () => {
    try {
        await initializeDataFiles();
        app.listen(PORT, () => {
            console.log(`Server running on http://localhost:${PORT}`);
            console.log('Data files:');
            console.log(`  Signup sheets: ${DATA_FILE}`);
            console.log(`  Courses: ${COURSES_FILE}`);
            console.log('API Endpoints:');
            console.log('  /api/open/* - Public access');
            console.log('  /api/secure/* - JWT authentication required');
            console.log('  /api/admin/* - Admin privileges required');
            console.log('  Legacy /api/* - Lab 3 endpoints (to be migrated)');
        });
    } catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
};

// Test endpoint for multilingual name validation
app.post('/api/test-name-validation', (req, res) => {
    const { firstName, lastName } = req.body;
    
    const firstNameValidation = validateAndSanitizeField(firstName, 'firstName', 'string');
    const lastNameValidation = validateAndSanitizeField(lastName, 'lastName', 'string');
    
    res.json({
        firstName: {
            input: firstName,
            isValid: firstNameValidation.isValid,
            sanitized: firstNameValidation.value,
            errors: firstNameValidation.errors
        },
        lastName: {
            input: lastName,
            isValid: lastNameValidation.isValid,
            sanitized: lastNameValidation.value,
            errors: lastNameValidation.errors
        }
    });
});

startServer();