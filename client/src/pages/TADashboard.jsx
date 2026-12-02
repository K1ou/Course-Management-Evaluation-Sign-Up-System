// TA Dashboard - Course Management (Phase 3: 16 points)
// Requirements: 3.a-3.f from 1_LAB4_REQUIREMENTS.txt
// Tests: 3.a.i-3.f.iii from 2_LAB4_TEST_PLAN.csv
// Phase 7 - Signup Sheet Management (15 points)
// Requirements: 3.g-3.k from webtech-2025-lab4.txt
// Tests: 3.g.i-3.k.ii from 2_LAB4_TEST_PLAN.csv

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { teacherAPI } from '../services/api';
import { validateSignupSheet } from '../utils/validation';
import CreateCourseModal from '../components/CreateCourseModal';
import EditCourseModal from '../components/EditCourseModal';
import ManageMembersModal from '../components/ManageMembersModal';
import ImportCSVModal from '../components/ImportCSVModal';
import './TADashboard.css';

const TADashboard = () => {
    const navigate = useNavigate();
    const [courses, setCourses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    
    // Modal states
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [showMembersModal, setShowMembersModal] = useState(false);
    const [showImportModal, setShowImportModal] = useState(false);
    const [selectedCourse, setSelectedCourse] = useState(null);
    
    // Delete confirmation dialog
    const [deleteConfirm, setDeleteConfirm] = useState({ show: false, course: null });
    const [deleting, setDeleting] = useState(false);

    // ============================================================================
    // Phase 7 - Signup Sheet Management State
    // ============================================================================
    const [signupSheets, setSignupSheets] = useState([]);
    const [selectedCourseForSheet, setSelectedCourseForSheet] = useState(null);
    const [selectedSheetForSlots, setSelectedSheetForSlots] = useState(null);

    // Sheet creation form
    const [sheetForm, setSheetForm] = useState({
        title: ''
    });
    const [sheetError, setSheetError] = useState('');

    // Slot management form
    const [slotForm, setSlotForm] = useState({
        start: '',
        slotDuration: '',
        numSlots: '',
        maxMembers: ''
    });
    const [slotError, setSlotError] = useState('');
    const [editingSlot, setEditingSlot] = useState(null);

    // Fetch courses on mount
    useEffect(() => {
        fetchCourses();
    }, []);

    // Fetch signup sheets when courses change
    useEffect(() => {
        if (courses.length > 0) {
            fetchSignupSheets();
        }
    }, [courses]);

    const fetchCourses = async () => {
        try {
            setLoading(true);
            setError(null);
            const response = await teacherAPI.getCourses();
            
            console.log('Fetched courses response:', response.data);
            
            if (response.data.success) {
                const coursesData = response.data.data || [];
                console.log('Setting ' + coursesData.length + ' courses:', coursesData);
                setCourses(coursesData);
            } else {
                setError(response.data.error || 'Failed to load courses');
            }
        } catch (err) {
            console.error('Error fetching courses:', err);
            setError(err.response?.data?.message || 'Failed to load courses');
        } finally {
            setLoading(false);
        }
    };

    // ============================================================================
    // 3.a - Create Course (2 points)
    // ============================================================================
    const handleCreateCourse = () => {
        setShowCreateModal(true);
    };

    const handleCourseCreated = () => {
        setShowCreateModal(false);
        fetchCourses(); // Refresh list
    };

    // ============================================================================
    // 3.b - Edit Course (2 points)
    // ============================================================================
    const handleEditCourse = (course) => {
        setSelectedCourse(course);
        setShowEditModal(true);
    };

    const handleCourseUpdated = () => {
        setShowEditModal(false);
        setSelectedCourse(null);
        fetchCourses(); // Refresh list
    };

    // ============================================================================
    // 3.c - Delete Course (2 points)
    // ============================================================================
    const handleDeleteClick = (course) => {
        setDeleteConfirm({ show: true, course });
    };

    const handleConfirmDelete = async () => {
        const course = deleteConfirm.course;
        setDeleting(true);

        try {
            const response = await teacherAPI.deleteCourse(course.id);
            
            if (response.data.success) {
                alert('Course deleted successfully: ' + course.courseName);
                fetchCourses(); // Refresh list
            } else {
                alert('ERROR: ' + (response.data.error || 'Failed to delete course'));
            }
        } catch (err) {
            console.error('Error deleting course:', err);
            const errorMsg = err.response?.data?.message || 
                           err.response?.data?.error || 
                           'Failed to delete course';
            alert('ERROR: ' + errorMsg);
        } finally {
            setDeleting(false);
            setDeleteConfirm({ show: false, course: null });
        }
    };

    const handleCancelDelete = () => {
        setDeleteConfirm({ show: false, course: null });
    };

    // ============================================================================
    // 3.d/3.e - Manage Members (5 points)
    // ============================================================================
    const handleManageMembers = (course) => {
        setSelectedCourse(course);
        setShowMembersModal(true);
    };

    const handleMembersUpdated = () => {
        setShowMembersModal(false);
        setSelectedCourse(null);
        fetchCourses(); // Refresh list
    };

    // ============================================================================
    // 3.f - Import CSV (5 points)
    // ============================================================================
    const handleImportCSV = (course) => {
        setSelectedCourse(course);
        setShowImportModal(true);
    };

    const handleImportComplete = () => {
        setShowImportModal(false);
        setSelectedCourse(null);
        fetchCourses(); // Refresh list
    };

    // ============================================================================
    // Phase 7 - Signup Sheet Management Functions
    // ============================================================================

    // Fetch signup sheets for all courses
    const fetchSignupSheets = async () => {
        try {
            // Use TA-specific endpoint - returns all sheets (including empty ones)
            const response = await teacherAPI.getSignupSheets();
            
            if (response.data.success) {
                const sheets = response.data.data || [];
                setSignupSheets(sheets);  // Backend already includes courseName and other info
                console.log('Fetched ' + sheets.length + ' signup sheet(s) (including empty sheets)');
            } else {
                console.error('Failed to fetch signup sheets:', response.data.error);
                setSignupSheets([]);
            }
        } catch (err) {
            console.error('Error fetching signup sheets:', err);
            setSignupSheets([]);
        }
    };

    // 3.g - Create signup sheet (2 points)
    const handleCreateSheet = async (e) => {
        e.preventDefault();
        setSheetError('');

        if (!selectedCourseForSheet) {
            setSheetError('Please select a course');
            return;
        }

        console.log('Creating sheet with selected course:', selectedCourseForSheet);

        // Build data format expected by backend API
        // Backend expects: termCode, section, assignmentName
        const sheetData = {
            termCode: selectedCourseForSheet.termCode,      // Required: from selected course
            section: selectedCourseForSheet.section,        // Optional: from selected course, defaults to 1
            assignmentName: sheetForm.title.trim()          // Required: map frontend 'title' to backend 'assignmentName'
        };

        console.log('Sending sheet data to backend:', sheetData);

        // Frontend validation (validate the same data we're sending to backend)
        const validation = validateSignupSheet(sheetData);
        
        if (!validation.isValid) {
            console.error('Frontend validation failed:', validation.errors);
            setSheetError(validation.errors.join(', '));
            return;
        }

        console.log('Frontend validation passed, sending request...');

        try {
            const response = await teacherAPI.createSignupSheet(sheetData);
            
            if (response.data.success) {
                alert('Signup sheet created successfully: ' + sheetForm.title);
                setSheetForm({ title: '' });
                setSelectedCourseForSheet(null);
                fetchSignupSheets();
            } else {
                setSheetError(response.data.error || 'Failed to create sheet');
            }
        } catch (err) {
            console.error('Error creating sheet:', err);
            const errorMsg = err.response?.data?.message || 
                           err.response?.data?.error || 
                           err.response?.data?.details?.join(', ') ||
                           'Failed to create sheet';
            setSheetError(errorMsg);
        }
    };

    // 3.h - Delete signup sheet (2 points)
    const handleDeleteSheet = async (sheetId, sheetTitle) => {
        if (!confirm(`Are you sure you want to delete signup sheet "${sheetTitle}"?`)) {
            return;
        }

        try {
            const response = await teacherAPI.deleteSignupSheet(sheetId);
            
            if (response.data.success) {
                alert('Signup sheet deleted successfully');
                fetchSignupSheets();
            } else {
                alert('ERROR: ' + (response.data.error || 'Failed to delete sheet'));
            }
        } catch (err) {
            console.error('Error deleting sheet:', err);
            const errorMsg = err.response?.data?.message || 
                           err.response?.data?.error || 
                           'Failed to delete sheet';
            alert('ERROR: ' + errorMsg);
        }
    };

    // 3.i - Add slots (5 points)
    // 3.i - Add slots (5 points)
    const handleAddSlots = async (e) => {
        e.preventDefault();
        setSlotError('');

        if (!selectedSheetForSlots) {
            setSlotError('Please select a signup sheet');
            return;
        }

        // Build slot data matching backend expectations
        const slotData = {
            start: new Date(slotForm.start).toISOString(),
            slotDuration: parseInt(slotForm.slotDuration),
            numSlots: parseInt(slotForm.numSlots),
            maxMembers: parseInt(slotForm.maxMembers)
        };

        try {
            const response = await teacherAPI.addSlots(selectedSheetForSlots.id, slotData);
            
            if (response.data.success) {
                alert('Slots added successfully');
                setSlotForm({ start: '', slotDuration: '', numSlots: '', maxMembers: '' });
                setSelectedSheetForSlots(null);
                fetchSignupSheets();
            } else {
                setSlotError(response.data.error || 'Failed to add slots');
            }
        } catch (err) {
            console.error('Error adding slots:', err);
            const errorMsg = err.response?.data?.message || 
                           err.response?.data?.error ||
                           err.response?.data?.details?.join(', ') ||
                           'Failed to add slots';
            setSlotError(errorMsg);
        }
    };

    // 3.j - Update slot (3 points)
    const handleUpdateSlot = async (e) => {
        e.preventDefault();
        setSlotError('');

        if (!editingSlot) return;

        // Build update data matching backend expectations
        // Backend accepts: start, slotDuration, maxMembers
        const updateData = {
            start: new Date(slotForm.start).toISOString(),
            slotDuration: parseInt(slotForm.slotDuration),
            maxMembers: parseInt(slotForm.maxMembers)
        };

        console.log('Updating slot:');
        console.log('  Sheet ID:', editingSlot.sheetId);
        console.log('  Slot ID:', editingSlot.slotId);
        console.log('  Update data:', updateData);

        try {
            const response = await teacherAPI.updateSlot(
                editingSlot.sheetId,
                editingSlot.slotId,
                updateData
            );
            
            console.log('Update response:', response);
            
            // Backend returns { message: 'Slot updated successfully', slot: {...} }
            // No 'success' field, so check for successful status code
            if (response.status === 200 || response.data.message) {
                alert('Slot updated successfully');
                setEditingSlot(null);
                setSlotForm({ start: '', slotDuration: '', numSlots: '', maxMembers: '' });
                fetchSignupSheets();
            } else {
                setSlotError(response.data.error || 'Failed to update slot');
            }
        } catch (err) {
            console.error('Error updating slot:', err);
            const errorMsg = err.response?.data?.message || 
                           err.response?.data?.error || 
                           'Failed to update slot';
            setSlotError(errorMsg);
        }
    };

    // 3.k - Delete slot (3 points)
    const handleDeleteSlot = async (sheetId, slotId, slotStart) => {
        if (!confirm(`Are you sure you want to delete slot starting at ${new Date(slotStart).toLocaleString()}?`)) {
            return;
        }

        try {
            const response = await teacherAPI.deleteSlot(sheetId, slotId);
            
            // Backend returns { message: 'Slot deleted successfully', deletedSlot: {...} }
            // No 'success' field, so check for successful status code
            if (response.status === 200 || response.data.message) {
                alert('Slot deleted successfully');
                fetchSignupSheets();
            } else {
                alert('ERROR: ' + (response.data.error || 'Failed to delete slot'));
            }
        } catch (err) {
            console.error('Error deleting slot:', err);
            const errorMsg = err.response?.data?.message || 
                           err.response?.data?.error || 
                           'Failed to delete slot';
            alert('ERROR: ' + errorMsg);
        }
    };

    // Helper function to start editing a slot
    // 3.j - Edit slot handler
    const handleEditSlot = (sheet, slot) => {
        setEditingSlot({ sheetId: sheet.id, slotId: slot.id });
        setSelectedSheetForSlots(sheet);
        
        // Convert ISO timestamp to datetime-local format (YYYY-MM-DDTHH:mm)
        const startDate = new Date(slot.start);
        const localStart = new Date(startDate.getTime() - startDate.getTimezoneOffset() * 60000)
            .toISOString()
            .slice(0, 16);
        
        setSlotForm({
            start: localStart,
            slotDuration: (slot.duration || slot.slotDuration || '').toString(),
            numSlots: '', // Not used for editing
            maxMembers: (slot.maxMembers || '').toString()
        });
        setSlotError('');
    };

    // Helper function to cancel editing
    const handleCancelEdit = () => {
        setEditingSlot(null);
        setSlotForm({ start: '', slotDuration: '', numSlots: '', maxMembers: '' });
        setSlotError('');
    };

    // ============================================================================
    // Render
    // ============================================================================
    if (loading) {
        return (
            <div className="ta-dashboard">
                <div className="loading">Loading courses...</div>
            </div>
        );
    }

    return (
        <div className="ta-dashboard">
            {/* Header */}
            <div className="dashboard-header">
                <h1>TA Dashboard</h1>
                <p className="subtitle">Course Management</p>
                <div className="header-actions">
                    <button 
                        className="btn-secondary"
                        onClick={() => navigate('/ta/grading')}
                        title="Go to Grading Mode"
                    >
                        Grading Mode
                    </button>
                    <button 
                        className="btn-primary btn-create-course"
                        onClick={handleCreateCourse}
                        title="Create a new course"
                    >
                        Create New Course
                    </button>
                </div>
            </div>

            {/* Error Message */}
            {error && (
                <div className="error-message">
                    <strong>Error:</strong> {error}
                </div>
            )}

            {/* Courses List */}
            {courses.length === 0 ? (
                <div className="empty-state">
                    <p>No courses yet</p>
                    <p className="hint">Click "Create New Course" to get started</p>
                </div>
            ) : (
                <div className="courses-grid">
                    {courses.map((course) => (
                        <div key={course.id} className="course-card">
                            {/* Course Info */}
                            <div className="course-header">
                                <h3 className="course-name">{course.courseCode ? `${course.courseCode} - ` : ''}{course.courseName}</h3>
                                <div className="course-code">
                                    {course.termCode} - Section {course.section}
                                </div>
                            </div>

                            <div className="course-details">
                                <div className="detail-item">
                                    <span className="label">Course ID:</span>
                                    <span className="value">{course.id}</span>
                                </div>
                                <div className="detail-item">
                                    <span className="label">Members:</span>
                                    <span className="value">
                                        {course.members ? course.members.length : 0}
                                    </span>
                                </div>
                            </div>

                            {/* Actions */}
                            <div className="course-actions">
                                <button 
                                    className="btn-action btn-edit"
                                    onClick={() => handleEditCourse(course)}
                                    title="Edit course details"
                                >
                                    Edit
                                </button>
                                
                                <button 
                                    className="btn-action btn-delete"
                                    onClick={() => handleDeleteClick(course)}
                                    title="Delete course"
                                >
                                    Delete
                                </button>
                                
                                <button 
                                    className="btn-action btn-members"
                                    onClick={() => handleManageMembers(course)}
                                    title="Add or remove members"
                                >
                                    Members
                                </button>
                                
                                <button 
                                    className="btn-action btn-import"
                                    onClick={() => handleImportCSV(course)}
                                    title="Import members from CSV"
                                >
                                    Import CSV
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* ======================================================================== */}
            {/* Phase 7 - Signup Sheet Management UI */}
            {/* ======================================================================== */}

            {/* Sheet Management Section */}
            <div className="section-divider"></div>
            <div className="sheet-management-section">
                <h2>Signup Sheet Management</h2>

                {/* Create Sheet Form */}
                <div className="sheet-form-container">
                    <h3>Create New Signup Sheet</h3>
                    <form onSubmit={handleCreateSheet} className="sheet-form">
                        <div className="form-row">
                            <div className="form-group">
                                <label htmlFor="sheet-course">Course *</label>
                                <select
                                    id="sheet-course"
                                    value={selectedCourseForSheet?.id || ''}
                                    onChange={(e) => {
                                        console.log('Course selection changed:');
                                        console.log('  Selected value:', e.target.value);
                                        console.log('  All courses:', courses);
                                        
                                        const courseId = e.target.value;
                                        if (!courseId) {
                                            console.log('  -> Empty selection');
                                            setSelectedCourseForSheet(null);
                                            setSheetError('');
                                            return;
                                        }
                                        
                                        // Find course by ID (handle both string and number types)
                                        let course = courses.find(c => String(c.id) === String(courseId));
                                        
                                        console.log('  -> Found course:', course);
                                        
                                        setSelectedCourseForSheet(course || null);
                                        setSheetError('');
                                    }}
                                    required
                                >
                                    <option value="">Select a course</option>
                                    {courses.map(course => (
                                        <option key={course.id} value={course.id}>
                                            {course.courseCode ? `${course.courseCode} - ` : ''}{course.courseName} (Term: {course.termCode}, Section: {course.section})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="form-group">
                                <label htmlFor="sheet-title">Assignment Name *</label>
                                <input
                                    type="text"
                                    id="sheet-title"
                                    value={sheetForm.title}
                                    onChange={(e) => {
                                        setSheetForm({ ...sheetForm, title: e.target.value });
                                        setSheetError('');
                                    }}
                                    placeholder="e.g., Lab 1 Demo"
                                    required
                                />
                            </div>

                            <button type="submit" className="btn-primary">
                                Create Sheet
                            </button>
                        </div>

                        {sheetError && (
                            <div className="error-message">
                                {sheetError}
                            </div>
                        )}
                    </form>
                </div>

                {/* Existing Signup Sheets */}
                <div className="existing-sheets-container">
                    <h3>Existing Signup Sheets</h3>
                    {signupSheets.length === 0 ? (
                        <div className="empty-state">
                            No signup sheets found. Create one above.
                        </div>
                    ) : (
                        <div className="sheets-list">
                            {signupSheets.map(sheet => (
                                <div key={sheet.id} className="sheet-card">
                                    <div className="sheet-header">
                                        <div className="sheet-info">
                                            <h4>{sheet.title}</h4>
                                            <p className="sheet-meta">
                                                Course: {sheet.courseName}
                                            </p>
                                        </div>
                                        <button
                                            className="btn-danger btn-small"
                                            onClick={() => handleDeleteSheet(sheet.id, sheet.title)}
                                        >
                                            Delete Sheet
                                        </button>
                                    </div>

                                    {/* Slots List */}
                                    <div className="slots-list">
                                        <h5>Time Slots ({sheet.slots?.length || 0})</h5>
                                        {(!sheet.slots || sheet.slots.length === 0) ? (
                                            <p className="empty-slots">No slots yet. Add slots below.</p>
                                        ) : (
                                            <div className="slots-grid">
                                                {sheet.slots.map(slot => {
                                                    const startDate = new Date(slot.start);
                                                    const endDate = new Date(slot.end);
                                                    const signedUpCount = slot.signedUpMembers?.length || 0;
                                                    const maxMembers = slot.maxMembers || 0;

                                                    return (
                                                        <div key={slot.id} className="slot-item">
                                                            <div className="slot-time">
                                                                {startDate.toLocaleString()} - {endDate.toLocaleTimeString()}
                                                            </div>
                                                            <div className="slot-details">
                                                                Capacity: {signedUpCount}/{maxMembers}
                                                            </div>
                                                            <div className="slot-actions">
                                                                <button
                                                                    className="btn-secondary btn-small"
                                                                    onClick={() => handleEditSlot(sheet, slot)}
                                                                >
                                                                    Edit
                                                                </button>
                                                                <button
                                                                    className="btn-danger btn-small"
                                                                    onClick={() => handleDeleteSlot(sheet.id, slot.id, slot.start)}
                                                                >
                                                                    Delete
                                                                </button>
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Slot Management Section */}
            <div className="section-divider"></div>
            <div className="slot-management-section">
                <h2>{editingSlot ? 'Edit Slot' : 'Add Time Slots'}</h2>
                
                <form onSubmit={editingSlot ? handleUpdateSlot : handleAddSlots} className="slot-form">
                    {!editingSlot && (
                        <div className="form-group">
                            <label htmlFor="slot-sheet">Signup Sheet *</label>
                            <select
                                id="slot-sheet"
                                value={selectedSheetForSlots?.id || ''}
                                onChange={(e) => {
                                    // Find sheet by ID (handle both string and number types)
                                    const sheetId = e.target.value;
                                    const sheet = signupSheets.find(s => String(s.id) === String(sheetId));
                                    setSelectedSheetForSlots(sheet || null);
                                    setSlotError('');
                                }}
                                required
                            >
                                <option value="">Select a signup sheet</option>
                                {signupSheets.map(sheet => (
                                    <option key={sheet.id} value={sheet.id}>
                                        {sheet.title} ({sheet.courseName})
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}

                    {editingSlot && (
                        <div className="editing-indicator">
                            Editing slot in: {selectedSheetForSlots?.title}
                        </div>
                    )}

                    <div className="form-row">
                        <div className="form-group">
                            <label htmlFor="slot-start">Start Time *</label>
                            <input
                                type="datetime-local"
                                id="slot-start"
                                value={slotForm.start}
                                onChange={(e) => {
                                    setSlotForm({ ...slotForm, start: e.target.value });
                                    setSlotError('');
                                }}
                                required
                            />
                        </div>

                        <div className="form-group">
                            <label htmlFor="slot-duration">Slot Duration (minutes) *</label>
                            <input
                                type="number"
                                id="slot-duration"
                                value={slotForm.slotDuration}
                                onChange={(e) => {
                                    setSlotForm({ ...slotForm, slotDuration: e.target.value });
                                    setSlotError('');
                                }}
                                min="1"
                                max="999"
                                placeholder="e.g., 30"
                                required
                            />
                        </div>

                        {!editingSlot && (
                            <div className="form-group">
                                <label htmlFor="num-slots">Number of Slots *</label>
                                <input
                                    type="number"
                                    id="num-slots"
                                    value={slotForm.numSlots}
                                    onChange={(e) => {
                                        setSlotForm({ ...slotForm, numSlots: e.target.value });
                                        setSlotError('');
                                    }}
                                    min="1"
                                    max="99"
                                    placeholder="e.g., 10"
                                    required
                                />
                            </div>
                        )}

                        <div className="form-group">
                            <label htmlFor="max-members">Max Members *</label>
                            <input
                                type="number"
                                id="max-members"
                                value={slotForm.maxMembers}
                                onChange={(e) => {
                                    setSlotForm({ ...slotForm, maxMembers: e.target.value });
                                    setSlotError('');
                                }}
                                min="1"
                                max="99"
                                placeholder="1-99"
                                required
                            />
                        </div>
                    </div>

                    {slotError && (
                        <div className="error-message">
                            {slotError}
                        </div>
                    )}

                    <div className="form-actions">
                        <button type="submit" className="btn-primary">
                            {editingSlot ? 'Update Slot' : 'Add Slots'}
                        </button>
                        {editingSlot && (
                            <button
                                type="button"
                                className="btn-secondary"
                                onClick={handleCancelEdit}
                            >
                                Cancel
                            </button>
                        )}
                    </div>
                </form>
            </div>

            {/* Modals */}
            {showCreateModal && (
                <CreateCourseModal 
                    onClose={() => setShowCreateModal(false)}
                    onSuccess={handleCourseCreated}
                />
            )}

            {showEditModal && selectedCourse && (
                <EditCourseModal 
                    course={selectedCourse}
                    onClose={() => {
                        setShowEditModal(false);
                        setSelectedCourse(null);
                    }}
                    onSuccess={handleCourseUpdated}
                />
            )}

            {showMembersModal && selectedCourse && (
                <ManageMembersModal 
                    course={selectedCourse}
                    onClose={() => {
                        setShowMembersModal(false);
                        setSelectedCourse(null);
                    }}
                    onSuccess={handleMembersUpdated}
                />
            )}

            {showImportModal && selectedCourse && (
                <ImportCSVModal 
                    course={selectedCourse}
                    onClose={() => {
                        setShowImportModal(false);
                        setSelectedCourse(null);
                    }}
                    onSuccess={handleImportComplete}
                />
            )}

            {/* Delete Confirmation Dialog */}
            {deleteConfirm.show && (
                <div className="dialog-overlay">
                    <div className="dialog-box">
                        <h3>Confirm Delete</h3>
                        <p>Are you sure you want to delete this course?</p>
                        <div className="course-info-box">
                            <strong>{deleteConfirm.course.courseName}</strong>
                            <br />
                            <span className="course-meta">
                                Term: {deleteConfirm.course.termCode}, Section: {deleteConfirm.course.section}
                            </span>
                        </div>
                        <p className="warning-text">
                            WARNING: This action cannot be undone. If the course has signup sheets, 
                            deletion will fail.
                        </p>
                        <div className="dialog-actions">
                            <button 
                                className="btn-secondary"
                                onClick={handleCancelDelete}
                                disabled={deleting}
                            >
                                Cancel
                            </button>
                            <button 
                                className="btn-danger"
                                onClick={handleConfirmDelete}
                                disabled={deleting}
                            >
                                {deleting ? 'Deleting...' : 'Delete Course'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default TADashboard;
