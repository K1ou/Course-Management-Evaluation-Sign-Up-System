// Grade Entry Modal - Phase 5 (Tests 3.n, 3.o, 3.p)
// Requirements:
// - 3.n: Modal to enter mark, bonus, penalty, comment
// - 3.o: Show existing grade, require comment for updates, append comments
// - 3.p: Log time and user who made the change

import { useState, useEffect } from 'react';
import { gradingAPI } from '../services/api';
import './GradeEntryModal.css';

function GradeEntryModal({ signupId, studentInfo, existingGrade, onClose, onSuccess }) {
    // Form state
    const [formData, setFormData] = useState({
        mark: existingGrade?.mark ?? '',
        bonus: existingGrade?.bonus ?? 0,
        penalty: existingGrade?.penalty ?? 0,
        comment: ''
    });

    const [finalMark, setFinalMark] = useState(0);
    const [errors, setErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);
    const [showWarning, setShowWarning] = useState(false);

    const isUpdate = existingGrade !== null && existingGrade !== undefined;

    // Calculate final mark whenever inputs change
    useEffect(() => {
        const mark = parseFloat(formData.mark) || 0;
        const bonus = parseFloat(formData.bonus) || 0;
        const penalty = parseFloat(formData.penalty) || 0;
        
        const calculated = Math.max(0, mark + bonus - penalty);
        setFinalMark(calculated);

        // Show warning if penalty exceeds mark + bonus
        setShowWarning(penalty > mark + bonus);
    }, [formData.mark, formData.bonus, formData.penalty]);

    const handleInputChange = (field, value) => {
        setFormData(prev => ({
            ...prev,
            [field]: value
        }));
        
        // Clear error for this field
        setErrors(prev => ({
            ...prev,
            [field]: null
        }));
    };

    const validateForm = () => {
        const newErrors = {};

        // Validate mark (required)
        if (formData.mark === '' || formData.mark === null) {
            newErrors.mark = 'Mark is required';
        } else {
            const markNum = parseFloat(formData.mark);
            if (isNaN(markNum) || markNum < 0 || markNum > 100) {
                newErrors.mark = 'Mark must be between 0 and 100';
            }
        }

        // Validate bonus
        const bonusNum = parseFloat(formData.bonus);
        if (isNaN(bonusNum) || bonusNum < 0 || bonusNum > 20) {
            newErrors.bonus = 'Bonus must be between 0 and 20';
        }

        // Validate penalty
        const penaltyNum = parseFloat(formData.penalty);
        if (isNaN(penaltyNum) || penaltyNum < 0 || penaltyNum > 100) {
            newErrors.penalty = 'Penalty must be between 0 and 100';
        }

        // Test 3.o.ii: Comment required for updates
        if (isUpdate && !formData.comment.trim()) {
            newErrors.comment = 'Comment is required when updating an existing grade';
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!validateForm()) {
            return;
        }

        try {
            setSubmitting(true);

            const gradeData = {
                mark: parseFloat(formData.mark),
                bonus: parseFloat(formData.bonus),
                penalty: parseFloat(formData.penalty),
                comment: formData.comment.trim()
            };

            await gradingAPI.submitGrade(signupId, gradeData);

            // Show success message
            alert(`Grade ${isUpdate ? 'updated' : 'submitted'} successfully!\n\nStudent: ${studentInfo.firstName} ${studentInfo.lastName}\nFinal Mark: ${finalMark}`);

            // Call success callback
            onSuccess();

        } catch (err) {
            console.error('Error submitting grade:', err);
            const errorMessage = err.response?.data?.message || 'Failed to submit grade';
            alert(`Error: ${errorMessage}`);
        } finally {
            setSubmitting(false);
        }
    };

    // Test 3.o.iii: Cancel without changes
    const handleCancel = () => {
        onClose();
    };

    return (
        <div className="modal-overlay" onClick={handleCancel}>
            <div className="grade-modal-box" onClick={(e) => e.stopPropagation()}>
                <div className="grade-modal-header">
                    <h3>{isUpdate ? 'Edit Grade' : 'Enter Grade'}</h3>
                    <button onClick={handleCancel} className="close-btn" title="Close">×</button>
                </div>

                <div className="grade-modal-content">
                    {/* Student Information */}
                    <div className="student-info-section">
                        <h4>Student Information</h4>
                        <div className="info-grid">
                            <div className="info-item">
                                <span className="info-label">Name:</span>
                                <span className="info-value">{studentInfo.firstName} {studentInfo.lastName}</span>
                            </div>
                            <div className="info-item">
                                <span className="info-label">Email:</span>
                                <span className="info-value">{studentInfo.email}</span>
                            </div>
                        </div>
                    </div>

                    {/* Existing Grade Display - Test 3.o.i */}
                    {isUpdate && (
                        <div className="existing-grade-section">
                            <h4>Current Grade</h4>
                            <div className="grade-summary">
                                <div className="grade-item">
                                    <span>Mark:</span>
                                    <strong>{existingGrade.mark}</strong>
                                </div>
                                <div className="grade-item">
                                    <span>Bonus:</span>
                                    <strong>+{existingGrade.bonus}</strong>
                                </div>
                                <div className="grade-item">
                                    <span>Penalty:</span>
                                    <strong>-{existingGrade.penalty}</strong>
                                </div>
                                <div className="grade-item final">
                                    <span>Final:</span>
                                    <strong>{existingGrade.finalMark}</strong>
                                </div>
                            </div>
                            {existingGrade.comments && existingGrade.comments.length > 0 && (
                                <div className="existing-comments">
                                    <strong>Previous Comments:</strong>
                                    <div className="comments-list">
                                        {existingGrade.comments.map((commentObj, index) => (
                                            <div key={index} className="comment-entry">
                                                <div className="comment-header">
                                                    <span className="comment-author">{commentObj.graderName}</span>
                                                    <span className="comment-time">
                                                        {new Date(commentObj.timestamp).toLocaleString()}
                                                    </span>
                                                </div>
                                                <div className="comment-text">{commentObj.text}</div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Grade Entry Form */}
                    <form onSubmit={handleSubmit} className="grade-form">
                        <h4>{isUpdate ? 'Update Grade' : 'Enter New Grade'}</h4>

                        {/* Mark Input */}
                        <div className="form-group">
                            <label htmlFor="mark">
                                Mark (0-100) <span className="required">*</span>
                            </label>
                            <input
                                id="mark"
                                type="number"
                                min="0"
                                max="100"
                                step="0.5"
                                value={formData.mark}
                                onChange={(e) => handleInputChange('mark', e.target.value)}
                                className={errors.mark ? 'input-error' : ''}
                                placeholder="Enter mark"
                            />
                            {errors.mark && <span className="error-text">{errors.mark}</span>}
                        </div>

                        {/* Bonus Input */}
                        <div className="form-group">
                            <label htmlFor="bonus">Bonus (0-20)</label>
                            <input
                                id="bonus"
                                type="number"
                                min="0"
                                max="20"
                                step="0.5"
                                value={formData.bonus}
                                onChange={(e) => handleInputChange('bonus', e.target.value)}
                                className={errors.bonus ? 'input-error' : ''}
                                placeholder="Enter bonus"
                            />
                            {errors.bonus && <span className="error-text">{errors.bonus}</span>}
                        </div>

                        {/* Penalty Input */}
                        <div className="form-group">
                            <label htmlFor="penalty">Penalty (0-100)</label>
                            <input
                                id="penalty"
                                type="number"
                                min="0"
                                max="100"
                                step="0.5"
                                value={formData.penalty}
                                onChange={(e) => handleInputChange('penalty', e.target.value)}
                                className={errors.penalty ? 'input-error' : ''}
                                placeholder="Enter penalty"
                            />
                            {errors.penalty && <span className="error-text">{errors.penalty}</span>}
                        </div>

                        {/* Final Mark Display */}
                        <div className="final-mark-display">
                            <span>Final Mark:</span>
                            <strong className={showWarning ? 'warning' : ''}>{finalMark}</strong>
                            {showWarning && (
                                <span className="warning-badge">Penalty exceeds mark+bonus</span>
                            )}
                        </div>

                        {/* Comment Input - Test 3.o.ii, 3.o.v */}
                        <div className="form-group">
                            <label htmlFor="comment">
                                Comment {isUpdate && <span className="required">* (required for updates)</span>}
                            </label>
                            <textarea
                                id="comment"
                                rows="4"
                                value={formData.comment}
                                onChange={(e) => handleInputChange('comment', e.target.value)}
                                className={errors.comment ? 'input-error' : ''}
                                placeholder={isUpdate 
                                    ? "Enter a comment explaining the changes (will be appended to history)"
                                    : "Enter optional comment"
                                }
                            />
                            {errors.comment && <span className="error-text">{errors.comment}</span>}
                            {isUpdate && (
                                <div className="help-text">
                                    Your comment will be appended to the grade history.
                                </div>
                            )}
                        </div>

                        {/* Form Actions */}
                        <div className="form-actions">
                            <button 
                                type="button" 
                                onClick={handleCancel} 
                                className="btn btn-cancel"
                                disabled={submitting}
                            >
                                Cancel
                            </button>
                            <button 
                                type="submit" 
                                className="btn btn-submit"
                                disabled={submitting}
                            >
                                {submitting ? 'Submitting...' : (isUpdate ? 'Update Grade' : 'Submit Grade')}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
}

export default GradeEntryModal;
