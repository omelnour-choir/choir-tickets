// كورال أم النور — ticket server.
// Real admin sign-in, one shared seat state, server-side bookings.
// No framework, no third-party runtime code: node:http plus the storage layer.

import http from 'node:http';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.mjs';
import {
    burnPasswordCheck,
    hashPassword,
    newToken,
    passwordProblems,
    tokenHash,
    usernameProblems,
    verifyPassword,
} from './auth.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const PORT = Number(process.env.PORT || 8080);
const SITE = resolve(process.env.SITE_DIR || join(here, 'public'));
const SESSION_HOURS = 8;
const MAX_SEATS = 10;
const BODY_LIMIT = 32 * 1024;

const seatData = JSON.parse(readFileSync(join(here, 'data', 'seats.json'), 'utf8'));
const SEATS = new Map(seatData.seats.map((seat) => [seat.id, seat]));
const SELLABLE = new Set(seatData.seats.filter((seat) => seat.state === 'available').map((seat) => seat.id));

const db = await openDb();

/* ---------- small helpers ---------- */

const now = () => Date.now();
const json = (res, status, body) => {
    const text = JSON.stringify(body);
    res.writeHead(status, {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
        'content-length': Buffer.byteLength(text),
    });
    res.end(text);
};

const fail = (res, status, code, extra = {}) => json(res, status, { error: code, ...extra });

function readBody(req) {
    return new Promise((resolveBody, rejectBody) => {
        let size = 0;
        const chunks = [];
        req.on('data', (chunk) => {
            size += chunk.length;
            if (size > BODY_LIMIT) {
                rejectBody(Object.assign(new Error('too_large'), { status: 413 }));
                req.destroy();
                return;
            }
            chunks.push(chunk);
        });
        req.on('end', () => {
            if (!chunks.length) return resolveBody({});
            try {
                const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
                if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
                    return rejectBody(Object.assign(new Error('bad_json'), { status: 400 }));
                }
                resolveBody(parsed);
            } catch {
                rejectBody(Object.assign(new Error('bad_json'), { status: 400 }));
            }
        });
        req.on('error', rejectBody);
    });
}

function parseCookies(req) {
    const out = {};
    for (const part of String(req.headers.cookie || '').split(';')) {
        const at = part.indexOf('=');
        if (at < 0) continue;
        out[part.slice(0, at).trim()] = decodeURIComponent(part.slice(at + 1).trim());
    }
    return out;
}

const clientIp = (req) =>
    String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || 'unknown';

const isHttps = (req) => String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https';

function sameOrigin(req) {
    const origin = req.headers.origin;
    if (!origin) return true;
    try {
        return new URL(origin).host === String(req.headers.host || '');
    } catch {
        return false;
    }
}

/* ---------- name, phone, seats ---------- */

const tidyName = (value) =>
    String(value || '')
        .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
        .replace(/\s+/g, ' ')
        .trim();

function nameProblem(name) {
    const value = tidyName(name);
    if (!value) return 'name_required';
    const arabic = /^[\u0621-\u064A ]+$/.test(value);
    const latin = /^[A-Za-z ]+$/.test(value);
    if (!arabic && !latin) return 'name_letters_only';
    const parts = value.split(' ').filter(Boolean);
    if (parts.length !== 3) return 'name_needs_three';
    if (parts.some((part) => part.length < 2)) return 'name_part_too_short';
    if (value.length > 80) return 'name_too_long';
    return null;
}

function phoneProblem(phone) {
    const digits = String(phone || '').replace(/[^\d]/g, '');
    if (digits.length < 8 || digits.length > 15) return 'phone_length';
    return null;
}

/* ---------- settings ---------- */

async function setting(key, fallback = null) {
    const row = await db.get('SELECT value FROM settings WHERE key = ?', [key]);
    return row ? row.value : fallback;
}

async function setSetting(key, value) {
    const existing = await db.get('SELECT key FROM settings WHERE key = ?', [key]);
    if (existing) await db.run('UPDATE settings SET value = ? WHERE key = ?', [value, key]);
    else await db.run('INSERT INTO settings (key, value) VALUES (?, ?)', [key, value]);
}

