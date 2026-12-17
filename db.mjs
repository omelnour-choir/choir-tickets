// Storage layer: Postgres when DATABASE_URL is set, otherwise a local SQLite
// file for development. Same SQL on both, with ? placeholders rewritten for pg.

const isPg = (process.env.DATABASE_URL || '').startsWith('postgres');

async function openPg() {
    const { default: pg } = await import('pg');
    const pool = new pg.Pool({
        connectionString: process.env.DATABASE_URL,
        ssl: process.env.DATABASE_SSL === '0' ? false : { rejectUnauthorized: false },
        max: 5,
    });
    let n = 0;
    const q = (text) => {
        let out = '';
        for (const ch of text) out += ch === '?' ? `$${(n += 1)}` : ch;
        n = 0;
        return out;
    };
    return {
        dialect: 'pg',
        async all(text, params = []) {
            const res = await pool.query(q(text), params);
            return res.rows;
        },
        async get(text, params = []) {
            const res = await pool.query(q(text), params);
            return res.rows[0] || null;
        },
        async run(text, params = []) {
            const res = await pool.query(q(text), params);
            return { changes: res.rowCount || 0 };
        },
        async tx(fn) {
            const client = await pool.connect();
            try {
                await client.query('BEGIN');
                const scoped = {
                    all: async (t, p = []) => (await client.query(q(t), p)).rows,
                    get: async (t, p = []) => (await client.query(q(t), p)).rows[0] || null,
                    run: async (t, p = []) => ({ changes: (await client.query(q(t), p)).rowCount || 0 }),
                };
                const out = await fn(scoped);
                await client.query('COMMIT');
                return out;
            } catch (error) {
                await client.query('ROLLBACK');
                throw error;
            } finally {
                client.release();
            }
        },
        async close() {
            await pool.end();
        },
    };
}

async function openSqlite(file) {
    const { DatabaseSync } = await import('node:sqlite');
    const db = new DatabaseSync(file);
    db.exec('PRAGMA journal_mode = WAL');
    db.exec('PRAGMA foreign_keys = ON');
    const scoped = (d) => ({
        all: (text, params = []) => d.prepare(text).all(...params),
        get: (text, params = []) => d.prepare(text).get(...params) || null,
        run: (text, params = []) => ({ changes: d.prepare(text).run(...params).changes }),
    });
    return {
        dialect: 'sqlite',
        ...scoped(db),
        async tx(fn) {
            db.exec('BEGIN IMMEDIATE');
            try {
                const out = await fn(scoped(db));
                db.exec('COMMIT');
                return out;
            } catch (error) {
                db.exec('ROLLBACK');
                throw error;
            }
        },
        async close() {
            db.close();
        },
    };
}

const SCHEMA = [
    `CREATE TABLE IF NOT EXISTS admins (
        id TEXT PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        pass TEXT,
        created_at BIGINT NOT NULL,
        owner INTEGER NOT NULL DEFAULT 0
    )`,
    `CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY,
        admin_id TEXT NOT NULL,
        created_at BIGINT NOT NULL,
        expires_at BIGINT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS bookings (
        id TEXT PRIMARY KEY,
        code TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        account TEXT NOT NULL,
        total INTEGER NOT NULL,
        created_at BIGINT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        reference TEXT,
        decided_at BIGINT,
        decided_by TEXT
    )`,
    `CREATE TABLE IF NOT EXISTS booking_seats (
        seat_id TEXT PRIMARY KEY,
        booking_id TEXT NOT NULL,
        ticket TEXT
    )`,
    `CREATE TABLE IF NOT EXISTS login_attempts (
        key TEXT PRIMARY KEY,
        fails INTEGER NOT NULL,
        locked_until BIGINT NOT NULL,
        updated_at BIGINT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS setup_tokens (
        token TEXT PRIMARY KEY,
        admin_id TEXT NOT NULL,
        expires_at BIGINT NOT NULL
    )`,
];

export async function openDb() {
    const db = isPg ? await openPg() : await openSqlite(process.env.DB_FILE || './data/choir.db');
    for (const statement of SCHEMA) await db.run(statement);
    return db;
}
