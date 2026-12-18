export type Lang = 'ar' | 'en';
export type L = { ar: string; en: string };

export const pick = (value: L, lang: Lang): string => value[lang];

export const CHOIR: L = { ar: 'كورال أم النور', en: 'Om El Nour Choir' };
export const CHOIR_FULL: L = { ar: 'كورال أم النور — الدقي', en: 'Om El Nour Choir — Dokki' };
export const AREA: L = { ar: 'الدقي', en: 'Dokki' };
export const VENUE: L = { ar: 'مسرح الأنبا رويس', en: 'Anba Roueis Theatre' };

/* The choir's rule: ten tickets is the most one booking may take. */
export const MAX_SEATS_PER_BOOKING = 10;

/* ---------- the hall ----------
   The plan is transcribed from the choir's own seating drawing (three parts,
   rows A to R). Each row is drawn in up to four blocks, exactly as the
   drawing has them: a left block, a centre split by the middle aisle
   (odd numbers then even numbers), and a right block. Seat numbers repeat
   between parts, so every seat is keyed by part as well as row and number.
   Total seats in the drawing: 739. Row Q seats 1 to 9 are marked cancelled
   on the drawing, which leaves 730 for sale. */

export type PartId = 'p1' | 'p2' | 'p3';

export type Part = {
    id: PartId;
    name: L;
    short: L;
    rows: L;
    price: number;
};

export const PARTS: Part[] = [
    {
        id: 'p1',
        name: { ar: 'صف أول', en: 'First tier' },
        short: { ar: 'صف أول', en: 'First tier' },
        rows: { ar: 'الصفوف A–H', en: 'Rows A–H' },
        price: 350,
    },
    {
        id: 'p2',
        name: { ar: 'صف ثاني', en: 'Second tier' },
        short: { ar: 'صف ثاني', en: 'Second tier' },
        rows: { ar: 'الصفوف I–R', en: 'Rows I–R' },
        price: 300,
    },
    {
        id: 'p3',
        name: { ar: 'بلكون', en: 'Balcony' },
        short: { ar: 'بلكون', en: 'Balcony' },
        rows: { ar: 'الصفوف A–H', en: 'Rows A–H' },
        price: 250,
    },
];

export const PART_BY_ID: Record<PartId, Part> = PARTS.reduce(
    (acc, part) => ({ ...acc, [part.id]: part }),
    {} as Record<PartId, Part>,
);

export type RowSpec = {
    row: string;
    left: number[];
    centreL: number[];
    centreR: number[];
    right: number[];
};

