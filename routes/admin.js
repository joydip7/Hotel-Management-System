const express = require('express');
const router = express.Router();
const db = require('../config/db');

// Middleware to check if staff is logged in
const requireAdmin = (req, res, next) => {
    if (!req.session.usermail || req.session.role !== 'admin') {
        return res.redirect('/');
    }
    next();
};

router.use(requireAdmin);

// Layout route
router.get('/', (req, res) => {
    res.render('admin/admin');
});

// Dashboard
router.get('/dashboard', async (req, res) => {
    try {
        const [[{ roombookrow }]] = await db.query('SELECT COUNT(*) as roombookrow FROM roombook');
        const [[{ staffrow }]] = await db.query('SELECT COUNT(*) as staffrow FROM staff');
        const [[{ roomrow }]] = await db.query('SELECT COUNT(*) as roomrow FROM room');

        const [[{ chartroom1row }]] = await db.query("SELECT COUNT(*) as chartroom1row FROM roombook WHERE RoomType='Superior Room'");
        const [[{ chartroom2row }]] = await db.query("SELECT COUNT(*) as chartroom2row FROM roombook WHERE RoomType='Deluxe Room'");
        const [[{ chartroom3row }]] = await db.query("SELECT COUNT(*) as chartroom3row FROM roombook WHERE RoomType='Guest House'");
        const [[{ chartroom4row }]] = await db.query("SELECT COUNT(*) as chartroom4row FROM roombook WHERE RoomType='Single Room'");

        const [payments] = await db.query('SELECT * FROM payment');
        let chart_data = '';
        let tot = 0;

        payments.forEach(row => {
            const profit = row.finaltotal * 0.1;
            // Format for Morris.js
            chart_data += `{ date:'${row.cout}', profit:${profit} }, `;
            tot += profit;
        });

        if (chart_data.length > 0) {
            chart_data = chart_data.substring(0, chart_data.length - 2);
        }

        res.render('admin/dashboard', {
            roombookrow, staffrow, roomrow,
            chartroom1row, chartroom2row, chartroom3row, chartroom4row,
            chart_data, tot
        });

    } catch (err) {
        console.error(err);
        res.send('Database error');
    }
});

// Roombook
router.get('/roombook', async (req, res) => {
    try {
        const [roombooks] = await db.query('SELECT * FROM roombook');
        res.render('admin/roombook', { roombooks, error: req.query.error, success: req.query.success });
    } catch (err) {
        console.error(err);
        res.redirect('/admin/dashboard?error=Database error');
    }
});

router.post('/roombook/add', async (req, res) => {
    const { Name, Email, Country, Phone, RoomType, Bed, NoofRoom, Meal, cin, cout } = req.body;
    if (!Name || !Email || !Country) {
        return res.redirect('/admin/roombook?error=Fill the proper details');
    }
    try {
        const sql = `INSERT INTO roombook(Name,Email,Country,Phone,RoomType,Bed,NoofRoom,Meal,cin,cout,stat,nodays) VALUES (?,?,?,?,?,?,?,?,?,?,'NotConfirm',DATEDIFF(?,?))`;
        await db.query(sql, [Name, Email, Country, Phone, RoomType, Bed, NoofRoom, Meal, cin, cout, cout, cin]);
        res.redirect('/admin/roombook?success=Reservation successful');
    } catch (err) {
        console.error(err);
        res.redirect('/admin/roombook?error=Database error');
    }
});

router.get('/roombook/delete/:id', async (req, res) => {
    try {
        await db.query("DELETE FROM roombook WHERE id = ?", [req.params.id]);
        res.redirect('/admin/roombook');
    } catch (err) {
        console.error(err);
        res.redirect('/admin/roombook?error=Database error');
    }
});

