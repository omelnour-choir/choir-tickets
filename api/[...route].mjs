// Vercel adapter: every /api/* request is handed to the same http server the
// site uses locally, so the routes, cookies and JSON stay identical.
import { server } from '../tickets-server.mjs';

export const config = { api: { bodyParser: false } };

export default function handler(req, res) {
    server.emit('request', req, res);
}
