import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FileCard, Link, Route, Routes, useNavigate } from '@instinct/files';
import qrcode from 'qrcode-generator';
import { api, type LiveState } from './api';
import { AdminPage } from './admin-page';
import logo from './photos/logo-320.png';

/* The InstaPay code: the payment link when the choir has one, otherwise the
   payment address itself, so a buyer can scan it inside the app. */
function PayQr({ text }: { text: string }) {
    const svg = useMemo(() => {
        const qr = qrcode(0, 'M');
        qr.addData(text);
        qr.make();
        return qr.createSvgTag({ cellSize: 5, margin: 2, scalable: true });
    }, [text]);
    return <div className="coral-qr" dangerouslySetInnerHTML={{ __html: svg }} />;
}

/* how many seats are taken and how many are left, straight from the live state */
function TicketCounter({ lang, taken, ready }: { lang: Lang; taken: Set<string>; ready: boolean }) {
    const forSale = useMemo(() => PARTS.reduce((total, part) => total + seatsForSale(part.id), 0), []);
    const booked = taken.size;
    const left = Math.max(0, forSale - booked);
    const share = forSale ? Math.min(100, Math.round((booked / forSale) * 100)) : 0;
    return (
        <div className="coral-count">
            <div className="coral-count-head">
                <span className="coral-count-title">{ui('counterTitle', lang)}</span>
                <span className="coral-count-total">
                    {ui('counterTotal', lang)} {forSale}
                </span>
            </div>
            <div className="coral-count-figures">
                <div className="coral-count-cell">
                    <strong>{ready ? booked : '—'}</strong>
                    <span>{ui('counterBooked', lang)}</span>
                </div>
                <div className="coral-count-cell is-left">
                    <strong>{ready ? left : '—'}</strong>
                    <span>{ui('counterLeft', lang)}</span>
                </div>
            </div>
            <div className="coral-count-bar">
                <i style={{ width: `${ready ? share : 0}%` }} />
            </div>
        </div>
    );
}
import {
    AREA,
    CHOIR,
    CHOIR_FULL,
    CONCERT,
    MAX_SEATS_PER_BOOKING,
    PARTS,
    PART_BY_ID,
    PAY_ACCOUNTS,
    VENUE,
    money,
    perfLabel,
    pick,
    rowsOfPart,
    seatById,
    seatsForSale,
    seatFull,
    seatLabel,
    seatsForSale,
    ui,
    type L,
    type Lang,
    type PartId,
    type Seat,
} from './data';

const DEFAULT_LANG: Lang = 'ar';

type Booking = {
    seats: string[];
    name: string;
    phone: string;
    code: string;
    accountId: string;
    reference: string;
};

const makeCode = (): string => {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = '';
    for (let i = 0; i < 5; i += 1) out += alphabet[Math.floor(Math.random() * alphabet.length)];
    return `CAN-${out}`;
};

const startBooking = (): Booking => ({
    seats: [],
    name: '',
    phone: '',
    code: makeCode(),
    accountId: PAY_ACCOUNTS[0].id,
    reference: '',
});

/* Input hardening: drop Arabic diacritics and tatweel, collapse runs of
   spaces, cap the length. The name is NOT trimmed while he types, otherwise
   the space between two names is eaten the moment he presses it. */
const tidy = (value: string): string =>
    value
        .normalize('NFKC')
        .replace(/[\u0640\u064B-\u0652]/g, '')
        .replace(/\s+/g, ' ')
        .slice(0, 60);

const typingName = (value: string): string =>
    value
        .normalize('NFKC')
        .replace(/[\u0640\u064B-\u0652]/g, '')
        .replace(/[^\u0600-\u06FFA-Za-z ]/g, '')
        .replace(/\s+/g, ' ')
        .slice(0, 60);

const phoneDigits = (value: string): string => value.replace(/\D/g, '').slice(0, 15);

const phoneOk = (value: string): boolean => {
    const digits = phoneDigits(value);
    return digits.length >= 8 && digits.length <= 15;
};

/* The choir wants the triple name written the way it is on the national ID:
   first, father and grandfather, either all Arabic or all Latin, three names,
   spaces between them, no digits and no symbols. */
const nameParts = (value: string): string[] => tidy(value).trim().split(/\s+/).filter(Boolean);
const nameOk = (value: string): boolean => {
    const clean = tidy(value).trim();
    const parts = nameParts(clean);
    if (parts.length !== 3) return false;
    if (parts.some((part) => part.length < 2)) return false;
    const arabic = /^[\u0600-\u06FF ]+$/.test(clean);
    const latin = /^[A-Za-z ]+$/.test(clean);
    return arabic || latin;
};

const sortSeats = (seats: Seat[]): Seat[] =>
    [...seats].sort((a, b) =>
        a.part === b.part ? (a.row === b.row ? a.number - b.number : a.row < b.row ? -1 : 1) : a.part < b.part ? -1 : 1,
    );

const PERF = CONCERT.performance;

