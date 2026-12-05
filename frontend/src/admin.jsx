import React, { useState, useEffect } from 'react';
import { Database } from 'lucide-react'; // Ensure you have lucide-react installed

function AdminMasterLogs() {
  const [logs, setLogs] = useState([]);
  const [filter, setFilter] = useState('All');

  useEffect(() => {
    fetch('http://localhost:8080/api/results') 
      .then(res => res.json())
      .then(data => setLogs(data))
      .catch(err => console.error("Error fetching logs:", err));
  }, []);

  return (
    <div style={{ padding: '30px', backgroundColor: '#f0f4f8', minHeight: '100vh' }}>
      {/* HEADER SECTION */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#004a99', padding: '20px', borderRadius: '15px', color: 'white', marginBottom: '30px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '22px' }}>
            <Database style={{ display: 'inline', marginRight: '10px' }} /> Master Audit Trail
          </h1>
          <p style={{ margin: 0, fontSize: '13px', opacity: 0.8 }}>Viewing logs for all medical staff</p>
        </div>
        
        {/* Filter Dropdown */}
        <select 
          onChange={(e) => setFilter(e.target.value)}
          style={{ backgroundColor: 'rgba(255,255,255,0.2)', color: 'white', border: '1px solid white', padding: '10px', borderRadius: '8px', fontWeight: 'bold' }}
        >
          <option value="All">All Doctors</option>
          {[...new Set(logs.map(l => l.doctor_name))].map(name => (
            <option key={name} value={name} style={{color: 'black'}}>{name}</option>
          ))}
        </select>
      </div>

      {/* TABLE SECTION */}
      <div style={{ backgroundColor: 'white', padding: '25px', borderRadius: '15px', boxShadow: '0 4px 6px rgba(0,0,0,0.05)' }}>
        <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: '0 10px' }}>
          <thead>
            <tr style={{ color: '#64748b', fontSize: '14px', textAlign: 'left' }}>
              <th style={{ padding: '15px' }}>SERIAL ID</th>
              <th>DOCTOR</th>
              <th>SCAN</th>
              <th>AI PREDICTION</th>
              <th>CONFIDENCE</th>
              <th>TIMESTAMP</th>
              <th style={{ textAlign: 'center' }}>STATUS</th>
            </tr>
          </thead>
          <tbody>
            {logs.filter(l => filter === 'All' || l.doctor_name === filter).map(log => (
              <tr key={log.id} style={{ backgroundColor: '#f8fafc', borderRadius: '10px' }}>
                <td style={{ padding: '15px', fontWeight: 'bold', color: '#004a99' }}>#MRI-{String(log.id).padStart(5, '0')}</td>
                <td style={{ fontWeight: 'bold' }}>{log.doctor_name}</td>
                <td>
                  <img src={log.image_url} alt="Scan" style={{ width: '40px', height: '40px', borderRadius: '5px', objectFit: 'cover' }} />
                </td>
                <td>
                  <span style={{ padding: '5px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: 'bold', backgroundColor: log.prediction === 'Healthy' ? '#dcfce7' : '#fee2e2', color: log.prediction === 'Healthy' ? '#15803d' : '#991b1b' }}>
                    {log.prediction?.toUpperCase()}
                  </span>
                </td>
                <td style={{ fontWeight: '600' }}>{log.confidence}%</td>
                <td style={{ color: '#64748b', fontSize: '12px' }}>{new Date(log.created_at).toLocaleString()}</td>
                <td style={{ textAlign: 'center' }}>
                  {log.final_decision && log.final_decision !== 'Pending Review' ? 
                    <span style={{color: '#2ecc71', fontSize: '12px', fontWeight: 'bold'}}>VERIFIED</span> : 
                    <span style={{color: '#f39c12', fontSize: '12px', fontWeight: 'bold'}}>PENDING</span>
                  }
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default AdminMasterLogs; // Critical: Allows you to import this into App.js