const salesOpen = async () => (await setting('sales_open', '1')) === '1';

/* A pending booking holds its seats only for a while: an abandoned booking
   must not block seats, or inflate the counter, forever. */
const HOLD_DEFAULT_HOURS = 48;
const HOLD_MIN_HOURS = 1;
const HOLD_MAX_HOURS = 24 * 30;

async function holdHours() {
    const raw = Number(await setting('hold_hours', String(HOLD_DEFAULT_HOURS)));
    if (!Number.isFinite(raw)) return HOLD_DEFAULT_HOURS;
    return Math.min(HOLD_MAX_HOURS, Math.max(HOLD_MIN_HOURS, Math.round(raw)));
}

const holdCutoff = async () => now() - (await holdHours()) * 3600 * 1000;

async function releaseExpired() {
    const cutoff = await holdCutoff();
    const result = await db.run("UPDATE bookings SET status = 'expired' WHERE status = 'pending' AND created_at < ?", [cutoff]);
    return Number(result?.changes || 0);
}

/* ---------- sessions ---------- */

async function adminFrom(req) {
    const token = parseCookies(req).coral_sid;
    if (!token) return null;
    const row = await db.get(
        `SELECT a.id, a.username, a.owner, s.expires_at FROM sessions s
         JOIN admins a ON a.id = s.admin_id WHERE s.token = ?`,
        [tokenHash(token)],
    );
    if (!row) return null;
    if (Number(row.expires_at) < now()) {
        await db.run('DELETE FROM sessions WHERE token = ?', [tokenHash(token)]);
        return null;
    }
    await db.run('UPDATE sessions SET expires_at = ? WHERE token = ?', [
        now() + SESSION_HOURS * 3600 * 1000,
        tokenHash(token),
    ]);
    return { id: row.id, username: row.username, owner: Number(row.owner) === 1 };
}

function sessionCookie(req, token, maxAgeSeconds) {
    const bits = [
        `coral_sid=${token}`,
        'Path=/',
        'HttpOnly',
        'SameSite=Strict',
        `Max-Age=${maxAgeSeconds}`,
    ];
    if (isHttps(req)) bits.push('Secure');
    return bits.join('; ');
}

/* ---------- sign-in throttling ---------- */

const LOCK_STEPS = [15, 30, 60, 120]; // minutes, growing with repeated lockouts

async function throttleState(key) {
    const row = await db.get('SELECT fails, locked_until FROM login_attempts WHERE key = ?', [key]);
    if (!row) return { fails: 0, lockedUntil: 0 };
    return { fails: Number(row.fails), lockedUntil: Number(row.locked_until) };
}

async function noteFailure(key) {
    const { fails } = await throttleState(key);
    const next = fails + 1;
    let lockedUntil = 0;
    if (next >= 5) {
        const step = LOCK_STEPS[Math.min(LOCK_STEPS.length - 1, Math.floor((next - 5) / 3))];
        lockedUntil = now() + step * 60 * 1000;
    }
    const existing = await db.get('SELECT key FROM login_attempts WHERE key = ?', [key]);
    if (existing) {
        await db.run('UPDATE login_attempts SET fails = ?, locked_until = ?, updated_at = ? WHERE key = ?', [
            next,
            lockedUntil,
            now(),
            key,
        ]);
    } else {
        await db.run('INSERT INTO login_attempts (key, fails, locked_until, updated_at) VALUES (?, ?, ?, ?)', [
            key,
            next,
            lockedUntil,
            now(),
        ]);
    }
    return lockedUntil;
}

const clearFailures = (key) => db.run('DELETE FROM login_attempts WHERE key = ?', [key]);

/* ---------- bookings ---------- */

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => {
    let out = '';
    for (let i = 0; i < 5; i += 1) out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    return `CAN-${out}`;
};

