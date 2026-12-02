import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { publicAPI } from '../services/api';
import { useAuth } from '../context/useAuth';
import { toLocalDateString, toLocalTimeString, formatLocalDay } from '../utils/dateTime';
import './SheetDetailsPage.css';

// The API returns ISO start/end timestamps; derive the displayed day and times in the viewer's local timezone
const withLocalTimes = (slot) => {
  if (!slot.start || !slot.end) return slot;
  const start = new Date(slot.start);
  const end = new Date(slot.end);
  return {
    ...slot,
    slotDate: toLocalDateString(start),
    startTime: toLocalTimeString(start),
    endTime: toLocalTimeString(end)
  };
};

const SheetDetailsPage = () => {
  const { sheetId } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const [sheet, setSheet] = useState(null);
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchSheetDetails = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      console.log('Fetching sheet details for ID:', sheetId);
      const response = await publicAPI.getSignupSheetDetails(sheetId);

      // API returns { success: true, data: { sheet: {...}, slots: [...] } }
      // Axios wraps it, so actual path is response.data.data
      const responseData = response.data.data || response.data;
      
      if (responseData && responseData.sheet && responseData.slots) {
        console.log('Successfully loaded sheet details');
        setSheet(responseData.sheet);
        setSlots(responseData.slots.map(withLocalTimes));
      } else {
        console.error('Invalid response structure:', responseData);
        setError('Invalid data format from server');
      }
    } catch (err) {
      console.error('Error fetching sheet details:', err);
      setError(err.response?.data?.message || 'Failed to load signup sheet details.');
    } finally {
      setLoading(false);
    }
  }, [sheetId]);

  useEffect(() => {
    fetchSheetDetails();
  }, [fetchSheetDetails]);

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const formatTime = (timeString) => {
    return new Date(`2000-01-01T${timeString}`).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  const getSlotStatus = (slot) => {
    if (slot.studentId) {
      return 'occupied';
    }
    return 'available';
  };

  const getSlotStatusText = (slot) => {
    if (slot.studentId) {
      return 'Occupied';
    }
    return 'Available';
  };

  const groupSlotsByDate = (slots) => {
    const grouped = {};
    slots.forEach(slot => {
      const date = slot.slotDate;
      if (!grouped[date]) {
        grouped[date] = [];
      }
      grouped[date].push(slot);
    });
    return grouped;
  };

  if (loading) {
    return (
      <div className="sheet-details-container">
        <div className="loading-state">
          <p>Loading signup sheet details...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="sheet-details-container">
        <div className="error-state">
          <h2>Error Loading Sheet</h2>
          <p>{error}</p>
          <div className="error-actions">
            <button className="btn-primary" onClick={fetchSheetDetails}>
              Try Again
            </button>
            <button className="btn-secondary" onClick={() => navigate('/search')}>
              Back to Search
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!sheet) {
    return (
      <div className="sheet-details-container">
        <div className="error-state">
          <h2>Sheet Not Found</h2>
          <p>The signup sheet you're looking for doesn't exist or has been removed.</p>
          <button className="btn-secondary" onClick={() => navigate('/search')}>
            Back to Search
          </button>
        </div>
      </div>
    );
  }

  const groupedSlots = groupSlotsByDate(slots);
  const sortedDates = Object.keys(groupedSlots).sort();

  return (
    <div className="sheet-details-container">
      {/* Header */}
      <header className="sheet-details-header">
        <button className="btn-back" onClick={() => navigate('/search')}>
          ← Back to Search
        </button>
        <h1>{sheet.title}</h1>
        {!isAuthenticated && (
          <button className="btn-login" onClick={() => navigate('/login')}>
            Sign In to Book
          </button>
        )}
      </header>

      {/* Sheet Information */}
      <div className="sheet-info-card">
        <div className="info-grid">
          <div className="info-item">
            <span className="info-label">Course</span>
            <span className="info-value">{sheet.courseCode} - {sheet.courseName}</span>
          </div>
          <div className="info-item">
            <span className="info-label">Teacher</span>
            <span className="info-value">{sheet.teacherName}</span>
          </div>
          <div className="info-item">
            <span className="info-label">Location</span>
            <span className="info-value">{sheet.location}</span>
          </div>
          <div className="info-item">
            <span className="info-label">Created</span>
            <span className="info-value">{formatDate(sheet.createdAt)}</span>
          </div>
        </div>

        <div className="stats-bar">
          <div className="stat-box">
            <span className="stat-number">{slots.length}</span>
            <span className="stat-text">Total Slots</span>
          </div>
          <div className="stat-box available">
            <span className="stat-number">{slots.filter(s => !s.studentId).length}</span>
            <span className="stat-text">Available</span>
          </div>
          <div className="stat-box occupied">
            <span className="stat-number">{slots.filter(s => s.studentId).length}</span>
            <span className="stat-text">Occupied</span>
          </div>
        </div>
      </div>

      {/* Time Slots */}
      <div className="slots-section">
        <h2>Time Slots</h2>

        {slots.length === 0 ? (
          <div className="no-slots">
            <p>No time slots have been created for this signup sheet yet.</p>
          </div>
        ) : (
          <div className="slots-by-date">
            {sortedDates.map(date => (
              <div key={date} className="date-group">
                <h3 className="date-heading">{formatLocalDay(date)}</h3>
                
                <div className="slots-grid">
                  {groupedSlots[date]
                    .sort((a, b) => a.startTime.localeCompare(b.startTime))
                    .map(slot => (
                      <div 
                        key={slot.slotId} 
                        className={`slot-card ${getSlotStatus(slot)}`}
                      >
                        <div className="slot-time">
                          {formatTime(slot.startTime)} - {formatTime(slot.endTime)}
                        </div>
                        
                        <div className="slot-status">
                          <span className={`status-badge ${getSlotStatus(slot)}`}>
                            {getSlotStatusText(slot)}
                          </span>
                        </div>

                        {slot.studentId && (
                          <div className="slot-details">
                            <div className="detail-row">
                              <span className="detail-label">Student:</span>
                              <span className="detail-value">{slot.studentName || 'N/A'}</span>
                            </div>
                            {slot.studentEmail && (
                              <div className="detail-row">
                                <span className="detail-label">Email:</span>
                                <span className="detail-value">{slot.studentEmail}</span>
                              </div>
                            )}
                          </div>
                        )}

                        {slot.grade !== null && slot.grade !== undefined && (
                          <div className="slot-grade">
                            <span className="grade-label">Grade:</span>
                            <span className="grade-value">{slot.grade}%</span>
                          </div>
                        )}
                      </div>
                    ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default SheetDetailsPage;