const PLAN: Record<PartId, RowSpec[]> = {
    p1: [
        { row: 'A', left: [21, 19, 17, 15, 13, 11], centreL: [], centreR: [], right: [10, 12, 14, 16, 18, 20] },
        { row: 'B', left: [23, 21, 19, 17, 15, 13, 11], centreL: [9, 7, 5, 3, 1], centreR: [2, 4, 6, 8, 10], right: [12, 14, 16, 18, 20, 22, 24] },
        { row: 'C', left: [23, 21, 19, 17, 15, 13, 11], centreL: [9, 7, 5, 3, 1], centreR: [2, 4, 6, 8], right: [10, 12, 14, 16, 18, 20, 22] },
        { row: 'D', left: [25, 23, 21, 19, 17, 15, 13, 11], centreL: [9, 7, 5, 3, 1], centreR: [2, 4, 6, 8, 10], right: [12, 14, 16, 18, 20, 22, 24, 26] },
        { row: 'E', left: [25, 23, 21, 19, 17, 15, 13, 11], centreL: [9, 7, 5, 3, 1], centreR: [2, 4, 6, 8], right: [10, 12, 14, 16, 18, 20, 22, 24] },
        { row: 'F', left: [27, 25, 23, 21, 19, 17, 15, 13, 11], centreL: [9, 7, 5, 3, 1], centreR: [2, 4, 6, 8, 10], right: [12, 14, 16, 18, 20, 22, 24, 26, 28] },
        { row: 'G', left: [27, 25, 23, 21, 19, 17, 15, 13, 11], centreL: [9, 7, 5, 3, 1], centreR: [2, 4, 6, 8], right: [10, 12, 14, 16, 18, 20, 22, 24, 26] },
        { row: 'H', left: [27, 25, 23, 21, 19, 17, 15, 13, 11], centreL: [9, 7, 5, 3, 1], centreR: [2, 4, 6, 8, 10], right: [12, 14, 16, 18, 20, 22, 24, 26, 28] },
    ],
    p2: [
        { row: 'I', left: [27, 25, 23, 21, 19, 17, 15, 13, 11], centreL: [9, 7, 5, 3, 1], centreR: [2, 4, 6, 8], right: [10, 12, 14, 16, 18, 20, 22, 24, 26] },
        { row: 'J', left: [29, 27, 25, 23, 21, 19, 17, 15, 13, 11], centreL: [9, 7, 5, 3, 1], centreR: [2, 4, 6, 8], right: [10, 12, 14, 16, 18, 20, 22, 24, 26, 28] },
        { row: 'K', left: [29, 27, 25, 23, 21, 19, 17, 15, 13, 11], centreL: [9, 7, 5, 3, 1], centreR: [2, 4, 6, 8], right: [10, 12, 14, 16, 18, 20, 22, 24, 26, 28] },
        { row: 'L', left: [29, 27, 25, 23, 21, 19, 17, 15, 13, 11], centreL: [9, 7, 5, 3, 1], centreR: [2, 4, 6, 8], right: [10, 12, 14, 16, 18, 20, 22, 24, 26, 28] },
        { row: 'M', left: [29, 27, 25, 23, 21, 19, 17, 15, 13, 11], centreL: [9, 7, 5, 3, 1], centreR: [2, 4, 6, 8], right: [10, 12, 14, 16, 18, 20, 22, 24, 26, 28] },
        { row: 'N', left: [31, 29, 27, 25, 23, 21, 19, 17, 15, 13, 11], centreL: [9, 7, 5, 3, 1], centreR: [2, 4, 6, 8], right: [10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30] },
        { row: 'O', left: [31, 29, 27, 25, 23, 21, 19, 17, 15, 13, 11], centreL: [9, 7, 5, 3, 1], centreR: [2, 4, 6, 8], right: [10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30] },
        { row: 'P', left: [31, 29, 27, 25, 23, 21, 19, 17, 15, 13, 11], centreL: [9, 7, 5, 3, 1], centreR: [2, 4, 6, 8], right: [10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30] },
        { row: 'Q', left: [31, 29, 27, 25, 23, 21, 19, 17, 15, 13, 11], centreL: [9, 7, 5, 3, 1], centreR: [2, 4, 6, 8], right: [10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30] },
        { row: 'R', left: [19, 17, 15, 13, 11, 9, 7, 5, 3, 1], centreL: [], centreR: [], right: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20] },
    ],
    p3: [
        { row: 'A', left: [35, 33, 31, 29, 27, 25, 23, 21, 19, 17, 15, 13, 11, 9], centreL: [7, 5, 3, 1], centreR: [2, 4, 6], right: [8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34] },
        { row: 'B', left: [35, 33, 31, 29, 27, 25, 23, 21, 19, 17, 15, 13, 11, 9], centreL: [7, 5, 3, 1], centreR: [2, 4, 6], right: [8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34] },
        { row: 'C', left: [35, 33, 31, 29, 27, 25, 23, 21, 19, 17, 15, 13, 11, 9], centreL: [7, 5, 3, 1], centreR: [2, 4, 6], right: [8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34] },
        { row: 'D', left: [29, 27, 25, 23, 21, 19, 17, 15, 13, 11, 9, 7, 5, 3, 1], centreL: [], centreR: [], right: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30] },
        { row: 'E', left: [29, 27, 25, 23, 21, 19, 17, 15, 13, 11, 9, 7, 5, 3, 1], centreL: [], centreR: [], right: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30] },
        { row: 'F', left: [29, 27, 25, 23, 21, 19, 17, 15, 13, 11, 9, 7, 5, 3, 1], centreL: [], centreR: [], right: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30] },
        { row: 'G', left: [31, 29, 27, 25, 23, 21, 19, 17, 15, 13, 11, 9, 7, 5, 3, 1], centreL: [], centreR: [], right: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32] },
        { row: 'H', left: [31, 29, 27, 25, 23, 21, 19, 17, 15, 13, 11, 9, 7, 5, 3, 1], centreL: [], centreR: [], right: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32] },
    ],
};

/* Seats the choir struck out on the drawing: row Q, numbers 1 to 9. */
const CANCELLED: { part: PartId; row: string; numbers: number[] }[] = [
    { part: 'p2', row: 'Q', numbers: [1, 2, 3, 4, 5, 6, 7, 8, 9] },
];

