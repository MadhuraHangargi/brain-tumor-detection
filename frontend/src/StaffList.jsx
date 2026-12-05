import React, { useState, useEffect } from 'react';
import { Users, ArrowLeft, Database, RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

function StaffList() {
    const navigate = useNavigate();
    const [staff, setStaff] = useState([]); // Initialize as array to prevent crashes
    const [loading, setLoading] = useState(false);

    const fetchStaff = async () => {
        setLoading(true);
        try {
            // Ensure this is a GET request to the correct users endpoint
            const response = await fetch('http://localhost:8080/api/users');
            const data = await response.json();
            setStaff(Array.isArray(data) ? data : []);
        } catch (error) {
            console.error("Staff Fetch Error:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchStaff(); }, []);

    return (
        <div style={{ padding: '30px', backgroundColor: '#f0f4f8', minHeight: '100vh', fontFamily: 'Inter, sans-serif' }}>
            
            {/* Header Matching Audit Logs Style */}
            <div style={{ 
                display: 'flex', justifyContent: 'space-between', alignItems: 'center', 
                backgroundColor: '#004a99', padding: '25px', borderRadius: '15px', 
                color: 'white', marginBottom: '30px', boxShadow: '0 4px 20px rgba(0,74,153,0.3)' 
            }}>
                <div>
                    <h1 style={{ margin: 0, fontSize: '24px' }}>
                        <Users style={{ display: 'inline', marginRight: '12px' }} /> 
                        Medical Staff Directory
                    </h1>
                    <p style={{ margin: '5px 0 0 0', fontSize: '14px', opacity: 0.9 }}>
                        Manage registered healthcare professionals
                    </p>
                </div>
                <div style={{ display: 'flex', gap: '10px' }}>
                    <button onClick={fetchStaff} style={{ backgroundColor: 'rgba(255,255,255,0.2)', color: 'white', border: '1px solid white', padding: '10px 15px', borderRadius: '10px', cursor: 'pointer' }}>
                        <RefreshCw size={18} className={loading ? 'spin' : ''} />
                    </button>
                    <button onClick={() => navigate('/docs')} style={{ backgroundColor: 'white', color: '#004a99', border: 'none', padding: '10px 20px', borderRadius: '10px', cursor: 'pointer', fontWeight: 'bold' }}>
                        ← Dashboard
                    </button>
                </div>
            </div>

            {/* Data Grid Matching Audit Logs */}
            <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '15px', boxShadow: '0 4px 15px rgba(0,0,0,0.05)' }}>
                <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: '0 12px' }}>
                    <thead>
                        <tr style={{ color: '#64748b', fontSize: '13px', textAlign: 'left', textTransform: 'uppercase', letterSpacing: '1px' }}>
                            <th style={{ padding: '0 15px' }}>Staff Name</th>
                            <th>Role</th>
                            <th>Username</th>
                            <th>Email Address</th>
                            <th style={{ textAlign: 'center' }}>Registration Date</th>
                        </tr>
                    </thead>
                    <tbody>
                        {staff.length > 0 ? staff.map(user => (
                            <tr key={user.id} style={{ backgroundColor: '#f8fafc', borderRadius: '12px' }}>
                                <td style={{ padding: '20px 15px', borderRadius: '12px 0 0 12px', fontWeight: 'bold', color: '#1e293b' }}>
                                    {user.full_name}
                                </td>
                                <td>
                                    <span style={{ 
                                        padding: '6px 14px', borderRadius: '8px', fontSize: '11px', fontWeight: 'bold', 
                                        backgroundColor: user.user_role === 'admin' ? '#fee2e2' : '#e0f2fe', 
                                        color: user.user_role === 'admin' ? '#991b1b' : '#0369a1' 
                                    }}>
                                        {user.user_role?.toUpperCase()}
                                    </span>
                                </td>
                                <td style={{ color: '#64748b' }}>{user.username}</td>
                                <td style={{ color: '#64748b' }}>{user.email}</td>
                                <td style={{ borderRadius: '0 12px 12px 0', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
                                    {new Date(user.created_at).toLocaleDateString()}
                                </td>
                            </tr>
                        )) : (
                            <tr>
                                <td colSpan="5" style={{ textAlign: 'center', padding: '50px', color: '#94a3b8' }}>
                                    {loading ? "Fetching directory..." : "No registered staff members found."}
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

export default StaffList;