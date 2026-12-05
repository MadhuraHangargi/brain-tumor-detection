// const express = require('express');
// const cors = require('cors');
// const db = require('./db'); 
// require('dotenv').config();

// const app = express();

// app.use(cors()); // Temporarily allow EVERYTHING to see if it hits the terminal
// app.use(express.json());
// // Paste this line directly below app.use(express.json());
// // FIX: Map your server static assets path straight to your Python folder
// // Add this in server.js directly under your other app.use() declarations
// // This makes Node read straight from your Python script's output folder!
// const path = require('path');
// // FIX: Using '../' ensures Node exits its own directory to look into your Python workspace folder
// app.use('/visual_results', express.static(path.join(__dirname, '../Audit_Report_t2')));
// // 1. GET RESULTS
// app.get('/api/results', async (req, res) => {
//     const { doctor } = req.query;
    
//     // DEBUG LOG: Look at your terminal for this!
//     console.log("🔍 FILTER ATTEMPT - Received Doctor Name:", doctor);

//     try {
//         let sql = "SELECT * FROM brain_audit_results";
//         let params = [];

//         // If doctor is 'undefined' or empty, this block gets skipped!
//         if (doctor && doctor !== 'undefined' && doctor !== '') {
//             sql += " WHERE doctor_name = ?";
//             params.push(doctor);
//             console.log("✅ SQL Filter applied for:", doctor);
//         } else {
//             console.log("⚠️ NO FILTER APPLIED - Showing all records!");
//         }

//         sql += " ORDER BY created_at DESC";
//         const [rows] = await db.query(sql, params);
//         res.json(rows);
//     } catch (err) {
//         console.error("❌ SQL ERROR:", err.message);
//         res.status(500).json({ error: err.message });
//     }
// });
// // 2. FIXED REGISTER ROUTE
// app.post('/api/register', async (req, res) => {
//     try {
//         const { username, full_name, email, password, role } = req.body;
//         // FIX: Changed 'role' to 'user_role' to match your DB image
//         const sql = "INSERT INTO medical_users (username, full_name, email, password_hash, user_role) VALUES (?, ?, ?, ?, ?)";

//         await db.query(sql, [username, full_name, email, password, role]);
//         return res.status(200).json({ success: true, message: "Staff registered!" });
//     } catch (err) {
//         if (err.code === 'ER_DUP_ENTRY') {
//             return res.status(400).json({ success: false, message: "User already exists" });
//         }
//         res.status(500).json({ success: false, message: "Database Error" });
//     }
// });

// // 3. GET USERS
// app.get('/api/users', async (req, res) => {
//     try {
//         const query = "SELECT id, full_name, username, email, user_role, created_at FROM medical_users";
//         const [results] = await db.query(query); // Changed to use await for consistency
//         res.json(results);
//     } catch (err) {
//         res.status(500).json(err);
//     }
// });

// // 4. SAVE SCAN
// app.post('/api/save-scan', async (req, res) => {
//     // 1. Destructure the data sent from your frontend
//     const { doctor_name, prediction, confidence, image_url } = req.body;

//     console.log("💾 SAVING SCAN FOR:", doctor_name);

//     try {
//         // 2. The SQL must have 4 '?' to match the 4 columns
//         const sql = `
//             INSERT INTO brain_audit_results 
//             (doctor_name, prediction, confidence, image_url) 
//             VALUES (?, ?, ?, ?)
//         `;
        
//         const [result] = await db.query(sql, [doctor_name, prediction, confidence, image_url]);
        
//         console.log("✅ Scan saved with ID:", result.insertId);
//         res.json({ success: true, id: result.insertId });
//     } catch (err) {
//         console.error("❌ DB SAVE ERROR:", err.message);
//         res.status(500).json({ error: err.message });
//     }
// });

// // 5. LOGIN ROUTE (Already Correct)
// // REPLACE your current login route with this exact block
// // 3. 🔑 LOGIN ROUTE - UPDATED TO ASYNC/AWAIT
// app.post('/api/login', async (req, res) => {
//     console.log("📥 LOGIN ATTEMPT:", req.body.username);
//     const { username, password } = req.body;

//     try {
//         // 1. Check the NEW table ('users') first
//         // It uses 'password' and 'role'
//         let sql = "SELECT id, username, full_name, role FROM users WHERE username = ? AND password = ?";
//         let [results] = await db.query(sql, [username, password]);

