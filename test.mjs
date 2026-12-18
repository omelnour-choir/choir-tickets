// End-to-end check of the ticket server: booking, seat locking, admin auth,
// lockout, admin add/remove, the shared sales switch.

import { spawn } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = mkdtempSync(join(tmpdir(), 'coral-test-'));
const PORT = 8099;
const base = `http://127.0.0.1:${PORT}`;
const child = spawn(process.execPath, ['server.mjs'], {
    cwd: new URL('.', import.meta.url).pathname,
    env: { ...process.env, PORT: String(PORT), DB_FILE: join(dir, 'test.db') },
    stdio: ['ignore', 'pipe', 'pipe'],
});

let out = '';
child.stdout.on('data', (chunk) => {
    out += chunk.toString();
});
child.stderr.on('data', (chunk) => {
    process.stderr.write(chunk);
});

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

async function untilReady() {
    for (let i = 0; i < 100; i += 1) {
        try {
            const res = await fetch(`${base}/api/state`);
            if (res.ok) return;
        } catch {}
        await wait(100);
    }
    throw new Error('server did not start');
}

let failures = 0;
const check = (label, condition, detail = '') => {
    if (condition) {
        console.log(`  ok   ${label}`);
    } else {
        failures += 1;
        console.log(`  FAIL ${label} ${detail}`);
    }
};