function SiteHeader({ lang, onToggle }: { lang: Lang; onToggle: () => void }) {
    return (
        <header className="coral-head">
            <img className="coral-head-logo" src={logo} alt={pick(CHOIR, lang)} width={46} height={46} />
            <button
                type="button"
                className="coral-lang"
                onClick={onToggle}
                aria-label={lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
            >
                {lang === 'ar' ? 'English' : 'العربية'}
            </button>
        </header>
    );
}

function SiteFoot({ lang }: { lang: Lang }) {
    return (
        <footer className="coral-foot">
            <p className="coral-foot-line">
                {pick(CHOIR, lang)} — {pick(VENUE, lang)}
            </p>
            <p className="coral-note">{ui('footnote', lang)}</p>
            <Link className="coral-admin-entry" to="/admin" aria-label={ui('adminEntry', lang)} title={ui('adminEntry', lang)}>
                <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" focusable="false">
                    <path
                        d="M12 2a5 5 0 0 0-5 5v3H6.5A1.5 1.5 0 0 0 5 11.5v9A1.5 1.5 0 0 0 6.5 22h11a1.5 1.5 0 0 0 1.5-1.5v-9A1.5 1.5 0 0 0 17.5 10H17V7a5 5 0 0 0-5-5Zm0 2a3 3 0 0 1 3 3v3H9V7a3 3 0 0 1 3-3Zm0 9a1.75 1.75 0 0 1 .9 3.25V18a.9.9 0 0 1-1.8 0v-1.75A1.75 1.75 0 0 1 12 13Z"
                        fill="currentColor"
                    />
                </svg>
            </Link>
        </footer>
    );
}

function Barcode({ code }: { code: string }) {
    const widths: number[] = [];
    let seed = 11;
    for (let i = 0; i < 62; i += 1) {
        seed = (seed * 37 + code.charCodeAt(i % code.length) * (i + 5)) % 101;
        widths.push(seed % 3 === 0 ? 3 : seed % 2 === 0 ? 1 : 2);
    }
    return (
        <div className="coral-barcode" aria-hidden="true">
            {widths.map((width, index) => (
                <span key={index} style={{ width: `${width}px` }} />
            ))}
        </div>
    );
}

const seatsWord = (count: number, lang: Lang): string =>
    lang === 'ar' ? (count === 1 ? 'مقعد' : 'مقاعد') : count === 1 ? 'seat' : 'seats';

const partGroups = (seats: Seat[]): { part: PartId; seats: Seat[] }[] =>
    PARTS.map((part) => ({ part: part.id, seats: seats.filter((seat) => seat.part === part.id) })).filter(
        (group) => group.seats.length > 0,
    );

const seatsSummary = (seats: Seat[], lang: Lang): string => {
    if (seats.length === 0) return '—';
    if (seats.length <= 4) return seats.map((seat) => seatFull(seat, lang)).join(' · ');
    return partGroups(seats)
        .map((group) => `${group.seats.length} ${pick(PART_BY_ID[group.part].short, lang)}`)
        .join(' · ');
};

function PickedSeats({
    seats,
    lang,
    onRemove,
    onClear,
}: {
    seats: Seat[];
    lang: Lang;
    onRemove?: (seat: Seat) => void;
    onClear?: () => void;
}) {
    const groups = partGroups(seats);
    if (groups.length === 0) return <p className="coral-note">{ui('noSeatsYet', lang)}</p>;
    return (
        <div className="coral-picked">
            {onClear ? (
                <button type="button" className="coral-picked-clear" onClick={onClear}>
                    {ui('clearAll', lang)}
                </button>
            ) : null}
            {groups.map((group) => (
                <div className="coral-picked-group" key={group.part} data-area={group.part}>
                    <div className="coral-picked-head">
                        <span className="coral-picked-name">
                            <i className="coral-swatch-dot" aria-hidden="true" />
                            {pick(PART_BY_ID[group.part].name, lang)}
                        </span>
                        <span className="coral-picked-count">
                            {group.seats.length} {seatsWord(group.seats.length, lang)} ·{' '}
                            {money(group.seats.reduce((sum, seat) => sum + seat.price, 0), lang)}
                        </span>
                    </div>
                    <div className="coral-picked-list">
                        {group.seats.map((seat) =>
                            onRemove ? (
                                <button
                                    key={seat.id}
                                    type="button"
                                    className="coral-seat-mini"
                                    onClick={() => onRemove(seat)}
                                    aria-label={`${seatLabel(seat)} ✕`}
                                >
                                    <span dir="ltr">{seatLabel(seat)}</span>
                                    <em aria-hidden="true">✕</em>
                                </button>
                            ) : (
                                <span key={seat.id} className="coral-seat-mini is-static" dir="ltr">
                                    {seatLabel(seat)}
                                </span>
                            ),
                        )}
                    </div>
                </div>
            ))}
        </div>
    );
}

function HomePage({ lang, closed }: { lang: Lang; closed: boolean }) {
    return (
        <main>
            <section className="coral-hero">
                <div className="coral-arch" aria-hidden="true" />
                <div className="coral-glow" aria-hidden="true" />
                <p className="coral-hero-choir">{pick(CHOIR_FULL, lang)}</p>
                <h1 className="coral-display">{pick(CONCERT.title, lang)}</h1>
                <p className="coral-lede">{pick(CONCERT.lede, lang)}</p>
                <p className="coral-hero-meta">{pick(VENUE, lang)}</p>
            </section>

            <div className="coral-body">
                <h2 className="coral-label">{ui('when', lang)}</h2>
                <div className="coral-when">
                    <span className="coral-when-day">{PERF.day}</span>
                    <span className="coral-when-main">
                        <span className="coral-when-month">
                            {pick(PERF.month, lang)} {PERF.year}
                        </span>
                        <span className="coral-when-time">
                            {pick(PERF.weekday, lang)} · {pick(PERF.time, lang)}
                        </span>
                    </span>
                    <span className="coral-when-venue">{pick(VENUE, lang)}</span>
                </div>

                {closed ? (
                    <>
                        <span className="coral-cta is-off">{ui('chooseSeats', lang)}</span>
                        <p className="coral-note">{ui('closedBody', lang)}</p>
                    </>
                ) : (
                    <Link className="coral-cta" to="/seats">
                        {ui('chooseSeats', lang)}
                    </Link>
                )}

                <h2 className="coral-label">{ui('prices', lang)}</h2>
                <ul className="coral-prices">
                    {PARTS.map((part) => (
                        <li className="coral-price" key={part.id} data-area={part.id}>
                            <span className="coral-price-main">
                                <span className="coral-swatch" aria-hidden="true" />
                                <span>
                                    <span className="coral-row-name">{pick(part.name, lang)}</span>
                                    <span className="coral-row-detail">
                                        {pick(part.rows, lang)} · {seatsForSale(part.id)} {seatsWord(seatsForSale(part.id), lang)}
                                    </span>
                                </span>
                            </span>
                            <span className="coral-row-value">{money(part.price, lang)}</span>
                        </li>
                    ))}
                </ul>
                <p className="coral-note">{ui('priceNote', lang)}</p>

                <h2 className="coral-label">{ui('about', lang)}</h2>
                <p className="coral-para">{pick(CONCERT.about, lang)}</p>

                <h2 className="coral-label">{ui('programme', lang)}</h2>
                <ol className="coral-programme">
                    {CONCERT.programme.map((item, index) => (
                        <li key={index}>
                            <span className="coral-programme-n">{index + 1}</span>
                            <span>{pick(item, lang)}</span>
                        </li>
                    ))}
                </ol>
            </div>
        </main>
    );
}
function ZonePlan({
    lang,
    part,
    rows,
    chosen,
    closed,
    taken,
    onSeat,
    curve,
    scrollRef,
    onScroll,
}: {
    lang: Lang;
    part: PartId;
    rows: RowView[];
    chosen: string[];
    closed: boolean;
    taken: Set<string>;
    onSeat: (seat: Seat) => void;
    curve?: 'none' | 'all' | 'last';
    scrollRef?: (el: HTMLDivElement | null) => void;
    onScroll?: (event: React.UIEvent<HTMLDivElement>) => void;
}) {
    const info = PART_BY_ID[part];
    /* The drawing, exactly as the choir's chart has it: three blocks a row,
       the left block, the middle block and the right block, with the row
       letter standing in each of the two aisles. The middle block carries the
       two centre runs as one block of seats; the left and right blocks stay
       flush against the aisles and reach further out as the rows widen. The
       balcony, and the loge's last row, follow the curve of the balcony front,
       so those rows dip in the middle and their seats turn with the curve. */
    const PITCH = 24; /* one seat column */
    const SEAT_W = 22;
    const SEAT_H = 18;
    const AISLE = 40; /* the gap that carries the row letter */
    const ROW_PITCH = curve === 'all' ? 30 : 27;
    const LETTER_W = 14;

    /* seats the choir struck out of the drawing are not drawn at all */
    const run = (seats: Seat[]) => seats.filter((seat) => seat.state !== 'off');
    const view = rows.map(({ row, blocks }) => {
        const seats = (key: 'left' | 'centreL' | 'centreR' | 'right') => {
            const block = blocks.find((item) => item.key === key);
            return block ? run(block.seats) : [];
        };
        return {
            row,
            left: seats('left'),
            centre: [...seats('centreL'), ...seats('centreR')],
            right: seats('right'),
        };
    });

    const widest = (pick: (row: (typeof view)[number]) => number) =>
        view.reduce((most, row) => Math.max(most, pick(row)), 0);
    const nLeft = widest((row) => row.left.length);
    const nCentre = widest((row) => row.centre.length);
    const nRight = widest((row) => row.right.length);
    /* both halves the same width, so the aisle runs down the middle of the
       hall and the three zones share the same middle */
    const sideW = Math.max(nLeft, nRight) * PITCH;
    const centreW = nCentre * PITCH;
    const width = sideW * 2 + AISLE * 2 + centreW;
    const mid = width / 2;

    const isCurved = (index: number) =>
        curve === 'all' || (curve === 'last' && index === view.length - 1);
    const dipOf = (index: number) =>
        isCurved(index) ? Math.round(mid * (curve === 'last' ? 0.1 : 0.24)) : 0;
    const yAt = (index: number, x: number) => {
        const dip = dipOf(index);
        if (!dip) return 0;
        const off = (x + SEAT_W / 2 - mid) / mid;
        return Math.round(dip * (1 - off * off));
    };
    const rotAt = (index: number, x: number) => {
        const dip = dipOf(index);
        if (!dip) return 0;
        const slope = (-2 * dip * (x + SEAT_W / 2 - mid)) / (mid * mid);
        return Math.round((Math.atan(slope) * 180) / Math.PI * 10) / 10;
    };

    type Placed = { seat: Seat; x: number; y: number; rot: number };
    const placed: Placed[] = [];
    const letters: { row: string; x: number; y: number; key: string }[] = [];
    view.forEach((row, index) => {
        const top = index * ROW_PITCH;
        const push = (seats: Seat[], from: number) =>
            seats.forEach((seat, at) => {
                const x = from + at * PITCH;
                placed.push({ seat, x, y: top + yAt(index, x), rot: rotAt(index, x) });
            });
        /* flush against the aisle, reaching further out as the row widens */
        push(row.left, sideW - row.left.length * PITCH);
        if (row.centre.length) {
            push(row.centre, sideW + AISLE + (centreW - row.centre.length * PITCH) / 2);
        }
        push(row.right, sideW + AISLE + centreW + AISLE);
        const leftLetterX = sideW + (AISLE - LETTER_W) / 2;
        const rightLetterX = sideW + AISLE + centreW + (AISLE - LETTER_W) / 2;
        if (row.left.length) {
            letters.push({ row: row.row, x: leftLetterX, y: top + yAt(index, leftLetterX), key: `l-${row.row}` });
        }
        if (row.right.length) {
            letters.push({ row: row.row, x: rightLetterX, y: top + yAt(index, rightLetterX), key: `r-${row.row}` });
        }
    });

    const height = (view.length - 1) * ROW_PITCH + SEAT_H + dipOf(view.length - 1) + 6;

    return (
        <div className={curve === 'none' ? 'coral-zone' : 'coral-zone is-curved'}>
            <p className="coral-zone-head">
                <span className="coral-zone-name">{pick(info.name, lang)}</span>
                <span className="coral-zone-price">
                    {money(info.price, lang)}
                    <em className="coral-zone-temp">{ui('tempPrice', lang)}</em>
                </span>
            </p>
            <div className="coral-plan-scroll" ref={scrollRef} onScroll={onScroll}>
                <div className="coral-plan-rows" style={{ width: `${width}px` }}>
                    <div className="coral-plan-canvas" style={{ width: `${width}px`, height: `${height}px` }}>
                        {placed.map(({ seat, x, y, rot }) => {
                            const on = chosen.includes(seat.id);
                            const off = seat.state !== 'available' || closed || taken.has(seat.id);
                            return (
                                <button
                                    key={seat.id}
                                    type="button"
                                    className={on ? 'coral-plan-seat is-on' : off ? 'coral-plan-seat is-off' : 'coral-plan-seat'}
                                    style={{
                                        left: `${x}px`,
                                        top: `${y}px`,
                                        transform: rot ? `rotate(${rot}deg)` : undefined,
                                    }}
                                    disabled={off}
                                    aria-pressed={on}
                                    aria-label={`${seatLabel(seat)} · ${pick(info.name, lang)} · ${money(seat.price, lang)}`}
                                    onClick={() => onSeat(seat)}
                                >
                                    {seat.number}
                                </button>
                            );
                        })}
                        {letters.map(({ row, x, y, key }) => (
                            <span
                                key={key}
                                className="coral-plan-letter"
                                style={{ left: `${x}px`, top: `${y}px` }}
                                aria-hidden="true"
                            >
                                {row}
                            </span>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}

function SeatsPage({
    lang,
    booking,
    patch,
    closed,
    taken,
    loading,
}: {
    lang: Lang;
    booking: Booking;
    patch: (next: Partial<Booking>) => void;
    closed: boolean;
    taken: Set<string>;
    loading: boolean;
}) {
    const [warn, setWarn] = useState(false);
    const [full, setFull] = useState(false);
    const chosen = booking.seats;
    const chosenSeats = sortSeats(chosen.map((id) => seatById(id)).filter((seat): seat is Seat => Boolean(seat)));
    const total = chosenSeats.reduce((sum, seat) => sum + seat.price, 0);

    /* Each zone scrolls on its own so its header stays on screen; the three
       scrollers are kept in step so the rows stay aligned across zones. */
    const scrollers = useRef<(HTMLDivElement | null)[]>([]);
    const sync = (index: number) => (event: React.UIEvent<HTMLDivElement>) => {
        const left = event.currentTarget.scrollLeft;
        scrollers.current.forEach((el, at) => {
            if (el && at !== index && Math.abs(el.scrollLeft - left) > 1) el.scrollLeft = left;
        });
    };

    useEffect(() => {
        const centre = () => {
            scrollers.current.forEach((el) => {
                if (el) el.scrollLeft = Math.max(0, (el.scrollWidth - el.clientWidth) / 2);
            });
        };
        centre();
        const timer = window.setTimeout(centre, 120);
        window.addEventListener('resize', centre);
        return () => {
            window.clearTimeout(timer);
            window.removeEventListener('resize', centre);
        };
    }, [lang, closed]);

    const toggle = (seat: Seat) => {
        if (closed || seat.state !== 'available' || taken.has(seat.id)) return;
        if (chosen.includes(seat.id)) {
            patch({ seats: chosen.filter((id) => id !== seat.id) });
            setWarn(false);
            return;
        }
        if (chosen.length >= MAX_SEATS_PER_BOOKING) {
            setWarn(true);
            return;
        }
        patch({ seats: [...chosen, seat.id] });
        setWarn(false);
    };

    return (
        <main>
            <div className="coral-body is-seats">
                <Link className="coral-back" to="/">
                    <span className="coral-back-arrow" aria-hidden="true">
                        {lang === 'ar' ? '›' : '‹'}
                    </span>
                    {ui('backHome', lang)}
                </Link>
                <h1 className="coral-display coral-display-sm">{ui('seatsTitle', lang)}</h1>
                <p className="coral-eyebrow">
                    {pick(CONCERT.title, lang)} · {perfLabel(PERF, lang)} · {pick(PERF.time, lang)}
                </p>

                <TicketCounter lang={lang} taken={taken} ready={!loading} />

                {closed ? (
                    <div className="coral-closed">
                        <h2 className="coral-closed-title">{ui('closedTitle', lang)}</h2>
                        <p className="coral-para">{ui('closedBody', lang)}</p>
                    </div>
                ) : (
                    <>
                        <div className="coral-plan-tools">
                            <button type="button" className="coral-plan-tool" onClick={() => setFull((was) => !was)}>
                                {full ? ui('fitMap', lang) : ui('bigMap', lang)}
                            </button>
                        </div>
                        <div className={full ? 'coral-plan is-full' : 'coral-plan is-fit'}>
                            <div className="coral-plan-inner">
                                <ZonePlan
                                    lang={lang}
                                    part="p1"
                                    curve="none"
                                    rows={rowsOfPart('p1')}
                                    chosen={chosen}
                                    closed={closed}
                                    onSeat={toggle}
                                    taken={taken}
                                    scrollRef={(el) => { scrollers.current[0] = el; }}
                                    onScroll={sync(0)}
                                />
                                <ZonePlan
                                    lang={lang}
                                    part="p2"
                                    curve="last"
                                    rows={rowsOfPart('p2')}
                                    chosen={chosen}
                                    closed={closed}
                                    onSeat={toggle}
                                    taken={taken}
                                    scrollRef={(el) => { scrollers.current[1] = el; }}
                                    onScroll={sync(1)}
                                />
                                <div className="coral-plan-divider">
                                    <span>{ui('groundFloor', lang)}</span>
                                </div>
                                <ZonePlan
                                    lang={lang}
                                    part="p3"
                                    rows={rowsOfPart('p3')}
                                    chosen={chosen}
                                    closed={closed}
                                    onSeat={toggle}
                                    taken={taken}
                                    curve="all"
                                    scrollRef={(el) => { scrollers.current[2] = el; }}
                                    onScroll={sync(2)}
                                />
                            </div>
                        </div>

                        <div className="coral-legend is-state is-plan">
                            <span className="coral-legend-item">
                                <i className="coral-dot is-free" />
                                {ui('seatsAvailable', lang)}
                            </span>
                            <span className="coral-legend-item">
                                <i className="coral-dot is-on" />
                                {ui('seatsChosen', lang)}
                            </span>
                            <span className="coral-legend-item">
                                <i className="coral-dot is-off" />
                                {ui('seatsOff', lang)}
                            </span>
                        </div>
                        <p className="coral-note">{ui('ticketsSwipeHint', lang)}</p>
                        <p className="coral-note">{ui('mapNote', lang)}</p>
                    </>
                )}

                <h2 className="coral-label">{ui('yourSeats', lang)}</h2>
                <PickedSeats
                    seats={chosenSeats}
                    lang={lang}
                    onRemove={closed ? undefined : toggle}
                    onClear={!closed && chosenSeats.length > 0 ? () => patch({ seats: [] }) : undefined}
                />
                {warn && <p className="coral-note is-warn">{ui('maxSeats', lang)}</p>}

                <div className="coral-bar">
                    <div className="coral-bar-sum">
                        <span className="coral-bar-total">{money(total, lang)}</span>
                        <span className="coral-bar-count">
                            {chosenSeats.length} {seatsWord(chosenSeats.length, lang)} · {ui('ofMax', lang)}{' '}
                            {MAX_SEATS_PER_BOOKING}
                        </span>
                    </div>
                    {chosenSeats.length > 0 && !closed ? (
                        <Link className="coral-bar-cta" to="/details">
                            {ui('continue', lang)}
                        </Link>
                    ) : (
                        <span className="coral-bar-cta is-off">{ui('continue', lang)}</span>
                    )}
                </div>
                {!closed && chosenSeats.length === 0 ? <p className="coral-note">{ui('noSeats', lang)}</p> : null}
            </div>
        </main>
    );
}


function DetailsPage({
    lang,
    booking,
    patch,
    seats,
    total,
}: {
    lang: Lang;
    booking: Booking;
    patch: (next: Partial<Booking>) => void;
    seats: Seat[];
    total: number;
}) {
    const name = booking.name;
    const ready = nameOk(name) && phoneOk(booking.phone) && seats.length > 0;

    return (
        <main>
            <div className="coral-body">
                <Link className="coral-back" to="/seats">
                    <span className="coral-back-arrow" aria-hidden="true">
                        {lang === 'ar' ? '›' : '‹'}
                    </span>
                    {ui('yourSeats', lang)}
                </Link>
                <p className="coral-eyebrow">{ui('detailsEyebrow', lang)}</p>
                <h1 className="coral-display coral-display-sm">{ui('detailsTitle', lang)}</h1>

                <label className="coral-field">
                    <span className="coral-field-label">{ui('name', lang)}</span>
                    <input
                        type="text"
                        value={name}
                        autoComplete="name"
                        placeholder={lang === 'ar' ? 'مثال: ريمون وليم جرجس' : 'e.g. Remon William Girgis'}
                        maxLength={60}
                        onChange={(event) => patch({ name: typingName(event.target.value) })}
                    />
                </label>
                <p className="coral-note">{ui('nameHint', lang)}</p>
                {name.trim().length > 0 && !nameOk(name) ? <p className="coral-note is-warn">{ui('nameWarn', lang)}</p> : null}

                <label className="coral-field">
                    <span className="coral-field-label">{ui('phone', lang)}</span>
                    <input
                        type="tel"
                        inputMode="tel"
                        dir="ltr"
                        value={booking.phone}
                        autoComplete="tel"
                        placeholder="01xxxxxxxxx"
                        maxLength={15}
                        onChange={(event) => patch({ phone: phoneDigits(event.target.value) })}
                    />
                </label>
                <p className="coral-note">{ui('phoneHint', lang)}</p>

                <h2 className="coral-label">{ui('yourSeats', lang)}</h2>
                <PickedSeats seats={seats} lang={lang} />

                <div className="coral-sum">
                    <div className="coral-sum-row">
                        <span>{pick(CONCERT.title, lang)}</span>
                        <span>{perfLabel(PERF, lang)}</span>
                    </div>
                    <div className="coral-sum-row">
                        <span>{ui('seats', lang)}</span>
                        <span>{seatsSummary(seats, lang)}</span>
                    </div>
                    <div className="coral-sum-row is-total">
                        <span>{ui('total', lang)}</span>
                        <strong>{money(total, lang)}</strong>
                    </div>
                </div>

                {ready ? (
                    <Link className="coral-cta" to="/pay">
                        {ui('continueToTerms', lang)}
                    </Link>
                ) : (
                    <>
                        <span className="coral-cta is-off">{ui('continueToTerms', lang)}</span>
                        <p className="coral-note">{ui('needName', lang)}</p>
                    </>
                )}
            </div>
        </main>
    );
}

function TermsPage({
    lang,
    booking,
    seats,
    total,
}: {
    lang: Lang;
    booking: Booking;
    seats: Seat[];
    total: number;
}) {
    const [agreed, setAgreed] = useState(false);
    const ready = agreed && seats.length > 0;

    return (
        <main>
            <div className="coral-body">
                <Link className="coral-back" to="/details">
                    <span className="coral-back-arrow" aria-hidden="true">
                        {lang === 'ar' ? '›' : '‹'}
                    </span>
                    {ui('detailsTitle', lang)}
                </Link>
                <p className="coral-eyebrow">{ui('termsEyebrow', lang)}</p>
                <h1 className="coral-display coral-display-sm">{ui('termsTitle', lang)}</h1>

                <h2 className="coral-label">{ui('yourDetails', lang)}</h2>
                <div className="coral-recap">
                    <div className="coral-recap-row">
                        <span className="coral-recap-label">{ui('nameShort', lang)}</span>
                        <span className="coral-recap-value">{booking.name.trim() || '—'}</span>
                    </div>
                    <div className="coral-recap-row">
                        <span className="coral-recap-label">{ui('mobileShort', lang)}</span>
                        <span className="coral-recap-value" dir="ltr">
                            {booking.phone.trim() || '—'}
                        </span>
                    </div>
                    <Link className="coral-recap-edit" to="/details">
                        {ui('edit', lang)}
                    </Link>
                </div>

                <h2 className="coral-label">{ui('yourSeats', lang)}</h2>
                <PickedSeats seats={seats} lang={lang} />

                <h2 className="coral-label">{ui('payment', lang)}</h2>
                <div className="coral-method is-on is-static">
                    <span className="coral-method-head">
                        <span className="coral-radio is-on" aria-hidden="true" />
                        <span className="coral-row-name">{ui('instapay', lang)}</span>
                    </span>
                    <span className="coral-method-note">{ui('instapayNote', lang)}</span>
                </div>

                <label className="coral-check">
                    <input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} />
                    <span>{ui('terms', lang)}</span>
                </label>

                <div className="coral-sum">
                    <div className="coral-sum-row">
                        <span>{pick(CONCERT.title, lang)}</span>
                        <span>{perfLabel(PERF, lang)}</span>
                    </div>
                    <div className="coral-sum-row">
                        <span>{ui('seats', lang)}</span>
                        <span>{seatsSummary(seats, lang)}</span>
                    </div>
                    <div className="coral-sum-row is-total">
                        <span>{ui('amountToTransfer', lang)}</span>
                        <strong>{money(total, lang)}</strong>
                    </div>
                </div>

                {ready ? (
                    <Link className="coral-cta" to="/pay">
                        {ui('toPayment', lang)}
                    </Link>
                ) : (
                    <>
                        <span className="coral-cta is-off">{ui('toPayment', lang)}</span>
                        <p className="coral-note">{ui('needAgree', lang)}</p>
                    </>
                )}
            </div>
        </main>
    );
}

function PayPage({
    lang,
    booking,
    patch,
    seats,
    total,
}: {
    lang: Lang;
    booking: Booking;
    patch: (next: Partial<Booking>) => void;
    seats: Seat[];
    total: number;
    onBooked: (code: string, total: number) => void;
}) {
    const account = PAY_ACCOUNTS.find((item) => item.id === booking.accountId) ?? PAY_ACCOUNTS[0];
    const navigate = useNavigate();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [copied, setCopied] = useState(false);
    const book = async () => {
        setBusy(true);
        setError('');
        const res = await api.book({
            name: booking.name,
            phone: booking.phone,
            seats: booking.seats,
            account: booking.accountId === 'two' ? 'two' : 'one',
        });
        setBusy(false);
        if (res.ok) {
            onBooked(res.body.code, res.body.total);
            navigate('/ticket');
            return;
        }
        setError(
            res.body?.error === 'seat_taken'
                ? ui('seatGone', lang)
                : res.body?.error === 'sales_closed'
                  ? ui('closedBody', lang)
                  : ui('bookFailed', lang),
        );
    };

    const copyIpa = async (value: string) => {
        try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
        } catch {
            setCopied(false);
        }
    };

    return (
        <main>
            <div className="coral-body">
                <Link className="coral-back" to="/details">
                    <span className="coral-back-arrow" aria-hidden="true">
                        {lang === 'ar' ? '›' : '‹'}
                    </span>
                    {ui('detailsTitle', lang)}
                </Link>
                <p className="coral-eyebrow">{ui('payEyebrow', lang)}</p>

                <div className="coral-amount">
                    <span className="coral-amount-value">{total}</span>
                    <span className="coral-amount-unit">{lang === 'ar' ? 'ج.م' : 'EGP'}</span>
                </div>
                <p className="coral-amount-for">
                    {pick(CONCERT.title, lang)} · {seatsSummary(seats, lang)}
                </p>

                <p className="coral-note">{ui('payChoose', lang)}</p>

                <div className="coral-methods">
                    {PAY_ACCOUNTS.map((item) => {
                        const on = item.id === booking.accountId;
                        return (
                            <button
                                key={item.id}
                                type="button"
                                className={on ? 'coral-method is-on' : 'coral-method'}
                                aria-pressed={on}
                                onClick={() => patch({ accountId: item.id })}
                            >
                                <span className="coral-method-head">
                                    <span className={on ? 'coral-radio is-on' : 'coral-radio'} aria-hidden="true" />
                                    <span className="coral-row-name">{pick(item.label, lang)}</span>
                                </span>
                                <span className="coral-method-note" dir="ltr">
                                    {item.ipa}
                                </span>
                            </button>
                        );
                    })}
                </div>

                <div className="coral-pay">
                    {account.link ? (
                        <a className="coral-cta" href={account.link} target="_blank" rel="noreferrer">
                            {ui('payOpen', lang)}
                        </a>
                    ) : null}
                    <PayQr text={account.link || account.ipa} />
                    <p className="coral-pay-amount">
                        {ui('amountToTransfer', lang)}: <strong>{money(total, lang)}</strong>
                    </p>
                    <button type="button" className="coral-copy-btn" onClick={() => void copyIpa(account.ipa)}>
                        <code dir="ltr">{account.ipa}</code>
                        <span>{copied ? ui('payCopied', lang) : ui('payCopy', lang)}</span>
                    </button>
                    <p className="coral-pay-hint">{ui('payScan', lang)}</p>
                    <p className="coral-copy-hint">{ui('payQrCaption', lang)}</p>
                </div>

                <h2 className="coral-label">{ui('howTo', lang)}</h2>
                <ol className="coral-steps">
                    <li>{ui('step1', lang)}</li>
                    <li>{ui('step2', lang)}</li>
                    <li>{ui('step3', lang)}</li>
                    <li>{ui('step4', lang)}</li>
                </ol>

                <div className="coral-callout">{ui('holdNote', lang)}</div>

                {error ? <p className="coral-note is-warn">{error}</p> : null}
                <button type="button" className="coral-cta" disabled={busy} onClick={book}>
                    {busy ? ui('working', lang) : ui('paidCta', lang)}
                </button>
                <p className="coral-note">{ui('paySample', lang)}</p>
            </div>
        </main>
    );
}

function ConfirmPage({
    lang,
    booking,
    seats,
    total,
    onBooked,
}: {
    lang: Lang;
    booking: Booking;
    seats: Seat[];
    total: number;
    onBooked: (code: string, total: number) => void;
}) {
    const navigate = useNavigate();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const submit = async () => {
        setBusy(true);
        setError('');
        const res = await api.book({
            name: booking.name,
            phone: booking.phone,
            seats: booking.seats,
            account: booking.accountId === 'two' ? 'two' : 'one',
        });
        setBusy(false);
        if (res.ok) {
            onBooked(res.body.code, res.body.total);
            navigate('/ticket');
            return;
        }
        setError(
            res.body?.error === 'seat_taken'
                ? ui('seatGone', lang)
                : res.body?.error === 'sales_closed'
                  ? ui('closedBody', lang)
                  : ui('bookFailed', lang),
        );
    };

    return (
        <main>
            <div className="coral-body">
                <p className="coral-eyebrow">{ui('confirmEyebrow', lang)}</p>
                <h1 className="coral-display coral-display-sm">{ui('confirmTitle', lang)}</h1>
                <p className="coral-para">{ui('confirmBody', lang)}</p>

                <div className="coral-sum">
                    <div className="coral-sum-row">
                        <span>{ui('reference', lang)}</span>
                        <strong dir="ltr">{booking.code}</strong>
                    </div>
                    <div className="coral-sum-row">
                        <span>{pick(CONCERT.title, lang)}</span>
                        <span>{perfLabel(PERF, lang)}</span>
                    </div>
                    <div className="coral-sum-row">
                        <span>{ui('seats', lang)}</span>
                        <span>{seatsSummary(seats, lang)}</span>
                    </div>
                    <div className="coral-sum-row is-total">
                        <span>{ui('total', lang)}</span>
                        <strong>{money(total, lang)}</strong>
                    </div>
                </div>

                {error ? <p className="coral-note is-warn">{error}</p> : null}

                <button type="button" className="coral-cta" disabled={busy} onClick={submit}>
                    {busy ? ui('working', lang) : ui('showTicket', lang)}
                </button>
            </div>
        </main>
    );
}

function TicketPage({ lang, booking, seats, total }: { lang: Lang; booking: Booking; seats: Seat[]; total: number }) {
    /* A buyer who comes back later can open the tickets again with the booking
       code: /ticket?code=CAN-XXXXX reads the booking from the server. */
    const codeParam = new URLSearchParams(window.location.search).get('code')?.trim().toUpperCase() || '';
    const [remote, setRemote] = useState<{ seats: Seat[]; status: 'pending' | 'approved' | 'rejected' | 'expired'; name: string } | null>(null);
    useEffect(() => {
        if (!codeParam) return;
        let alive = true;
        api.booking(codeParam).then((res) => {
            if (!alive || !res.ok) return;
            const found = (res.body.seats || [])
                .map((item) => seatById(item.id))
                .filter((seat): seat is Seat => Boolean(seat));
            setRemote({ seats: found, status: res.body.status, name: res.body.name || '' });
        });
        return () => {
            alive = false;
        };
    }, [codeParam]);
    const shownSeats = remote && remote.seats.length ? remote.seats : seats;
    const shownCode = codeParam || booking.code;
    const shownName = (remote?.name || booking.name).trim();
    const [at, setAt] = useState(0);
    const strip = useRef<HTMLDivElement | null>(null);
    const slideTo = (index: number) => {
        const el = strip.current;
        const slide = el?.children[index] as HTMLElement | undefined;
        if (el && slide) el.scrollTo({ left: slide.offsetLeft - el.offsetLeft, behavior: 'smooth' });
        setAt(index);
    };
    const onScroll = () => {
        const el = strip.current;
        if (!el) return;
        const width = el.clientWidth || 1;
        /* the page is RTL, so the strip scrolls into negative values */
        const next = Math.round(Math.abs(el.scrollLeft) / width);
        setAt(Math.max(0, Math.min(shownSeats.length - 1, next)));
    };
    const [status, setStatus] = useState<'pending' | 'approved' | 'rejected'>('pending');
    const [checking, setChecking] = useState(false);
    const refreshStatus = async () => {
        if (!shownCode) return;
        setChecking(true);
        const res = await api.booking(shownCode);
        setChecking(false);
        if (res.ok && res.body?.status) setStatus(res.body.status);
    };
    useEffect(() => {
        void refreshStatus();
        const timer = window.setInterval(refreshStatus, 20000);
        return () => window.clearInterval(timer);
    }, [shownCode]);
    useEffect(() => {
        if (remote) setStatus(remote.status);
    }, [remote]);
    const stampLabel =
        status === 'approved'
            ? ui('statusApproved', lang)
            : status === 'rejected'
              ? ui('statusRejected', lang)
              : status === 'expired'
                ? ui('statusExpired', lang)
                : ui('statusPending', lang);
    const stampClass =
        status === 'approved'
            ? 'coral-stamp is-ok'
            : status === 'rejected' || status === 'expired'
              ? 'coral-stamp is-bad'
              : 'coral-stamp';
    const statusNote =
        status === 'approved'
            ? ui('approvedNote', lang)
            : status === 'rejected'
              ? ui('rejectedNote', lang)
              : status === 'expired'
                ? ui('expiredNote', lang)
                : ui('pendingNote', lang);
    return (
        <main>
            <div className="coral-body">
                <Link className="coral-back" to="/">
                    <span className="coral-back-arrow" aria-hidden="true">
                        {lang === 'ar' ? '›' : '‹'}
                    </span>
                    {ui('reference', lang)} {shownCode}
                </Link>
                <p className="coral-eyebrow">{ui('ticketEyebrow', lang)}</p>
                <h1 className="coral-display coral-display-sm">{ui('ticketsTitle', lang)}</h1>
                <p className="coral-para">
                    {shownSeats.length} {ui('ticketsCount', lang)} · {ui('ticketPerSeat', lang)}
                </p>

                {shownSeats.length === 0 ? (
                    <>
                        <p className="coral-para">{ui('noTicketsYet', lang)}</p>
                        <Link className="coral-cta" to="/seats">
                            {ui('pickSeatsCta', lang)}
                        </Link>
                    </>
                ) : null}
                <div className="coral-strip" ref={strip} onScroll={onScroll}>
                    {shownSeats.map((seat, index) => {
                        const ticket = `${shownCode}-${String(index + 1).padStart(2, '0')}`;
                        return (
                            <article className="coral-ticket is-slide" key={seat.id}>
                                <div className="coral-ticket-top">
                                    <span className={stampClass}>{stampLabel}</span>
                                    <img className="coral-ticket-logo" src={logo} alt={pick(CHOIR, lang)} width={64} height={64} />
                                    <p className="coral-ticket-choir">{pick(CHOIR_FULL, lang)}</p>
                                </div>
                                <div className="coral-ticket-body">
                                    <h2 className="coral-ticket-title">{pick(CONCERT.title, lang)}</h2>
                                    <p className="coral-ticket-when">
                                        {perfLabel(PERF, lang)} — {pick(PERF.time, lang)}
                                    </p>
                                    <dl className="coral-ticket-grid">
                                        <div>
                                            <dt>{ui('zoneLabel', lang)}</dt>
                                            <dd>{pick(PART_BY_ID[seat.part].short, lang)}</dd>
                                        </div>
                                        <div>
                                            <dt>{ui('seatLabel', lang)}</dt>
                                            <dd dir="ltr">
                                                {seat.row}
                                                {seat.number}
                                            </dd>
                                        </div>
                                        <div>
                                            <dt>{ui('ticketWord', lang)}</dt>
                                            <dd>
                                                {index + 1} {ui('ticketOf', lang)} {shownSeats.length}
                                            </dd>
                                        </div>
                                        <div>
                                            <dt>{ui('price', lang)}</dt>
                                            <dd>{money(seat.price, lang)}</dd>
                                        </div>
                                        <div className="is-wide">
                                            <dt>{ui('who', lang)}</dt>
                                            <dd>{shownName || '—'}</dd>
                                        </div>
                                    </dl>
                                </div>
                                <div className="coral-perf" aria-hidden="true" />
                                <div className="coral-ticket-foot">
                                    <Barcode code={ticket} />
                                    <p className="coral-code" dir="ltr">
                                        {ticket}
                                    </p>
                                    <p className="coral-ticket-note">{ui('ticketSample', lang)}</p>
                                </div>
                            </article>
                        );
                    })}
                </div>

                <div className="coral-dots">
                    {shownSeats.map((seat, index) => (
                        <button
                            key={seat.id}
                            type="button"
                            className={index === at ? 'coral-dot-btn is-on' : 'coral-dot-btn'}
                            aria-label={`${ui('ticketWord', lang)} ${index + 1}`}
                            onClick={() => slideTo(index)}
                        />
                    ))}
                </div>
                <p className="coral-note is-center">{ui('ticketsSwipeHint', lang)}</p>

                <p className="coral-callout">{statusNote}</p>
                <p className="coral-note">{ui('ticketKeep', lang)}</p>
            <button type="button" className="coral-cta is-quiet is-compact" disabled={checking} onClick={refreshStatus}>
                {ui('refreshStatus', lang)}
            </button>
                <Link className="coral-cta is-quiet" to="/">
                    {ui('backHome', lang)}
                </Link>
            </div>
        </main>
    );
}

export function App() {
    const [lang, setLang] = useState<Lang>(DEFAULT_LANG);
    const [booking, setBooking] = useState<Booking>(startBooking);
    const patch = (next: Partial<Booking>) => setBooking((prev) => ({ ...prev, ...next }));

    const [live, setLive] = useState<LiveState | null>(null);
    const refresh = useCallback(async () => {
        const res = await api.state();
        if (res.ok) setLive(res.body);
    }, []);

    useEffect(() => {
        void refresh();
        const timer = window.setInterval(() => void refresh(), 20000);
        return () => window.clearInterval(timer);
    }, [refresh]);

    const closed = live ? !live.salesOpen : false;
    const taken = useMemo(() => new Set(live?.taken ?? []), [live]);

    const seats = sortSeats(booking.seats.map((id) => seatById(id)).filter((seat): seat is Seat => Boolean(seat)));
    const total = seats.reduce((sum, seat) => sum + seat.price, 0);

    return (
        <FileCard lang={lang === 'ar' ? 'ar' : 'en'} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
            <div className="coral-app" data-lang={lang}>
                <SiteHeader lang={lang} onToggle={() => setLang(lang === 'ar' ? 'en' : 'ar')} />
                <p className="coral-ribbon">{ui('ribbon', lang)}</p>

                <Routes>
                    <Route path="/" element={<HomePage lang={lang} closed={closed} />} />
                    <Route
                        path="/seats"
                        element={<SeatsPage lang={lang} booking={booking} patch={patch} closed={closed} taken={taken} loading={!live} />}
                    />
                    <Route path="/details" element={<DetailsPage lang={lang} booking={booking} patch={patch} seats={seats} total={total} />} />
                    <Route path="/terms" element={<TermsPage lang={lang} booking={booking} seats={seats} total={total} />} />
                    <Route
                        path="/pay"
                        element={
                            <PayPage
                                lang={lang}
                                booking={booking}
                                patch={patch}
                                seats={seats}
                                total={total}
                                onBooked={(code, serverTotal) => {
                                    patch({ code });
                                    void refresh();
                                    void serverTotal;
                                }}
                            />
                        }
                    />
                    <Route
                        path="/confirm"
                        element={
                            <ConfirmPage
                                lang={lang}
                                booking={booking}
                                seats={seats}
                                total={total}
                                onBooked={(code, serverTotal) => {
                                    patch({ code });
                                    void refresh();
                                    void serverTotal;
                                }}
                            />
                        }
                    />
                    <Route path="/ticket" element={<TicketPage lang={lang} booking={booking} seats={seats} total={total} />} />
                    <Route path="/admin" element={<AdminPage lang={lang} onChanged={refresh} />} />
                </Routes>

                <SiteFoot lang={lang} />
            </div>
        </FileCard>
    );
}
