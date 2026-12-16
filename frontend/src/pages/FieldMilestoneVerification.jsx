import React, { useState, useEffect } from 'react';
import { FaCheckCircle, FaTimes, FaHistory, FaEye, FaLayerGroup, FaFileAlt } from 'react-icons/fa';
import { auditService } from '../services/auditService';

const tabStyle = (active) => ({
    background: 'none', border: 'none',
    padding: '0.55rem 1.4rem',
    fontWeight: 700, fontSize: '0.93rem',
    cursor: 'pointer',
    color: active ? '#0284c7' : '#64748b',
    borderBottom: active ? '3px solid #0284c7' : '3px solid transparent',
    marginBottom: '-2px',
    transition: 'all 0.2s',
});

const getReportStatusMeta = (status) => {
    const value = String(status || 'SUBMITTED').toUpperCase();
    if (value === 'FORWARDED_TO_DISTRICT') return { status: 'FORWARDED_TO_DISTRICT', decision: 'Forwarded to District Officer' };
    if (value === 'VERIFIED' || value === 'DISTRICT_VERIFIED') return { status: 'VERIFIED', decision: 'Verified' };
    if (value === 'REJECTED' || value === 'DISTRICT_REJECTED') return { status: 'REJECTED', decision: 'Rejected' };
    if (value === 'CORRECTION_REQUIRED') return { status: 'CORRECTION_REQUIRED', decision: 'Re-verification' };
    return { status: 'SUBMITTED', decision: 'Pending' };
};

const readUtilizationReports = () => {
    const reports = [];
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key || !key.startsWith('utilizationReports_')) continue;
        const email = key.replace('utilizationReports_', '');
        try {
            const savedReports = JSON.parse(localStorage.getItem(key) || '[]');
            if (Array.isArray(savedReports)) {
                savedReports.forEach((report) => {
                    reports.push({
                        ...report,
                        email,
                        beneficiary: report.beneficiaryName || localStorage.getItem('userName') || email,
                        scheme: report.schemeName || 'Unknown Scheme',
                        milestone: `${report.disbursementStage || 'Stage'} - ${report.purpose || 'Utilization'}`,
                        due: 'N/A',
                        submittedDate: report.submittedAt ? new Date(report.submittedAt).toLocaleDateString('en-IN') : 'N/A',
                        proof: report.document?.name || 'No file',
                        documentContent: report.document,
                        requirement: `Utilized Amount: ₹${report.amountUtilized || 0}\n\nDescription:\n${report.description || 'none'}`,
                        remarks: report.officerRemarks || `Utilization Date: ${report.utilizationDate || 'N/A'}`,
                        verifiedOn: report.verifiedOn || 'N/A',
                        rawId: report.id,
                        rawEmail: email,
                        id: `ur_${report.id}`,
                    });
                });
            }
        } catch (e) {
            console.warn('Could not read stored milestone reports', e);
        }
    }
    return reports;
};