router.get('/roombook/confirm/:id', async (req, res) => {
    const id = req.params.id;
    try {
        const [rows] = await db.query("SELECT * FROM roombook WHERE id = ?", [id]);
        if (rows.length > 0) {
            const row = rows[0];
            if (row.stat === "NotConfirm") {
                await db.query("UPDATE roombook SET stat = 'Confirm' WHERE id = ?", [id]);

                let type_of_room = 0;
                if (row.RoomType === "Superior Room") type_of_room = 3000;
                else if (row.RoomType === "Deluxe Room") type_of_room = 2000;
                else if (row.RoomType === "Guest House") type_of_room = 1500;
                else if (row.RoomType === "Single Room") type_of_room = 1000;

                let type_of_bed = 0;
                if (row.Bed === "Single") type_of_bed = type_of_room * 0.01;
                else if (row.Bed === "Double") type_of_bed = type_of_room * 0.02;
                else if (row.Bed === "Triple") type_of_bed = type_of_room * 0.03;
                else if (row.Bed === "Quad") type_of_bed = type_of_room * 0.04;

                let type_of_meal = 0;
                if (row.Meal === "Breakfast") type_of_meal = type_of_bed * 2;
                else if (row.Meal === "Half Board") type_of_meal = type_of_bed * 3;
                else if (row.Meal === "Full Board") type_of_meal = type_of_bed * 4;

                const ttot = type_of_room * row.nodays * row.NoofRoom;
                const mepr = type_of_meal * row.nodays;
                const btot = type_of_bed * row.nodays;
                const fintot = ttot + mepr + btot;

                await db.query("INSERT INTO payment(id,Name,Email,RoomType,Bed,NoofRoom,cin,cout,noofdays,roomtotal,bedtotal,meal,mealtotal,finaltotal) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                    [id, row.Name, row.Email, row.RoomType, row.Bed, row.NoofRoom, row.cin, row.cout, row.nodays, ttot, btot, row.Meal, mepr, fintot]);
            }
        }
        res.redirect('/admin/roombook');
    } catch (err) {
        console.error(err);
        res.redirect('/admin/roombook?error=Database error');
    }
});

router.get('/roombook/edit/:id', async (req, res) => {
    try {
        const [rows] = await db.query("SELECT * FROM roombook WHERE id = ?", [req.params.id]);
        if (rows.length > 0) {
            res.render('admin/roombookedit', { roombook: rows[0] });
        } else {
            res.redirect('/admin/roombook?error=Not found');
        }
    } catch (err) {
        console.error(err);
        res.redirect('/admin/roombook?error=Database error');
    }
});

router.post('/roombook/edit/:id', async (req, res) => {
    const id = req.params.id;
    const { Name, Email, Country, Phone, RoomType, Bed, NoofRoom, Meal, cin, cout } = req.body;
    try {
        await db.query("UPDATE roombook SET Name=?, Email=?, Country=?, Phone=?, RoomType=?, Bed=?, NoofRoom=?, Meal=?, cin=?, cout=?, nodays=DATEDIFF(?,?) WHERE id=?",
            [Name, Email, Country, Phone, RoomType, Bed, NoofRoom, Meal, cin, cout, cout, cin, id]);

        let type_of_room = 0;
        if (RoomType === "Superior Room") type_of_room = 3000;
        else if (RoomType === "Deluxe Room") type_of_room = 2000;
        else if (RoomType === "Guest House") type_of_room = 1500;
        else if (RoomType === "Single Room") type_of_room = 1000;

        let type_of_bed = 0;
        if (Bed === "Single") type_of_bed = type_of_room * 0.01;
        else if (Bed === "Double") type_of_bed = type_of_room * 0.02;
        else if (Bed === "Triple") type_of_bed = type_of_room * 0.03;
        else if (Bed === "Quad") type_of_bed = type_of_room * 0.04;

        let type_of_meal = 0;
        if (Meal === "Breakfast") type_of_meal = type_of_bed * 2;
        else if (Meal === "Half Board") type_of_meal = type_of_bed * 3;
        else if (Meal === "Full Board") type_of_meal = type_of_bed * 4;

        const [prows] = await db.query("SELECT nodays FROM roombook WHERE id=?", [id]);
        const Editnoofday = prows[0].nodays;

        const editttot = type_of_room * Editnoofday * NoofRoom;
        const editmepr = type_of_meal * Editnoofday;
        const editbtot = type_of_bed * Editnoofday;
        const editfintot = editttot + editmepr + editbtot;

        await db.query("UPDATE payment SET Name=?, Email=?, RoomType=?, Bed=?, NoofRoom=?, Meal=?, cin=?, cout=?, noofdays=?, roomtotal=?, bedtotal=?, mealtotal=?, finaltotal=? WHERE id=?",
            [Name, Email, RoomType, Bed, NoofRoom, Meal, cin, cout, Editnoofday, editttot, editbtot, editmepr, editfintot, id]);

        res.redirect('/admin/roombook');
    } catch (err) {
        console.error(err);
        res.redirect('/admin/roombook?error=Database error');
    }
});

// Rooms
router.get('/room', async (req, res) => {
    try {
        const [rooms] = await db.query('SELECT * FROM room');
        res.render('admin/room', { rooms });
    } catch (err) {
        console.error(err);
        res.send('Database error');
    }
});

router.post('/room/add', async (req, res) => {
    const { troom, bed } = req.body;
    try {
        await db.query("INSERT INTO room(type, bedding) VALUES (?, ?)", [troom, bed]);
        res.redirect('/admin/room');
    } catch (err) {
        console.error(err);
        res.send('Database error');
    }
});

router.get('/room/delete/:id', async (req, res) => {
    try {
        await db.query("DELETE FROM room WHERE id = ?", [req.params.id]);
        res.redirect('/admin/room');
    } catch (err) {
        console.error(err);
        res.send('Database error');
    }
});

// Staff
router.get('/staff', async (req, res) => {
    try {
        const [staff] = await db.query('SELECT * FROM staff');
        res.render('admin/staff', { staff });
    } catch (err) {
        console.error(err);
        res.send('Database error');
    }
});

router.post('/staff/add', async (req, res) => {
    const { staffname, staffwork } = req.body;
    try {
        await db.query("INSERT INTO staff(name, work) VALUES (?, ?)", [staffname, staffwork]);
        res.redirect('/admin/staff');
    } catch (err) {
        console.error(err);
        res.send('Database error');
    }
});

router.get('/staff/delete/:id', async (req, res) => {
    try {
        await db.query("DELETE FROM staff WHERE id = ?", [req.params.id]);
        res.redirect('/admin/staff');
    } catch (err) {
        console.error(err);
        res.send('Database error');
    }
});

// Payments
router.get('/payment', async (req, res) => {
    try {
        const [payments] = await db.query('SELECT * FROM payment');
        res.render('admin/payment', { payments });
    } catch (err) {
        console.error(err);
        res.send('Database error');
    }
});

router.get('/payment/delete/:id', async (req, res) => {
    try {
        await db.query("DELETE FROM payment WHERE id = ?", [req.params.id]);
        res.redirect('/admin/payment');
    } catch (err) {
        console.error(err);
        res.send('Database error');
    }
});

router.get('/payment/print/:id', async (req, res) => {
    try {
        const [rows] = await db.query("SELECT * FROM payment WHERE id = ?", [req.params.id]);
        if (rows.length > 0) {
            const row = rows[0];
            let type_of_room = 0;
            if (row.RoomType === "Superior Room") type_of_room = 320;
            else if (row.RoomType === "Deluxe Room") type_of_room = 220;
            else if (row.RoomType === "Guest House") type_of_room = 180;
            else if (row.RoomType === "Single Room") type_of_room = 150;

            let type_of_bed = 0;
            if (row.Bed === "Single") type_of_bed = type_of_room * 0.01;
            else if (row.Bed === "Double") type_of_bed = type_of_room * 0.02;
            else if (row.Bed === "Triple") type_of_bed = type_of_room * 0.03;
            else if (row.Bed === "Quad") type_of_bed = type_of_room * 0.04;
            else if (row.Bed === "None") type_of_bed = 0;

            let type_of_meal = 0;
            if (row.meal === "Breakfast") type_of_meal = type_of_bed * 2;
            else if (row.meal === "Half Board") type_of_meal = type_of_bed * 3;
            else if (row.meal === "Full Board") type_of_meal = type_of_bed * 4;

            res.render('admin/invoiceprint', {
                payment: row,
                type_of_room,
                type_of_bed,
                type_of_meal
            });
        } else {
            res.redirect('/admin/payment?error=Not found');
        }
    } catch (err) {
        console.error(err);
        res.send('Database error');
    }
});

module.exports = router;