export type SeatState = 'available' | 'off';

export type Seat = {
    id: string;
    part: PartId;
    row: string;
    number: number;
    block: 'left' | 'centreL' | 'centreR' | 'right';
    price: number;
    state: SeatState;
};

const isCancelled = (part: PartId, row: string, number: number): boolean =>
    CANCELLED.some((entry) => entry.part === part && entry.row === row && entry.numbers.includes(number));

const buildSeats = (): Seat[] => {
    const seats: Seat[] = [];
    (Object.keys(PLAN) as PartId[]).forEach((part) => {
        PLAN[part].forEach((spec) => {
            (['left', 'centreL', 'centreR', 'right'] as const).forEach((block) => {
                spec[block].forEach((number) => {
                    seats.push({
                        id: `${part}-${spec.row}-${number}`,
                        part,
                        row: spec.row,
                        number,
                        block,
                        price: PART_BY_ID[part].price,
                        state: isCancelled(part, spec.row, number) ? 'off' : 'available',
                    });
                });
            });
        });
    });
    return seats;
};

export const SEATS: Seat[] = buildSeats();

export const seatById = (id: string): Seat | undefined => SEATS.find((seat) => seat.id === id);

export const seatsInPart = (part: PartId): number => SEATS.filter((seat) => seat.part === part).length;

export const seatsForSale = (part: PartId): number =>
    SEATS.filter((seat) => seat.part === part && seat.state === 'available').length;

export const TOTAL_SEATS = SEATS.length;

export const seatLabel = (seat: Seat): string => `${seat.row}${seat.number}`;

export const seatFull = (seat: Seat, lang: Lang): string =>
    `${pick(PART_BY_ID[seat.part].short, lang)} · ${seat.row}${seat.number}`;

export type RowView = {
    row: string;
    blocks: { key: 'left' | 'centreL' | 'centreR' | 'right'; seats: Seat[] }[];
};

/* Rows of one part in drawing order, with the gaps the drawing has between
   the blocks, so the page shows the hall the way the choir drew it. */
export const rowsOfPart = (part: PartId): RowView[] =>
    PLAN[part].map((spec) => ({
        row: spec.row,
        blocks: (['left', 'centreL', 'centreR', 'right'] as const)
            .map((key) => ({
                key,
                seats: spec[key]
                    .map((number) => seatById(`${part}-${spec.row}-${number}`))
                    .filter((seat): seat is Seat => Boolean(seat)),
            }))
            .filter((block) => block.seats.length > 0),
    }));

/* ---------- the two InstaPay accounts ---------- */

export type PayAccount = {
    id: string;
    label: L;
    ipa: string;
    holder: L;
    /* the InstaPay payment link (ipn.eg/S/...) once the choir sends its own;
       empty while the accounts are placeholders */
    link?: string;
};

export const PAY_ACCOUNTS: PayAccount[] = [
    {
        id: 'one',
        label: { ar: 'الحساب الأول', en: 'Account 1' },
        ipa: 'coral.annour.one@instapay',
        holder: { ar: 'كورال أم النور — الدقي', en: 'Om El Nour Choir — Dokki' },
        link: '',
    },
    {
        id: 'two',
        label: { ar: 'الحساب التاني', en: 'Account 2' },
        ipa: 'coral.annour.two@instapay',
        holder: { ar: 'كورال أم النور — الدقي', en: 'Om El Nour Choir — Dokki' },
        link: '',
    },
];

/* ---------- the concert ---------- */

export type Performance = {
    id: string;
    day: string;
    month: L;
    year: string;
    weekday: L;
    time: L;
};

export type Concert = {
    title: L;
    lede: L;
    about: L;
    programme: L[];
    performance: Performance;
};