async function createBooking({ name, phone, seats, account, reference }) {
    const total = seats.reduce((sum, id) => sum + Number(SEATS.get(id).price), 0);
    for (let attempt = 0; attempt < 5; attempt += 1) {
        const code = newCode();
        try {
            return await db.tx(async (tx) => {
                const id = newToken(12);
                await tx.run(
                    'INSERT INTO bookings (id, code, name, phone, account, total, created_at, status, reference) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
                    [id, code, name, phone, account, total, now(), 'pending', reference],
                );
                /* One ticket per seat, each with its own code: the booking code
                   plus the seat's place in the booking. */
                let index = 0;
                const tickets = [];
                for (const seatId of seats) {
                    index += 1;
                    const ticket = `${code}-${String(index).padStart(2, '0')}`;
                    await tx.run('INSERT INTO booking_seats (seat_id, booking_id, ticket) VALUES (?, ?, ?)', [seatId, id, ticket]);
                    tickets.push({ seat: seatId, ticket });
                }
                return { id, code, total, tickets };
            });
        } catch (error) {
            const message = String(error?.message || '');
            if (/UNIQUE|duplicate key/i.test(message) && /bookings/i.test(message)) continue; // code collision
            if (/UNIQUE|duplicate key/i.test(message)) {
                throw Object.assign(new Error('seat_taken'), { status: 409 });
            }
            throw error;
        }
    }
    throw Object.assign(new Error('code_collision'), { status: 500 });
}

async function takenSeats() {
    const rows = await db.all(
        `SELECT s.seat_id FROM booking_seats s JOIN bookings b ON b.id = s.booking_id WHERE b.status IN ('pending', 'approved')`,
    );
    return rows.map((row) => row.seat_id);
}

/* the seats of one booking, with the zone and the seat number, for the admin */
const seatInfo = (seatId) => {
    const seat = SEATS.get(seatId) || {};
    return { id: seatId, row: seat.row || '', number: seat.number || '', part: seat.part || '', price: seat.price || 0 };
};

const bookingView = async (code) => {
    const booking = await db.get('SELECT * FROM bookings WHERE code = ?', [code]);
    if (!booking) return null;
    const holdMs = (await holdHours()) * 3600 * 1000;
    const expiresAt = Number(booking.created_at) + holdMs;
    const rows = await db.all('SELECT seat_id, ticket FROM booking_seats WHERE booking_id = ?', [booking.id]);
    return {
        code: booking.code,
        name: booking.name,
        status: booking.status,
        total: Number(booking.total),
        account: booking.account,
        reference: booking.reference || '',
        createdAt: Number(booking.created_at),
        expiresAt: booking.status === 'pending' ? expiresAt : null,
        holdHours: await holdHours(),
        seats: rows.map((row) => ({ ...seatInfo(row.seat_id), ticket: row.ticket })),
    };
};

/* ---------- routes ---------- */

const routes = [];
const route = (method, path, handler, options = {}) => routes.push({ method, path, handler, ...options });

route('GET', '/api/state', async (req, res) => {
    await releaseExpired();
    json(res, 200, {
        salesOpen: await salesOpen(),
        taken: await takenSeats(),
        total: seatData.seats.length,
        forSale: SELLABLE.size,
        maxSeats: MAX_SEATS,
    });
});

route('POST', '/api/book', async (req, res) => {
    await releaseExpired();
    if (!(await salesOpen())) return fail(res, 409, 'sales_closed');
    const body = await readBody(req);
    const name = tidyName(body.name);
    const nameIssue = nameProblem(name);
    if (nameIssue) return fail(res, 400, nameIssue);
    const phoneIssue = phoneProblem(body.phone);
    if (phoneIssue) return fail(res, 400, phoneIssue);
    const account = body.account === 'two' ? 'two' : body.account === 'one' ? 'one' : null;
    if (!account) return fail(res, 400, 'account_required');
    const seats = Array.isArray(body.seats) ? [...new Set(body.seats.map(String))] : [];
    if (!seats.length) return fail(res, 400, 'seats_required');
    if (seats.length > MAX_SEATS) return fail(res, 400, 'too_many_seats');
    if (seats.some((id) => !SELLABLE.has(id))) return fail(res, 400, 'unknown_seat');
    const phone = String(body.phone || '').replace(/[^\d]/g, '');
    /* the buyer no longer types a transfer number: the booking itself is the reference */
    const reference = String(body.reference || '').trim().slice(0, 60);
    try {
        const booking = await createBooking({ name, phone, seats, account, reference });
        json(res, 201, { code: booking.code, total: booking.total, seats, status: 'pending', tickets: booking.tickets });
    } catch (error) {
        if (error.status === 409) return fail(res, 409, 'seat_taken');
        throw error;
    }
});

