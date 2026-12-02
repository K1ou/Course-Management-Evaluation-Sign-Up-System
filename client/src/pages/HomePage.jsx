// HomePage - Part 2.a (1 point)
// Display application information from API
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { publicAPI } from '../services/api';
import './HomePage.css';

function HomePage() {
  const [appInfo, setAppInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchAppInfo();
  }, []);

  const fetchAppInfo = async () => {
    try {
      const response = await publicAPI.getAppInfo();
      setAppInfo(response.data.data);
    } catch (err) {
      console.error('Error fetching app info:', err);
      setError('Failed to load application information');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="home-container">
        <div className="loading">Loading...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="home-container">
        <div className="error-message">{error}</div>
      </div>
    );
  }

  return (
    <div className="home-container">
      <header className="home-header">
        <h1>{appInfo?.name || 'Course Management System'}</h1>
        <p className="version">Version {appInfo?.version || '1.0.0'}</p>
      </header>

      <main className="home-content">
        <section className="welcome-section">
          <h2>Welcome</h2>
          <p className="description">
            {appInfo?.description || 
             'Manage course sign-up sheets, time slots, and student sign-ups efficiently.'}
          </p>
        </section>

        <section className="features-section">
          <h2>Features</h2>
          <div className="features-grid">
            <div className="feature-card">
              <h3>Browse Signup Sheets</h3>
              <p>Search and view available sign-up sheets</p>
            </div>
            <div className="feature-card">
              <h3>Student Signups</h3>
              <p>Sign up for available time slots</p>
            </div>
            <div className="feature-card">
              <h3>TA Management</h3>
              <p>Create and manage courses and signup sheets</p>
            </div>
            <div className="feature-card">
              <h3>Grading</h3>
              <p>Grade student submissions and provide feedback</p>
            </div>
          </div>
        </section>

        <section className="actions-section">
          <h2>Get Started</h2>
          <div className="action-buttons">
            <Link to="/search" className="btn btn-primary">
              Browse Signup Sheets
            </Link>
            <Link to="/login" className="btn btn-secondary">
              Sign In
            </Link>
          </div>
        </section>

        {appInfo?.environment && (
          <div className="environment-badge">
            Environment: {appInfo.environment}
          </div>
        )}
      </main>

      <footer className="home-footer">
        <p>&copy; 2025 Course Management System. All rights reserved.</p>
      </footer>
    </div>
  );
}

export default HomePage;
