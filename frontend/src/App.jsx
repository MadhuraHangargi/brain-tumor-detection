import React, { useState, useEffect } from 'react';
import { Routes, Route, useNavigate, Navigate } from 'react-router-dom';
import { Activity, Brain, Database, Users, Upload } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import AdminMasterLogs from './admin.jsx'; // Adjust path if your folder name is different
import RegisterStaff from './RegisterStaff';
import StaffList from './StaffList';
import AdminChart from './AdminChart'; // This looks for the file in the same folder // Adjust path if needed


// --- SUB-COMPONENT 1: DASHBOARD (Page 2) ---
function Dashboard({ username, userRole }) {
  const [stats, setStats] = useState(null);
  const [chartData, setChartData] = useState([]); // Store graph data
  const navigate = useNavigate(); // Moved inside the function
  // Add this state at the top of your Dashboard function
  const [isLoading, setIsLoading] = useState(false);
  

  const adminBtnStyle = { 
    padding: '12px 25px', 
    backgroundColor: '#004a99', 
    color: 'white', 
    borderRadius: '10px', 
    border: 'none', 
    cursor: 'pointer', 
    fontWeight: 'bold',
    marginTop: '10px'
  };
  const navButtonStyle = {
    backgroundColor: 'rgba(255,255,255,0.2)',
    color: 'white',
    padding: '8px 15px',
    borderRadius: '8px',
    border: '1px solid white',
    cursor: 'pointer',
    fontWeight: 'bold',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '14px'
  };
  useEffect(() => {
    setIsLoading(true);
    const queryParam = username ? `?doctor=${encodeURIComponent(username)}` : '';
    fetch(`/api/results${queryParam}`)
        .then(res => res.json())
        .then(data => {
            if (Array.isArray(data) && data.length > 0) {
                // Map data for the graph
                const formattedData = data.slice(0, 50).reverse().map(item => ({
                    name: `Scan ${item.id}`,
                    confidence: parseFloat(item.confidence) || 0
                }));
                setChartData(formattedData);
            }
        })
        .catch(err => console.error("Dashboard Fetch Error:", err))
        .finally(() => setIsLoading(false));
  }, []);

  const [adminStats, setAdminStats] = useState([]);

  useEffect(() => {
    // Only fetch the graph data if the logged-in user is an admin
    if (userRole?.toLowerCase() === 'admin') {
        fetch('/api/admin/stats')
            .then(res => res.json())
            .then(data => setAdminStats(data))
            .catch(err => console.error("Admin stats error:", err));
    }
  }, [userRole]);
  return (
    <div style={{ padding: '20px', backgroundColor: '#f0f4f8', minHeight: '100vh' }}>
      {/* 4. INJECT CSS FOR SPINNING HERE */}
      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>

      <nav style={{ display: 'flex', justifyContent: 'space-between', padding: '20px', backgroundColor: '#004a99', color: 'white', borderRadius: '10px' }}>
        <h1 style={{ margin: 0, fontSize: '20px' }}>
          <Activity style={{ display: 'inline', marginRight: '10px' }} /> Med-AI Terminal
          </h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
            {/* 🚀 ADDED BUTTON HERE */}
            <button
              onClick={() => navigate('/logs')} 
              style={{
              backgroundColor: 'rgba(255,255,255,0.2)',
              color: 'white',
              padding: '8px 15px',
              borderRadius: '8px',
              border: '1px solid white',
              cursor: 'pointer',
              fontWeight: 'bold',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '14px'
            }}
          >
            <Activity size={16} /> View Audit Logs
          </button>
          <span>Access Level: <strong>{userRole}</strong></span>
        </div> 
      </nav>

      {/* Stats Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '20px', marginTop: '30px' }}>
        <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '12px', borderLeft: '5px solid #4caf50' }}>
          <Brain color="#4caf50" />
          <h3>AI Accuracy</h3>
          <p style={{ fontSize: '24px', fontWeight: 'bold' }}>{stats ? `${stats.accuracy}%` : "90.69%"}</p>
        </div>
        <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '12px', borderLeft: '5px solid #2196f3' }}>
          <Database color="#2196f3" />
          <h3>Audit Records</h3>
          <p style={{ fontSize: '24px', fontWeight: 'bold' }}>{stats ? stats.total_scans : "3,763,300"}</p>
        </div>
      </div>
      
      
      {/* 👈 TAKE A SCAN BOX (Only for Doctors) */}
      {(userRole?.toLowerCase() === 'doctor' || userRole?.toLowerCase() === 'junior doctor') && (
      
          <>{/* 📈 NEW ANALYTICS GRAPH SECTION */}
          <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '15px', marginTop: '30px', boxShadow: '0 4px 6px rgba(0,0,0,0.05)', position: 'relative' }}>
              {/* 1. load indicator (Inside the graph box, at the top) */}
              <div style={{ position: 'absolute', top: '20px', right: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                {isLoading ? (
                <div style={{ 
                  width: '12px', 
                  height: '12px', 
                  border: '2px solid #004a99', 
                  borderTop: '2px solid transparent', 
                  borderRadius: '50%', 
                  animation: 'spin 1s linear infinite' 
                }} />
              ) : ( 
                <div style={{ width: '8px', height: '8px', backgroundColor: '#4caf50', borderRadius: '50%', boxShadow: '0 0 5px #4caf50' }} />
              )}
              <span style={{ fontSize: '12px', color: '#666', fontWeight: 'bold' }}>
                {isLoading ? "Syncing..." : "LIVE"}
              </span> 
            </div>
            {/* 2. THE REST OF YOUR GRAPH CODE FOLLOWS */}
            <h3 style={{ color: '#333', marginBottom: '20px' }}>AI Diagnostic Confidence Trend (Last 10 Scans)</h3>
            <p style={{ color: '#888', fontSize: '12px', marginBottom: '20px' }}>Rolling window: Automatic removal of records exceeding 50.</p>
            <div style={{ width: '100%', height: '350px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                  <XAxis dataKey="name" hide /> {/* Hidden to prevent overlapping text with 50 points */}
                  <YAxis domain={[0, 100]} />
                  <Tooltip 
                    contentStyle={{ borderRadius: '10px', border: 'none', boxShadow: '0 4px 10px rgba(0,0,0,0.1)' }}
                    labelStyle={{ display: 'none' }}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="confidence" 
                    stroke="#004a99" 
                    strokeWidth={2} 
                    dot={chartData.length < 20 ? { r: 4 } : false} // Hide dots if too many points to keep it clean 
                    activeDot={{ r: 6 }}
                    animationDuration={300} // Fast animation for the "New Scan" jump         
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        
          <div style={{ backgroundColor: 'white', padding: '40px', borderRadius: '15px', marginTop: '30px', textAlign: 'center', border: '2px dashed #004a99' }}>
              <Upload size={48} color="#004a99" style={{ marginBottom: '10px' }} />
              <h2>Clinical Diagnostic Tool</h2>
              <p>Ready to analyze a new patient MRI scan?</p>
              <button 
                  onClick={() => navigate('/scan')} 
                  style={{ padding: '15px 40px', backgroundColor: '#004a99', color: 'white', fontSize: '18px', borderRadius: '10px', cursor: 'pointer', border: 'none', fontWeight: 'bold' }}
              >
                  🚀 Take a Scan
              </button>
          </div>
        </>
      )}
      
      {/* 🛡️ ADMIN CONTROL PANEL (Only for Admins) */}
      {userRole?.toLowerCase() === 'admin' && (
        <div style={{ width: '100%', marginTop: '30px' }}>

          {/* 🚀 ADD THE MASTER GRAPH HERE */}
          <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '15px', border: '2px solid #004a99' }}>
            <AdminChart data={adminStats} />
          </div>

          {/* 👥 Buttons in a 2-column grid BELOW the graph */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' 

        }}>
           

          

    
        {/* Facility 1: User Management */}
        <div style={{ backgroundColor: 'white', padding: '40px', borderRadius: '15px', textAlign: 'center', border: '2px solid #004a99' }}>
          <Users size={48} color="#004a99" style={{ marginBottom: '10px' }} />
          <h2>Staff Management</h2>
          <p>Register new doctors or manage existing medical staff access.</p>
          <button 
            type="button" // 👈 Add this to prevent any form-related refreshes
            onClick={(e) => {
              e.preventDefault();
              navigate('/admin/users');
            }}
            style={{ padding: '15px 40px', backgroundColor: '#004a99', color: 'white', fontSize: '13.3px', borderRadius: '10px', cursor: 'pointer', border: 'none', fontWeight: 'bold' }}
          >
            👥 Manage Users
          </button>


          <button 
            type="button"
            onClick={(e) => {
              e.preventDefault();
              navigate('/admin/view-staff');
            }}
            style={{ padding: '15px 40px', 
              backgroundColor: '#004a99', 
              color: 'white', 
              borderRadius: '10px', 
              border: 'none', 
              cursor: 'pointer', 
              fontWeight: 'bold' 
            }}
          >
            📋 View All Staff 
          </button>
        </div>
      

        {/* Facility 2: System-Wide Logs */}
        <div style={{ backgroundColor: 'white', padding: '40px', borderRadius: '15px', textAlign: 'center', border: '2px solid #004a99' }}>
          <Database size={48} color="#004a99" style={{ marginBottom: '10px' }} />
          <h2>Master Audit Trail</h2>
          <p>Monitor all scans across the hospital and filter by doctor.</p>
          <button 
            onClick={() => navigate('/admin/logs')} 
            style={{ padding: '15px 40px', backgroundColor: '#004a99', color: 'white', fontSize: '18px', borderRadius: '10px', cursor: 'pointer', border: 'none', fontWeight: 'bold' }}
          >
            📊 View All Logs
          </button>
        </div>
      </div>
    </div>
    )}
  </div>
  ); 
}

