const db = require('./db');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

// Function to log in a Doctor or Admin
exports.login = async (req, res) => {
    const { username, password } = req.body;
    try {
        const [users] = await db.query('SELECT * FROM medical_users WHERE username = ?', [username]);
        if (users.length === 0) return res.status(404).json({ message: "User not found" });

        const user = users[0];
        // Check password (assuming we store hashed passwords)
        const isMatch = await bcrypt.compare(password, user.password_hash);
        if (!isMatch) return res.status(400).json({ message: "Invalid credentials" });

        // Generate the token that identifies them as Doctor/Admin
        const token = jwt.sign(
            { id: user.id, role: user.user_role }, 
            process.env.JWT_SECRET, 
            { expiresIn: '8h' }
        );

        res.json({ token, role: user.user_role });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};