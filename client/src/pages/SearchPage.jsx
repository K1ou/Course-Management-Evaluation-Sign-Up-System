import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { publicAPI } from '../services/api';
import './SearchPage.css';

const SearchPage = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Form state
  const [courseCode, setCourseCode] = useState(searchParams.get('courseCode') || '');
  const [teacherName, setTeacherName] = useState(searchParams.get('teacherName') || '');
  
  // Results state
  const [sheets, setSheets] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [searched, setSearched] = useState(false);

  // URL parameters present when the page was opened; used only for the initial search
  const initialParams = useRef({
    courseCode: searchParams.get('courseCode') || '',
    teacherName: searchParams.get('teacherName') || ''
  });

  const performSearch = useCallback(async (params) => {
    setLoading(true);
    setError(null);
    setSearched(true);

    try {
      console.log('Searching with params:', params);
      const response = await publicAPI.searchSignupSheets(params);
      console.log('Search response:', response);
      console.log('Response data:', response.data);
      console.log('Response data.data:', response.data.data);
      console.log('Response data.sheets:', response.data.sheets);
      console.log('Response data.data.sheets:', response.data.data?.sheets);
      
      // API returns { success: true, data: { sheets: [...] } }
      // But axios wraps it in response.data, so actual path is response.data.data.sheets
      const sheets = response.data.data?.sheets || response.data.sheets || [];
      console.log('Final sheets array:', sheets);
      setSheets(sheets);
    } catch (err) {
      console.error('Search error:', err);
      setError(err.response?.data?.message || 'Failed to search signup sheets. Please try again.');
      setSheets([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // Search on mount - load all sheets initially or search with params if they exist
  // (empty params return all sheets)
  useEffect(() => {
    performSearch(initialParams.current);
  }, [performSearch]);

  const handleSearch = (e) => {
    e.preventDefault();
    
    // Update URL params
    const params = {};
    if (courseCode.trim()) params.courseCode = courseCode.trim();
    if (teacherName.trim()) params.teacherName = teacherName.trim();
    setSearchParams(params);

    // Perform search
    performSearch({ courseCode: courseCode.trim(), teacherName: teacherName.trim() });
  };

  const handleClear = () => {
    setCourseCode('');
    setTeacherName('');
    setSearchParams({});
    setSheets([]);
    setSearched(false);
    setError(null);
  };

  const handleSheetClick = (sheetId) => {
    navigate(`/sheet/${sheetId}`);
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  return (
    <div className="search-container">
      <header className="search-header">
        <h1>Search Signup Sheets</h1>
        <button 
          className="btn-secondary"
          onClick={() => navigate('/')}
        >
          Back to Home
        </button>
      </header>

      <div className="search-content">
        {/* Search Form */}
        <form className="search-form" onSubmit={handleSearch}>
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="courseCode">Course Code</label>
              <input
                type="text"
                id="courseCode"
                value={courseCode}
                onChange={(e) => setCourseCode(e.target.value)}
                placeholder="e.g., ABC1234"
              />
            </div>

            <div className="form-group">
              <label htmlFor="teacherName">Teacher Name</label>
              <input
                type="text"
                id="teacherName"
                value={teacherName}
                onChange={(e) => setTeacherName(e.target.value)}
                placeholder="e.g., John Doe"
              />
            </div>
          </div>

          <div className="form-actions">
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? 'Searching...' : 'Search'}
            </button>
            <button type="button" className="btn-secondary" onClick={handleClear}>
              Clear
            </button>
          </div>
        </form>

        {/* Error Message */}
        {error && (
          <div className="error-message">
            <p>{error}</p>
          </div>
        )}

        {/* Results Section */}
        {loading && (
          <div className="loading-message">
            <p>Searching for signup sheets...</p>
          </div>
        )}

        {!loading && searched && sheets.length === 0 && !error && (
          <div className="no-results">
            <p>No signup sheets found matching your criteria.</p>
            <p className="hint">Try adjusting your search filters or leave them empty to see all sheets.</p>
          </div>
        )}

        {!loading && sheets.length > 0 && (
          <div className="results-section">
            <h2>Found {sheets.length} Signup Sheet{sheets.length !== 1 ? 's' : ''}</h2>
            
            <div className="sheets-grid">
              {sheets.map((sheet) => (
                <div 
                  key={sheet.sheetId} 
                  className="sheet-card"
                  onClick={() => handleSheetClick(sheet.sheetId)}
                >
                  <div className="sheet-header">
                    <h3>{sheet.title}</h3>
                    <span className="sheet-id">#{sheet.sheetId}</span>
                  </div>

                  <div className="sheet-info">
                    <div className="info-row">
                      <span className="label">Course:</span>
                      <span className="value">{sheet.courseCode} - {sheet.courseName}</span>
                    </div>
                    <div className="info-row">
                      <span className="label">Teacher:</span>
                      <span className="value">{sheet.teacherName}</span>
                    </div>
                    <div className="info-row">
                      <span className="label">Location:</span>
                      <span className="value">{sheet.location}</span>
                    </div>
                    <div className="info-row">
                      <span className="label">Created:</span>
                      <span className="value">{formatDate(sheet.createdAt)}</span>
                    </div>
                  </div>

                  <div className="sheet-stats">
                    <div className="stat">
                      <span className="stat-value">{sheet.totalSlots || 0}</span>
                      <span className="stat-label">Total Slots</span>
                    </div>
                    <div className="stat">
                      <span className="stat-value available">{sheet.availableSlots || 0}</span>
                      <span className="stat-label">Available</span>
                    </div>
                    <div className="stat">
                      <span className="stat-value occupied">{sheet.occupiedSlots || 0}</span>
                      <span className="stat-label">Occupied</span>
                    </div>
                  </div>

                  <button className="view-details-btn">View Details →</button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SearchPage;
