import React from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

const AdminChart = ({ data }) => {
  // 1. STRICT FILTER: Remove any record where the doctor name is missing, "Unassigned", or "undefined"
  const validData = data.filter(item => 
    item.doctor_name && 
    item.doctor_name.trim() !== "" && 
    item.doctor_name.toLowerCase() !== "unassigned" &&
    item.doctor_name.toLowerCase() !== "undefined"
  );

  // 2. FORMAT: Group the remaining valid data by date
  const formattedData = Object.values(validData.reduce((acc, item) => {
    if (!acc[item.date]) acc[item.date] = { date: item.date };
    acc[item.date][item.doctor_name] = item.scan_count;
    return acc;
  }, {}));

  // 3. DOCTORS LIST: Only get names from the filtered set
  const doctors = [...new Set(validData.map(item => item.doctor_name))];
  
  const colors = ['#004a99', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6'];

  return (
    <div style={{ width: '100%', height: '400px' }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={formattedData}> {/* IMPORTANT: Use formattedData here */}
          <XAxis dataKey="date" />
          <YAxis />
          <Tooltip />
          <Legend />
          {doctors.map((doctor, index) => (
            <Line
              key={doctor}
              type="monotone"
              dataKey={doctor} // Uses the doctor's name as the key
              stroke={colors[index % colors.length]}
              strokeWidth={3}
              connectNulls
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};
export default AdminChart;