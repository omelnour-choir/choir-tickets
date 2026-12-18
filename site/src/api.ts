// Everything the page needs from the server.

export type LiveState = {
    salesOpen: boolean;
    taken: string[];
    total: number;
    forSale: number;
    maxSeats: number;
};

export type Result<T = any> = { ok: boolean; status: number; body: T };

const HEADERS = { 'content-type': 'application/json', 'x-coral': '1' };

async function call<T = any>(path: string, init?: RequestInit): Promise<Result<T>> {
    try {
        const res = await fetch(path, { credentials: 'same-origin', ...init });
        let body: any = null;
        try {
            body = await res.json();
        } catch {
            body = null;
        }
        return { ok: res.ok, status: res.status, body: body as T };
    } catch {
        return { ok: false, status: 0, body: null as unknown as T };
    }
}

const post = <T = any>(path: string, payload: unknown) =>
    call<T>(path, { method: 'POST', headers: HEADERS, body: JSON.stringify(payload) });

export const api = {
    state: () => call<LiveState>('/api/state'),
    book: (payload: { name: string; phone: string; seats: string[]; account: string; reference: string }) =>
        post<{ code: string; total: number; seats: string[]; status: string; tickets: { seat: string; ticket: string }[]; error?: string }>(
            '/api/book',
            payload,
        ),
    booking: (code: string) =>
        call<{ code: string; name: string; status: 'pending' | 'approved' | 'rejected' | 'expired'; total: number; reference: string; expiresAt?: number | null; holdHours?: number }>(
            `/api/booking?code=${encodeURIComponent(code)}`,
        ),
    decide: (code: string, decision: 'approve' | 'reject') => post('/api/admin/bookings/decide', { code, decision }),

    login: (username: string, password: string) => post('/api/admin/login', { username, password }),
    logout: () => post('/api/admin/logout', {}),
    session: () => call<{ username: string; owner: boolean }>('/api/admin/session'),
    overview: () => call('/api/admin/overview'),
    sales: (open: boolean) => post('/api/admin/sales', { open }),
    hold: (hours: number) => post<{ holdHours: number; released: number; error?: string }>('/api/admin/hold', { hours }),
    addAdmin: (username: string, password: string) => post('/api/admin/admins', { username, password }),
    removeAdmin: (id: string) => post('/api/admin/admins/remove', { id }),
    setPassword: (current: string, next: string) => post('/api/admin/password', { current, next }),
    setup: (token: string, password: string) => post('/api/admin/setup', { token, password }),
};
