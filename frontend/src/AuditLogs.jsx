import React, { useState, useEffect } from 'react';
import { Database } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

function AuditLogs({ username }) {
  const [logs, setLogs] = useState([]);
  const navigate = useNavigate();  
  const fetchLogs = async () => {
    try {
      const response = await fetch(`http://localhost:8080/api/results?doctor=${username}`);
      const data = await response.json();
      setLogs(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Error fetching private logs:", error);
    }
  };

  useEffect(() => {  
    if (username) {
      fetchLogs();
      const interval = setInterval(fetchLogs, 3000);
      return () => clearInterval(interval);
    }
  }, [username]);

  const handleCorrection = async (id, decision) => {
    try {
      const response = await fetch(`http://localhost:8080/api/update-log/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ final_decision: decision })
      });
      if (response.ok) alert(`Update successful for Record #${id}`);
    } catch (error) {
      console.error("Verification failed:", error);
    }
  };

  return (
    <div style={{ padding: '30px', backgroundColor: '#f0f4f8', minHeight: '100vh', fontFamily: 'Inter, sans-serif' }}>
      
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center', 
        backgroundColor: '#004a99', 
        padding: '25px', 
        borderRadius: '15px', 
        color: 'white', 
        marginBottom: '30px', 
        boxShadow: '0 4px 20px rgba(0,74,153,0.3)' 
      }}>
        <div>
           <h1 style={{ margin: 0, fontSize: '24px' }}>
             <Database style={{ display: 'inline', marginRight: '12px' }} /> 
             Personal Clinical Audit
           </h1>
           <p style={{ margin: '5px 0 0 0', fontSize: '14px', opacity: 0.9 }}>
             Private logs for: <strong>{username}</strong>
           </p>
        </div>
        <button 
          onClick={() => navigate('/docs')} 
          style={{ 
            backgroundColor: 'rgba(255,255,255,0.2)', 
            color: 'white', 
            border: '1px solid white', 
            padding: '10px 20px', 
            borderRadius: '10px', 
            cursor: 'pointer', 
            fontWeight: 'bold',
            transition: '0.3s'
          }}
        >
          ← Back to Terminal
        </button>
      </div>

      <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '15px', boxShadow: '0 4px 15px rgba(0,0,0,0.05)' }}>
        <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: '0 12px' }}>
          <thead>
            <tr style={{ color: '#64748b', fontSize: '13px', textAlign: 'left', textTransform: 'uppercase', letterSpacing: '1px' }}>
              <th style={{ padding: '0 15px' }}>Serial ID</th>
              <th>Scan View</th> {/* Added for alignment */}
              <th>AI Diagnosis</th>
              <th>Confidence</th>
              <th>Date & Time</th>
              <th style={{ textAlign: 'center' }}>Human Verification</th>
            </tr>
          </thead>
          <tbody>
            {logs.length > 0 ? logs.map(log => (
              <tr key={log.id} style={{ backgroundColor: '#f8fafc', borderRadius: '12px' }}>
                <td style={{ padding: '20px 15px', borderRadius: '12px 0 0 12px', fontWeight: 'bold', color: '#004a99' }}>
                  #MRI-{String(log.id).padStart(5, '0')}
                </td>
                {/* 4th Fix: Image error handling */}
                <td>
                  <img
                    src={log.image_url}
                    alt="MRI"
                    style={{ width: '50px', height: '50px', borderRadius: '8px', objectFit: 'cover' }}
                    onError={(e) => { e.target.src = 'https://placehold.co/50x50?text=No+Scan'; }}
                  />
                </td>
                <td>
                  <span style={{ 
                    padding: '6px 14px', 
                    borderRadius: '8px', 
                    fontSize: '12px', 
                    fontWeight: 'bold', 
                    backgroundColor: log.prediction?.includes('Healthy') ? '#dcfce7' : '#fee2e2', 
                    color: log.prediction?.includes('Healthy') ? '#15803d' : '#991b1b' 
                  }}>
                    {log.prediction?.toUpperCase()}
                  </span>
                </td>
                <td style={{ fontWeight: '700', color: '#1e293b' }}>{log.confidence}%</td>
                <td style={{ color: '#64748b', fontSize: '13px' }}>{new Date(log.created_at).toLocaleString()}</td>
                <td style={{ borderRadius: '0 12px 12px 0', textAlign: 'center' }}>
                  {log.final_decision && log.final_decision !== 'Pending Review' ? (
                    <div style={{ color: '#059669', fontWeight: 'bold', fontSize: '13px' }}>
                      ✅ {log.final_decision}
                    </div>
                  ) : (
                    <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
                      <button 
                        onClick={() => handleCorrection(log.id, 'Confirmed Tumor')}
                        style={{ padding: '6px 12px', backgroundColor: '#ef4444', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '11px', fontWeight: 'bold' }}
                      >
                        YES TUMOR
                      </button>
                      <button 
                        onClick={() => handleCorrection(log.id, 'Healthy')}
                        style={{ padding: '6px 12px', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '11px', fontWeight: 'bold' }}
                      >
                        NO TUMOR
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            )) : (
              <tr>
                <td colSpan="6" style={{ textAlign: 'center', padding: '50px', color: '#94a3b8' }}>
                  No diagnostic records found for your account.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// THE MISSING EXPORT THAT YOU NEEDED:
export default AuditLogs;