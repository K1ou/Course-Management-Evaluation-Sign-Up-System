// API Service Layer - Handles all HTTP requests to backend
import axios from 'axios';

// Base API URL - automatically uses Vite proxy to backend
const API_BASE_URL = '/api';

// Create axios instance with default config
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor - Add JWT token to all requests
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor - Handle errors globally
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    // Handle 401 Unauthorized - Token expired or invalid
    if (error.response?.status === 401) {
      // Don't auto-logout if this is a password change error (wrong current password)
      const errorData = error.response?.data;
      const isPasswordError = errorData?.field === 'currentPassword' || 
                              errorData?.error?.includes('password');
      // A failed login is a normal validation result, not an expired session
      const isLoginRequest = error.config?.url?.includes('/auth/login');
      
      // Only auto-logout for authentication errors (invalid/expired token)
      if (!isPasswordError && !isLoginRequest) {
        console.log('Token invalid/expired - logging out');
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/login';
      } else {
        console.log('Password error - not logging out');
      }
    }
    return Promise.reject(error);
  }
);

// ============================================================================
// PUBLIC APIs (No authentication required)
// ============================================================================

export const publicAPI = {
  // Get application info
  getAppInfo: () => apiClient.get('/open/app-info'),

  // Search signup sheets
  searchSignupSheets: (params) => apiClient.get('/open/signup-sheets', { params }),

  // Get signup sheet details
  getSignupSheetDetails: (sheetId) => apiClient.get(`/open/signup-sheets/${sheetId}`),

  // Login
  login: (credentials) => apiClient.post('/open/auth/login', credentials),
};

// ============================================================================
// AUTHENTICATED APIs (JWT token required)
// ============================================================================

export const authAPI = {
  // Change password
  changePassword: (passwordData) => apiClient.put('/secure/profile/password', passwordData),

  // Get user's courses (TA only)
  getMyCourses: () => apiClient.get('/secure/my-courses'),

  // Get user's signups (Student) - OLD endpoint (keeping for backward compatibility)
  getMySignups: () => apiClient.get('/secure/my-signups'),

  // Get available slots (Student)
  getAvailableSlots: (params) => apiClient.get('/secure/available-slots', { params }),
};

// ============================================================================
// COURSE APIs (TA functions)
// ============================================================================

export const courseAPI = {
  // Create course
  createCourse: (courseData) => apiClient.post('/secure/courses', courseData),

  // Delete course
  deleteCourse: (termCode, section) => apiClient.delete(`/secure/courses/${termCode}/${section}`),

  // Add member to course
  addMember: (termCode, section, memberData) =>
    apiClient.post(`/secure/courses/${termCode}/${section}/members`, memberData),

  // Remove member from course
  removeMember: (termCode, section, memberId) =>
    apiClient.delete(`/secure/courses/${termCode}/${section}/members/${memberId}`),

  // Import members from CSV
  importMembers: (termCode, section, csvData) =>
    apiClient.post(`/secure/courses/${termCode}/${section}/members/import`, csvData),
};

// ============================================================================
// SIGNUP SHEET APIs (TA functions)
// ============================================================================

export const sheetAPI = {
  // Create signup sheet
  createSheet: (sheetData) => apiClient.post('/secure/sheets', sheetData),

  // Delete signup sheet
  deleteSheet: (sheetId) => apiClient.delete(`/secure/sheets/${sheetId}`),

  // Add slot to sheet
  addSlot: (sheetId, slotData) => apiClient.post(`/secure/sheets/${sheetId}/slots`, slotData),

  // Generate multiple slots
  generateSlots: (sheetId, generationData) =>
    apiClient.post(`/secure/sheets/${sheetId}/slots/generate`, generationData),

  // Update slot
  updateSlot: (sheetId, slotId, slotData) =>
    apiClient.put(`/secure/sheets/${sheetId}/slots/${slotId}`, slotData),

  // Delete slot
  deleteSlot: (sheetId, slotId) => apiClient.delete(`/secure/sheets/${sheetId}/slots/${slotId}`),
};

// ============================================================================
// GRADING APIs (TA functions)
// ============================================================================