const post = (path, body, headers = {}) =>
    fetch(`${base}${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-coral': '1', ...headers },
        body: JSON.stringify(body),
    });

const cookieFrom = (res) => String(res.headers.get('set-cookie') || '').split(';')[0];

try {
    await untilReady();
    const setupTokens = [...out.matchAll(/\/admin\?setup=([A-Za-z0-9_-]+)/g)].map((m) => m[1]);

    console.log('state');
    let res = await fetch(`${base}/api/state`);
    let body = await res.json();
    check('state opens with sales open', body.salesOpen === true);
    check('730 seats for sale', body.forSale === 730, `got ${body.forSale}`);
    check('739 seats in the drawing', body.total === 739, `got ${body.total}`);

    console.log('booking');
    const seats = ['p1-B-23', 'p1-B-21'];
    res = await post('/api/book', { name: 'ريمون وليم فؤاد', phone: '01286705838', seats, account: 'two' });
    body = await res.json();
    check('booking accepted', res.status === 201, `status ${res.status} ${JSON.stringify(body)}`);
    check('total computed on the server', body.total === 700, `got ${body.total}`);
    check('code looks right', /^CAN-[A-Z2-9]{5}$/.test(body.code || ''), body.code);

    check('one ticket per seat', (body.tickets || []).length === seats.length, JSON.stringify(body.tickets));
    check('each ticket has its own code', body.tickets?.[0]?.ticket === `${body.code}-01` && body.tickets?.[1]?.ticket === `${body.code}-02`, JSON.stringify(body.tickets));
    check('the booking starts as pending', body.status === 'pending', String(body.status));

    res = await fetch(`${base}/api/booking?code=${body.code}`);
    let ticketBody = await res.json();
    check('the buyer can read the booking status', res.status === 200 && ticketBody.status === 'pending', JSON.stringify(ticketBody));
    check('the buyer view carries the seat codes', (ticketBody.seats || []).length === seats.length && ticketBody.seats[0].ticket === `${body.code}-01`, JSON.stringify(ticketBody.seats));


    res = await post('/api/book', { name: 'ريمون وليم فؤاد', phone: '01286705838', seats, account: 'one', reference: 'IP-88231' });
    check('same seat twice is refused', res.status === 409, `status ${res.status}`);

    res = await post('/api/book', {
        name: 'ريمون وليم فؤاد',
        phone: '01286705838',
        seats: ['p1-C-23', 'p1-C-21', 'p1-C-19', 'p1-C-17', 'p1-C-15', 'p1-C-13', 'p1-C-11', 'p1-C-9', 'p1-C-7', 'p1-C-5', 'p1-C-3'],
        account: 'one',
        reference: 'IP-88231',
    });
    check('eleven tickets refused', res.status === 400, `status ${res.status}`);

    res = await post('/api/book', { name: 'ريمون وليم', phone: '01286705838', seats: ['p1-D-25'], account: 'one', reference: 'IP-88231' });
    body = await res.json();
    check('two-part name refused', res.status === 400 && body.error === 'name_needs_three', JSON.stringify(body));

    res = await post('/api/book', { name: 'Remon William Fouad', phone: '01286705838', seats: ['p1-D-25'], account: 'one', reference: 'IP-88231' });
    body = await res.json();
    check('three-part latin name accepted', res.status === 201, `status ${res.status} ${JSON.stringify(body)}`);

    res = await post('/api/book', { name: 'Remon William', phone: '01286705838', seats: ['p1-D-27'], account: 'one', reference: 'IP-88231' });
    check('two-part latin name refused', res.status === 400, `status ${res.status}`);

    res = await post('/api/book', { name: 'ريمون وليم فؤاد 2', phone: '01286705838', seats: ['p1-D-27'], account: 'one', reference: 'IP-88231' });
    check('digits in the name refused', res.status === 400, `status ${res.status}`);

    res = await post('/api/book', { name: 'ريمون Remon فؤاد', phone: '01286705838', seats: ['p1-D-27'], account: 'one', reference: 'IP-88231' });
    check('mixed scripts refused', res.status === 400, `status ${res.status}`);

    res = await post('/api/book', { name: 'ريمون وليم فؤاد', phone: '012', seats: ['p1-D-25'], account: 'one', reference: 'IP-88231' });
    check('short phone refused', res.status === 400, `status ${res.status}`);

    res = await post('/api/book', { name: 'ريمون وليم فؤاد', phone: '01286705838', seats: ['p2-Q-1'], account: 'one', reference: 'IP-88231' });
    check('cancelled seat refused', res.status === 400, `status ${res.status}`);

    console.log('admin setup and sign-in');
    check('two setup links printed', setupTokens.length === 2, `got ${setupTokens.length}`);
    res = await post('/api/admin/setup', { token: setupTokens[0], password: 'short' });
    check('weak password refused', res.status === 400, `status ${res.status}`);
    res = await post('/api/admin/setup', { token: setupTokens[0], password: 'Coral-Hall-2027' });
    body = await res.json();
    check('remon sets a password', res.status === 200 && body.username === 'remon', JSON.stringify(body));
    res = await post('/api/admin/setup', { token: setupTokens[0], password: 'Coral-Hall-2028' });
    check('setup link is one-time', res.status === 400, `status ${res.status}`);
    await post('/api/admin/setup', { token: setupTokens[1], password: 'Dalia-Sing-2027' });

    res = await post('/api/admin/login', { username: 'remon', password: 'wrong-password' });
    check('wrong password refused', res.status === 401, `status ${res.status}`);

    res = await post('/api/admin/login', { username: 'remon', password: 'Coral-Hall-2027' });
    const cookie = cookieFrom(res);
    check('sign-in works', res.status === 200 && cookie.startsWith('coral_sid='), `status ${res.status}`);
    check('cookie is HttpOnly and SameSite', /HttpOnly/i.test(res.headers.get('set-cookie') || '') && /SameSite=Strict/i.test(res.headers.get('set-cookie') || ''));

    const authed = (path, payload) =>
        post(path, payload, { cookie }).then(async (r) => ({ status: r.status, body: await r.json() }));
    const authedGet = (path) =>
        fetch(`${base}${path}`, { headers: { cookie } }).then(async (r) => ({ status: r.status, body: await r.json() }));

    let overview = await authedGet('/api/admin/overview');
    check('overview lists two admins', overview.body.admins?.length === 2, JSON.stringify(overview.body.admins));
    check('overview counts sold seats', overview.body.soldSeats === 3, `got ${overview.body.soldSeats}`);

    let added = await authed('/api/admin/admins', { username: 'mariam', password: 'Mariam-Choir-2027' });
    check('admin can add an admin', added.status === 201, JSON.stringify(added.body));
    overview = await authedGet('/api/admin/overview');
    const mariam = overview.body.admins.find((a) => a.username === 'mariam');
    check('new admin appears in the list', Boolean(mariam));

    const removed = await authed('/api/admin/admins/remove', { id: mariam?.id });
    check('admin can remove an admin', removed.status === 200, JSON.stringify(removed.body));
    const self = overview.body.admins.find((a) => a.isMe);
    const selfRemove = await authed('/api/admin/admins/remove', { id: self?.id });
    check('cannot remove yourself', selfRemove.status === 400, JSON.stringify(selfRemove.body));
    const dalia = overview.body.admins.find((a) => a.username === 'dalia');
    const ownerRemove = await authed('/api/admin/admins/remove', { id: dalia?.id });
    check('a normal admin can be removed', ownerRemove.status === 200, JSON.stringify(ownerRemove.body));

    console.log('shared sales switch');
    const closed = await authed('/api/admin/sales', { open: false });
    check('sales switch closes', closed.body.salesOpen === false, JSON.stringify(closed.body));
    res = await fetch(`${base}/api/state`);
    check('every visitor sees sales closed', (await res.json()).salesOpen === false);
    res = await post('/api/book', { name: 'ريمون وليم فؤاد', phone: '01286705838', seats: ['p1-E-25'], account: 'one', reference: 'IP-88231' });
    check('booking refused while closed', res.status === 409, `status ${res.status}`);
    await authed('/api/admin/sales', { open: true });

    console.log('approval after payment');
    let mine = await post('/api/book', { name: 'ريمون وليم فؤاد', phone: '01286705838', seats: ['p1-F-25', 'p1-F-23'], account: 'two', reference: 'IP-55120' });
    let mineBody = await mine.json();
    const pendingView = await fetch(`${base}/api/admin/overview`, { headers: { cookie } });
    const overviewBody = await pendingView.json();
    const waiting = (overviewBody.bookings || []).find((item) => item.code === mineBody.code);
    check('the booking shows up for the admin as waiting', Boolean(waiting) && waiting.status === 'pending', JSON.stringify(waiting));
    check('the admin sees the seats the buyer chose', (waiting?.seats || []).length === 2 && waiting.seats[0].row === 'F', JSON.stringify(waiting?.seats));
    check('the admin sees the transfer reference', waiting?.reference === 'IP-55120', String(waiting?.reference));
    check('the overview counts what is waiting', overviewBody.pending >= 1, String(overviewBody.pending));

    let decided = await authed('/api/admin/bookings/decide', { code: mineBody.code, decision: 'approve' });
    check('the admin can approve the seats', decided.status === 200 && decided.body.status === 'approved', JSON.stringify(decided.body));
    res = await fetch(`${base}/api/booking?code=${mineBody.code}`);
    ticketBody = await res.json();
    check('the buyer sees the tickets confirmed', ticketBody.status === 'approved', JSON.stringify(ticketBody.status));

    decided = await authed('/api/admin/bookings/decide', { code: mineBody.code, decision: 'approve' });
    check('a booking cannot be decided twice', decided.status === 409, `status ${decided.status}`);

    const second = await post('/api/book', { name: 'ريمون وليم فؤاد', phone: '01286705838', seats: ['p1-F-21'], account: 'one', reference: 'IP-55121' });
    const secondBody = await second.json();
    decided = await authed('/api/admin/bookings/decide', { code: secondBody.code, decision: 'reject' });
    check('the admin can reject a booking', decided.status === 200 && decided.body.status === 'rejected', JSON.stringify(decided.body));
    res = await post('/api/book', { name: 'ريمون وليم فؤاد', phone: '01286705838', seats: ['p1-F-21'], account: 'one', reference: 'IP-55122' });
    check('a rejected seat goes back on sale', res.status === 201, `status ${res.status}`);

    console.log('lockout');
    for (let i = 0; i < 5; i += 1) await post('/api/admin/login', { username: 'dalia', password: `wrong-${i}` });
    res = await post('/api/admin/login', { username: 'dalia', password: 'Dalia-Sing-2027' });
    check('locked after five failures, even with the right password', res.status === 429, `status ${res.status}`);
    res = await post('/api/admin/login', { username: 'remon', password: 'Coral-Hall-2027' });
    check('other admin unaffected by the lockout', res.status === 200, `status ${res.status}`);

    console.log('session');
    res = await fetch(`${base}/api/admin/session`);
    check('no cookie, no session', res.status === 401);
    res = await fetch(`${base}/api/admin/session`, { headers: { cookie } });
    check('session reads back', res.status === 200);
    res = await post('/api/admin/logout', {}, { cookie });
    res = await fetch(`${base}/api/admin/session`, { headers: { cookie } });
    check('sign-out ends the session', res.status === 401);

    console.log('csrf and origin');
    res = await fetch(`${base}/api/admin/sales`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({ open: true }),
    });
    check('missing header refused', res.status === 400, `status ${res.status}`);
    res = await fetch(`${base}/api/admin/sales`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-coral': '1', origin: 'https://evil.example', cookie },
        body: JSON.stringify({ open: true }),
    });
    check('foreign origin refused', res.status === 403, `status ${res.status}`);

    console.log('hold expiry');
    {
        const db = new DatabaseSync(join(dir, 'test.db'));
        const login = await post('/api/admin/login', { username: 'remon', password: 'Coral-Hall-2027' });
        const cookie = cookieFrom(login);
        const counts = async () => (await (await fetch(`${base}/api/admin/overview`, { headers: { cookie } })).json()).counts;
        const before = await counts();
        const held = await post('/api/book', { name: 'ريمون وليم فؤاد', phone: '01286705838', seats: ['p2-Q-10'], account: 'one' });
        const bookingCode = (await held.json()).code;
        const afterBook = await counts();
        check(
            'a pending booking counts as held, not confirmed',
            afterBook.held === before.held + 1 && afterBook.confirmed === before.confirmed,
            JSON.stringify(afterBook),
        );
        db.prepare('UPDATE bookings SET created_at = ? WHERE code = ?').run(Date.now() - 49 * 3600 * 1000, bookingCode);
        const state = await (await fetch(`${base}/api/state`)).json();
        const afterExpiry = await counts();
        check('an expired hold frees its seat', !state.taken.includes('p2-Q-10'), JSON.stringify(state.taken.slice(0, 5)));
        check(
            'the counter drops back after expiry',
            afterExpiry.held === before.held && afterExpiry.remaining === before.remaining,
            JSON.stringify(afterExpiry),
        );
        const view = await (await fetch(`${base}/api/booking?code=${bookingCode}`)).json();
        check('the buyer sees the booking as expired', view.status === 'expired', view.status);
        db.close();
    }
} finally {
    child.kill();
    rmSync(dir, { recursive: true, force: true });
}

console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
process.exit(failures ? 1 : 0);
