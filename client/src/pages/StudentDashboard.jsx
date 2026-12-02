import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { studentAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import './StudentDashboard.css';

const StudentDashboard = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [signups, setSignups] = useState([]);
  const [filteredSignups, setFilteredSignups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('all'); // 'all', 'upcoming', 'past'
  const [cancelling, setCancelling] = useState(null);
  const [confirmCancel, setConfirmCancel] = useState({ show: false, signup: null });

  useEffect(() => {
    fetchSignups();
  }, []);

  useEffect(() => {
    applyFilter();
  }, [filter, signups]);

  const fetchSignups = async () => {
    setLoading(true);
    setError(null);

    try {
      console.log('Fetching student signups...');
      const response = await studentAPI.getSignups();
      console.log('Signups response:', response);

      // Backend returns { signups: [...] }
      const signupsData = response.data.signups || [];
      console.log('Signups data:', signupsData);
      
      // Transform backend data to match our display format
      const transformedSignups = signupsData.map(signup => {
        const slotStart = new Date(signup.slot.start);
        const slotEnd = new Date(slotStart.getTime() + (signup.slot.duration || 30) * 60000);
        
        // Grade handling: backend returns grade as number or null
        let gradeObj = null;
        if (signup.grade !== null && signup.grade !== undefined) {
          gradeObj = {
            mark: signup.grade,
            bonus: 0,
            penalty: 0,
            finalMark: signup.grade
          };
        }
        
        return {
          signupId: signup.id,
          slotId: signup.slot.id,
          sheetId: signup.sheet.id,
          // Sheet/Course info
          assignmentName: signup.sheet.name || 'Untitled',
          courseCode: signup.sheet.courseCode || 'N/A',
          courseName: signup.sheet.courseName || 'Unknown Course',
          teacherName: signup.sheet.teacherName || 'Unknown Teacher',
          location: signup.sheet.location || 'Not specified',
          // Slot timing
          slotDate: slotStart.toISOString().split('T')[0],
          startTime: slotStart.toTimeString().slice(0, 5),
          endTime: slotEnd.toTimeString().slice(0, 5),
          startDateTime: signup.slot.start,
          endDateTime: slotEnd.toISOString(),
          // Grade and status
          grade: gradeObj,
          comment: signup.comment || null,
          status: signup.status,
          signupTime: signup.signupTime
        };
      });
      
      setSignups(transformedSignups);
    } catch (err) {
      console.error('Error fetching signups:', err);
      setError(err.response?.data?.error || 'Failed to load your signups. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const applyFilter = () => {
    const now = new Date();

    if (filter === 'all') {
      setFilteredSignups(signups);
    } else if (filter === 'upcoming') {
      setFilteredSignups(signups.filter(s => new Date(s.startDateTime) >= now));
    } else if (filter === 'past') {
      setFilteredSignups(signups.filter(s => new Date(s.startDateTime) < now));
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const formatTime = (timeString) => {
    const [hours, minutes] = timeString.split(':');
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
    return `${displayHour}:${minutes} ${ampm}`;
  };

  const getStatusBadge = (startDateTime) => {
    const now = new Date();
    const slotDate = new Date(startDateTime);
    
    if (slotDate > now) {
      return <span className="status-badge upcoming">Upcoming</span>;
    } else {
      return <span className="status-badge past">Past</span>;
    }
  };

  const getGradeBadge = (grade) => {
    if (!grade) {
      return <span className="grade-badge pending">Not Graded</span>;
    }
    
    const finalMark = grade.finalMark || (grade.mark + (grade.bonus || 0) - (grade.penalty || 0));
    
    return (
      <span className={`grade-badge graded ${finalMark >= 70 ? 'good' : finalMark >= 50 ? 'ok' : 'low'}`}>
        {finalMark}/100
      </span>
    );
  };

  const canCancelSignup = (startDateTime) => {
    const now = new Date();
    const slotStart = new Date(startDateTime);
    const twoHoursFromNow = new Date(now.getTime() + 2 * 60 * 60 * 1000);
    return slotStart >= twoHoursFromNow;
  };

  const handleCancelClick = (signup) => {
    if (!canCancelSignup(signup.startDateTime)) {
      const now = new Date();
      const slotStart = new Date(signup.startDateTime);
      const hoursRemaining = ((slotStart - now) / (60 * 60 * 1000)).toFixed(2);
      alert(`Cannot cancel: This time slot starts in ${hoursRemaining} hours.\nYou must cancel at least 2 hours before the slot starts.`);
      return;
    }

    setConfirmCancel({ show: true, signup });
  };

  const handleConfirmCancel = async () => {
    const signup = confirmCancel.signup;
    
    try {
      setCancelling(signup.signupId);
      await studentAPI.cancelSignup(signup.signupId);

      // Close dialog
      setConfirmCancel({ show: false, signup: null });

      // Show success message
      alert(`Successfully cancelled your signup!\n\nAssignment: ${signup.assignmentName}\nTime: ${formatDate(signup.slotDate)} ${formatTime(signup.startTime)}`);

      // Refresh the list
      await fetchSignups();
    } catch (err) {
      console.error('Error cancelling signup:', err);
      const errorMessage = err.response?.data?.message || 'Failed to cancel signup';
      alert(`Cancellation failed:\n${errorMessage}`);
    } finally {
      setCancelling(null);
    }
  };

  const handleCancelDialog = () => {
    setConfirmCancel({ show: false, signup: null });
  };

  return (
    <div className="student-dashboard">
      <header className="dashboard-header">
        <div className="header-content">
          <h1>My Signups</h1>
          <p className="subtitle">View all your demo/lab time slot registrations</p>
        </div>
        <div className="header-actions">
          <button className="btn-secondary" onClick={() => navigate('/search')}>
            Browse Sheets
          </button>
          <button className="btn-primary" onClick={() => navigate('/student/browse-slots')}>
            Browse Available Slots
          </button>
        </div>
      </header>

      {/* Filter Tabs */}
      <div className="filter-tabs">
        <button
          className={`filter-tab ${filter === 'all' ? 'active' : ''}`}
          onClick={() => setFilter('all')}
        >
          All ({signups.length})
        </button>
        <button
          className={`filter-tab ${filter === 'upcoming' ? 'active' : ''}`}
          onClick={() => setFilter('upcoming')}
        >
          Upcoming ({signups.filter(s => new Date(s.startDateTime) >= new Date()).length})
        </button>
        <button
          className={`filter-tab ${filter === 'past' ? 'active' : ''}`}
          onClick={() => setFilter('past')}
        >
          Past ({signups.filter(s => new Date(s.startDateTime) < new Date()).length})
        </button>
      </div>

      <div className="dashboard-content">
        {/* Loading State */}
        {loading && (
          <div className="loading-message">
            <p>Loading your signups...</p>
          </div>
        )}

        {/* Error State */}
        {error && (
          <div className="error-message">
            <p>{error}</p>
            <button onClick={fetchSignups} className="btn-secondary">
              Try Again
            </button>
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && filteredSignups.length === 0 && (
          <div className="empty-state">
            <div className="empty-icon">📅</div>
            <h2>No Signups Found</h2>
            {filter === 'all' ? (
              <p>You haven't signed up for any time slots yet.</p>
            ) : filter === 'upcoming' ? (
              <p>You don't have any upcoming signups.</p>
            ) : (
              <p>You don't have any past signups.</p>
            )}
            <button className="btn-primary" onClick={() => navigate('/search')}>
              Browse Signup Sheets
            </button>
          </div>
        )}

        {/* Signups List */}
        {!loading && !error && filteredSignups.length > 0 && (
          <div className="signups-list">
            {filteredSignups.map((signup) => (
              <div key={signup.signupId} className="signup-card">
                <div className="signup-header">
                  <div className="signup-title">
                    <h3>{signup.assignmentName}</h3>
                    <span className="course-code">{signup.courseCode}</span>
                  </div>
                  <div className="signup-badges">
                    {getStatusBadge(signup.startDateTime)}
                    {getGradeBadge(signup.grade)}
                  </div>
                </div>

                <div className="signup-details">
                  <div className="detail-row">
                    <span className="detail-label">Course:</span>
                    <span className="detail-value">{signup.courseName}</span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Teacher:</span>
                    <span className="detail-value">{signup.teacherName}</span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Location:</span>
                    <span className="detail-value">{signup.location}</span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Date:</span>
                    <span className="detail-value">{formatDate(signup.slotDate)}</span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Time:</span>
                    <span className="detail-value">
                      {formatTime(signup.startTime)} - {formatTime(signup.endTime)}
                    </span>
                  </div>
                </div>

                {/* Grade Details */}
                {signup.grade && (
                  <div className="grade-details">
                    <div className="grade-breakdown">
                      <div className="grade-item">
                        <span className="grade-label">Base Mark:</span>
                        <span className="grade-value">{signup.grade.mark || 0}</span>
                      </div>
                      {signup.grade.bonus > 0 && (
                        <div className="grade-item bonus">
                          <span className="grade-label">Bonus:</span>
                          <span className="grade-value">+{signup.grade.bonus}</span>
                        </div>
                      )}
                      {signup.grade.penalty > 0 && (
                        <div className="grade-item penalty">
                          <span className="grade-label">Penalty:</span>
                          <span className="grade-value">-{signup.grade.penalty}</span>
                        </div>
                      )}
                      <div className="grade-item final">
                        <span className="grade-label">Final Mark:</span>
                        <span className="grade-value">
                          {signup.grade.finalMark || 
                           (signup.grade.mark + (signup.grade.bonus || 0) - (signup.grade.penalty || 0))}
                          /100
                        </span>
                      </div>
                    </div>
                    {signup.comment && (
                      <div className="grade-comment">
                        <span className="comment-label">Comment:</span>
                        <p className="comment-text">{signup.comment}</p>
                      </div>
                    )}
                  </div>
                )}

                <div className="signup-footer">
                  {/* Cancel button for upcoming slots */}
                  {new Date(signup.startDateTime) >= new Date() && (
                    <button
                      className={`btn-cancel ${!canCancelSignup(signup.startDateTime) ? 'disabled' : ''}`}
                      onClick={() => handleCancelClick(signup)}
                      disabled={cancelling === signup.signupId || !canCancelSignup(signup.startDateTime)}
                    >
                      {cancelling === signup.signupId ? 'Cancelling...' : 'Cancel Signup'}
                    </button>
                  )}
                  
                  <button
                    className="btn-secondary"
                    onClick={() => navigate(`/sheet/${signup.sheetId}`)}
                  >
                    View Sheet Details
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Cancel Confirmation Dialog */}
      {confirmCancel.show && confirmCancel.signup && (
        <div className="dialog-overlay" onClick={handleCancelDialog}>
          <div className="dialog-box" onClick={(e) => e.stopPropagation()}>
            <h3>Cancel Signup</h3>
            <div className="dialog-content">
              <p><strong>Assignment:</strong> {confirmCancel.signup.assignmentName}</p>
              <p><strong>Course:</strong> {confirmCancel.signup.courseCode} - {confirmCancel.signup.courseName}</p>
              <p><strong>Location:</strong> {confirmCancel.signup.location}</p>
              <p><strong>Time:</strong> {formatDate(confirmCancel.signup.slotDate)} at {formatTime(confirmCancel.signup.startTime)}</p>
              <p className="warning-text">Warning: Are you sure you want to cancel this signup? This action cannot be undone.</p>
            </div>
            <div className="dialog-actions">
              <button onClick={handleCancelDialog} className="cancel-btn">Keep Signup</button>
              <button onClick={handleConfirmCancel} className="confirm-btn danger">Confirm Cancellation</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StudentDashboard;