/* the buyer's own view: status of the booking and its tickets */
route('GET', '/api/booking', async (req, res) => {
    await releaseExpired();
    const code = String(new URL(req.url, 'http://x').searchParams.get('code') || '').trim().toUpperCase();
    if (!code) return fail(res, 400, 'code_required');
    const booking = await bookingView(code);
    if (!booking) return fail(res, 404, 'not_found');
    json(res, 200, booking);
});

route('POST', '/api/admin/bookings/decide', async (req, res) => {
    const admin = await adminFrom(req);
    if (!admin) return fail(res, 401, 'not_signed_in');
    await releaseExpired();
    const body = await readBody(req);
    const code = String(body.code || '').trim().toUpperCase();
    const decision = body.decision === 'reject' ? 'reject' : body.decision === 'approve' ? 'approve' : null;
    if (!code || !decision) return fail(res, 400, 'bad_request');
    const booking = await db.get('SELECT id, status FROM bookings WHERE code = ?', [code]);
    if (!booking) return fail(res, 404, 'not_found');
    if (booking.status !== 'pending') return fail(res, 409, 'already_decided');
    if (decision === 'approve') {
        await db.run('UPDATE bookings SET status = ?, decided_at = ?, decided_by = ? WHERE id = ?', [
            'approved',
            now(),
            admin.username,
            booking.id,
        ]);
        return json(res, 200, { code, status: 'approved' });
    }
    /* rejecting frees the seats straight away */
    await db.tx(async (tx) => {
        await tx.run('UPDATE bookings SET status = ?, decided_at = ?, decided_by = ? WHERE id = ?', [
            'rejected',
            now(),
            admin.username,
            booking.id,
        ]);
        await tx.run('DELETE FROM booking_seats WHERE booking_id = ?', [booking.id]);
    });
    json(res, 200, { code, status: 'rejected' });
});

route('POST', '/api/admin/login', async (req, res) => {
    const body = await readBody(req);
    const username = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (!username || !password) return fail(res, 400, 'credentials_required');
    const key = `${clientIp(req)}|${username}`;
    const { lockedUntil } = await throttleState(key);
    if (lockedUntil > now()) {
        return fail(res, 429, 'locked', { retryAfterSeconds: Math.ceil((lockedUntil - now()) / 1000) });
    }
    const admin = await db.get('SELECT id, username, pass FROM admins WHERE lower(username) = ?', [username]);
    const ok = admin ? await verifyPassword(password, admin.pass) : await burnPasswordCheck(password);
    if (!ok) {
        const until = await noteFailure(key);
        return fail(res, 401, 'bad_credentials', until ? { retryAfterSeconds: Math.ceil((until - now()) / 1000) } : {});
    }
    await clearFailures(key);
    const token = newToken();
    await db.run('INSERT INTO sessions (token, admin_id, created_at, expires_at) VALUES (?, ?, ?, ?)', [
        tokenHash(token),
        admin.id,
        now(),
        now() + SESSION_HOURS * 3600 * 1000,
    ]);
    res.setHeader('set-cookie', sessionCookie(req, token, SESSION_HOURS * 3600));
    json(res, 200, { username: admin.username });
});

