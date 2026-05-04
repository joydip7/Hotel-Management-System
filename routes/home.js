const express = require('express');
const router = express.Router();
const db = require('../config/db');

// Middleware to check if user is logged in
const requireLogin = (req, res, next) => {
    if (!req.session.usermail) {
        return res.redirect('/');
    }
    next();
};

// Render home page
router.get('/', requireLogin, (req, res) => {
    res.render('home', { error: req.query.error, success: req.query.success });
});

// Handle room booking
router.post('/book', requireLogin, async (req, res) => {
    const { Name, Email, Country, Phone, RoomType, Bed, NoofRoom, Meal, cin, cout } = req.body;

    if (!Name || !Email || !Country) {
        return res.redirect('/home?error=Fill the proper details');
    }

    try {
        const sta = "NotConfirm";
        const sql = `INSERT INTO roombook (Name, Email, Country, Phone, RoomType, Bed, NoofRoom, Meal, cin, cout, stat, nodays) 
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, DATEDIFF(?, ?))`;
        
        const [result] = await db.query(sql, [Name, Email, Country, Phone, RoomType, Bed, NoofRoom, Meal, cin, cout, sta, cout, cin]);
        
        if (result.affectedRows > 0) {
            res.redirect('/home?success=Reservation successful');
        } else {
            res.redirect('/home?error=Something went wrong');
        }
    } catch (err) {
        console.error(err);
        res.redirect('/home?error=Database error');
    }
});

module.exports = router;
