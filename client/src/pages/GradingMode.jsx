// Grading Mode - Phase 5 (19 points)
// Requirements: 3.l-3.q from webtech-2025-lab4.txt
// Tests: 3.l.i-3.q.ii
// 
// Features:
// - Select signup sheet for grading (3.l.i)
// - Display current slot based on time with all signups (3.l.ii)
// - Navigate to previous/next slots (3.m)
// - Click student name to open grade entry modal (3.n)
// - View audit history for grades (3.q)

import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { teacherAPI, gradingAPI } from '../services/api';
import GradeEntryModal from '../components/GradeEntryModal';
import AuditHistoryModal from '../components/AuditHistoryModal';
import './GradingMode.css';

const GradingMode = () => {
    const navigate = useNavigate();
    
    // State for sheets and slots
    const [sheets, setSheets] = useState([]);
    const [selectedSheet, setSelectedSheet] = useState(null);
    const [currentSlot, setCurrentSlot] = useState(null);
    const [members, setMembers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    
    // Modal states
    const [gradeModal, setGradeModal] = useState({ show: false, signup: null });
    const [auditModal, setAuditModal] = useState({ show: false, signupId: null });
    
    // Navigation state
    const [navigating, setNavigating] = useState(false);

    // Load all signup sheets on mount
    const fetchSignupSheets = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);
            const response = await teacherAPI.getSignupSheets();
            
            // Backend returns sheets in response.data.data array
            const sheetsData = response.data.data || [];
            
            // Filter sheets that have slots
            const sheetsWithSlots = sheetsData.filter(sheet => 
                sheet.slots && sheet.slots.length > 0
            );
            
            setSheets(sheetsWithSlots);
            
            // Auto-select first sheet if available and none is selected yet
            if (sheetsWithSlots.length > 0) {
                setSelectedSheet(current => current || sheetsWithSlots[0]);
            }
        } catch (err) {
            console.error('Error fetching signup sheets:', err);
            setError(err.response?.data?.message || 'Failed to load signup sheets');
        } finally {
            setLoading(false);
        }
    }, []);

    const fetchCurrentSlot = useCallback(async () => {
        if (!selectedSheet) return;
        
        try {
            setError(null);
            const response = await gradingAPI.getCurrentSlot(selectedSheet.id);
            setCurrentSlot(response.data.slot);
            setMembers(response.data.members || []);
        } catch (err) {
            console.error('Error fetching current slot:', err);
            setError(err.response?.data?.message || 'Failed to load current slot');
        }
    }, [selectedSheet]);

    useEffect(() => {
        fetchSignupSheets();
    }, [fetchSignupSheets]);

    // Load current slot when sheet is selected
    useEffect(() => {
        if (selectedSheet) {
            fetchCurrentSlot();
        }
    }, [selectedSheet, fetchCurrentSlot]);

    const handleNavigateSlot = async (direction) => {
        if (!selectedSheet || !currentSlot || navigating) return;
        
        try {
            setNavigating(true);
            setError(null);
            
            const response = await gradingAPI.navigateSlot(
                selectedSheet.id,
                currentSlot.id,
                direction
            );
            
            setCurrentSlot(response.data.slot);
            setMembers(response.data.members || []);
        } catch (err) {
            console.error(`Error navigating to ${direction} slot:`, err);
            setError(err.response?.data?.message || `Failed to navigate to ${direction} slot`);
        } finally {
            setNavigating(false);
        }
    };

    const handleGradeStudent = (member) => {
        setGradeModal({
            show: true,
            signup: member
        });
    };

    const handleViewAudit = (signupId) => {
        setAuditModal({
            show: true,
            signupId: signupId
        });
    };

    const handleGradeSuccess = () => {
        // Refresh current slot to show updated grades
        fetchCurrentSlot();
        setGradeModal({ show: false, signup: null });
    };

    const formatDateTime = (dateTimeString) => {
        const date = new Date(dateTimeString);
        return date.toLocaleString('en-US', {
            weekday: 'short',
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const formatTime = (dateTimeString) => {
        const date = new Date(dateTimeString);
        return date.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    if (loading) {
        return (
            <div className="grading-mode">
                <div className="loading">Loading grading mode...</div>
            </div>
        );
    }

    if (sheets.length === 0) {
        return (
            <div className="grading-mode">
                <div className="grading-header">
                    <h1>Grading Mode</h1>
                    <button onClick={() => navigate('/ta/courses')} className="btn btn-secondary">
                        Back to Dashboard
                    </button>
                </div>
                <div className="empty-state">
                    <p>No signup sheets with slots available for grading.</p>
                    <p className="hint">Create a signup sheet with slots in the TA Dashboard first.</p>
                </div>
            </div>
        );
    }

    return (
        <div className="grading-mode">
            {/* Header */}
            <div className="grading-header">
                <h1>Grading Mode</h1>
                <button onClick={() => navigate('/ta/courses')} className="btn btn-secondary">
                    Back to Dashboard
                </button>
            </div>

            {/* Error Display */}
            {error && (
                <div className="error-message">
                    <strong>Error:</strong> {error}
                </div>
            )}

            {/* Sheet Selector - Test 3.l.i */}
            <div className="sheet-selector">
                <label htmlFor="sheet-select">
                    <strong>Select Signup Sheet:</strong>
                </label>
                <select
                    id="sheet-select"
                    value={selectedSheet?.id || ''}
                    onChange={(e) => {
                        const sheet = sheets.find(s => s.id === e.target.value);
                        setSelectedSheet(sheet);
                    }}
                    className="form-select"
                >
                    {sheets.map(sheet => (
                        <option key={sheet.id} value={sheet.id}>
                            {sheet.courseCode} - {sheet.courseName} | {sheet.assignmentName} ({sheet.slots.length} slots)
                        </option>
                    ))}
                </select>
            </div>

            {/* Current Slot Display - Test 3.l.ii */}
            {selectedSheet && currentSlot && (
                <div className="slot-container">
                    {/* Slot Information Panel */}
                    <div className="slot-info-panel">
                        <div className="slot-info-header">
                            <h2>Current Slot</h2>
                            <div className="slot-metadata">
                                <span className="slot-time">
                                    <strong>Start Time:</strong> {formatDateTime(currentSlot.start)}
                                </span>
                                <span className="slot-duration">
                                    <strong>Duration:</strong> {currentSlot.duration} minutes
                                </span>
                                <span className="slot-capacity">
                                    <strong>Capacity:</strong> {currentSlot.currentMembers}/{currentSlot.maxMembers}
                                </span>
                            </div>
                        </div>

                        {/* Navigation Buttons - Test 3.m.i-ii */}
                        <div className="slot-navigation">
                            <button
                                onClick={() => handleNavigateSlot('prev')}
                                disabled={navigating}
                                className="btn btn-nav"
                                title="Go to previous slot"
                            >
                                ← Previous Slot
                            </button>
                            <button
                                onClick={() => handleNavigateSlot('next')}
                                disabled={navigating}
                                className="btn btn-nav"
                                title="Go to next slot"
                            >
                                Next Slot →
                            </button>
                        </div>
                    </div>

                    {/* Students List - Test 3.l.ii, 3.n.i */}
                    <div className="students-panel">
                        <h3>Signed-up Students ({members.length})</h3>
                        
                        {members.length === 0 ? (
                            <div className="empty-members">
                                <p>No students have signed up for this slot yet.</p>
                            </div>
                        ) : (
                            <table className="students-table">
                                <thead>
                                    <tr>
                                        <th>#</th>
                                        <th>Student Name</th>
                                        <th>Email</th>
                                        <th>Final Mark</th>
                                        <th>Graded By</th>
                                        <th>Graded At</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {members.map((member, index) => (
                                        <tr key={member.signupId}>
                                            <td>{index + 1}</td>
                                            <td>
                                                <button
                                                    onClick={() => handleGradeStudent(member)}
                                                    className="student-name-btn"
                                                    title="Click to grade this student"
                                                >
                                                    {member.studentInfo.firstName} {member.studentInfo.lastName}
                                                </button>
                                            </td>
                                            <td className="student-email">{member.studentInfo.email}</td>
                                            <td className="grade-cell">
                                                {member.grade?.finalMark !== null && member.grade?.finalMark !== undefined
                                                    ? <span className="grade-value">{member.grade.finalMark}</span>
                                                    : <span className="not-graded">Not graded</span>
                                                }
                                            </td>
                                            <td className="grader-cell">
                                                {member.grade?.lastModifierName || '-'}
                                            </td>
                                            <td className="graded-time-cell">
                                                {member.grade?.lastModified 
                                                    ? formatTime(member.grade.lastModified)
                                                    : '-'
                                                }
                                            </td>
                                            <td className="actions-cell">
                                                <button
                                                    onClick={() => handleGradeStudent(member)}
                                                    className="btn btn-small btn-grade"
                                                    title="Grade student"
                                                >
                                                    {member.grade ? 'Edit Grade' : 'Grade'}
                                                </button>
                                                {member.grade && (
                                                    <button
                                                        onClick={() => handleViewAudit(member.signupId)}
                                                        className="btn btn-small btn-audit"
                                                        title="View audit history"
                                                    >
                                                        History
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>
            )}

            {/* Grade Entry Modal - Test 3.n, 3.o, 3.p */}
            {gradeModal.show && (
                <GradeEntryModal
                    signupId={gradeModal.signup.signupId}
                    studentInfo={gradeModal.signup.studentInfo}
                    existingGrade={gradeModal.signup.grade}
                    onClose={() => setGradeModal({ show: false, signup: null })}
                    onSuccess={handleGradeSuccess}
                />
            )}

            {/* Audit History Modal - Test 3.q */}
            {auditModal.show && (
                <AuditHistoryModal
                    signupId={auditModal.signupId}
                    onClose={() => setAuditModal({ show: false, signupId: null })}
                />
            )}
        </div>
    );
};

export default GradingMode;
