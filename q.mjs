import pg from 'pg';
import { readFileSync } from 'node:fs';
const url = readFileSync('/tmp/neon-url','utf8').trim();
const c = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
await c.connect();
const cols = await c.query(`select column_name from information_schema.columns where table_name='bookings' order by ordinal_position`);
console.log('cols:', cols.rows.map(r=>r.column_name).join(','));
const r = await c.query(`select * from bookings order by created_at`);
for (const row of r.rows) {
  const { code, name, status, total, seats, created_at, expires_at } = row;
  console.log(code, '|', status, '|', total, '|', created_at, '|', expires_at, '|', JSON.stringify(seats));
}
const s = await c.query(`select status, count(*) from bookings group by status`);
console.log('by status', JSON.stringify(s.rows));
await c.end();
