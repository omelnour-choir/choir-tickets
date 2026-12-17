import { useEffect, useState } from 'react';
import { Link } from '@instinct/files';
import { api } from './api';
import { PART_BY_ID, ui, type Lang } from './data';

export function AdminPage({ lang, onChanged }: { lang: Lang; onChanged: () => void }) {
    const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);
    const [checking, setChecking] = useState(true);
    const [me, setMe] = useState<string | null>(null);
    const [overview, setOverview] = useState<any>(null);
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [busy, setBusy] = useState(false);
    const [newUser, setNewUser] = useState('');
    const [newPass, setNewPass] = useState('');
    const [setupPass, setSetupPass] = useState('');
    const [setupPass2, setSetupPass2] = useState('');
    const [setupDone, setSetupDone] = useState(false);
    const setupToken = new URLSearchParams(window.location.search).get('setup');

    const load = async () => {
        const res = await api.overview();
        if (res.ok) {
            setMe(res.body.me);
            setOverview(res.body);
        } else {
            setMe(null);
            setOverview(null);
        }
        setChecking(false);
    };

    useEffect(() => {
        if (!setupToken) void load();
        else setChecking(false);
    }, []);

    const signIn = async () => {
        setBusy(true);
        setError('');
        const res = await api.login(username.trim(), password);
        setBusy(false);
        if (res.ok) {
            setPassword('');
            await load();
            onChanged();
            return;
        }
        if (res.status === 429) {
            const secs = Number(res.body?.retryAfterSeconds || 0);
            setError(t(`محاولات كتير. الحساب مقفول مؤقتًا ${Math.ceil(secs / 60)} دقيقة.`, `Too many tries. This account is locked for ${Math.ceil(secs / 60)} minutes.`));
            return;
        }
        setError(t('اسم المستخدم أو كلمة السر غلط.', 'Wrong username or password.'));
    };

    const saveSetup = async () => {
        setError('');
        if (setupPass !== setupPass2) {
            setError(t('كلمتين السر مش زي بعض.', 'The two passwords do not match.'));
            return;
        }
        setBusy(true);
        const res = await api.setup(setupToken || '', setupPass);
        setBusy(false);
        if (res.ok) {
            setSetupDone(true);
            return;
        }
        const problems = res.body?.problems?.join(', ');
        setError(
            res.body?.error === 'link_expired'
                ? t('اللينك ده انتهت صلاحيته.', 'This link has expired.')
                : res.body?.error === 'link_invalid'
                  ? t('اللينك ده مش صحيح أو اتستخدم قبل كده.', 'This link is not valid or was already used.')
                  : t(`كلمة السر ضعيفة: ${problems || ''}`, `That password is too weak: ${problems || ''}`),
        );
    };

    if (checking) {
        return (
            <main>
                <div className="coral-body">
                    <p className="coral-para">{t('لحظة…', 'One moment…')}</p>
                </div>
            </main>
        );
    }

    if (setupToken && !setupDone) {
        return (
            <main>
                <div className="coral-body">
                    <Link className="coral-back" to="/">
                        <span className="coral-back-arrow" aria-hidden="true">
                            {lang === 'ar' ? '›' : '‹'}
                        </span>
                        {ui('backHome', lang)}
                    </Link>
                    <h1 className="coral-display coral-display-sm">{t('اختار كلمة السر', 'Choose your password')}</h1>
                    <p className="coral-para">
                        {t(
                            'اللينك ده مرة واحدة. اكتب كلمة سر قوية لإيميلك الإداري، وحد غيرك مش هيشوفها.',
                            'This link works once. Set a strong password for your admin account. Nobody else sees it.',
                        )}
                    </p>
                    <label className="coral-field">
                        <span className="coral-field-label">{t('كلمة السر', 'Password')}</span>
                        <input type="password" autoComplete="new-password" value={setupPass} onChange={(e) => setSetupPass(e.target.value)} />
                    </label>
                    <label className="coral-field">
                        <span className="coral-field-label">{t('تاني مرة', 'Once more')}</span>
                        <input type="password" autoComplete="new-password" value={setupPass2} onChange={(e) => setSetupPass2(e.target.value)} />
                    </label>
                    <p className="coral-note">
                        {t('12 حرف على الأقل، وفيهم حرف ورقم.', 'At least 12 characters, with a letter and a number.')}
                    </p>
                    {error ? <p className="coral-note is-warn">{error}</p> : null}
                    {setupPass && setupPass2 ? (
                        <button type="button" className="coral-cta" disabled={busy} onClick={saveSetup}>
                            {t('احفظ', 'Save')}
                        </button>
                    ) : (
                        <span className="coral-cta is-off">{t('احفظ', 'Save')}</span>
                    )}
                </div>
            </main>
        );
    }

    if (setupDone) {
        return (
            <main>
                <div className="coral-body">
                    <h1 className="coral-display coral-display-sm">{t('تم', 'Done')}</h1>
                    <p className="coral-para">
                        {t('كلمة السر اتسجلت. ادخل من صفحة الإدارة باسم المستخدم بتاعك.', 'Your password is set. Sign in from the admin page with your username.')}
                    </p>
                    <Link className="coral-cta" to="/admin">
                        {t('صفحة الإدارة', 'Admin page')}
                    </Link>
                </div>
            </main>
        );
    }

    if (!me) {
        return (
            <main>
                <div className="coral-body">
                    <Link className="coral-back" to="/">
                        <span className="coral-back-arrow" aria-hidden="true">
                            {lang === 'ar' ? '›' : '‹'}
                        </span>
                        {ui('backHome', lang)}
                    </Link>
                    <h1 className="coral-display coral-display-sm">{ui('adminSignIn', lang)}</h1>
                    <label className="coral-field">
                        <span className="coral-field-label">{ui('adminUser', lang)}</span>
                        <input type="text" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} />
                    </label>
                    <label className="coral-field">
                        <span className="coral-field-label">{ui('adminPass', lang)}</span>
                        <input
                            type="password"
                            autoComplete="current-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && username.trim() && password) void signIn();
                            }}
                        />
                    </label>
                    {error ? <p className="coral-note is-warn">{error}</p> : null}
                    {username.trim() && password ? (
                        <button type="button" className="coral-cta" disabled={busy} onClick={signIn}>
                            {ui('adminEnter', lang)}
                        </button>
                    ) : (
                        <span className="coral-cta is-off">{ui('adminEnter', lang)}</span>
                    )}
                </div>
            </main>
        );
    }

    const closed = !overview?.salesOpen;
    const admins: { id: string; username: string; isMe: boolean }[] = overview?.admins || [];
    const bookings: any[] = overview?.bookings || [];
    const pending = bookings.filter((item) => item.status === 'pending');
    const statusWord = (status: string) =>
        status === 'approved'
            ? t('مؤكد', 'Confirmed')
            : status === 'rejected'
              ? t('مرفوض', 'Rejected')
              : t('مستني موافقة', 'Waiting');
    const statusClass = (status: string) =>
        status === 'approved' ? 'coral-status is-approved' : status === 'rejected' ? 'coral-status is-rejected' : 'coral-status is-pending';
    const seatText = (item: any) =>
        (item.seats || [])
            .map((seat: any) => `${PART_BY_ID[seat.part as keyof typeof PART_BY_ID] ? PART_BY_ID[seat.part as keyof typeof PART_BY_ID].short[lang] : ''} ${seat.row}${seat.number}`)
            .join(' · ');

    const decide = async (code: string, decision: 'approve' | 'reject') => {
        setBusy(true);
        setError('');
        const res = await api.decide(code, decision);
        setBusy(false);
        if (!res.ok) {
            setError(t('مش عارف أسجل القرار، جرب تاني.', 'Could not record that decision, try again.'));
            return;
        }
        setNotice(
            decision === 'approve'
                ? t('اتأكد وصول الفلوس، والتذاكر بقت مؤكدة عنده.', 'Marked as paid. The tickets are confirmed for the buyer now.')
                : t('اترفض، والمقاعد رجعت متاحة للبيع.', 'Rejected. The seats are back on sale.'),
        );
        await load();
        onChanged();
    };

    const toggleSales = async () => {
        setBusy(true);
        await api.sales(closed);
        setBusy(false);
        await load();
        onChanged();
    };

    const addAdmin = async () => {
        setError('');
        setNotice('');
        setBusy(true);
        const res = await api.addAdmin(newUser.trim(), newPass);
        setBusy(false);
        if (res.ok) {
            setNewUser('');
            setNewPass('');
            setNotice(t('اتضاف. قوله يدخل ويغيّر كلمة السر.', 'Added. Ask them to sign in and change the password.'));
            await load();
        } else {
            setError(
                res.body?.error === 'username_taken'
                    ? t('الاسم ده مستخدم.', 'That username is taken.')
                    : t(`مش عارف أضيفه: ${res.body?.problems?.join(', ') || res.body?.error || ''}`, `Could not add: ${res.body?.problems?.join(', ') || res.body?.error || ''}`),
            );
        }
    };

    const removeAdmin = async (id: string) => {
        setBusy(true);
        await api.removeAdmin(id);
        setBusy(false);
        await load();
    };

    const signOut = async () => {
        await api.logout();
        setMe(null);
        setOverview(null);
    };

    return (
        <main>
            <div className="coral-body">
                <Link className="coral-back" to="/">
                    <span className="coral-back-arrow" aria-hidden="true">
                        {lang === 'ar' ? '›' : '‹'}
                    </span>
                    {ui('backHome', lang)}
                </Link>
                <h1 className="coral-display coral-display-sm">{ui('adminTitle', lang)}</h1>
                <p className="coral-note">
                    {t('داخل باسم', 'Signed in as')} <strong dir="ltr">{me}</strong>
                </p>
                {pending.length > 0 ? (
                    <p>
                        <span className="coral-badge">
                            {t('عندك', 'You have')} {pending.length} {t('حجز مستني موافقتك', 'bookings waiting for you')}
                        </span>
                    </p>
                ) : null}

                <h2 className="coral-label">{ui('adminSales', lang)}</h2>
                <div className="coral-admin-state">
                    <span className={closed ? 'coral-pill is-off' : 'coral-pill is-on'}>
                        {closed ? ui('adminClosed', lang) : ui('adminOpen', lang)}
                    </span>
                    <button type="button" className="coral-cta is-compact" disabled={busy} onClick={toggleSales}>
                        {closed ? ui('adminReopen', lang) : ui('adminClose', lang)}
                    </button>
                </div>
                <p className="coral-note">{ui('adminAutoNote', lang)}</p>
                <p className="coral-note">
                    {t('المباع', 'Sold')}: {overview?.soldSeats ?? 0} · {t('الحجوزات', 'Bookings')}: {bookings.length}
                </p>

                <h2 className="coral-label">{ui('adminAdmins', lang)}</h2>
                <ul className="coral-admin-list">
                    {admins.map((admin) => (
                        <li key={admin.id}>
                            <span className="coral-admin-avatar" aria-hidden="true">
                                {admin.username.charAt(0).toUpperCase()}
                            </span>
                            <span className="coral-admin-name" dir="ltr">
                                {admin.username}
                                {admin.isMe ? ` · ${t('إنت', 'you')}` : ''}
                            </span>
                            {admin.isMe ? null : (
                                <button
                                    type="button"
                                    className="coral-admin-remove"
                                    aria-label={`${ui('adminRemove', lang)} ${admin.username}`}
                                    disabled={busy}
                                    onClick={() => removeAdmin(admin.id)}
                                >
                                    ✕
                                </button>
                            )}
                        </li>
                    ))}
                </ul>
                <div className="coral-admin-add">
                    <input
                        type="text"
                        value={newUser}
                        placeholder={ui('adminAddPlaceholder', lang)}
                        autoComplete="off"
                        onChange={(e) => setNewUser(e.target.value)}
                    />
                    <input
                        type="password"
                        value={newPass}
                        placeholder={t('كلمة سر مؤقتة', 'Temporary password')}
                        autoComplete="new-password"
                        onChange={(e) => setNewPass(e.target.value)}
                    />
                    <button type="button" className="coral-cta is-compact" disabled={busy || !newUser.trim() || !newPass} onClick={addAdmin}>
                        {ui('adminAddCta', lang)}
                    </button>
                </div>
                <p className="coral-note">{ui('adminAdminsNote', lang)}</p>
                {notice ? <p className="coral-note">{notice}</p> : null}
                {error ? <p className="coral-note is-warn">{error}</p> : null}

                <h2 className="coral-label">{t('مستنية موافقتك', 'Waiting for your approval')}</h2>
                <p className="coral-note">
                    {t(
                        'كل حجز بيوصلك هنا أول ما يتعمل، بالمقاعد والاسم والمبلغ ورقم عملية إنستاباي. راجع التحويل، وبعدها أكد أو ارفض.',
                        'Every booking lands here the moment it is made, with the seats, the name, the amount and the InstaPay transfer reference. Check the transfer, then approve or reject.',
                    )}
                </p>
                {pending.length === 0 ? (
                    <p className="coral-para">{t('مفيش حجوزات مستنية موافقة دلوقتي.', 'Nothing waiting for approval right now.')}</p>
                ) : (
                    pending.map((item) => (
                        <div className="coral-approve" key={item.code}>
                            <div className="coral-approve-head">
                                <strong dir="ltr">{item.code}</strong>
                                <span>{item.name}</span>
                            </div>
                            <p className="coral-approve-seats">{seatText(item)}</p>
                            <p className="coral-approve-meta">
                                {item.seats?.length || 0} {t('مقعد', 'seats')} · {item.total} {t('ج.م', 'EGP')} ·{' '}
                                {t('إنستاباي', 'InstaPay')}: <span dir="ltr">{item.reference || '—'}</span>
                            </p>
                            <div className="coral-approve-actions">
                                <button type="button" className="coral-cta is-compact" disabled={busy} onClick={() => decide(item.code, 'approve')}>
                                    {t('أكد وصول الفلوس', 'Approve — money arrived')}
                                </button>
                                <button
                                    type="button"
                                    className="coral-cta is-quiet is-compact"
                                    disabled={busy}
                                    onClick={() => decide(item.code, 'reject')}
                                >
                                    {t('ارفض', 'Reject')}
                                </button>
                            </div>
                        </div>
                    ))
                )}

                <h2 className="coral-label">{t('كل الحجوزات', 'All bookings')}</h2>
                {bookings.length === 0 ? (
                    <p className="coral-para">{t('مفيش حجوزات لسه.', 'No bookings yet.')}</p>
                ) : (
                    <div className="coral-sum">
                        {bookings.map((item) => (
                            <div className="coral-sum-row" key={item.code}>
                                <span dir="ltr">{item.code}</span>
                                <span>
                                    {item.name} · {item.seats?.length || 0} {t('مقعد', 'seats')} · {item.total} {t('ج.م', 'EGP')} ·{' '}
                                    <span className={statusClass(item.status)}>{statusWord(item.status)}</span>
                                </span>
                            </div>
                        ))}
                    </div>
                )}

                <button type="button" className="coral-cta is-quiet" onClick={signOut}>
                    {ui('adminSignOut', lang)}
                </button>
            </div>
        </main>
    );
}