export const CONCERT: Concert = {
    title: { ar: 'حفلة الصليب والقيامة', en: 'The Cross and Resurrection Concert' },
    lede: {
        ar: 'أمسية تراتيل وألحان الصليب والقيامة بصوت الكورال. اختار مقعدك واحجز في خطوتين.',
        en: 'An evening of hymns for the Cross and the Resurrection with the choir. Pick your seat and book in two steps.',
    },
    about: {
        ar: 'حفلة الصليب والقيامة هي أمسية الكورال السنوية: تراتيل وألحان من أسبوع الآلام للقيامة، من المدخل الفرايحي لحد لحن الختام، بمشاركة مجموعة الآلات الوترية.',
        en: "The Cross and Resurrection concert is the choir's annual evening: hymns and chants from Holy Week through to the Resurrection, from the joyful opening to the closing hymn, with the string ensemble.",
    },
    programme: [
        { ar: 'مدخل فرايحي — ألحان القيامة', en: 'Joyful opening — Resurrection hymns' },
        { ar: 'مزامير وتراتيل القيامة', en: 'Psalms and Resurrection chants' },
        { ar: 'صولو مع الآلات الوترية', en: 'Solos with the string ensemble' },
        { ar: 'الختام — لحن «المسيح قام»', en: 'Closing — “Christ is risen”' },
    ],
    performance: {
        id: 'apr18',
        day: '18',
        month: { ar: 'أبريل', en: 'April' },
        year: '2027',
        weekday: { ar: 'الأحد', en: 'Sunday' },
        time: { ar: '8:00 م', en: '8:00 PM' },
    },
};

export const perfLabel = (perf: Performance, lang: Lang): string =>
    lang === 'ar'
        ? `${perf.weekday.ar} ${perf.day} ${perf.month.ar} ${perf.year}`
        : `${perf.weekday.en} ${perf.day} ${perf.month.en} ${perf.year}`;

/* ---------- copy ---------- */

