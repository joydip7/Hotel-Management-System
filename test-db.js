const pool = require('./config/db');

async function testConnection() {
    try {
        const connection = await pool.getConnection();
        console.log('Successfully connected to the database.');
        
        const [rows] = await connection.execute('SHOW TABLES');
        console.log('Tables in bluebirdhotel:', rows);
        
        connection.release();
        process.exit(0);
    } catch (error) {
        console.error('Error connecting to the database:', error.message);
        process.exit(1);
    }
}

testConnection();
