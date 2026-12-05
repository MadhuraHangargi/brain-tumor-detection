import React, { useState } from 'react';
import { UserPlus, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

function RegisterStaff() {
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    username: '',
    full_name: '',
    email: '',
    phone_number: '',
    password: '',
    role: 'doctor'
  });

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return; 
    
    setIsSubmitting(true); 
    try {
      const response = await fetch('http://localhost:8080/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      const data = await response.json();
      if (data.success) {
        alert('✅ Staff Registered Successfully!');
        navigate('/docs'); // Adjusted to match your route
      } else {
        alert('❌ Error: ' + data.message);
      }
    } catch (error) {
        console.error("Fetch error:", error);
        alert('❌ Server Error');
    } finally {
        setIsSubmitting(false); 
    } // Added missing closing brace for try/catch
  }; // Added missing closing brace for handleSubmit

  const inputStyle = {
    width: '100%',
    padding: '12px',
    marginBottom: '15px',
    borderRadius: '8px',
    border: '1px solid #ddd',
    fontSize: '14px'
  };

  return (
    <div style={{ padding: '30px', backgroundColor: '#f0f4f8', minHeight: '100vh' }}>
      <button onClick={() => navigate(-1)} style={{ display: 'flex', alignItems: 'center', gap: '5px', background: 'none', border: 'none', color: '#004a99', cursor: 'pointer', fontWeight: 'bold', marginBottom: '20px' }}>
        <ArrowLeft size={18} /> Back to Dashboard
      </button>

      <div style={{ maxWidth: '600px', margin: '0 auto', backgroundColor: 'white', padding: '40px', borderRadius: '15px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}>
        <div style={{ textAlign: 'center', marginBottom: '30px' }}>
          <UserPlus size={48} color="#004a99" />
          <h2 style={{ color: '#004a99', marginTop: '10px' }}>Register New Medical Staff</h2>
          <p style={{ color: '#666' }}>Fill in the details to create a new secure account.</p>
        </div>

        <form onSubmit={handleSubmit}>
          <label style={{ fontWeight: 'bold', display: 'block', marginBottom: '5px' }}>Full Name</label>
          <input type="text" name="full_name" placeholder="Dr. John Doe" style={inputStyle} onChange={handleChange} required />

          <label style={{ fontWeight: 'bold', display: 'block', marginBottom: '5px' }}>Email Address</label>
          <input type="email" name="email" placeholder="john@hospital.com" style={inputStyle} onChange={handleChange} required />

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
            <div>
              <label style={{ fontWeight: 'bold', display: 'block', marginBottom: '5px' }}>Username</label>
              <input type="text" name="username" placeholder="jdoe01" style={inputStyle} onChange={handleChange} required />
            </div>
            <div>
              <label style={{ fontWeight: 'bold', display: 'block', marginBottom: '5px' }}>Role</label>
              <select name="role" style={inputStyle} onChange={handleChange}>
                <option value="doctor">Doctor</option>
                <option value="junior doctor">Junior Doctor</option>
                <option value="admin">System Admin</option>
              </select>
            </div>
          </div>

          <label style={{ fontWeight: 'bold', display: 'block', marginBottom: '5px' }}>Password</label>
          <input type="password" name="password" placeholder="••••••••" style={inputStyle} onChange={handleChange} required />
          
          <button 
            type="submit" 
            disabled={isSubmitting} 
            style={{ 
              width: '100%', 
              padding: '15px', 
              backgroundColor: isSubmitting ? '#cccccc' : '#004a99', 
              color: 'white', 
              border: 'none', 
              borderRadius: '8px', 
              fontSize: '16px', 
              fontWeight: 'bold', 
              cursor: isSubmitting ? 'not-allowed' : 'pointer', 
              marginTop: '10px' 
            }}
          >
            {isSubmitting ? '⌛ Registering...' : '🚀 Create Staff Account'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default RegisterStaff;