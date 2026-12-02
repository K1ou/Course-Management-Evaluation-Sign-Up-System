// ManageMembersModal - Phase 3.d & 3.e (5 points)
// Test requirements: 3.d.i-3.d.iii, 3.e.i-3.e.iii from 2_LAB4_TEST_PLAN.csv

import { useState } from 'react';
import { teacherAPI } from '../services/api';
import './Modal.css';

const ManageMembersModal = ({ course, onClose, onSuccess }) => {
    const [members, setMembers] = useState(course.members || []);
    const [showAddForm, setShowAddForm] = useState(false);
    const [formData, setFormData] = useState({
        lastName: '',
        firstName: '',
        memberId: '',
        role: ''
    });
    const [errors, setErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);
    const [deletingId, setDeletingId] = useState(null);
    const [deleteConfirm, setDeleteConfirm] = useState({ show: false, member: null });

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
        
        // Clear error for this field
        if (errors[name]) {
            setErrors(prev => ({ ...prev, [name]: '' }));
        }
    };

    const validate = () => {
        const newErrors = {};

        // Last Name validation (1-200 chars, Unicode support)
        if (!formData.lastName.trim()) {
            newErrors.lastName = 'Last name is required';
        } else if (formData.lastName.length > 200) {
            newErrors.lastName = 'Last name must be at most 200 characters';
        }

        // First Name validation (1-200 chars, Unicode support)
        if (!formData.firstName.trim()) {
            newErrors.firstName = 'First name is required';
        } else if (formData.firstName.length > 200) {
            newErrors.firstName = 'First name must be at most 200 characters';
        }

        // Member ID validation (MUST be exactly 8 alphanumeric chars)
        if (!formData.memberId.trim()) {
            newErrors.memberId = 'Member ID is required';
        } else if (!/^[A-Za-z0-9]{8}$/.test(formData.memberId)) {
            newErrors.memberId = 'Member ID must be exactly 8 alphanumeric characters';
        }

        // Check if memberId already exists in this course
        const isDuplicate = members.some(m => 
            m.memberId === formData.memberId.trim()
        );
        if (isDuplicate) {
            newErrors.memberId = 'This member ID already exists in the course';
        }

        // Role validation (1-10 chars, letters only)
        if (!formData.role.trim()) {
            newErrors.role = 'Role is required';
        } else if (!/^[A-Za-z]{1,10}$/.test(formData.role)) {
            newErrors.role = 'Role must be 1-10 letters only (e.g., student, TA)';
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleAddMember = async (e) => {
        e.preventDefault();
        
        if (!validate()) {
            return;
        }

        setSubmitting(true);

        try {
            const payload = {
                members: [{
                    lastName: formData.lastName.trim(),
                    firstName: formData.firstName.trim(),
                    memberId: formData.memberId.trim(),
                    role: formData.role.trim()
                }]
            };

            const response = await teacherAPI.addMembers(course.id, payload);

            if (response.data.success) {
                alert(`Member added successfully!\n\n${formData.firstName} ${formData.lastName} (${formData.memberId})`);
                
                // Update local members list
                const newMember = {
                    memberId: formData.memberId,
                    firstName: formData.firstName,
                    lastName: formData.lastName,
                    role: formData.role
                };
                setMembers(prev => [...prev, newMember]);

                // Reset form
                setFormData({
                    lastName: '',
                    firstName: '',
                    memberId: '',
                    role: ''
                });
                setShowAddForm(false);
                setErrors({});
            } else {
                alert(`Failed to add member: ${response.data.error || 'Unknown error'}`);
            }
        } catch (err) {
            console.error('Error adding member:', err);
            const errorMsg = err.response?.data?.message || 
                           err.response?.data?.error || 
                           'Failed to add member';
            alert(`${errorMsg}`);
        } finally {
            setSubmitting(false);
        }
    };

    const handleDeleteClick = (member) => {
        setDeleteConfirm({ show: true, member });
    };

    const handleConfirmDelete = async () => {
        const member = deleteConfirm.member;
        setDeletingId(member.memberId);

        try {
            const payload = {
                memberIds: [member.memberId]
            };

            const response = await teacherAPI.deleteMembers(course.id, payload);

            if (response.data.success) {
                alert(`Member removed successfully!\n\n${member.firstName} ${member.lastName}`);
                
                // Update local members list
                setMembers(prev => prev.filter(m => 
                    m.memberId !== member.memberId
                ));
            } else {
                alert(`Failed to remove member: ${response.data.error || 'Unknown error'}`);
            }
        } catch (err) {
            console.error('Error deleting member:', err);
            const errorMsg = err.response?.data?.message || 
                           err.response?.data?.error || 
                           'Failed to remove member';
            alert(`${errorMsg}`);
        } finally {
            setDeletingId(null);
            setDeleteConfirm({ show: false, member: null });
        }
    };

    const handleCancelDelete = () => {
        setDeleteConfirm({ show: false, member: null });
    };

    return (
        <>
            <div className="modal-overlay">
                <div className="modal-content modal-large">
                    <div className="modal-header">
                        <div>
                            <h2>Manage Members</h2>
                            <p className="course-subtitle">
                                {course.courseName} (Term {course.termCode}, Section {course.section})
                            </p>
                        </div>
                        <button className="close-btn" onClick={onClose} disabled={submitting}>
                            ×
                        </button>
                    </div>

                    <div className="modal-body">
                        {/* Member List */}
                        <div className="section">
                            <div className="section-header">
                                <h3>Current Members ({members.length})</h3>
                                <button 
                                    className="btn-primary btn-sm"
                                    onClick={() => setShowAddForm(!showAddForm)}
                                    disabled={submitting}
                                >
                                    {showAddForm ? 'Cancel' : 'Add Member'}
                                </button>
                            </div>

                            {/* Add Member Form */}
                            {showAddForm && (
                                <form onSubmit={handleAddMember} className="add-member-form">
                                    <div className="form-row">
                                        <div className="form-group">
                                            <label htmlFor="firstName">
                                                First Name <span className="required">*</span>
                                            </label>
                                            <input
                                                type="text"
                                                id="firstName"
                                                name="firstName"
                                                value={formData.firstName}
                                                onChange={handleChange}
                                                placeholder="John"
                                                className={errors.firstName ? 'error' : ''}
                                                disabled={submitting}
                                                maxLength="50"
                                            />
                                            {errors.firstName && (
                                                <span className="error-message">{errors.firstName}</span>
                                            )}
                                        </div>

                                        <div className="form-group">
                                            <label htmlFor="lastName">
                                                Last Name <span className="required">*</span>
                                            </label>
                                            <input
                                                type="text"
                                                id="lastName"
                                                name="lastName"
                                                value={formData.lastName}
                                                onChange={handleChange}
                                                placeholder="Doe"
                                                className={errors.lastName ? 'error' : ''}
                                                disabled={submitting}
                                                maxLength="200"
                                            />
                                            {errors.lastName && (
                                                <span className="error-message">{errors.lastName}</span>
                                            )}
                                        </div>
                                    </div>

                                    <div className="form-row">
                                        <div className="form-group">
                                            <label htmlFor="memberId">
                                                Member ID <span className="required">*</span>
                                            </label>
                                            <input
                                                type="text"
                                                id="memberId"
                                                name="memberId"
                                                value={formData.memberId}
                                                onChange={handleChange}
                                                placeholder="ABC12345 (8 chars)"
                                                className={errors.memberId ? 'error' : ''}
                                                disabled={submitting}
                                                maxLength="8"
                                            />
                                            {errors.memberId && (
                                                <span className="error-message">{errors.memberId}</span>
                                            )}
                                            <span className="field-hint">Must be exactly 8 alphanumeric characters</span>
                                        </div>

                                        <div className="form-group">
                                            <label htmlFor="role">
                                                Role <span className="required">*</span>
                                            </label>
                                            <input
                                                type="text"
                                                id="role"
                                                name="role"
                                                value={formData.role}
                                                onChange={handleChange}
                                                placeholder="student"
                                                className={errors.role ? 'error' : ''}
                                                disabled={submitting}
                                                maxLength="10"
                                            />
                                            {errors.role && (
                                                <span className="error-message">{errors.role}</span>
                                            )}
                                            <span className="field-hint">Letters only (e.g., student, TA)</span>
                                        </div>
                                    </div>

                                    <button 
                                        type="submit" 
                                        className="btn-primary"
                                        disabled={submitting}
                                    >
                                        {submitting ? 'Adding...' : 'Add Member'}
                                    </button>
                                </form>
                            )}

                            {/* Members List */}
                            {members.length === 0 ? (
                                <div className="empty-list">
                                    <p>No members in this course yet</p>
                                    <p className="hint">Click "Add Member" to get started</p>
                                </div>
                            ) : (
                                <div className="member-list">
                                    {members.map((member) => (
                                        <div key={member.memberId || member.userName} className="member-item">
                                            <div className="member-info">
                                                <div className="member-name">
                                                    {member.firstName} {member.lastName}
                                                </div>
                                                <div className="member-email">
                                                    {member.userName || member.memberId}
                                                </div>
                                            </div>
                                            <button 
                                                className="btn-delete-member"
                                                onClick={() => handleDeleteClick(member)}
                                                disabled={deletingId === (member.memberId || member.userName)}
                                            >
                                                {deletingId === (member.memberId || member.userName) 
                                                    ? 'Removing...' 
                                                    : 'Remove'}
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="modal-actions">
                        <button 
                            className="btn-primary"
                            onClick={() => {
                                onSuccess();
                            }}
                            disabled={submitting}
                        >
                            Done
                        </button>
                    </div>
                </div>
            </div>

            {/* Delete Confirmation Dialog */}
            {deleteConfirm.show && (
                <div className="dialog-overlay">
                    <div className="dialog-box">
                        <h3>Confirm Remove Member</h3>
                        <p>Are you sure you want to remove this member from the course?</p>
                        <div className="confirm-details">
                            <div className="detail-row">
                                <strong>Name:</strong>
                                <span>{deleteConfirm.member.firstName} {deleteConfirm.member.lastName}</span>
                            </div>
                            <div className="detail-row">
                                <strong>User Name:</strong>
                                <span>{deleteConfirm.member.userName || deleteConfirm.member.memberId}</span>
                            </div>
                        </div>
                        <p className="warning-text">
                            Note: If the member has existing signups, removal will fail.
                        </p>
                        <div className="dialog-actions">
                            <button 
                                className="btn-secondary"
                                onClick={handleCancelDelete}
                                disabled={deletingId !== null}
                            >
                                Cancel
                            </button>
                            <button 
                                className="btn-danger"
                                onClick={handleConfirmDelete}
                                disabled={deletingId !== null}
                            >
                                {deletingId !== null ? 'Removing...' : 'Remove Member'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};

export default ManageMembersModal;