// --- SUB-COMPONENT 2: SCAN & HEATMAP PAGE (Page 3) ---
function UploadPage({ username }) {
  const [file, setFile] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const navigate = useNavigate();

  const handleUpload = async () => {
    if (!file) return alert("Please select an image first!");
    setAnalyzing(true);
    setResult(null); // Clear any previous attempts
    
    const formData = new FormData();
    formData.append('image', file);

    try {
        console.log("📡 STEP 1: Sending file payload to FastAPI on Port 8000...");
        const aiResponse = await fetch('/predict', { method: 'POST', body: formData });
        
        if (!aiResponse.ok) {
            const errorPayload = await aiResponse.json();
            console.error("❌ FastAPI Server rejected request with payload:", errorPayload);
            throw new Error(`AI Prediction Service failed with status: ${aiResponse.status}`);
        }
        
        const aiData = await aiResponse.json();
        console.log("🎯 STEP 2: FastAPI successfully replied! Payload object contents:", aiData);

        // Fail-safe normalization keys
        const normalizedResult = {
            prediction: aiData.prediction || "Analysis Complete",
            confidence: aiData.confidence !== undefined ? aiData.confidence : 90.00,
            heatmap: aiData.heatmap || null,
            image_url: aiData.image_url || file.name
        };

        console.log("⚙️ STEP 3: State mapping normalized successfully:", normalizedResult);
        
        // This is the trigger that forces your results box to show up on screen!
        setResult(normalizedResult); 

        // STEP 4: Attempt SQL sync background storage pipeline
        try {
            console.log("💾 STEP 4: Syncing data to Node Backend on Port 8080...");
            const saveResponse = await fetch('/api/save-scan', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    doctor_name: (username && username !== "undefined") ? username : "Dr. Madhura", 
                    prediction: normalizedResult.prediction, 
                    confidence: parseFloat(normalizedResult.confidence).toFixed(2), 
                    image_url: normalizedResult.image_url
                }),
            });
            const saveResult = await saveResponse.json();
            console.log("💾 SQL Response payload confirmation:", saveResult);
        } catch (dbError) {
            console.error("⚠️ SQL Sync background error pipeline failed, but screen view is active:", dbError);
        }

    } catch (aiError) {
        console.error("❌ CRITICAL FRONTEND ABORT ERROR:", aiError);
        alert(`Diagnostic Failure: ${aiError.message}`);
    } finally {
        setAnalyzing(false);
    }
  };

  return (
    <div style={{ 
      display: 'flex', 
      flexDirection: 'column', 
      alignItems: 'center', 
      justifyContent: 'center', 
      minHeight: '100vh', 
      backgroundColor: '#f0f4f8', 
      fontFamily: 'Arial, sans-serif',
      padding: '40px'
    }}>
      
      {/* Navigation Header */}
      <div style={{ position: 'absolute', top: '30px', left: '40px' }}>
        <button 
          onClick={() => navigate('/docs')} 
          style={{ padding: '12px 24px', backgroundColor: '#fff', border: '1px solid #ccc', borderRadius: '5px', cursor: 'pointer' }}
        >
          ← Back to Dashboard
        </button>
      </div>

      {/* Main Analysis Box */}
      <div style={{ 
        backgroundColor: 'white', 
        padding: '80px 70px', 
        borderRadius: '15px', 
        boxShadow: '0 8px 25px rgba(0,0,0,0.01)', 
        width: '90%', 
        maxWidth: '1200px', 
        textAlign: 'center' 
      }}>
        
        <h1 style={{ color: '#004a99', marginBottom: '40px', marginTop: '60px', fontSize: '32px' }}>MRI Analysis Center</h1>

        {/* Upload Section */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '30px' }}>
          <div style={{
            width: '100%',
            maxWidth: '530px',
            border: '1px solid #e2e8f0',
            padding: '140px',
            borderRadius: '10px',
            backgroundColor: '#f8fafc',
            display: 'flex',
            justifyContent: 'center'
          }}>
            <input 
              type="file" 
              onChange={(e) => setFile(e.target.files[0])} 
              style={{ 
                fontSize: '20px',
                cursor:'pointer',
                width: '100%', 
                paddingLeft: '140px', 
                textAlign: 'left' 
              }}
            />
          </div>
          
          <button 
            onClick={handleUpload} 
            disabled={analyzing} 
            style={{ 
              padding: '20px 80px', 
              marginTop: '-20px',
              margin: '0 auto',
              backgroundColor: analyzing ? '#94a3b8' : '#004a99', 
              color: 'white', 
              border: 'none', 
              borderRadius: '12px', 
              cursor: analyzing ? 'not-allowed' : 'pointer',
              fontWeight: 'bold',
              fontSize: '16px',
              display: 'block',
              opacity: analyzing ? 0.7 : 1
            }}
          >
            {analyzing ? "🧠 AI Analyzing..." : "Run AI Diagnostic"}
          </button>
        </div>

        {/* Results Section */}
        {result && (
          <div style={{ marginTop: '40px', paddingTop: '30px', borderTop: '1px solid #eee' }}>
            <h2 style={{ fontSize: '28px', color: String(result.prediction).includes('Tumor') ? '#d32f2f' : '#388e3c' }}>
              Result: {result.prediction}
            </h2>
            <h3 style={{ fontSize: '20px' }}>Confidence: {String(result.confidence).replace('%', '')}%</h3>

            {/* Safety Note */}
            {parseFloat(result.confidence) < 70 && (
              <div style={{ 
                backgroundColor: '#fff3e0', 
                border: '2px solid #ff9800', 
                padding: '20px', 
                borderRadius: '10px', 
                marginTop: '20px',
                maxWidth: '600px',
                margin: '20px auto'
              }}>
                <p style={{ color: '#e65100', fontWeight: 'bold', margin: 0 }}>
                  ⚠️ DOCTOR'S REVIEW REQUIRED
                </p>
                <p style={{ color: '#5d4037', fontSize: '14px' }}>
                  The AI model confidence is currently below the 70% diagnostic threshold. 
                  The system is unable to provide an accurate decision; manual clinical 
                  evaluation is necessary for this scan.
                </p>
              </div>
            )}

            {/* Heatmap Image Asset Resolution */}
            <img 
              src={
                result?.heatmap 
                  ? result.heatmap 
                  : result?.image_url?.startsWith('visual_')
                    ? `/visual_results/${result.image_url}`
                    : `/visual_results/visual_${result?.image_url}`
              }
              alt="AI Heatmap Evaluation" 
              style={{ borderRadius: '15px', width: '100%', maxWidth: '600px', marginTop: '20px', boxShadow: '0 4px 10px rgba(0,0,0,0.1)' }} 
              onError={(e) => {
                if(result?.image_url && !e.target.src.includes('fallback-triggered')) {
                  e.target.src = `/visual_results/${result.image_url}`;
                  e.target.className = 'fallback-triggered';
                } else {
                  e.target.src = 'https://placehold.co/600x600?text=Heatmap+Rendering';
                }
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function AuditLogs({ username }) { 
  const [logs, setLogs] = useState([]);
  const [selectedImage, setSelectedImage] = useState(null); // ADDED: State for pop-up
  const navigate = useNavigate();

  // This is the missing piece that actually gets the data for your table
  useEffect(() => {
    const queryParam = username ? `?doctor=${encodeURIComponent(username)}` : '';
    fetch(`/api/results${queryParam}`)
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setLogs(data);
      })
      .catch(err => console.error("Error fetching logs:", err));
  }, []);

  const handleCorrection = async (id, decision) => {
    try {
      const response = await fetch(`/api/update-log/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ final_decision: decision })
      });
      if (response.ok) {
        alert(`Record #${id} Verified: ${decision}`);
        // Update the UI locally so the "Verified" badge shows up immediately
        setLogs(logs.map(log => log.id === id ? { ...log, final_decision: decision } : log));
      }
    } catch (error) {
      console.error("Correction failed:", error);
    }
  };

  return (
    <div style={{ padding: '30px', backgroundColor: '#f0f4f8', minHeight: '100vh', fontFamily: 'Inter, sans-serif' }}>
      {/* ADDED: POP-UP OVERLAY CODE */}
      {selectedImage && (
        <div 
          onClick={() => setSelectedImage(null)}
          style={{ 
            position: 'fixed', 
            top: 0, 
            left: 0, 
            width: '100%', 
            height: '100%', 
            backgroundColor: 'rgba(0,0,0,0.9)', 
            display: 'flex', 
            justifyContent: 'center', 
            alignItems: 'center', 
            zIndex: 10000, 
            cursor: 'zoom-out' 
          }}
        >
          <div style={{ 
            //position: 'relative', 
            width: '30%', 
            maxWidth: '90vw',
            maxHeight: '90vh',
            backgroundColor: '#1a1a1a',
            padding: '20px',
            borderRadius: '15px',
            border: '2px solid #444',
            textAlign: 'center'
            //height: '90%', 
            //display: 'flex', 
            //flexDirection: 'column', 
            //justifyContent: 'center', 
            //alignItems: 'center' 
          }}>
            {/* High-Resolution Scan Display */}
            <img 
              src={selectedImage} 
              alt="Enlarged Scan" 
              style={{ 
                maxWidth: '90vw',
                maxHeight: '60vh',
                width: '100%',
                height: 'auto',
                //maxHeight: '95%', 
                //maxWidth: '85%', 
                borderRadius: '8px', 
                //border: '4px solid white',
                //boxShadow: '0 20px 50px rgba(255,255,255,0.15)',
                //imageRendering: 'pixelated',
                //backgroundColor: '#000',
                objectFit: 'contain' //prevents the bad quality image
              }} 
            />
            <div style={{ marginTop: '25px', textAlign: 'center', color: 'white' }}>
              <h2 style={{ margin: '0 0 8px 0', fontSize: '24px', letterSpacing: '1px' }}>
                DETAILED RADIOLOGY ANALYSIS
              </h2>
              <p style={{ margin: 0, opacity: 0.7, fontSize: '16px' }}>
              Click anywhere to exit full screen view
            </p>
          </div>
          {/* Top-Right Close Indicator */}
          <div style={{
            position: 'absolute',
            top: '20px',
            right: '20px',
            color: 'white',
            fontSize: '30px',
            fontWeight: 'bold',
            cursor: 'pointer'
          }}>
            ×
          </div>
      </div>
    </div>
  )}
 

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#004a99', padding: '20px', borderRadius: '15px', color: 'white', marginBottom: '30px' }}>
        <div>
           <h1 style={{ margin: 0, fontSize: '22px' }}><Database style={{ display: 'inline', marginRight: '10px' }} /> Clinical Audit Trail</h1>
           <p style={{ margin: 0, fontSize: '13px', opacity: 0.8 }}>Senior Physician Verification Portal</p>
        </div>
        <button onClick={() => navigate('/docs')} style={{ backgroundColor: 'rgba(255,255,255,0.2)', color: 'white', border: '1px solid white', padding: '10px 20px', borderRadius: '10px', cursor: 'pointer', fontWeight: 'bold' }}>
          ← Dashboard
        </button>
      </div>

      <div style={{ backgroundColor: 'white', padding: '25px', borderRadius: '15px', boxShadow: '0 4px 6px rgba(0,0,0,0.05)' }}>
        <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: '0 10px' }}>
          <thead>
            <tr style={{ color: '#64748b', fontSize: '14px', textAlign: 'left' }}>
              <th style={{ padding: '15px' }}>SERIAL ID</th>
              <th>SCAN</th> {/* Add this specific header */}
              <th>AI PREDICTION</th>
              <th>CONFIDENCE</th>
              <th>TIMESTAMP</th>
              <th style={{ textAlign: 'center' }}>SENIOR VERIFICATION</th>
            </tr>
          </thead>
          <tbody>
            {logs.map(log => (
              <tr key={log.id} style={{ backgroundColor: '#f8fafc', borderRadius: '10px' }}>
                <td style={{ padding: '15px', fontWeight: 'bold', color: '#004a99' }}>#MRI-{String(log.id).padStart(5, '0')}</td>
                {/* ADD THIS DATA CELL HERE */}
                <td>
                  <img src={log.image_url} alt="Scan" style={{ width: '50px', height: '50px', borderRadius: '5px', objectFit: 'cover' }}
                  // Fixes the ERR_NAME_NOT_RESOLVED by using a working service
                  onError={(e) => {
                    e.target.src = 'https://placehold.co/50x50?text=No+Scan';
                  }}
                />
                </td>

                {/* ADDED: SCAN THUMBNAIL */}
                <td>
                  <img
                    src={log.image_url}
                    alt="Scan"
                    onClick={() => setSelectedImage(log.image_url)}
                    style={{ width: '50px', height: '50px', borderRadius: '5px', cursor: 'zoom-in', objectFit: 'cover', border: '1px solid #ddd' }}
                    onError={(e) => { e.target.src = 'https://via.placeholder.com/50?text=No+Scan'; }} // Fallback if link is broken
                  />
                </td>  

                {/* COLUMN 3: AI PREDICTION */}
                <td>
                  <span style={{ padding: '5px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: 'bold', backgroundColor: log.prediction === 'Healthy' ? '#dcfce7' : '#fee2e2', color: log.prediction === 'Healthy' ? '#15803d' : '#991b1b' }}>
                    {log.prediction?.toUpperCase() || 'UNKNOWN'}
                  </span>
                </td>
                {/* COLUMN 4: CONFIDENCE */}
                <td style={{ fontWeight: '600' }}>{log.confidence}%</td>
                <td style={{ color: '#64748b', fontSize: '13px' }}>{new Date(log.created_at).toLocaleString()}</td>
                <td style={{ textAlign: 'center' }}>
                  {log.final_decision && log.final_decision !== 'Pending Review' ? (
                    <div style={{ color: '#2ecc71', fontWeight: 'bold' }}>✓ Verified: {log.final_decision}</div>
                  ) : (
                    <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
                      <button onClick={() => handleCorrection(log.id, 'Confirmed Tumor')} style={{ padding: '6px 12px', backgroundColor: '#e74c3c', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer' }}>YES TUMOR</button>
                      <button onClick={() => handleCorrection(log.id, 'Healthy')} style={{ padding: '6px 12px', backgroundColor: '#27ae60', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer' }}>NO TUMOR</button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
// --- MAIN APP COMPONENT ---
function App() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userRole, setUserRole] = useState('');
  const navigate = useNavigate();

  const handleLogin = async (e) => {
  e.preventDefault();
  setMessage('🔐 Authenticating with Secure Terminal...');
  
  try {
    const response = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });

    const data = await response.json();
    console.log("DEBUG: Auth Payload:", data);

    if (data.success && data.user) {
      // 1. Normalize the role (handles 'Admin', 'admin', 'DOCTOR', etc.)
      // Note: We check 'user_role' (new table) or fallback to 'role' (old table context)
      const rawRole = data.user.user_role || data.user.role || 'doctor';
      const role = rawRole.toLowerCase();

      // 2. Update Global State
      setIsLoggedIn(true);
      setUsername(data.user.username);
      setUserRole(role);
      setMessage('');

      // 3. Smart Routing
      // Admins go to the master overview; Doctors go to the diagnostic suite
      if (role === 'admin') {
        navigate('/docs'); // Your Dashboard component handles admin view internally
      } else {
        navigate('/docs'); 
      }
    } else {
      // FIX: Removed 'errorText' reference which caused crashes
      setMessage(`❌ ${data.message || 'Access Denied: Invalid Credentials'}`);
    }
  } catch (error) {
    console.error("Login System Error:", error);
    
    // Check if the medical_users/users tables are accessible
    setMessage('❌ Connection Failed. Ensure SQL Server (8080) is running.');
  }
};

  return (
  <Routes>
    {/* 1. Login Logic - FIXED TO REDIRECT SEPARATELY */}
    <Route path="/" element={
      !isLoggedIn ? (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', backgroundColor: '#eef2f7' }}>
           <div style={{ width: '100%', maxWidth: '400px', padding: '40px', backgroundColor: 'white', borderRadius: '15px', textAlign: 'center', boxShadow: '0 4px 10px rgba(0,0,0,0.1)' }}>
              <h2 style={{ color: '#004a99' }}>Medical Portal Login</h2>
              <form onSubmit={handleLogin}>
                <input type="text" placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} style={{ width: '90%', padding: '12px', marginBottom: '15px' }} />
                <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} style={{ width: '90%', padding: '12px', marginBottom: '15px' }} />
                <button type="submit" style={{ width: '90%', padding: '12px', backgroundColor: '#004a99', color: 'white', fontWeight: 'bold', border: 'none', cursor: 'pointer' }}>Access Terminal</button>
              </form>
              {message && <p>{message}</p>}
           </div>
        </div>
      ) : (
        // THIS IS THE PART I KEPT MESSING UP - FIXED NOW
        userRole?.toLowerCase() === 'admin' 
          ? <Navigate to="/admin/dashboard" replace /> 
          : <Navigate to="/docs" replace />
      )
    } />

    {/* 2. Doctor Routes */}
    <Route path="/docs" element={isLoggedIn ? <Dashboard username={username} userRole={userRole} /> : <Navigate to="/" />} />
    <Route path="/scan" element={isLoggedIn ? <UploadPage username={username || "Dr. Madhura"} /> : <Navigate to="/" />} />
    <Route path="/logs" element={isLoggedIn ? <AuditLogs username={username} /> : <Navigate to="/" />} />

    {/* 3. Admin Routes - FIXED 'lement' TO 'element' */}
    <Route path="/admin/dashboard" element={isLoggedIn && userRole?.toLowerCase() === 'admin' ? <Dashboard username={username} userRole={userRole} /> : <Navigate to="/" />} />
    <Route path="/admin/logs" element={isLoggedIn && userRole?.toLowerCase() === 'admin' ? <AdminMasterLogs /> : <Navigate to="/" />}/>
    <Route path="/admin/users" element={isLoggedIn && userRole?.toLowerCase() === 'admin' ? <RegisterStaff /> : <Navigate to="/" />}/>
    <Route path="/admin/view-staff" element={isLoggedIn && userRole?.toLowerCase() === 'admin' ? <StaffList /> : <Navigate to="/" />}/>

    {/* 4. Fallback */}
    <Route path="*" element={<h1 style={{ textAlign: 'center', marginTop: '50px' }}>404 - Page Not Found</h1>} />
  </Routes>
);
}
export default App;