route('POST', '/api/admin/logout', async (req, res) => {
    const token = parseCookies(req).coral_sid;
    if (token) await db.run('DELETE FROM sessions WHERE token = ?', [tokenHash(token)]);
    res.setHeader('set-cookie', sessionCookie(req, '', 0));
    json(res, 200, { ok: true });
});

route('GET', '/api/admin/session', async (req, res) => {
    const admin = await adminFrom(req);
    if (!admin) return fail(res, 401, 'not_signed_in');
    json(res, 200, { username: admin.username, owner: admin.owner });
});

route('GET', '/api/admin/overview', async (req, res) => {
    const admin = await adminFrom(req);
    if (!admin) return fail(res, 401, 'not_signed_in');
    await releaseExpired();
    const admins = await db.all('SELECT id, username, created_at FROM admins ORDER BY created_at');
    const rows = await db.all('SELECT * FROM bookings ORDER BY created_at DESC LIMIT 500');
    const seatRows = await db.all('SELECT seat_id, booking_id, ticket FROM booking_seats');
    const byBooking = new Map();
    seatRows.forEach((row) => {
        if (!byBooking.has(row.booking_id)) byBooking.set(row.booking_id, []);
        byBooking.get(row.booking_id).push({ ...seatInfo(row.seat_id), ticket: row.ticket });
    });
    const holdMs = (await holdHours()) * 3600 * 1000;
    const bookings = rows.map((row) => ({
        code: row.code,
        expiresAt: row.status === 'pending' ? Number(row.created_at) + holdMs : null,
        name: row.name,
        phone: row.phone,
        account: row.account,
        reference: row.reference || '',
        total: Number(row.total),
        createdAt: Number(row.created_at),
        status: row.status,
        seats: byBooking.get(row.id) || [],
    }));
    const sold = await db.get(
        `SELECT COUNT(*) AS n FROM booking_seats s JOIN bookings b ON b.id = s.booking_id WHERE b.status IN ('pending', 'approved')`,
    );
    /* the counter: what is held or sold, and what is left, overall and per zone */
    const activeSeats = await db.all(
        `SELECT s.seat_id AS seat_id, b.status AS status FROM booking_seats s JOIN bookings b ON b.id = s.booking_id WHERE b.status IN ('pending', 'approved')`,
    );
    const parts = {
        p1: { forSale: 0, confirmed: 0, held: 0 },
        p2: { forSale: 0, confirmed: 0, held: 0 },
        p3: { forSale: 0, confirmed: 0, held: 0 },
    };
    for (const seat of SEATS.values()) {
        if (seat.state === 'available' && parts[seat.part]) parts[seat.part].forSale += 1;
    }
    for (const row of activeSeats) {
        const seat = SEATS.get(row.seat_id);
        if (!seat || !parts[seat.part]) continue;
        if (row.status === 'approved') parts[seat.part].confirmed += 1;
        else parts[seat.part].held += 1;
    }
    const totals = Object.values(parts).reduce(
        (sum, part) => ({
            forSale: sum.forSale + part.forSale,
            confirmed: sum.confirmed + part.confirmed,
            held: sum.held + part.held,
        }),
        { forSale: 0, confirmed: 0, held: 0 },
    );
    const counts = {
        ...totals,
        booked: totals.confirmed + totals.held,
        remaining: totals.forSale - totals.confirmed - totals.held,
        holdHours: await holdHours(),
        parts: Object.entries(parts).map(([id, part]) => ({
            id,
            ...part,
            booked: part.confirmed + part.held,
            remaining: part.forSale - part.confirmed - part.held,
        })),
    };
    json(res, 200, {
        salesOpen: await salesOpen(),
        me: admin.username,
        admins: admins.map((row) => ({ id: row.id, username: row.username, isMe: row.id === admin.id })),
        bookings,
        pending: bookings.filter((item) => item.status === 'pending').length,
        soldSeats: Number(sold.n),
        counts,
    });
});