//         if (results.length > 0) {
//             console.log("✅ Found in 'users' table");
//             return res.json({ 
//                 success: true, 
//                 user: {
//                     ...results[0],
//                     user_role: results[0].role // Convert 'role' to 'user_role' for the frontend
//                 } 
//             });
//         }

//         // 2. If not found, check the OLD table ('medical_users')
//         // It uses 'password_hash' and 'user_role'
//         console.log("...Checking 'medical_users' table");
//         sql = "SELECT id, username, full_name, user_role FROM medical_users WHERE username = ? AND password_hash = ?";
//         [results] = await db.query(sql, [username, password]);

//         if (results.length > 0) {
//             console.log("✅ Found in 'medical_users' table");
//             return res.json({ success: true, user: results[0] });
//         }

//         // 3. If still nothing
//         res.status(401).json({ success: false, message: "Invalid credentials" });

//     } catch (err) {
//         console.error("❌ DATABASE CRASH:", err.message);
//         res.status(500).json({ success: false, message: "DB Error: " + err.message });
//     }
// });
// // 6. UPDATE LOG
// app.put('/api/update-log/:id', async (req, res) => {
//     const { id } = req.params;
//     const { final_decision } = req.body;
//     try {
//         await db.query("UPDATE brain_audit_results SET final_decision = ? WHERE id = ?", [final_decision, id]);
//         res.json({ success: true });
//     } catch (err) {
//         console.error("❌ Verification Error:", err.message);
//         res.status(500).json({ error: err.message });
//     }
// });
// // --- ADD THIS TO SERVER.JS ---
// app.post('/api/upload', async (req, res) => {
//     // 1. Extract data from the Frontend request
//     const { prediction, confidence, image_url, doctor_name } = req.body;

//     console.log("💾 RECEIVED SCAN TO SAVE:", { doctor_name, prediction });

//     try {
//         // 2. Insert into the table you showed me
//         const sql = "INSERT INTO brain_audit_results (prediction, confidence, image_url, doctor_name) VALUES (?, ?, ?, ?)";
//         const [result] = await db.query(sql, [prediction, confidence, image_url, doctor_name]);
        
//         console.log(`✅ Scan successfully saved to ID: ${result.insertId}`);
//         res.json({ success: true, id: result.insertId });
//     } catch (err) {
//         console.error("❌ DATABASE UPLOAD ERROR:", err.message);
//         res.status(500).json({ error: "Failed to save scan: " + err.message });
//     }
// });
// // --- ADD THIS TO YOUR SERVER.JS ---
// app.get('/api/admin/stats', async (req, res) => {
//     try {
//         const sql = `
//             SELECT 
//                 DATE_FORMAT(created_at, '%Y-%m-%d') as date, 
//                 doctor_name, 
//                 COUNT(*) as scan_count 
//             FROM brain_audit_results 
//             GROUP BY date, doctor_name 
//             ORDER BY date ASC
//         `;
//         const [rows] = await db.query(sql);
//         res.json(rows); // This sends the data the graph needs
//     } catch (err) {
//         console.error("Admin Stats SQL Error:", err);
//         res.status(500).json({ error: err.message });
//     }
// });
// // Inside your server.js admin stats route
// const sql = `
//     SELECT 
//         DATE_FORMAT(created_at, '%Y-%m-%d') as date, 
//         doctor_name, 
//         COUNT(*) as scan_count 
//     FROM brain_audit_results 
//     GROUP BY date, doctor_name 
//     ORDER BY date ASC
// `;
// const PORT = 8080; 
// app.listen(PORT, '0.0.0.0', () => { // Adding '0.0.0.0' forces it to listen on all interfaces
//     console.log(`🚀 Server running on http://127.0.0.1:${PORT}`);
// });
const express = require('express');
const cors = require('cors');
const db = require('./db'); 
const path = require('path');
require('dotenv').config();

const app = express();

app.use(cors()); 
app.use(express.json());

// FIX: Serve Python visual assets. Adjust path dots if directories sit side-by-side
app.use('/visual_results', express.static(path.join(__dirname, '../Audit_Report_t2')));

// 1. GET RESULTS WITH DOCTOR FILTER
app.get('/api/results', async (req, res) => {
    const { doctor } = req.query;
    console.log("🔍 FILTER ATTEMPT - Received Doctor Name:", doctor);

    try {
        let sql = "SELECT * FROM brain_audit_results";
        let params = [];

        if (doctor && doctor !== 'undefined' && doctor !== '') {
            sql += " WHERE doctor_name = ?";
            params.push(doctor);
            console.log("✅ SQL Filter applied for:", doctor);
        } else {
            console.log("⚠️ NO FILTER APPLIED - Showing all records!");
        }

        sql += " ORDER BY created_at DESC";
        const [rows] = await db.query(sql, params);
        res.json(rows);
    } catch (err) {
        console.error("❌ SQL ERROR:", err.message);
        res.status(500).json({ error: err.message });
    }
});

