import './CancelConfirmModal.css';

function CancelConfirmModal({ show, onCancel, onConfirm, signupData }) {
    if (!show || !signupData) return null;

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

    return (
        <div className="modal-overlay" onClick={onCancel}>
            <div className="modal-box" onClick={(e) => e.stopPropagation()}>
                <h3>Confirm Cancellation</h3>
                <div className="modal-content">
                    <div className="info-row">
                        <span className="info-label">Course:</span>
                        <span className="info-value">{signupData.courseCode} - {signupData.courseName}</span>
                    </div>
                    <div className="info-row">
                        <span className="info-label">Assignment:</span>
                        <span className="info-value">{signupData.assignmentName}</span>
                    </div>
                    <div className="info-row">
                        <span className="info-label">Time:</span>
                        <span className="info-value">{formatDateTime(signupData.slotStart)}</span>
                    </div>
                    <div className="warning-box">
                        <strong>Are you sure?</strong> This action cannot be undone. You will need to sign up again if you change your mind.
                    </div>
                </div>
                <div className="modal-actions">
                    <button onClick={onCancel} className="cancel-btn">Keep Signup</button>
                    <button onClick={onConfirm} className="confirm-btn danger">Cancel Signup</button>
                </div>
            </div>
        </div>
    );
}

export default CancelConfirmModal;