const S = {
    ribbon: {
        ar: 'نسخة للمراجعة — خريطة المقاعد من رسمة الكورال، والأسعار مؤقتة، ومفيش دفع حقيقي',
        en: "Review build — the seat map is from the choir's drawing, prices are temporary, and no payment is real",
    },
    onSale: { ar: 'البيع مفتوح', en: 'On sale' },
    when: { ar: 'الموعد', en: 'When' },
    time: { ar: 'التوقيت', en: 'Time' },
    venue: { ar: 'المكان', en: 'Venue' },
    ticketsFrom: { ar: 'التذاكر من', en: 'Tickets from' },
    chooseSeats: { ar: 'اختار مقعدك', en: 'Choose your seat' },
    seatsTitle: { ar: 'اختار مقاعدك', en: 'Choose your seats' },
    mapLabel: { ar: 'خريطة الصالة', en: 'Hall map' },
    partsLabel: { ar: 'أجزاء الصالة', en: 'Hall parts' },
    stage: { ar: 'المسرح', en: 'Stage' },
    seatsAvailable: { ar: 'متاح', en: 'Free' },
    seatGone: {
        ar: 'واحد من المقاعد اللي اختارتها اتحجز في نفس اللحظة. ارجع للخريطة واختار غيره.',
        en: 'One of your seats was taken while you were booking. Go back to the map and pick another.',
    },
    bookFailed: {
        ar: 'الحجز ما تمش. جرّب تاني، ولو المشكلة فضلت كلم إدارة الكورال.',
        en: 'The booking did not go through. Try again, and if it keeps failing contact the choir admin.',
    },
    working: { ar: 'بيحجز…', en: 'Booking…' },
    groundFloor: { ar: 'الدوّر الأرضي', en: 'Ground floor' },
    tempPrice: { ar: 'مؤقت', en: 'temp' },
    seatsChosen: { ar: 'مختار', en: 'Yours' },
    seatsOff: { ar: 'مش للبيع', en: 'Not for sale' },
    yourSeats: { ar: 'مقاعدك', en: 'Your seats' },
    noSeatsYet: { ar: 'لسه مختارتش مقاعد.', en: 'No seats picked yet.' },
    noSeats: { ar: 'اختار مقعد واحد على الأقل عشان تكمل.', en: 'Pick at least one seat to continue.' },
    maxSeats: {
        ar: 'أقصى عدد في الحجز الواحد 10 تذاكر.',
        en: 'One booking takes 10 tickets at most.',
    },
    clearAll: { ar: 'امسح الكل', en: 'Clear all' },
    mapNote: {
        ar: 'الخريطة منقولة من رسمة الكورال: صفوف وأرقام المقاعد زي ما هي في الرسمة، وكل جزء فيهم منفصل.',
        en: "The map is transcribed from the choir's drawing: the rows and seat numbers are as drawn, and each part is separate.",
    },
    swipeHint: {
        ar: 'لو المقاعد صغيرة عليك، دوس «تكبير المقاعد» واسحب الخريطة جانبًا.',
        en: 'If the seats look small, tap "Full size seats" and swipe the map sideways.',
    },
    bigMap: { ar: 'تكبير المقاعد', en: 'Full size seats' },
    fitMap: { ar: 'اضبط على الشاشة', en: 'Fit to screen' },
    priceNote: {
        ar: 'الأسعار مؤقتة لحد ما الكورال يعتمدها. عدد المقاعد في كل جزء من الرسمة نفسها.',
        en: 'Prices are temporary until the choir sets them. The seat count of each part comes from the drawing itself.',
    },
    seats: { ar: 'المقاعد', en: 'Seats' },
    counterTitle: { ar: 'عداد التذاكر', en: 'Ticket counter' },
    counterBooked: { ar: 'اتحجز', en: 'Booked' },
    counterLeft: { ar: 'فاضل', en: 'Left' },
    counterTotal: { ar: 'إجمالي للبيع', en: 'For sale' },
    counterConfirmed: { ar: 'مؤكد', en: 'Confirmed' },
    counterWaiting: { ar: 'مستني موافقة', en: 'Waiting' },
    counterNote: { ar: 'العداد بيتحسب من المقاعد المحجوزة فعلاً.', en: 'The counter is the seats actually held or sold.' },
    counterHeld: { ar: 'مستني موافقة', en: 'Waiting' },
    holdTitle: { ar: 'مدة حجز المقاعد', en: 'How long a hold lasts' },
    holdNote: {
        ar: 'الحجز اللي بيتوافقش عليه خلال المدة دي بيرجّع مقاعده تلقائيًا للسوق. تقدر تغيّرها في أي وقت، والجديد بيسري على كل الحجوزات المستنية.',
        en: 'A booking that is not approved within this window releases its seats automatically. You can change it any time; a change applies to every booking still waiting.',
    },
    holdUnit: { ar: 'ساعة', en: 'hours' },
    holdSave: { ar: 'احفظ المدة', en: 'Save the window' },
    holdSaved: { ar: 'اتحفظت.', en: 'Saved.' },
    statusExpired: { ar: 'انتهت المدة', en: 'Expired' },
    expiredNote: {
        ar: 'الحجز ده عدّت مدته من غير موافقة، والمقاعد رجعت متاحة تاني. لو لسه عايزها، احجز من جديد.',
        en: 'This booking ran out of time before it was approved and its seats went back on sale. If you still want them, book again.',
    },
    count: { ar: 'عدد التذاكر', en: 'Tickets' },
    ofMax: { ar: 'من أصل', en: 'of' },
    total: { ar: 'الإجمالي', en: 'Total' },
    continue: { ar: 'متابعة', en: 'Continue' },
    detailsEyebrow: { ar: 'الخطوة الأولى', en: 'Step 1' },
    detailsTitle: { ar: 'بياناتك', en: 'Your details' },
    name: { ar: 'الاسم الثلاثي كما في البطاقة', en: 'Triple name as on your ID' },
    nameHint: {
        ar: 'اكتب الاسم زي ما هو مكتوب في الرقم القومي: تلات أسماء، الاسم واسم الأب والجد، بالعربي أو بالإنجليزي، من غير أرقام.',
        en: 'Write the name exactly as on your national ID: three names, first, father and grandfather, in Arabic or in English, with no digits.',
    },
    nameWarn: {
        ar: 'الاسم لازم يكون تلات أسماء بالعربي، حروف ومسافات بس من غير أرقام.',
        en: 'The name must be three Arabic names, letters and spaces only, no digits.',
    },
    phone: { ar: 'رقم الموبايل', en: 'Mobile number' },
    phoneHint: { ar: 'بنستخدمه لتأكيد الحجز وإيجاد التذكرة.', en: 'We use it to confirm the booking and find your ticket.' },
    yourDetails: { ar: 'البيانات', en: 'Details' },
    edit: { ar: 'تعديل', en: 'Edit' },
    continueToTerms: { ar: 'متابعة للشروط', en: 'Continue to terms' },
    needName: { ar: 'اكتب الاسم الثلاثي ورقم الموبايل عشان تكمل.', en: 'Add your triple name and mobile number to continue.' },
    termsEyebrow: { ar: 'الخطوة التانية', en: 'Step 2' },
    termsTitle: { ar: 'الموافقة على الشروط', en: 'Terms' },
    payment: { ar: 'الدفع', en: 'Payment' },
    instapay: { ar: 'الدفع بإنستاباي', en: 'Pay by InstaPay' },
    instapayNote: {
        ar: 'في حسابين إنستاباي للكورال، وتقدر تحوّل على أي واحد فيهم. التذكرة بتتأكد بعد مراجعة التحويل.',
        en: 'The choir has two InstaPay accounts and you can pay to either of them. The ticket is confirmed once the transfer is checked.',
    },
    terms: {
        ar: 'أوافق على شروط الحجز: التذكرة شخصية، والتغيير حسب المتاح، والحجز بيتأكد بعد الدفع.',
        en: 'I agree to the booking terms: the ticket is personal, changes depend on availability, and the booking is confirmed after payment.',
    },
    needAgree: { ar: 'وافق على الشروط عشان تكمل للدفع.', en: 'Accept the terms to continue to payment.' },
    nameShort: { ar: 'الاسم', en: 'Name' },
    mobileShort: { ar: 'الموبايل', en: 'Mobile' },
    amountToTransfer: { ar: 'المطلوب تحويله', en: 'Amount to transfer' },
    toPayment: { ar: 'كمّل للدفع', en: 'Continue to payment' },
    payEyebrow: { ar: 'الدفع — إنستاباي', en: 'Payment — InstaPay' },
    payChoose: {
        ar: 'حوّل على أي حساب من الاتنين، وبعدها اختار الحساب اللي حوّلت عليه.',
        en: 'Transfer to either account, then pick the one you paid to.',
    },
    payTo: { ar: 'حوّلت على', en: 'I paid to' },
    ipa: { ar: 'عنوان الدفع (IPA)', en: 'Payment address (IPA)' },
    holder: { ar: 'اسم صاحب الحساب', en: 'Account name' },
    reference: { ar: 'رقم الحجز', en: 'Booking reference' },
    tapToSelect: { ar: 'اضغط على القيمة لتحديدها ونسخها.', en: 'Tap a value to select it, then copy.' },
    payOpen: { ar: 'افتح إنستاباي وادفع', en: 'Open InstaPay and pay' },
    payScan: { ar: 'أو امسح الكود من تطبيق إنستاباي', en: 'Or scan the code in the InstaPay app' },
    payCopy: { ar: 'انسخ عنوان الدفع', en: 'Copy the payment address' },
    payCopied: { ar: 'اتنسخ', en: 'Copied' },
    payQrCaption: {
        ar: 'الكود فيه عنوان الدفع، والمبلغ مكتوب فوق. حوّل نفس المبلغ بالظبط.',
        en: 'The code carries the payment address; the amount is above. Send exactly that amount.',
    },
    howTo: { ar: 'خطوات التحويل', en: 'How to transfer' },
    step1: { ar: 'افتح تطبيق إنستاباي واختار «أرسل نقود».', en: 'Open the InstaPay app and choose Send money.' },
    step2: { ar: 'اختار «عنوان الدفع» واكتب عنوان الحساب اللي فوق.', en: 'Choose Payment address (IPA) and enter the address above.' },
    step3: { ar: 'اكتب المبلغ اللي فوق بالظبط.', en: 'Enter exactly the amount shown above.' },
    step4: { ar: 'أكد برقمك السري، وبعدها ارجع هنا واضغط «تم التحويل — أكد الحجز».', en: 'Confirm with your PIN, then come back here and tap "I have paid — confirm booking".' },
    holdNote: {
        ar: 'التحويلات بتراجعها إدارة الكورال يدويًا، فالتذكرة بتتفعّل بعد التأكيد.',
        en: 'InstaPay transfers are checked by hand by the choir, so the ticket is activated after confirmation.',
    },
    paySample: {
        ar: 'العنوانين اللي فوق مؤقتين لحد ما الكورال يبعت العناوين الحقيقية. مفيش تحصيل حقيقي.',
        en: 'Both addresses above are placeholders until the choir sends the real ones. Nothing is charged.',
    },
    paidCta: { ar: 'تم التحويل — أكد الحجز', en: 'I have paid — confirm booking' },
    confirmEyebrow: { ar: 'تأكيد الحجز', en: 'Booking confirmation' },
    confirmTitle: { ar: 'الحجز مسجّل', en: 'Booking recorded' },
    confirmBody: {
        ar: 'هنراجع التحويل ونبعتلك تأكيد على رقمك. التذكرة تحت جاهزة للعرض.',
        en: 'We will check the transfer and confirm on your number. Your ticket is ready below.',
    },
    statusPending: { ar: 'بانتظار الدفع', en: 'Unpaid' },
    showTicket: { ar: 'اعرض التذكرة', en: 'Show the ticket' },
    ticketEyebrow: { ar: 'التذكرة', en: 'Ticket' },
    ticketProvisional: {
        ar: 'التذكرة مبدئية: بتتفعّل بعد تأكيد التحويل، وبعدها تقدر تستخدمها للدخول.',
        en: 'This is a provisional ticket: it becomes valid once the transfer is confirmed.',
    },
    ticketKeep: { ar: 'خد سكرين شوت للتذكرة عشان تبقى معاك على الموبايل.', en: 'Take a screenshot of the ticket so you have it on your phone.' },
    ticketSample: { ar: 'باركود تجريبي — غير قابل للمسح', en: 'Sample barcode — not scannable' },
    ticketsTitle: { ar: 'تذاكرك', en: 'Your tickets' },
    ticketsCount: { ar: 'تذاكر', en: 'tickets' },
    ticketPerSeat: { ar: 'كل مقعد له تذكرة لوحده بكود خاص بيه.', en: 'Each seat has its own ticket with its own code.' },
    ticketWord: { ar: 'تذكرة', en: 'Ticket' },
    ticketOf: { ar: 'من', en: 'of' },
    zoneLabel: { ar: 'الجزء', en: 'Zone' },
    seatLabel: { ar: 'المقعد', en: 'Seat' },
    price: { ar: 'السعر', en: 'Price' },
    ticketsSwipeHint: { ar: 'اسحب لليسار أو لليمين للتنقل بين التذاكر.', en: 'Swipe left or right to move between the tickets.' },
    noTicketsYet: { ar: 'مفيش تذاكر لسه — اختار مقاعدك الأول.', en: 'No tickets yet — pick your seats first.' },
    pickSeatsCta: { ar: 'اختار مقاعدك', en: 'Pick your seats' },
    statusApproved: { ar: 'مؤكدة', en: 'Confirmed' },
    statusRejected: { ar: 'مرفوضة', en: 'Not approved' },
    pendingNote: {
        ar: 'المقاعد محجوزة لحد ما الكورال يتأكد من وصول الفلوس. بعدها التذاكر بتتحول لمؤكدة، وكود كل تذكرة بيبقى فعّال.',
        en: 'The seats are held until the choir confirms the money arrived. The tickets then turn confirmed and each code becomes valid.',
    },
    approvedNote: { ar: 'الكورال أكد وصول الفلوس. التذاكر دي مؤكدة وجاهزة للدخول.', en: 'The choir has confirmed the money. These tickets are confirmed and ready for entry.' },
    rejectedNote: { ar: 'الحجز ده ما اتوافقش عليه، والمقاعد رجعت متاحة تاني.', en: 'This booking was not approved and the seats are back on sale.' },
    refreshStatus: { ar: 'تحديث الحالة', en: 'Refresh status' },
    referenceField: { ar: 'رقم عملية إنستاباي', en: 'InstaPay transfer reference' },
    referenceHint: {
        ar: 'اكتب رقم العملية اللي ظهر في تطبيق إنستاباي بعد ما حوّلت، عشان الإدارة تراجعه وتوافق على المقاعد.',
        en: 'Enter the transfer number from the InstaPay app after paying, so the admin can check it and approve the seats.',
    },
    needReference: { ar: 'اكتب رقم العملية عشان تأكد الحجز.', en: 'Enter the transfer reference to confirm the booking.' },
    backHome: { ar: 'الحفلة', en: 'The concert' },
    who: { ar: 'الاسم', en: 'Name' },
    about: { ar: 'عن الحفلة', en: 'About the concert' },
    programme: { ar: 'البرنامج', en: 'Programme' },
    prices: { ar: 'أسعار المقاعد', en: 'Seat prices' },
    footnote: { ar: 'الموقع نموذج للمراجعة. الأسعار والعناوين مؤقتة.', en: 'A review build. Prices and payment addresses are temporary.' },
    closedTitle: { ar: 'البيع مقفول', en: 'Ticket sales are closed' },
    closedBody: {
        ar: 'الكورال قفل البيع دلوقتي. لو عندك حجز قائم، رقم حجزك لسه شغال.',
        en: 'The choir has closed sales for now. If you already have a booking, your reference still works.',
    },
    adminEntry: { ar: 'دخول الإدارة', en: 'Admin sign-in' },
    adminRemove: { ar: 'شيل', en: 'Remove' },
    adminTitle: { ar: 'لوحة الإدارة', en: 'Admin' },
    adminNote: {
        ar: 'دي معاينة لشكل لوحة الإدارة. مفيش قاعدة بيانات متوصلة، فالمفتاح هنا بيأثر على الجهاز ده بس، ومش بيقفل البيع لباقي الزوار.',
        en: 'This is a preview of the admin controls. No database is connected yet, so the switch here affects this device only and does not close sales for other visitors.',
    },
    adminSales: { ar: 'حالة البيع', en: 'Sales' },
    adminOpen: { ar: 'مفتوح', en: 'Open' },
    adminClosed: { ar: 'مقفول', en: 'Closed' },
    adminClose: { ar: 'اقفل البيع', en: 'Close sales' },
    adminReopen: { ar: 'افتح البيع', en: 'Reopen sales' },
    adminAutoNote: {
        ar: 'الموقع مش بيقفل البيع لوحده: مفيش تاريخ ولا وقت ولا عدد بيقفل الحجز. البيع بيفضل مفتوح لحد ما تقفله انت بنفسك.',
        en: 'The site never closes sales on its own: no date, time or seat count closes booking. Sales stay open until you close them yourself.',
    },
    adminAdmins: { ar: 'الأدمن', en: 'Admins' },
    adminAdd: { ar: 'زود أدمن', en: 'Add an admin' },
    adminAddPlaceholder: { ar: 'الاسم أو الموبايل', en: 'Name or mobile number' },
    adminAddCta: { ar: 'زوّد', en: 'Add' },
    adminAdminsNote: {
        ar: 'الأدمنين هما ريمون وليم وداليا فؤاد. أي أدمن يقدر يزود أدمن جديد أو يشيل أدمن موجود، وبنمنع إن القايمة تفضل فاضية. القايمة دي على الجهاز ده بس لحد ما الداتابيز تتوصل.',
        en: 'The two admins are Remon William and Dalia Fouad. Any admin can add a new admin or remove an existing one, and the list can never be emptied. This list lives on this device only until the database is connected.',
    },
    adminSignIn: { ar: 'دخول الإدارة', en: 'Admin sign-in' },
    adminUser: { ar: 'اسم المستخدم', en: 'Username' },
    adminPass: { ar: 'الباسورد', en: 'Password' },
    adminEnter: { ar: 'دخول', en: 'Sign in' },
    adminAuthNote: {
        ar: 'الدخول ده مش متأمّن لسه: الصفحة ملف مفتوح، فأي اسم وباسورد نحطهم جواها يبقوا مقروءين لأي حد يفتح الكود. التحقق الحقيقي محتاج سيرفر وقاعدة بيانات، وساعتها بيتولد باسورد لكل أدمن ويتحفظ في الخزنة.',
        en: 'This sign-in is not secured yet: the page is a public file, so any username and password placed in it can be read by anyone who opens the code. Real checking needs a server and a database, and then each admin gets a generated password kept in the vault.',
    },
    adminPreviewOpen: { ar: 'افتح اللوحة للمعاينة', en: 'Open the panel as a preview' },
    adminSignOut: { ar: 'خروج', en: 'Sign out' },

    adminNeed: { ar: 'عشان ده يشتغل حقيقي', en: 'To make this real' },
    adminNeedBody: {
        ar: 'محتاجين هوستنج وقاعدة بيانات وتسجيل دخول: مكان تتخزن فيه حالة البيع والحجوزات وحسابات الأدمن، وكل زائر يشوف نفس الحالة. التكلفة تبدأ من الصفر على الباقات المجانية، والدومين اختياري بحوالي 10 دولار في السنة.',
        en: 'It needs hosting, a database and sign-in: a place that stores the sales state, the bookings and the admin accounts, so every visitor sees the same thing. It starts at nothing on free tiers, and a domain is optional at about $10 a year.',
    },
};

export type UIKey = keyof typeof S;
export const ui = (key: UIKey, lang: Lang): string => S[key][lang];

export const money = (amount: number, lang: Lang): string => (lang === 'ar' ? `${amount} ج.م` : `${amount} EGP`);