// 2. REGISTER NEW MEDICAL STAFF
app.post('/api/register', async (req, res) => {
    try {
        const { username, full_name, email, password, role } = req.body;
        const sql = "INSERT INTO medical_users (username, full_name, email, password_hash, user_role) VALUES (?, ?, ?, ?, ?)";

        await db.query(sql, [username, full_name, email, password, role]);
        return res.status(200).json({ success: true, message: "Staff registered!" });
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ success: false, message: "User already exists" });
        }
        res.status(500).json({ success: false, message: "Database Error" });
    }
});

// 3. GET ALL USERS FOR MANAGEMENT
app.get('/api/users', async (req, res) => {
    try {
        const query = "SELECT id, full_name, username, email, user_role, created_at FROM medical_users";
        const [results] = await db.query(query); 
        res.json(results);
    } catch (err) {
        res.status(500).json(err);
    }
});

// 4. SAVE SCAN RESULTS (Called directly by React Frontend Upload Page)
app.post('/api/save-scan', async (req, res) => {
    const { doctor_name, prediction, confidence, image_url } = req.body;
    console.log("💾 SAVING SCAN FOR:", doctor_name);

    try {
        const sql = `
            INSERT INTO brain_audit_results 
            (doctor_name, prediction, confidence, image_url) 
            VALUES (?, ?, ?, ?)
        `;
        
        const [result] = await db.query(sql, [doctor_name, prediction, confidence, image_url]);
        console.log("✅ Scan saved with ID:", result.insertId);
        res.json({ success: true, id: result.insertId });
    } catch (err) {
        console.error("❌ DB SAVE ERROR:", err.message);
        res.status(500).json({ error: err.message });
    }
});

// 5. LOGIN ROUTE (Checks primary 'users' table, falls back to legacy 'medical_users')
app.post('/api/login', async (req, res) => {
    console.log("📥 LOGIN ATTEMPT:", req.body.username);
    const { username, password } = req.body;

    try {
        // Check new table
        let sql = "SELECT id, username, full_name, role FROM users WHERE username = ? AND password = ?";
        let [results] = await db.query(sql, [username, password]);

        if (results.length > 0) {
            console.log("✅ Found in 'users' table");
            return res.json({ 
                success: true, 
                user: {
                    ...results[0],
                    user_role: results[0].role 
                } 
            });
        }

        // Check old legacy table
        console.log("...Checking 'medical_users' table");
        sql = "SELECT id, username, full_name, user_role FROM medical_users WHERE username = ? AND password_hash = ?";
        [results] = await db.query(sql, [username, password]);

        if (results.length > 0) {
            console.log("✅ Found in 'medical_users' table");
            return res.json({ success: true, user: results[0] });
        }

        res.status(401).json({ success: false, message: "Invalid credentials" });
    } catch (err) {
        console.error("❌ DATABASE CRASH:", err.message);
        res.status(500).json({ success: false, message: "DB Error: " + err.message });
    }
});

// 6. UPDATE LOG DECISION
app.put('/api/update-log/:id', async (req, res) => {
    const { id } = req.params;
    const { final_decision } = req.body;
    try {
        await db.query("UPDATE brain_audit_results SET final_decision = ? WHERE id = ?", [final_decision, id]);
        res.json({ success: true });
    } catch (err) {
        console.error("❌ Verification Error:", err.message);
        res.status(500).json({ error: err.message });
    }
});

// 7. ADMIN GRAPH STATS
app.get('/api/admin/stats', async (req, res) => {
    try {
        const sql = `
            SELECT 
                DATE_FORMAT(created_at, '%Y-%m-%d') as date, 
                doctor_name, 
                COUNT(*) as scan_count 
            FROM brain_audit_results 
            GROUP BY date, doctor_name 
            ORDER BY date ASC
        `;
        const [rows] = await db.query(sql);
        res.json(rows);
    } catch (err) {
        console.error("Admin Stats SQL Error:", err);
        res.status(500).json({ error: err.message });
    }
});

// START SERVER
const PORT = 8080; 
app.listen(PORT, '0.0.0.0', () => { 
    console.log(`🚀 Server running on http://127.0.0.1:${PORT}`);
});