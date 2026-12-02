// EditCourseModal - Phase 3.b (2 points)
// Test requirements: 3.b.i-3.b.iv from 2_LAB4_TEST_PLAN.csv

import { useState, useEffect } from 'react';
import { teacherAPI } from '../services/api';
import './Modal.css';

const EditCourseModal = ({ course, onClose, onSuccess }) => {
    const [formData, setFormData] = useState({
        courseCode: '',
        termCode: '',
        courseName: '',
        section: ''
    });
    const [errors, setErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [hasSignupSheets, setHasSignupSheets] = useState(false);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (course) {
            // Load course data
            setFormData({
                courseCode: course.courseCode || '',
                termCode: course.termCode?.toString() || '',
                courseName: course.courseName || '',
                section: course.section?.toString() || ''
            });

            // Check if course has signup sheets
            setHasSignupSheets(course.hasSignupSheets || false);
            setLoading(false);
        }
    }, [course]);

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

        // Course Code validation (always editable; 3 uppercase letters + 4 digits)
        if (!formData.courseCode.trim()) {
            newErrors.courseCode = 'Course code is required';
        } else if (!/^[A-Z]{3}[0-9]{4}$/.test(formData.courseCode)) {
            newErrors.courseCode = 'Course code must be 3 uppercase letters followed by 4 digits (e.g., ABC1234)';
        }

        // Term Code validation (only if editable)
        if (!hasSignupSheets) {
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
        }

        // Course Name validation (always editable)
        if (!formData.courseName.trim()) {
            newErrors.courseName = 'Course name is required';
        } else if (formData.courseName.length > 100) {
            newErrors.courseName = 'Course name must be at most 100 characters';
        }

        // Section validation (only if editable)
        if (!hasSignupSheets) {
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

    const handleConfirmUpdate = async () => {
        setSubmitting(true);

        try {
            // Prepare payload based on what's editable
            const payload = {
                courseCode: formData.courseCode.trim(),
                courseName: formData.courseName.trim()
            };

            // Only include termCode and section if no signup sheets
            if (!hasSignupSheets) {
                payload.termCode = parseInt(formData.termCode);
                payload.section = parseInt(formData.section);
            }

            const response = await teacherAPI.updateCourse(course.id, payload);

            if (response.data.success) {
                alert(`Course updated successfully!\n\nCourse: ${response.data.data.courseName}`);
                onSuccess();
            } else {
                alert(`Failed to update course: ${response.data.error || 'Unknown error'}`);
                setShowConfirm(false);
            }
        } catch (err) {
            console.error('Error updating course:', err);
            const errorMsg = err.response?.data?.message || 
                           err.response?.data?.error || 
                           'Failed to update course';
            alert(`${errorMsg}`);
            setShowConfirm(false);
        } finally {
            setSubmitting(false);
        }
    };

    const handleCancelConfirm = () => {
        setShowConfirm(false);
    };

    if (loading) {
        return (
            <div className="modal-overlay">
                <div className="modal-content">
                    <div className="modal-header">
                        <h2>Loading...</h2>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <>
            <div className="modal-overlay">
                <div className="modal-content">
                    <div className="modal-header">
                        <h2>Edit Course</h2>
                        <button className="close-btn" onClick={onClose} disabled={submitting}>
                            ×
                        </button>
                    </div>

                    {hasSignupSheets && (
                        <div className="warning-box">
                            <strong>Limited Editing</strong>
                            <p>
                                This course has associated signup sheets. 
                                Only the course code and course name can be modified.
                            </p>
                        </div>
                    )}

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
                                placeholder="e.g., 2025"
                                className={errors.termCode ? 'error' : ''}
                                disabled={submitting || hasSignupSheets}
                                maxLength="4"
                            />
                            {errors.termCode && (
                                <span className="error-message">{errors.termCode}</span>
                            )}
                            {hasSignupSheets ? (
                                <span className="field-hint">
                                    Cannot be changed (course has signup sheets)
                                </span>
                            ) : (
                                <span className="field-hint">Valid range: 1-9999</span>
                            )}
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
                                disabled={submitting || hasSignupSheets}
                            />
                            {errors.section && (
                                <span className="error-message">{errors.section}</span>
                            )}
                            {hasSignupSheets && (
                                <span className="field-hint">
                                    Cannot be changed (course has signup sheets)
                                </span>
                            )}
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
                                {submitting ? 'Saving...' : 'Save Changes'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>

            {/* Confirmation Dialog */}
            {showConfirm && (
                <div className="dialog-overlay">
                    <div className="dialog-box">
                        <h3>Confirm Update</h3>
                        <p>Are you sure you want to update this course with the following details?</p>
                        <div className="confirm-details">
                            <div className="detail-row">
                                <strong>Course Code:</strong>
                                <span>{formData.courseCode}</span>
                            </div>
                            {!hasSignupSheets && (
                                <>
                                    <div className="detail-row">
                                        <strong>Term Code:</strong>
                                        <span>{formData.termCode}</span>
                                    </div>
                                    <div className="detail-row">
                                        <strong>Section:</strong>
                                        <span>{formData.section}</span>
                                    </div>
                                </>
                            )}
                            <div className="detail-row">
                                <strong>Course Name:</strong>
                                <span>{formData.courseName}</span>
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
                                onClick={handleConfirmUpdate}
                                disabled={submitting}
                            >
                                {submitting ? 'Updating...' : 'Confirm'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};

export default EditCourseModal;
