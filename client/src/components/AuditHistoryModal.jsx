// Audit History Modal - Phase 5 (Test 3.q)
// Requirements:
// - 3.q.i: Mechanism to view audit history
// - 3.q.ii: Show time and user who made last change

import { useState, useEffect, useCallback } from 'react';
import { gradingAPI } from '../services/api';
import './AuditHistoryModal.css';

function AuditHistoryModal({ signupId, onClose }) {
    const [auditData, setAuditData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const fetchAuditHistory = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);
            const response = await gradingAPI.getAuditHistory(signupId);
            setAuditData(response.data);
        } catch (err) {
            console.error('Error fetching audit history:', err);
            setError(err.response?.data?.message || 'Failed to load audit history');
        } finally {
            setLoading(false);
        }
    }, [signupId]);

    useEffect(() => {
        fetchAuditHistory();
    }, [fetchAuditHistory]);

    const formatDateTime = (dateTimeString) => {
        const date = new Date(dateTimeString);
        return date.toLocaleString('en-US', {
            weekday: 'short',
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        });
    };

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="audit-modal-box" onClick={(e) => e.stopPropagation()}>
                <div className="audit-modal-header">
                    <h3>Grade Audit History</h3>
                    <button onClick={onClose} className="close-btn" title="Close">×</button>
                </div>

                <div className="audit-modal-content">
                    {loading && (
                        <div className="loading-state">
                            <p>Loading audit history...</p>
                        </div>
                    )}

                    {error && (
                        <div className="error-state">
                            <strong>Error:</strong> {error}
                        </div>
                    )}

                    {!loading && !error && auditData && (
                        <>
                            {/* Student Information */}
                            <div className="student-info-section">
                                <h4>Student Information</h4>
                                <div className="info-grid">
                                    <div className="info-item">
                                        <span className="info-label">Name:</span>
                                        <span className="info-value">
                                            {auditData.studentInfo.firstName} {auditData.studentInfo.lastName}
                                        </span>
                                    </div>
                                    <div className="info-item">
                                        <span className="info-label">Email:</span>
                                        <span className="info-value">{auditData.studentInfo.email}</span>
                                    </div>
                                </div>
                            </div>

                            {/* Grade Details */}
                            <div className="grade-details-section">
                                <h4>Current Grade Details</h4>
                                <div className="grade-summary">
                                    <div className="grade-item">
                                        <span>Mark</span>
                                        <strong>{auditData.grade.mark}</strong>
                                    </div>
                                    <div className="grade-item">
                                        <span>Bonus</span>
                                        <strong>+{auditData.grade.bonus}</strong>
                                    </div>
                                    <div className="grade-item">
                                        <span>Penalty</span>
                                        <strong>-{auditData.grade.penalty}</strong>
                                    </div>
                                    <div className="grade-item final">
                                        <span>Final Mark</span>
                                        <strong>{auditData.grade.finalMark}</strong>
                                    </div>
                                </div>
                            </div>

                            {/* Last Modified Information - Test 3.q.ii */}
                            <div className="audit-info-section">
                                <h4>Last Modification</h4>
                                <div className="audit-details">
                                    <div className="audit-row">
                                        <span className="audit-label">Modified By:</span>
                                        <span className="audit-value">{auditData.grade.lastModifierName}</span>
                                    </div>
                                    <div className="audit-row">
                                        <span className="audit-label">Modified At:</span>
                                        <span className="audit-value">
                                            {formatDateTime(auditData.grade.lastModified)}
                                        </span>
                                    </div>
                                    <div className="audit-row">
                                        <span className="audit-label">User ID:</span>
                                        <span className="audit-value">{auditData.grade.lastModifiedBy}</span>
                                    </div>
                                </div>
                            </div>

                            {/* Comment History */}
                            <div className="comments-section">
                                <h4>Comment History</h4>
                                {auditData.grade.comments && auditData.grade.comments.length > 0 ? (
                                    <div className="comments-timeline">
                                        {auditData.grade.comments.map((commentObj, index) => (
                                            <div key={index} className="comment-entry">
                                                <div className="comment-number">#{index + 1}</div>
                                                <div className="comment-content">
                                                    <div className="comment-header">
                                                        <span className="comment-author">
                                                            {commentObj.graderName}
                                                        </span>
                                                        <span className="comment-time">
                                                            {formatDateTime(commentObj.timestamp)}
                                                        </span>
                                                    </div>
                                                    <div className="comment-text">{commentObj.text}</div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="no-comments">
                                        <p>No comments available</p>
                                    </div>
                                )}
                            </div>
                        </>
                    )}
                </div>

                <div className="audit-modal-footer">
                    <button onClick={onClose} className="btn btn-close">Close</button>
                </div>
            </div>
        </div>
    );
}

export default AuditHistoryModal;
