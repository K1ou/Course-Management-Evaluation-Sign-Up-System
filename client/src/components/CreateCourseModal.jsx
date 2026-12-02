// CreateCourseModal - Phase 3.a (2 points)
// Test requirements: 3.a.i-3.a.iii from 2_LAB4_TEST_PLAN.csv

import { useState, useEffect } from 'react';
import { teacherAPI } from '../services/api';
import './Modal.css';

const CreateCourseModal = ({ onClose, onSuccess }) => {
    const [formData, setFormData] = useState({
        courseCode: '',
        termCode: '',
        courseName: '',
        section: '',
        teacherId: ''
    });
    const [teachers, setTeachers] = useState([]);
    const [loadingTeachers, setLoadingTeachers] = useState(true);
    const [errors, setErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);

    // Fetch teachers list on mount
    useEffect(() => {
        const fetchTeachers = async () => {
            try {
                // Get teachers list (accessible by TAs and admins)
                const response = await teacherAPI.getTeachers();
                if (response.data.success) {
                    setTeachers(response.data.data);
                }
            } catch (err) {
                console.error('Error fetching teachers:', err);
                // If API fails, show empty list
                setTeachers([]);
            } finally {
                setLoadingTeachers(false);
            }
        };

        fetchTeachers();
    }, []);

    const handleChange = (e) => {
        const { name } = e.target;
        // Course codes are always uppercase (e.g. ABC1234)
        const value = name === 'courseCode' ? e.target.value.toUpperCase() : e.target.value;
        setFormData(prev => ({ ...prev, [name]: value }));
        
        // Clear error for this field
        if (errors[name]) {
            setErrors(prev => ({ ...prev, [name]: '' }));
        }
    };

    const validate = () => {
        const newErrors = {};

        // Course Code validation (required, 3 uppercase letters + 4 digits)
        if (!formData.courseCode.trim()) {
            newErrors.courseCode = 'Course code is required';
        } else if (!/^[A-Z]{3}[0-9]{4}$/.test(formData.courseCode)) {
            newErrors.courseCode = 'Course code must be 3 uppercase letters followed by 4 digits (e.g., ABC1234)';
        }

        // Term Code validation (required, 1-9999)
        if (!formData.termCode.trim()) {
            newErrors.termCode = 'Term code is required';
        } else if (!/^\d+$/.test(formData.termCode)) {
            newErrors.termCode = 'Term code must be a valid number';
        } else {
            const termCodeNum = parseInt(formData.termCode);
            if (termCodeNum < 1 || termCodeNum > 9999) {
                newErrors.termCode = 'Term code must be between 1 and 9999';
            }
        }

        // Course Name validation (required, 1-100 chars)
        if (!formData.courseName.trim()) {
            newErrors.courseName = 'Course name is required';
        } else if (formData.courseName.length > 100) {
            newErrors.courseName = 'Course name must be at most 100 characters';
        }

        // Section validation (required, positive integer 1-99)
        if (!formData.section.trim()) {
            newErrors.section = 'Section is required';
        } else if (!/^\d+$/.test(formData.section)) {
            newErrors.section = 'Section must be a valid number';
        } else {
            const sectionNum = parseInt(formData.section);
            if (sectionNum < 1 || sectionNum > 99) {
                newErrors.section = 'Section must be between 1 and 99';
            }
        }

        // Teacher validation (required)
        if (!formData.teacherId.trim()) {
            newErrors.teacherId = 'Please select a teacher';
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSubmitClick = (e) => {
        e.preventDefault();
        
        if (validate()) {
            setShowConfirm(true);
        }
    };

    const handleConfirmCreate = async () => {
        setSubmitting(true);

        try {
            // Convert section to number for API
            const payload = {
                courseCode: formData.courseCode.trim(),
                termCode: parseInt(formData.termCode),
                courseName: formData.courseName.trim(),
                section: parseInt(formData.section),
                teacherId: formData.teacherId
            };

            // Use teacherAPI for course creation (accessible by TAs and admins)
            const response = await teacherAPI.createCourse(payload);

            if (response.data.success) {
                alert(`Course created successfully!\n\nCourse: ${response.data.data.courseCode} - ${response.data.data.courseName}\nTerm: ${response.data.data.termCode}\nSection: ${response.data.data.section}\nTeacher: ${formData.teacherId}`);
                onSuccess();
            } else {
                alert(`Failed to create course: ${response.data.error || 'Unknown error'}`);
                setShowConfirm(false);
            }
        } catch (err) {
            console.error('Error creating course:', err);
            const errorMsg = err.response?.data?.message || 
                           err.response?.data?.error || 
                           'Failed to create course';
            
            // Check if it's a permission error
            if (err.response?.status === 403) {
                alert(`Permission Denied\n\nOnly administrators can create courses.\nTAs can only manage signup sheets for existing courses.\n\nPlease contact your administrator to create a new course.`);
            } else {
                alert(`${errorMsg}`);
            }
            setShowConfirm(false);
        } finally {
            setSubmitting(false);
        }
    };

    const handleCancelConfirm = () => {
        setShowConfirm(false);
    };

    return (
        <>
            <div className="modal-overlay">
                <div className="modal-content">
                    <div className="modal-header">
                        <h2>Create New Course</h2>
                        <button className="close-btn" onClick={onClose} disabled={submitting}>
                            ×
                        </button>
                    </div>

                    <form onSubmit={handleSubmitClick} className="modal-form">
                        {/* Course Code */}
                        <div className="form-group">
                            <label htmlFor="courseCode">
                                Course Code <span className="required">*</span>
                            </label>
                            <input
                                type="text"
                                id="courseCode"
                                name="courseCode"
                                value={formData.courseCode}
                                onChange={handleChange}
                                placeholder="e.g., ABC1234"
                                className={errors.courseCode ? 'error' : ''}
                                disabled={submitting}
                                maxLength="7"
                            />
                            {errors.courseCode && (
                                <span className="error-message">{errors.courseCode}</span>
                            )}
                            <span className="field-hint">3 uppercase letters followed by 4 digits (e.g., ABC1234)</span>
                        </div>

                        {/* Term Code */}
                        <div className="form-group">
                            <label htmlFor="termCode">
                                Term Code <span className="required">*</span>
                            </label>
                            <input
                                type="text"
                                id="termCode"
                                name="termCode"
                                value={formData.termCode}
                                onChange={handleChange}
                                placeholder="e.g., 202509"
                                className={errors.termCode ? 'error' : ''}
                                disabled={submitting}
                                maxLength="4"
                            />
                            {errors.termCode && (
                                <span className="error-message">{errors.termCode}</span>
                            )}
                            <span className="field-hint">Valid range: 1-9999 (e.g., 202509 requires data migration)</span>
                        </div>

                        {/* Course Name */}
                        <div className="form-group">
                            <label htmlFor="courseName">
                                Course Name <span className="required">*</span>
                            </label>
                            <input
                                type="text"
                                id="courseName"
                                name="courseName"
                                value={formData.courseName}
                                onChange={handleChange}
                                placeholder="e.g., Web Technologies"
                                className={errors.courseName ? 'error' : ''}
                                disabled={submitting}
                                maxLength="100"
                            />
                            {errors.courseName && (
                                <span className="error-message">{errors.courseName}</span>
                            )}
                        </div>

                        {/* Section */}
                        <div className="form-group">
                            <label htmlFor="section">
                                Section <span className="required">*</span>
                            </label>
                            <input
                                type="text"
                                id="section"
                                name="section"
                                value={formData.section}
                                onChange={handleChange}
                                placeholder="e.g., 1"
                                className={errors.section ? 'error' : ''}
                                disabled={submitting}
                            />
                            {errors.section && (
                                <span className="error-message">{errors.section}</span>
                            )}
                            <span className="field-hint">Must be a positive integer (1, 2, 3, etc.)</span>
                        </div>

                        {/* Teacher Selection */}
                        <div className="form-group">
                            <label htmlFor="teacherId">
                                Teacher <span className="required">*</span>
                            </label>
                            {loadingTeachers ? (
                                <div className="loading-text">Loading teachers...</div>
                            ) : (
                                <select
                                    id="teacherId"
                                    name="teacherId"
                                    value={formData.teacherId}
                                    onChange={handleChange}
                                    className={errors.teacherId ? 'error' : ''}
                                    disabled={submitting}
                                >
                                    <option value="">Select a teacher</option>
                                    {teachers.map(teacher => (
                                        <option key={teacher.id} value={teacher.id}>
                                            {teacher.name || `${teacher.firstName} ${teacher.lastName}`} ({teacher.memberId || teacher.email})
                                        </option>
                                    ))}
                                </select>
                            )}
                            {errors.teacherId && (
                                <span className="error-message">{errors.teacherId}</span>
                            )}
                            <span className="field-hint">Select the instructor for this course</span>
                        </div>

                        {/* Actions */}
                        <div className="modal-actions">
                            <button 
                                type="button" 
                                className="btn-secondary"
                                onClick={onClose}
                                disabled={submitting}
                            >
                                Cancel
                            </button>
                            <button 
                                type="submit" 
                                className="btn-primary"
                                disabled={submitting}
                            >
                                Create Course
                            </button>
                        </div>
                    </form>
                </div>
            </div>

            {/* Confirmation Dialog */}
            {showConfirm && (
                <div className="dialog-overlay">
                    <div className="dialog-box">
                        <h3>Confirm Create Course</h3>
                        <p>Are you sure you want to create this course with the following details?</p>
                        <div className="confirm-details">
                            <div className="detail-row">
                                <strong>Course Code:</strong>
                                <span>{formData.courseCode}</span>
                            </div>
                            <div className="detail-row">
                                <strong>Term Code:</strong>
                                <span>{formData.termCode}</span>
                            </div>
                            <div className="detail-row">
                                <strong>Course Name:</strong>
                                <span>{formData.courseName}</span>
                            </div>
                            <div className="detail-row">
                                <strong>Section:</strong>
                                <span>{formData.section}</span>
                            </div>
                        </div>
                        <div className="dialog-actions">
                            <button 
                                className="btn-secondary"
                                onClick={handleCancelConfirm}
                                disabled={submitting}
                            >
                                Cancel
                            </button>
                            <button 
                                className="btn-primary"
                                onClick={handleConfirmCreate}
                                disabled={submitting}
                            >
                                {submitting ? 'Creating...' : 'Confirm'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};

export default CreateCourseModal;
