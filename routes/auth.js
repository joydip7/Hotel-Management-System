const express = require('express');
const router = express.Router();
const db = require('../config/db');

// Render login page
router.get('/', (req, res) => {
    // If already logged in, redirect
    if (req.session.usermail) {
        if (req.session.role === 'admin') {
            return res.redirect('/admin');
        } else {
            return res.redirect('/home');
        }
    }
    res.render('index', { error: req.query.error, success: req.query.success });
});

// User Login
router.post('/login/user', async (req, res) => {
    const { Email, Password } = req.body;
    try {
        const [rows] = await db.query('SELECT * FROM signup WHERE Email = ? AND Password = BINARY ?', [Email, Password]);
        if (rows.length > 0) {
            req.session.usermail = Email;
            req.session.role = 'user';
            res.redirect('/home');
        } else {
            res.redirect('/?error=Something went wrong');
        }
    } catch (err) {
        console.error(err);
        res.redirect('/?error=Database error');
    }
});

// Staff Login
router.post('/login/staff', async (req, res) => {
    const { Emp_Email, Emp_Password } = req.body;
    try {
        const [rows] = await db.query('SELECT * FROM emp_login WHERE Emp_Email = ? AND Emp_Password = BINARY ?', [Emp_Email, Emp_Password]);
        if (rows.length > 0) {
            req.session.usermail = Emp_Email;
            req.session.role = 'admin';
            res.redirect('/admin');
        } else {
            res.redirect('/?error=Something went wrong');
        }
    } catch (err) {
        console.error(err);
        res.redirect('/?error=Database error');
    }
});

// User Sign Up
router.post('/signup', async (req, res) => {
    const { Username, Email, Password, CPassword } = req.body;
    
    if (!Username || !Email || !Password) {
        return res.redirect('/?error=Fill the proper details');
    }
    
    if (Password !== CPassword) {
        return res.redirect('/?error=Password does not match');
    }

    try {
        const [checkRows] = await db.query('SELECT * FROM signup WHERE Email = ?', [Email]);
        if (checkRows.length > 0) {
            return res.redirect('/?error=Email already exists');
        }

        const [result] = await db.query('INSERT INTO signup (Username, Email, Password) VALUES (?, ?, ?)', [Username, Email, Password]);
        if (result.affectedRows > 0) {
            req.session.usermail = Email;
            req.session.role = 'user';
            res.redirect('/home');
        } else {
            res.redirect('/?error=Something went wrong');
        }
    } catch (err) {
        console.error(err);
        res.redirect('/?error=Database error');
    }
});

// Logout
router.get('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/');
});

module.exports = router;
