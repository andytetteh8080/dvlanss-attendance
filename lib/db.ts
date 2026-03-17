import mysql from 'mysql2/promise';

// Global is used here to ensure the connection pool is not recreated repeatedly
const globalForMySQL = globalThis as unknown as {
    pool: mysql.Pool | undefined
}

export const db = globalForMySQL.pool ?? mysql.createPool({
    host: process.env.MYSQL_HOST || 'localhost',
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || '',
    database: process.env.MYSQL_DATABASE || 'nss_attendance',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

if (process.env.NODE_ENV !== 'production') globalForMySQL.pool = db;