route('POST', '/api/admin/hold', async (req, res) => {
    const admin = await adminFrom(req);
    if (!admin) return fail(res, 401, 'not_signed_in');
    const body = await readBody(req);
    const hours = Math.round(Number(body.hours));
    if (!Number.isFinite(hours) || hours < HOLD_MIN_HOURS || hours > HOLD_MAX_HOURS) return fail(res, 400, 'bad_hours');
    await setSetting('hold_hours', String(hours));
    const released = await releaseExpired();
    json(res, 200, { holdHours: hours, released });
});

route('POST', '/api/admin/sales', async (req, res) => {
    const admin = await adminFrom(req);
    if (!admin) return fail(res, 401, 'not_signed_in');
    const body = await readBody(req);
    const open = body.open === true || body.open === 'true';
    await setSetting('sales_open', open ? '1' : '0');
    json(res, 200, { salesOpen: open });
});

route('POST', '/api/admin/admins', async (req, res) => {
    const admin = await adminFrom(req);
    if (!admin) return fail(res, 401, 'not_signed_in');
    const body = await readBody(req);
    const username = String(body.username || '').trim().toLowerCase();
    const problems = usernameProblems(username);
    if (problems.length) return fail(res, 400, 'username_invalid', { problems });
    const password = String(body.password || '');
    const pwProblems = passwordProblems(password);
    if (pwProblems.length) return fail(res, 400, 'password_weak', { problems: pwProblems });
    const existing = await db.get('SELECT id FROM admins WHERE lower(username) = ?', [username]);
    if (existing) return fail(res, 409, 'username_taken');
    await db.run('INSERT INTO admins (id, username, pass, created_at, owner) VALUES (?, ?, ?, ?, 0)', [
        newToken(12),
        username,
        await hashPassword(password),
        now(),
    ]);
    json(res, 201, { username });
});

route('POST', '/api/admin/admins/remove', async (req, res) => {
    const admin = await adminFrom(req);
    if (!admin) return fail(res, 401, 'not_signed_in');
    const body = await readBody(req);
    const id = String(body.id || '');
    if (id === admin.id) return fail(res, 400, 'cannot_remove_self');
    const target = await db.get('SELECT id, owner FROM admins WHERE id = ?', [id]);
    if (!target) return fail(res, 404, 'no_such_admin');
    if (Number(target.owner) === 1) return fail(res, 400, 'cannot_remove_owner');
    await db.run('DELETE FROM sessions WHERE admin_id = ?', [id]);
    await db.run('DELETE FROM admins WHERE id = ?', [id]);
    json(res, 200, { removed: id });
});

route('POST', '/api/admin/password', async (req, res) => {
    const admin = await adminFrom(req);
    if (!admin) return fail(res, 401, 'not_signed_in');
    const body = await readBody(req);
    const current = String(body.current || '');
    const next = String(body.next || '');
    const row = await db.get('SELECT pass FROM admins WHERE id = ?', [admin.id]);
    if (!(await verifyPassword(current, row?.pass))) return fail(res, 401, 'bad_current_password');
    const problems = passwordProblems(next);
    if (problems.length) return fail(res, 400, 'password_weak', { problems });
    await db.run('UPDATE admins SET pass = ? WHERE id = ?', [await hashPassword(next), admin.id]);
    await db.run('DELETE FROM sessions WHERE admin_id = ?', [admin.id]);
    res.setHeader('set-cookie', sessionCookie(req, '', 0));
    json(res, 200, { ok: true, signInAgain: true });
});

// One-time link: the admin opens it and types their own password. The server
// never knows a password it did not receive from the person who will use it.
route('POST', '/api/admin/setup', async (req, res) => {
    const body = await readBody(req);
    const token = String(body.token || '');
    const password = String(body.password || '');
    const problems = passwordProblems(password);
    if (problems.length) return fail(res, 400, 'password_weak', { problems });
    const row = await db.get('SELECT admin_id, expires_at FROM setup_tokens WHERE token = ?', [tokenHash(token)]);
    if (!row) return fail(res, 400, 'link_invalid');
    if (Number(row.expires_at) < now()) {
        await db.run('DELETE FROM setup_tokens WHERE token = ?', [tokenHash(token)]);
        return fail(res, 400, 'link_expired');
    }
    await db.run('UPDATE admins SET pass = ? WHERE id = ?', [await hashPassword(password), row.admin_id]);
    await db.run('DELETE FROM setup_tokens WHERE token = ?', [tokenHash(token)]);
    const admin = await db.get('SELECT username FROM admins WHERE id = ?', [row.admin_id]);
    json(res, 200, { username: admin.username });
});