const MilestoneModal = ({ item, onClose, onUpdate }) => {
    const [remarks, setRemarks] = useState('');

    const handle = (action) => {
        if ((action === 'Reject' || action === 'Re-verification') && !remarks.trim()) {
            alert('Please add remarks before ' + action);
            return;
        }

        const nextStatus = action === 'Verify' ? 'FORWARDED_TO_DISTRICT' : action === 'Reject' ? 'REJECTED' : 'SUBMITTED';
        const nextDecision = action === 'Verify' ? 'Forwarded to District Officer' : action === 'Reject' ? 'Rejected' : 'Pending';

        if (item.rawEmail && item.rawId) {
            const key = 'utilizationReports_' + item.rawEmail;
            try {
                const reports = JSON.parse(localStorage.getItem(key) || '[]');
                const updated = reports.map((r) => r.id === item.rawId
                    ? { ...r, status: nextStatus, officerRemarks: remarks, verifiedOn: new Date().toLocaleDateString('en-IN'), decision: nextDecision, forwardedToDistrict: action === 'Verify' }
                    : r
                );
                localStorage.setItem(key, JSON.stringify(updated));
            } catch (e) {
                console.warn('Could not save updated milestone report', e);
            }
            onUpdate();
        }

        auditService.logAction(
            `Utilization Report "${item.milestone}" (Beneficiary: ${item.beneficiary}) → ${action}${remarks ? ': ' + remarks.substring(0, 60) : ''}`,
            'Milestone Verification',
            'Success'
        );
        alert(`Milestone / Utilization Report "${item.milestone}" → ${action}\nRemarks: ${remarks || '(none)'}\n\n${action === 'Verify' ? 'Verified and forwarded to District Officer queue.' : ''}`);
        onClose();
    };

    return (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)', backdropFilter: 'blur(4px)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
            <div style={{ background: '#fff', borderRadius: 14, width: '100%', maxWidth: 640, maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,0.16)' }}>
                <div style={{ padding: '1.5rem 2rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, background: '#fff', zIndex: 10 }}>
                    <div>
                        <h3 style={{ margin: 0, fontWeight: 800, fontSize: '1.2rem', color: '#0f172a' }}>Review — {item.milestone}</h3>
                        <p style={{ margin: '0.2rem 0 0', color: '#64748b', fontSize: '0.85rem' }}>{item.beneficiary} · {item.scheme}</p>
                    </div>
                    <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', fontSize: '1.25rem' }}><FaTimes /></button>
                </div>

                <div style={{ padding: '2rem' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.5rem' }}>
                        <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: 8, border: '1px solid #e2e8f0' }}>
                            <strong style={{ display: 'block', color: '#0f172a', marginBottom: '0.4rem' }}>Requirement / Utilized Amount</strong>
                            <p style={{ margin: 0, fontSize: '0.87rem', color: '#475569', whiteSpace: 'pre-wrap' }}>{item.requirement}</p>
                        </div>
                        <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: 8, border: '1px solid #e2e8f0' }}>
                            <strong style={{ display: 'block', color: '#0f172a', marginBottom: '0.4rem' }}>Uploaded Proof</strong>
                            {item.documentContent?.dataUrl ? (
                                <a href={item.documentContent.dataUrl} download={item.documentContent.name || 'proof'} style={{ fontSize: '0.87rem', color: '#0284c7', textDecoration: 'underline', display: 'flex', alignItems: 'center', gap: '5px' }}>
                                    <FaFileAlt /> {item.proof}
                                </a>
                            ) : (
                                <span style={{ fontSize: '0.87rem', color: '#64748b' }}>{item.proof}</span>
                            )}
                        </div>
                        <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: 8, border: '1px solid #e2e8f0' }}>
                            <strong style={{ display: 'block', color: '#0f172a', marginBottom: '0.4rem' }}>Dates</strong>
                            <p style={{ margin: 0, fontSize: '0.87rem', color: '#475569' }}>Due: <b>{item.due}</b><br />Submitted: <b>{item.submittedDate}</b></p>
                        </div>
                        <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: 8, border: '1px solid #e2e8f0' }}>
                            <strong style={{ display: 'block', color: '#0f172a', marginBottom: '0.4rem' }}>Beneficiary Remarks</strong>
                            <p style={{ margin: 0, fontSize: '0.87rem', color: '#475569' }}>{item.remarks}</p>
                        </div>
                    </div>

                    <div style={{ borderTop: '2px solid #f1f5f9', paddingTop: '1.5rem' }}>
                        <h4 style={{ margin: '0 0 1rem', color: '#0f172a' }}>Verification Decision</h4>
                        <div className="form-group">
                            <label>Officer Remarks <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>(Required for Reject / Re-verification)</span></label>
                            <textarea className="form-control" rows="3" placeholder="Enter remarks after reviewing the submitted proof..." value={remarks} onChange={e => setRemarks(e.target.value)} />
                        </div>
                        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                            <button onClick={() => handle('Verify')} className="btn-emerald" style={{ flex: 1, justifyContent: 'center' }}>
                                <FaCheckCircle /> Verify & Forward
                            </button>
                            <button onClick={() => handle('Re-verification')} className="btn-outline" style={{ flex: 1, justifyContent: 'center', color: '#b45309', borderColor: '#fcd34d' }}>
                                <FaHistory /> Request Re-verification
                            </button>
                            <button onClick={() => handle('Reject')} className="btn-danger" style={{ flex: 1, justifyContent: 'center' }}>
                                <FaTimes /> Reject
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

