import pg from 'pg';
import { hashPassword } from './auth.mjs';
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
await pool.query("DELETE FROM admins WHERE username LIKE 'zz-%'");
await pool.query('INSERT INTO admins (id, username, pass, created_at, owner) VALUES ($1,$2,$3,$4,0)', ['zzcount' + Date.now(), 'zz-count-check', await hashPassword('kanesa2027test'), Date.now()]);
console.log('ok');
await pool.end();
