import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { studentAPI } from '../services/api';
import './BrowseSlots.css';

function BrowseSlots() {
    const [sheets, setSheets] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [signingUp, setSigningUp] = useState(null);
    const [confirmDialog, setConfirmDialog] = useState({ show: false, sheet: null, slot: null });
    const navigate = useNavigate();

    useEffect(() => {
        fetchAvailableSlots();
    }, []);

    const fetchAvailableSlots = async () => {
        try {
            setLoading(true);
            setError(null);
            const response = await studentAPI.getAvailableSlots();
            setSheets(response.data.sheets || []);
        } catch (err) {
            console.error('Error fetching available slots:', err);
            setError(err.response?.data?.message || 'Failed to load available time slots');
        } finally {
            setLoading(false);
        }
    };

    const handleSignUpClick = (sheet, slot) => {
        // Check if already signed up
        if (slot.alreadySignedUp) {
            alert('You have already signed up for this time slot.');
            return;
        }

        // Check if slot is full
        if (slot.isFull) {
            alert('This time slot is full and no longer accepting signups.');
            return;
        }

        // Show confirmation dialog
        setConfirmDialog({
            show: true,
            sheet,
            slot
        });
    };

    const handleConfirmSignUp = async () => {
        const { sheet, slot } = confirmDialog;
        
        try {
            setSigningUp(slot.id);
            const response = await studentAPI.signupForSlot({
                sheetId: sheet.id,
                slotId: slot.id
            });

            // Close dialog
            setConfirmDialog({ show: false, sheet: null, slot: null });

            // Show success message
            alert(`Successfully signed up!\n\nCourse: ${sheet.courseCode} - ${sheet.courseName}\nAssignment: ${sheet.assignmentName}\nTime: ${formatDateTime(slot.startDateTime)}`);

            // Refresh the list
            await fetchAvailableSlots();
        } catch (err) {
            console.error('Error signing up:', err);
            const errorMessage = err.response?.data?.message || 'Failed to sign up for this time slot';
            alert(`Sign up failed:\n${errorMessage}`);
        } finally {
            setSigningUp(null);
        }
    };

    const handleCancelDialog = () => {
        setConfirmDialog({ show: false, sheet: null, slot: null });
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
            <div className="browse-slots-container">
                <div className="loading">Loading available time slots...</div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="browse-slots-container">
                <div className="error-message">
                    <h3>Error</h3>
                    <p>{error}</p>
                    <button onClick={fetchAvailableSlots} className="retry-button">
                        Try Again
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="browse-slots-container">
            <div className="browse-slots-header">
                <h1>Available Time Slots</h1>
                <p className="subtitle">Sign up for demonstration time slots</p>
                <button onClick={() => navigate('/student/dashboard')} className="back-button">
                    ← Back to Dashboard
                </button>
            </div>

            {sheets.length === 0 ? (
                <div className="empty-state">
                    <p>No available time slots at this moment.</p>
                    <p className="hint">Time slots must be at least 1 hour in the future to be available for signup.</p>
                </div>
            ) : (
                <div className="sheets-list">
                    {sheets.map(sheet => (
                        <div key={sheet.id} className="sheet-card">
                            <div className="sheet-header">
                                <h2>{sheet.courseCode} - {sheet.courseName}</h2>
                                <div className="sheet-meta">
                                    <span className="assignment-name">{sheet.assignmentName}</span>
                                    <span className="teacher">Instructor: {sheet.teacherName}</span>
                                    <span className="location">📍 {sheet.location}</span>
                                </div>
                            </div>

                            <div className="slots-grid">
                                {sheet.slots.map(slot => {
                                    const isSigningUp = signingUp === slot.id;
                                    const canSignUp = slot.canSignUp && !isSigningUp;

                                    return (
                                        <div key={slot.id} className={`slot-card ${slot.isFull ? 'full' : ''} ${slot.alreadySignedUp ? 'signed-up' : ''}`}>
                                            <div className="slot-time">
                                                <div className="time-label">Slot {slot.slotNumber}</div>
                                                <div className="time-value">{formatTime(slot.startDateTime)}</div>
                                                <div className="date-value">{new Date(slot.startDateTime).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</div>
                                            </div>

                                            <div className="slot-info">
                                                <div className="capacity">
                                                    <span className="capacity-label">Capacity:</span>
                                                    <span className={`capacity-value ${slot.isFull ? 'full' : ''}`}>
                                                        {slot.currentMembers}/{slot.maxMembers}
                                                    </span>
                                                    {slot.availableSpots > 0 && (
                                                        <span className="available-spots">({slot.availableSpots} available)</span>
                                                    )}
                                                </div>

                                                <div className="slot-duration">
                                                    Duration: {slot.duration} min
                                                </div>
                                            </div>

                                            <div className="slot-actions">
                                                {slot.alreadySignedUp ? (
                                                    <span className="status-badge signed-up">✓ Already Signed Up</span>
                                                ) : slot.isFull ? (
                                                    <span className="status-badge full">Full</span>
                                                ) : (
                                                    <button
                                                        onClick={() => handleSignUpClick(sheet, slot)}
                                                        disabled={!canSignUp}
                                                        className="signup-button"
                                                    >
                                                        {isSigningUp ? 'Signing up...' : 'Sign Up'}
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Confirmation Dialog */}
            {confirmDialog.show && (
                <div className="dialog-overlay" onClick={handleCancelDialog}>
                    <div className="dialog-box" onClick={(e) => e.stopPropagation()}>
                        <h3>Confirm Sign Up</h3>
                        <div className="dialog-content">
                            <p><strong>Course:</strong> {confirmDialog.sheet.courseCode} - {confirmDialog.sheet.courseName}</p>
                            <p><strong>Assignment:</strong> {confirmDialog.sheet.assignmentName}</p>
                            <p><strong>Instructor:</strong> {confirmDialog.sheet.teacherName}</p>
                            <p><strong>Location:</strong> {confirmDialog.sheet.location}</p>
                            <p><strong>Time:</strong> {formatDateTime(confirmDialog.slot.startDateTime)}</p>
                            <p><strong>Duration:</strong> {confirmDialog.slot.duration} minutes</p>
                            <p className="warning-text">Note: You must cancel at least 2 hours before the slot if you need to change your plans.</p>
                        </div>
                        <div className="dialog-actions">
                            <button onClick={handleCancelDialog} className="cancel-btn">Cancel</button>
                            <button onClick={handleConfirmSignUp} className="confirm-btn">OK - Confirm</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default BrowseSlots;