/* ---------- static site ---------- */

const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.woff2': 'font/woff2',
    '.json': 'application/json; charset=utf-8',
    '.ico': 'image/x-icon',
};

function serveStatic(req, res, pathname) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return fail(res, 405, 'method_not_allowed');
    const clean = normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, '');
    let file = join(SITE, clean);
    if (!file.startsWith(SITE)) return fail(res, 403, 'forbidden');
    if (!existsSync(file) || statSync(file).isDirectory()) {
        if (existsSync(join(SITE, 'index.html')) && !extname(clean)) file = join(SITE, 'index.html');
        else return fail(res, 404, 'not_found');
    }
    const type = MIME[extname(file)] || 'application/octet-stream';
    const cache = extname(file) === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable';
    res.writeHead(200, { 'content-type': type, 'cache-control': cache });
    if (req.method === 'HEAD') return res.end();
    createReadStream(file).pipe(res);
}

/* ---------- server ---------- */

const SECURITY_HEADERS = (req) => {
    const headers = {
        'x-content-type-options': 'nosniff',
        'referrer-policy': 'no-referrer',
        'x-frame-options': 'DENY',
        'content-security-policy':
            "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; font-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
        'permissions-policy': 'geolocation=(), microphone=(), camera=()',
    };
    if (isHttps(req)) headers['strict-transport-security'] = 'max-age=31536000; includeSubDomains';
    return headers;
};

const server = http.createServer(async (req, res) => {
    for (const [key, value] of Object.entries(SECURITY_HEADERS(req))) res.setHeader(key, value);
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname;

    try {
        if (pathname.startsWith('/api/')) {
            if (req.method !== 'GET' && !sameOrigin(req)) return fail(res, 403, 'bad_origin');
            const match = routes.find((item) => item.method === req.method && item.path === pathname);
            if (!match) return fail(res, 404, 'no_route');
            if (req.method !== 'GET' && req.headers['x-coral'] !== '1') return fail(res, 400, 'missing_header');
            return await match.handler(req, res);
        }
        return serveStatic(req, res, pathname);
    } catch (error) {
        const status = error.status || 500;
        if (status >= 500) console.error('request failed', pathname, error);
        if (!res.headersSent) fail(res, status, status === 500 ? 'server_error' : error.message);
        else res.end();
    }
});

/* ---------- first run: the two admins he named ---------- */

async function bootstrap() {
    await setSetting('sales_open', await setting('sales_open', '1'));
    const count = await db.get('SELECT COUNT(*) AS n FROM admins');
    if (Number(count.n) > 0) return;
    const people = [
        { username: 'remon', owner: 1 },
        { username: 'dalia', owner: 0 },
    ];
    for (const person of people) {
        const id = newToken(12);
        await db.run('INSERT INTO admins (id, username, pass, created_at, owner) VALUES (?, ?, NULL, ?, ?)', [
            id,
            person.username,
            now(),
            person.owner,
        ]);
        const token = newToken(24);
        await db.run('INSERT INTO setup_tokens (token, admin_id, expires_at) VALUES (?, ?, ?)', [
            tokenHash(token),
            id,
            now() + 7 * 24 * 3600 * 1000,
        ]);
        console.log(`setup link for ${person.username}: /admin?setup=${token}`);
    }
    console.log('admin accounts created with no password yet; each one sets its own through its setup link.');
}

await bootstrap();

if (!process.env.VERCEL) {
    server.listen(PORT, () => {
        console.log(`coral tickets listening on ${PORT} (${db.dialect})`);
    });
}

export { server, db };
export default server;