const FieldMilestoneVerification = () => {
    const [tab, setTab] = useState('PENDING');
    const [reviewItem, setReviewItem] = useState(null);
    const [milestonePending, setMilestonePending] = useState([]);
    const [milestoneCompleted, setMilestoneCompleted] = useState([]);

    const loadData = () => {
        const pending = [];
        const completed = [];

        readUtilizationReports().forEach((report) => {
            const state = getReportStatusMeta(report.status);
            const mapped = {
                ...report,
                beneficiary: report.beneficiary || 'Beneficiary',
                scheme: report.scheme || 'Unknown Scheme',
                milestone: report.milestone || 'Utilization Report',
                due: report.due || 'N/A',
                submittedDate: report.submittedDate || 'N/A',
                proof: report.proof || 'No file',
                remarks: report.officerRemarks || report.remarks || 'No remarks',
                status: state.status,
                decision: state.decision,
                verifiedOn: report.verifiedOn || 'N/A',
            };

            if (['SUBMITTED', 'PENDING', 'CORRECTION_REQUIRED'].includes(state.status)) {
                pending.push(mapped);
            } else {
                completed.push(mapped);
            }
        });

        setMilestonePending(pending);
        setMilestoneCompleted(completed);
    };

    useEffect(() => {
        loadData();
    }, []);

    return (
        <div className="animate-fade-in" style={{ padding: '0 0 2rem 0', background: '#f8fafc', minHeight: '80vh' }}>
            <div style={{ background: '#fff', padding: '1.75rem 2rem', marginBottom: '1.5rem', boxShadow: 'var(--shadow-sm)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                    <div style={{ width: 42, height: 42, background: 'linear-gradient(135deg,#0284c7,#0369a1)', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: '1.1rem' }}>
                        <FaLayerGroup />
                    </div>
                    <div>
                        <h2 style={{ margin: 0, fontWeight: 800, fontSize: '1.7rem', color: '#0f172a' }}>Milestone & Utilization Review</h2>
                        <p style={{ margin: '0.2rem 0 0', color: '#64748b', fontSize: '0.9rem' }}>Stage-by-stage milestone proof and utilization report reviews.</p>
                    </div>
                </div>
            </div>

            <div style={{ padding: '0 2rem' }}>
                <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.75rem', flexWrap: 'wrap' }}>
                    <div style={{ background: '#fef3c7', border: '1px solid #fde68a', borderRadius: 10, padding: '0.6rem 1.2rem', display: 'flex', gap: 8, alignItems: 'center' }}>
                        <span style={{ fontWeight: 800, fontSize: '1.25rem', color: '#d97706' }}>{milestonePending.length}</span>
                        <span style={{ fontSize: '0.85rem', color: '#92400e', fontWeight: 600 }}>Pending Reviews</span>
                    </div>
                    <div style={{ background: '#dcfce7', border: '1px solid #bbf7d0', borderRadius: 10, padding: '0.6rem 1.2rem', display: 'flex', gap: 8, alignItems: 'center' }}>
                        <span style={{ fontWeight: 800, fontSize: '1.25rem', color: '#16a34a' }}>{milestoneCompleted.length}</span>
                        <span style={{ fontSize: '0.85rem', color: '#14532d', fontWeight: 600 }}>Completed</span>
                    </div>
                </div>

                <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '2px solid #e2e8f0', marginBottom: '1.75rem' }}>
                    {[
                        ['PENDING', `Pending Reviews (${milestonePending.length})`],
                        ['COMPLETED', `Completed (${milestoneCompleted.length})`],
                    ].map(([key, label]) => (
                        <button key={key} onClick={() => setTab(key)} style={tabStyle(tab === key)}>{label}</button>
                    ))}
                </div>

                {tab === 'PENDING' && (
                    <div className="animate-fade-in" style={{ background: '#fff', borderRadius: 12, padding: '1.75rem', border: '1px solid #e2e8f0', boxShadow: 'var(--shadow-sm)' }}>
                        <h3 style={{ margin: '0 0 0.3rem', fontWeight: 700, color: '#0f172a' }}>Pending Milestone & Utilization Reviews</h3>
                        <p style={{ margin: '0 0 1.25rem', fontSize: '0.87rem', color: '#64748b' }}>Beneficiaries who have uploaded proof and are waiting for your review.</p>
                        <div className="custom-table-container">
                            <table className="custom-table">
                                <thead><tr><th>Beneficiary</th><th>Scheme</th><th>Milestone / Report</th><th>Submitted</th><th>Due Date</th><th>Status</th><th>Action</th></tr></thead>
                                <tbody>
                                    {milestonePending.length === 0 ? (
                                        <tr><td colSpan="7" style={{ textAlign: 'center', color: '#64748b', padding: '2rem' }}>No pending reviews.</td></tr>
                                    ) : milestonePending.map(m => (
                                        <tr key={m.id}>
                                            <td><strong>{m.beneficiary}</strong></td>
                                            <td>{m.scheme}</td>
                                            <td>{m.milestone}</td>
                                            <td>{m.submittedDate}</td>
                                            <td>{m.due}</td>
                                            <td><span className="badge" style={{ background: '#fef3c7', color: '#d97706' }}>🟡 Pending</span></td>
                                            <td>
                                                <button onClick={() => setReviewItem(m)} className="btn-outline" style={{ padding: '0.3rem 0.8rem', fontSize: '0.83rem' }}>
                                                    <FaEye /> Review
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {tab === 'COMPLETED' && (
                    <div className="animate-fade-in" style={{ background: '#fff', borderRadius: 12, padding: '1.75rem', border: '1px solid #e2e8f0', boxShadow: 'var(--shadow-sm)' }}>
                        <h3 style={{ margin: '0 0 0.3rem', fontWeight: 700, color: '#0f172a' }}>Completed Verifications</h3>
                        <p style={{ margin: '0 0 1.25rem', fontSize: '0.87rem', color: '#64748b' }}>Milestones and reports that have been successfully verified or rejected by you.</p>
                        <div className="custom-table-container">
                            <table className="custom-table">
                                <thead><tr><th>Beneficiary</th><th>Scheme</th><th>Milestone / Report</th><th>Verified On</th><th>Decision</th><th>Remarks</th></tr></thead>
                                <tbody>
                                    {milestoneCompleted.length === 0 ? (
                                        <tr><td colSpan="6" style={{ textAlign: 'center', color: '#64748b', padding: '2rem' }}>No completed verifications.</td></tr>
                                    ) : milestoneCompleted.map(m => (
                                        <tr key={m.id}>
                                            <td><strong>{m.beneficiary}</strong></td>
                                            <td>{m.scheme}</td>
                                            <td>{m.milestone}</td>
                                            <td>{m.verifiedOn}</td>
                                            <td>
                                                {m.decision === 'Verified' ? (
                                                    <span className="badge" style={{ background: '#dcfce7', color: '#16a34a' }}>🟢 Verified</span>
                                                ) : m.decision === 'Forwarded to District Officer' ? (
                                                    <span className="badge" style={{ background: '#dbeafe', color: '#1d4ed8' }}>🔵 Forwarded</span>
                                                ) : (
                                                    <span className="badge" style={{ background: '#fee2e2', color: '#991b1b' }}>🔴 {m.decision || 'Rejected'}</span>
                                                )}
                                            </td>
                                            <td style={{ maxWidth: 220, fontSize: '0.84rem', color: '#475569' }}>{m.remarks}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>

            {reviewItem && <MilestoneModal item={reviewItem} onClose={() => {
                setReviewItem(null);
                setTab('COMPLETED');
            }} onUpdate={() => {
                loadData();
                setTab('COMPLETED');
            }} />}
        </div>
    );
};

export default FieldMilestoneVerification;
