// ImportCSVModal - Phase 3.f (5 points)
// Test requirements: 3.f.i-3.f.iii from 2_LAB4_TEST_PLAN.csv
// CSV Format: last-name, first-name, user-name, password

import { useState } from 'react';
import { teacherAPI } from '../services/api';
import './Modal.css';

const ImportCSVModal = ({ course, onClose, onSuccess }) => {
    const [file, setFile] = useState(null);
    const [csvData, setCsvData] = useState('');
    const [importing, setImporting] = useState(false);
    const [importResults, setImportResults] = useState(null);
    const [error, setError] = useState('');

    const handleFileSelect = (e) => {
        const selectedFile = e.target.files[0];
        
        if (!selectedFile) {
            return;
        }

        // Validate file type
        if (!selectedFile.name.endsWith('.csv')) {
            setError('Please select a CSV file (.csv extension)');
            setFile(null);
            setCsvData('');
            return;
        }

        // Validate file size (max 5MB)
        if (selectedFile.size > 5 * 1024 * 1024) {
            setError('File size must be less than 5MB');
            setFile(null);
            setCsvData('');
            return;
        }

        setFile(selectedFile);
        setImportResults(null);

        // Read file content
        const reader = new FileReader();
        reader.onload = (event) => {
            const content = event.target.result;
            setCsvData(content);
            
            // Validate CSV format
            const isValid = validateCSV(content);
            
            // If validation failed, clear file and CSV data
            if (!isValid) {
                setFile(null);
                setCsvData('');
            }
        };
        reader.onerror = () => {
            setError('Failed to read file');
            setFile(null);
            setCsvData('');
        };
        reader.readAsText(selectedFile);
    };

    const validateCSV = (content) => {
        // Clear previous errors
        setError('');
        
        if (!content || !content.trim()) {
            setError('CSV file is empty');
            return false;
        }

        const lines = content.trim().split('\n');
        
        if (lines.length < 2) {
            setError('CSV must contain at least a header row and one data row');
            return false;
        }

        // Check header (Backend expects: memberId, firstName, lastName, role)
        const header = lines[0].toLowerCase().replace(/\s/g, '');
        
        if (!header.includes('memberid') || !header.includes('firstname') || 
            !header.includes('lastname') || !header.includes('role')) {
            setError('Invalid CSV format. Expected headers: memberId, firstName, lastName, role (in any order). Found: ' + lines[0]);
            return false;
        }

        return true;
    };

    const parseCSV = (content) => {
        const lines = content.trim().split('\n');
        const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/\s/g, '-'));
        
        const members = [];
        
        for (let i = 1; i < lines.length; i++) {
            const line = lines[i].trim();
            if (!line) continue;
            
            const values = line.split(',').map(v => v.trim());
            
            if (values.length < 4) {
                continue; // Skip incomplete rows
            }
            
            // Map headers to values
            const member = {};
            headers.forEach((header, index) => {
                if (header === 'last-name') member.lastName = values[index];
                else if (header === 'first-name') member.firstName = values[index];
                else if (header === 'user-name') member.userName = values[index];
                else if (header === 'password') member.password = values[index];
            });
            
            // Validate member has all required fields
            if (member.lastName && member.firstName && member.userName && member.password) {
                members.push(member);
            }
        }
        
        return members;
    };

    const handleImport = async () => {
        if (!csvData) {
            setError('Please select a CSV file first');
            return;
        }

        if (!validateCSV(csvData)) {
            return;
        }

        setImporting(true);
        setError('');

        try {
            // Send raw CSV data to backend
            const payload = {
                csvData: csvData
            };

            const response = await teacherAPI.importCSV(course.id, payload);

            if (response.data.success) {
                const results = response.data.data.importResults;
                setImportResults(results);
                
                if (results.added > 0) {
                    alert(`Import completed!\n\nAdded: ${results.added}\nSkipped: ${results.skipped}\nErrors: ${results.errors}`);
                } else {
                    alert(`Import completed with no new members added.\n\nSkipped: ${results.skipped}\nErrors: ${results.errors}`);
                }
            } else {
                setError(response.data.error || 'Import failed');
            }
        } catch (err) {
            console.error('Error importing CSV:', err);
            const errorMsg = err.response?.data?.message || 
                           err.response?.data?.error || 
                           'Failed to import CSV';
            setError(errorMsg);
        } finally {
            setImporting(false);
        }
    };

    const handleReset = () => {
        setFile(null);
        setCsvData('');
        setImportResults(null);
        setError('');
        // Reset file input
        const fileInput = document.getElementById('csv-file-input');
        if (fileInput) {
            fileInput.value = '';
        }
    };

    const handleDone = () => {
        if (importResults && importResults.added > 0) {
            onSuccess(); // Refresh parent component
        } else {
            onClose();
        }
    };

    return (
        <div className="modal-overlay">
            <div className="modal-content modal-large">
                <div className="modal-header">
                    <div>
                        <h2>Import Members from CSV</h2>
                        <p className="course-subtitle">
                            {course.courseName} (Term {course.termCode}, Section {course.section})
                        </p>
                    </div>
                    <button className="close-btn" onClick={onClose} disabled={importing}>
                        ×
                    </button>
                </div>

                <div className="modal-body">
                    {/* Instructions */}
                    <div className="info-box">
                        <h4>CSV Format Requirements:</h4>
                        <ul>
                            <li>First row must be headers: <code>memberId, firstName, lastName, role</code></li>
                            <li>Each following row represents one member</li>
                            <li>Member ID must be exactly 8 alphanumeric characters</li>
                            <li>Role must be 1-10 letters only (e.g., student, TA)</li>
                            <li>Only <strong>new members</strong> will be added (duplicates skipped)</li>
                        </ul>
                        <p className="example">
                            <strong>Example:</strong><br/>
                            <code>
                                memberId, firstName, lastName, role<br/>
                                ABC12345, John, Doe, student<br/>
                                XYZ67890, Jane, Smith, student
                            </code>
                        </p>
                    </div>

                    {/* File Upload */}
                    <div className="file-upload-area">
                        <input
                            type="file"
                            id="csv-file-input"
                            accept=".csv"
                            onChange={handleFileSelect}
                            disabled={importing}
                        />
                        <label htmlFor="csv-file-input" className="btn-upload">
                            Select CSV File
                        </label>
                        {file && (
                            <div className="file-info">
                                <strong>Selected file:</strong> {file.name} ({(file.size / 1024).toFixed(2)} KB)
                            </div>
                        )}
                    </div>

                    {/* Error Message */}
                    {error && (
                        <div className="error-box">
                            <strong>Error:</strong> {error}
                        </div>
                    )}

                    {/* Import Results */}
                    {importResults && (
                        <div className="import-results">
                            <h4>Import Results</h4>
                            <div className="import-summary">
                                <div className="summary-item success">
                                    <span className="count">{importResults.added}</span>
                                    <span className="label">Added</span>
                                </div>
                                <div className="summary-item skipped">
                                    <span className="count">{importResults.skipped}</span>
                                    <span className="label">Skipped</span>
                                </div>
                                <div className="summary-item error">
                                    <span className="count">{importResults.errors}</span>
                                    <span className="label">Errors</span>
                                </div>
                            </div>

                            {importResults.details && importResults.details.length > 0 && (
                                <div className="result-details">
                                    <h5>Details:</h5>
                                    <div className="details-list">
                                        {importResults.details.slice(0, 10).map((detail, index) => (
                                            <div key={index} className={`detail-item ${detail.status}`}>
                                                <span className="line-number">Line {detail.line}:</span>
                                                <span className="member-name">
                                                    {detail.member?.firstName} {detail.member?.lastName}
                                                </span>
                                                <span className={`status-badge ${detail.status}`}>
                                                    {detail.status === 'added' && 'Added'}
                                                    {detail.status === 'skipped' && 'Skipped'}
                                                    {detail.status === 'error' && 'Error'}
                                                </span>
                                                {detail.reason && (
                                                    <span className="reason">({detail.reason})</span>
                                                )}
                                            </div>
                                        ))}
                                        {importResults.details.length > 10 && (
                                            <p className="more-hint">
                                                ... and {importResults.details.length - 10} more
                                            </p>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Actions */}
                <div className="modal-actions">
                    {!importResults ? (
                        <>
                            <button 
                                className="btn-secondary"
                                onClick={onClose}
                                disabled={importing}
                            >
                                Cancel
                            </button>
                            {file && (
                                <button 
                                    className="btn-secondary"
                                    onClick={handleReset}
                                    disabled={importing}
                                >
                                    Reset
                                </button>
                            )}
                            <button 
                                className="btn-primary"
                                onClick={handleImport}
                                disabled={!file || importing || !!error}
                            >
                                {importing ? 'Importing...' : 'Import Members'}
                            </button>
                        </>
                    ) : (
                        <>
                            <button 
                                className="btn-secondary"
                                onClick={handleReset}
                            >
                                Import Another File
                            </button>
                            <button 
                                className="btn-primary"
                                onClick={handleDone}
                            >
                                Done
                            </button>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ImportCSVModal;
