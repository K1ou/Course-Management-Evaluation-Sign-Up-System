import './SignupConfirmModal.css';

function SignupConfirmModal({ show, onCancel, onConfirm, sheetData, slotData }) {
    if (!show || !sheetData || !slotData) return null;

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
                <h3>Confirm Sign Up</h3>
                <div className="modal-content">
                    <div className="info-row">
                        <span className="info-label">Course:</span>
                        <span className="info-value">{sheetData.courseCode} - {sheetData.courseName}</span>
                    </div>
                    <div className="info-row">
                        <span className="info-label">Assignment:</span>
                        <span className="info-value">{sheetData.assignmentName}</span>
                    </div>
                    <div className="info-row">
                        <span className="info-label">Instructor:</span>
                        <span className="info-value">{sheetData.teacherName}</span>
                    </div>
                    <div className="info-row">
                        <span className="info-label">Location:</span>
                        <span className="info-value">{sheetData.location}</span>
                    </div>
                    <div className="info-row">
                        <span className="info-label">Time:</span>
                        <span className="info-value">{formatDateTime(slotData.startDateTime)}</span>
                    </div>
                    <div className="info-row">
                        <span className="info-label">Duration:</span>
                        <span className="info-value">{slotData.duration} minutes</span>
                    </div>
                    <div className="warning-box">
                        <strong>Important:</strong> You must cancel at least 2 hours before the slot if you need to change your plans.
                    </div>
                </div>
                <div className="modal-actions">
                    <button onClick={onCancel} className="cancel-btn">Cancel</button>
                    <button onClick={onConfirm} className="confirm-btn">Confirm Sign Up</button>
                </div>
            </div>
        </div>
    );
}

export default SignupConfirmModal;