export const gradingAPI = {
  // Get current slot
  getCurrentSlot: (sheetId) => apiClient.get(`/secure/grading/sheets/${sheetId}/current-slot`),

  // Navigate to prev/next slot
  navigateSlot: (sheetId, slotId, direction) =>
    apiClient.get(`/secure/grading/sheets/${sheetId}/slots/${slotId}`, {
      params: { direction },
    }),

  // Submit/update grade
  submitGrade: (signupId, gradeData) =>
    apiClient.put(`/secure/grading/grades/${signupId}`, gradeData),

  // Get audit history
  getAuditHistory: (signupId) => apiClient.get(`/secure/grading/audit/${signupId}`),
};

// ============================================================================
// TEACHER APIs (Phase 3 - TA Course Management)
// ============================================================================

export const teacherAPI = {
  // 3.a - Get all courses (for TA)
  getCourses: () => apiClient.get('/secure/courses'),

  // Get all teachers (for course creation dropdown)
  getTeachers: () => apiClient.get('/secure/teachers'),

  // 3.a - Create course (2 points)
  createCourse: (courseData) => apiClient.post('/secure/courses', courseData),

  // 3.b - Update course (2 points)
  updateCourse: (courseId, courseData) => apiClient.put(`/secure/courses/${courseId}`, courseData),

  // 3.c - Delete course (2 points)
  deleteCourse: (courseId) => apiClient.delete(`/secure/courses/${courseId}`),

  // 3.d - Add members (3 points)
  addMembers: (courseId, membersData) => apiClient.post(`/secure/courses/${courseId}/members`, membersData),

  // 3.e - Delete members (2 points)
  deleteMembers: (courseId, membersData) => apiClient.delete(`/secure/courses/${courseId}/members`, { data: membersData }),

  // 3.f - Import CSV (5 points)
  importCSV: (courseId, csvData) => apiClient.post(`/secure/courses/${courseId}/members/import`, csvData),

  // ============================================================================
  // Phase 7 - Signup Sheet Management
  // ============================================================================

  // For TA use: Get all signup sheets (including empty sheets)
  // Fix blank sheet display issue - Use dedicated endpoint
  getSignupSheets: () => apiClient.get('/secure/teacher/signup-sheets'),

  // 3.g - Create signup sheet (2 points)
  createSignupSheet: (sheetData) => apiClient.post('/secure/signup-sheets', sheetData),

  // 3.h - Delete signup sheet (2 points)
  deleteSignupSheet: (sheetId) => apiClient.delete(`/secure/signup-sheets/${sheetId}`),

  // 3.i - Add slots to sheet (5 points)
  addSlots: (sheetId, slotsData) => apiClient.post(`/secure/signup-sheets/${sheetId}/slots`, slotsData),

  // 3.j - Update slot (3 points)
  updateSlot: (sheetId, slotId, slotData) => apiClient.put(`/secure/signup-sheets/${sheetId}/slots/${slotId}`, slotData),

  // 3.k - Delete slot (3 points)
  deleteSlot: (sheetId, slotId) => apiClient.delete(`/secure/signup-sheets/${sheetId}/slots/${slotId}`),
};

// ============================================================================
// STUDENT APIs
// ============================================================================

export const studentAPI = {
  // Get student's signups with full details (Phase 3 - uses existing backend API)
  getSignups: () => apiClient.get('/secure/my-signups'),

  // Get available signup sheets and slots (Phase 4.b)
  getAvailableSlots: () => apiClient.get('/secure/signup-sheets'),

  // Sign up for a slot (Phase 4.c)
  signupForSlot: (signupData) => apiClient.post('/secure/signups', signupData),

  // Cancel signup (Phase 4.d)
  cancelSignup: (signupId) => apiClient.delete(`/secure/signups/${signupId}`),
};

// ============================================================================
// ADMIN APIs
// ============================================================================

export const adminAPI = {
  // Get all users
  getUsers: () => apiClient.get('/admin/users'),

  // Change user role (add/remove TA)
  changeUserRole: (userId, roleData) => apiClient.put(`/admin/users/${userId}/role`, roleData),

  // Reset user password
  resetPassword: (userId, passwordData) =>
    apiClient.put(`/admin/users/${userId}/password`, passwordData),

  // ============================================================================
  // Course Management (Admin-only)
  // ============================================================================

  // Create course (admin-only, TAs no longer have permission)
  createCourse: (courseData) => apiClient.post('/admin/courses', courseData),

  // Get all teachers (for course assignment)
  getTeachers: () => apiClient.get('/secure/teachers'),
};

export default apiClient;
