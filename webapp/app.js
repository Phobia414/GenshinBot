const tg = window.Telegram?.WebApp;
let userData = null;
let allRegionsData = [];
let allCharsData = null;
let selectedCharForReg = "";
let currentUploadType = "";
let currentFilter = 'all';
const isTelegram = tg && tg.initData && tg.initData.length > 0;

if (tg) {
    tg.ready();
    tg.expand();
    tg.setHeaderColor('#040b0a');
    tg.setBackgroundColor('#040b0a');
}

const DEFAULT_AVATAR_SVG = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%238ca3ad'><path d='M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z'/></svg>";

const ICONS = {
    info: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`,
    check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`,
    cross: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`,
    warning: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
    clock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
    gift: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13"/><path d="M3 12h18"/><path d="M7.5 8c-1.5-1-2.5-2.2-2.5-3.5C5 3 6.5 2 8 2c2 0 3.5 2.5 4 6 .5-3.5 2-6 4-6 1.5 0 3 1 3 2.5C19 5.8 18 7 16.5 8"/></svg>`,
    crown: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 18h18v2H3z"/><path d="M3 16l3-9 4 4 2-6 2 6 4-4 3 9H3z"/></svg>`,
    compass: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>`,
    coins: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/><path d="M16.71 13.88l.7.71-2.82 2.82"/></svg>`,
    book: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`,
    help: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
    users: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    document: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`,
    send: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>`,
    palette: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="13.5" cy="6.5" r=".5"/><circle cx="17.5" cy="10.5" r=".5"/><circle cx="8.5" cy="7.5" r=".5"/><circle cx="6.5" cy="12.5" r=".5"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>`,
    userPlus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg>`,
    arrowRight: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M12 5l7 7-7 7"/></svg>`,
    chevron: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>`,
    newspaper: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2"/><path d="M18 14h-8"/><path d="M15 18h-5"/><path d="M10 6h8v4h-8V6z"/></svg>`,
    star: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
    leaf: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>`,
    sword: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5"/><line x1="13" y1="19" x2="19" y2="13"/><line x1="16" y1="16" x2="20" y2="20"/><line x1="19" y1="21" x2="21" y2="19"/></svg>`,
    fire: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>`,
    diamond: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 3h12l4 6-10 13L2 9z"/><path d="M2 9h20"/><path d="M10 3L8 9l4 13 4-13-2-6"/></svg>`,
    skull: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2a9 9 0 0 0-9 9c0 4.5 3 6.5 3 9h12c0-2.5 3-4.5 3-9a9 9 0 0 0-9-9z"/><circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/><path d="M10 20v2M14 20v2"/></svg>`,
    paw: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="4" r="2"/><circle cx="18" cy="8" r="2"/><circle cx="20" cy="16" r="2"/><circle cx="4" cy="8" r="2"/><path d="M11 14a5 5 0 0 0-5 5c0 1.5 1 2 2 2h6c1 0 2-.5 2-2a5 5 0 0 0-5-5z"/></svg>`,
    wine: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 22h8"/><path d="M7 10h10"/><path d="M12 15v7"/><path d="M12 15a5 5 0 0 0 5-5c0-2-.5-4-2-8H9c-1.5 4-2 6-2 8a5 5 0 0 0 5 5z"/></svg>`,
    bolt: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
    heart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`,
    music: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>`,
    moon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`,
    dice: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1" fill="currentColor"/><circle cx="16" cy="8" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="8" cy="16" r="1" fill="currentColor"/><circle cx="16" cy="16" r="1" fill="currentColor"/></svg>`,
    eye: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg>`,
    butterfly: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 7c-2-4-7-5-9-2s0 8 4 9c-3 1-4 5-2 7s6 0 7-3c1 3 5 5 7 3s1-6-2-7c4-1 6-6 4-9s-7-2-9 2z"/></svg>`,
    shield: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
    wheel: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/></svg>`,
    wallet: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 12V8H6a2 2 0 0 1 0-4h12v4"/><path d="M4 6v12a2 2 0 0 0 2 2h14v-4"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/></svg>`,
    chat: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
    trophy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 21h8"/><path d="M12 17v4"/><path d="M7 4h10v5a5 5 0 0 1-10 0V4z"/><path d="M7 6H4a2 2 0 0 0 0 4h3"/><path d="M17 6h3a2 2 0 0 1 0 4h-3"/></svg>`,
    snowflake: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2v20M4.93 4.93l14.14 14.14M2 12h20M19.07 4.93L4.93 19.07"/></svg>`,
    bell: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`
};

function svgIcon(name) {
    return `<span class="svg-icon-wrap">${ICONS[name] || ICONS.info}</span>`;
}

const OLD_EMOJI_TO_BADGE = {
    '🌸': 'leaf', '⚔️': 'sword', '🔥': 'fire', '💎': 'diamond', '👑': 'crown',
    '💀': 'skull', '🐾': 'paw', '🍷': 'wine', '⚡': 'bolt', '💖': 'heart',
    '🎵': 'music', '🌙': 'moon', '🎲': 'dice', '🧿': 'eye', '🦋': 'butterfly'
};

const BADGES = [
    { key: 'star', label: 'Звезда' },
    { key: 'leaf', label: 'Лист' },
    { key: 'sword', label: 'Меч' },
    { key: 'fire', label: 'Огонь' },
    { key: 'diamond', label: 'Алмаз' },
    { key: 'crown', label: 'Корона' },
    { key: 'skull', label: 'Череп' },
    { key: 'paw', label: 'Лапа' },
    { key: 'wine', label: 'Кубок' },
    { key: 'bolt', label: 'Молния' },
    { key: 'heart', label: 'Сердце' },
    { key: 'music', label: 'Музыка' },
    { key: 'moon', label: 'Луна' },
    { key: 'dice', label: 'Кости' },
    { key: 'eye', label: 'Глаз' },
    { key: 'butterfly', label: 'Бабочка' },
    { key: 'shield', label: 'Щит' },
    { key: 'bell', label: 'Колокол' }
];

function renderBadgeSvg(cardEmoji) {
    if (!cardEmoji) return '';
    let key = cardEmoji;
    if (OLD_EMOJI_TO_BADGE[cardEmoji]) key = OLD_EMOJI_TO_BADGE[cardEmoji];
    if (!ICONS[key]) return '';
    return ICONS[key];
}

function cleanEmoji(str) {
    if (!str) return '';
    return String(str)
        .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '')
        .replace(/\s{2,}/g, ' ')
        .trim();
}

function openLink(url) { if (tg) tg.openTelegramLink(url); else window.open(url, '_blank'); }

function setTheme(theme) {
    document.body.className = '';
    document.body.classList.add(`theme-${theme}`);
    localStorage.setItem('app-theme', theme);
    closeSheets();
}
const savedTheme = localStorage.getItem('app-theme') || 'winter';
document.body.classList.add(`theme-${savedTheme}`);

function showAlert(desc, icon = 'info', title = 'Уведомление') {
    const iconMap = { 'ℹ️': 'info', '✅': 'check', '❌': 'cross', '⚠️': 'warning', '🎉': 'sparkles', '⏳': 'clock', '👑': 'crown', '🎁': 'gift' };
    const iconName = iconMap[icon] || (ICONS[icon] ? icon : 'info');
    const iconEl = document.getElementById('modal-alert-icon');
    iconEl.innerHTML = ICONS[iconName] || ICONS.info;
    document.getElementById('modal-alert-title').innerText = cleanEmoji(title);
    document.getElementById('modal-alert-desc').innerHTML = cleanEmoji(desc).replace(/\n/g, '<br>');
    document.getElementById('modal-alert').classList.add('active');
}

function closeModal(id) {
    document.getElementById(id).classList.remove('active');
    document.querySelectorAll('.custom-modal-overlay').forEach(m => m.classList.remove('active'));
    document.getElementById('sheet-overlay').classList.remove('active');
}

function showConfirm(desc, onYes) {
    document.getElementById('modal-confirm-desc').innerText = desc;
    const btn = document.getElementById('btn-confirm-yes');
    const newBtn = btn.cloneNode(true);
    btn.parentNode.replaceChild(newBtn, btn);
    newBtn.onclick = () => { closeModal('modal-confirm'); onYes(); };
    document.getElementById('modal-confirm').classList.add('active');
}

function animateNumber(el, target) {
    if (!el) return;
    const start = parseInt(el.innerText.replace(/\D/g, '')) || 0;
    const end = Number(target) || 0;
    const duration = 450;
    const startTime = performance.now();
    function tick(now) {
        const progress = Math.min((now - startTime) / duration, 1);
        const value = Math.floor(start + (end - start) * (1 - Math.pow(1 - progress, 3)));
        el.innerText = value.toLocaleString();
        if (progress < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
}

async function loadProfile() {
    if (!isTelegram) return;
    try {
        const res = await fetch(`/api/profile?init_data=${encodeURIComponent(tg.initData)}`);
        const data = await res.json();

        const regBlock = document.getElementById('reg-block');
        const pendingBlock = document.getElementById('pending-block');
        const welcomeBlock = document.getElementById('welcome-block');
        const acceptedBlock = document.getElementById('accepted-block');
        const rejectedBlock = document.getElementById('rejected-block');
        const chestBlock = document.getElementById('chest-block');
        const checkinBlock = document.getElementById('checkin-block');

        [regBlock, pendingBlock, welcomeBlock, acceptedBlock, rejectedBlock, chestBlock, checkinBlock].forEach(el => { if (el) el.style.display = 'none'; });

        if (data.status === "no_char") {
            if (data.app_status === 'accepted') {
                if (acceptedBlock) acceptedBlock.style.display = 'block';
            } else if (data.app_status === 'pending') {
                if (pendingBlock) pendingBlock.style.display = 'block';
            } else if (data.app_status === 'rejected') {
                if (rejectedBlock) rejectedBlock.style.display = 'block';
            } else {
                if (regBlock) regBlock.style.display = 'block';
            }

            document.getElementById('profile-name').innerText = data.name || "Игрок";
            document.getElementById('profile-username').innerText = "";
            document.getElementById('profile-status').innerText = "Профиль не активен";
            const avatar = document.getElementById('profile-avatar');
            avatar.src = DEFAULT_AVATAR_SVG;
            avatar.className = "profile-avatar-img";
            document.getElementById('profile-banner').style.backgroundImage = "linear-gradient(145deg, #0f2823, #050f0c)";

            document.querySelector('#screen-profile .stats-grid').style.display = 'none';
            document.querySelector('#screen-profile .profile-details').style.display = 'none';
            document.getElementById('profile-extra-info').style.display = 'none';
            document.getElementById('profile-warn').style.display = 'none';

            const pBtn = document.getElementById('profile-action-btn');
            const pTxt = document.getElementById('profile-action-text');
            const pIcon = document.getElementById('profile-action-icon');

            if (pBtn && pTxt) {
                if (data.app_status === 'accepted') {
                    pTxt.innerText = 'Ожидает входа в чат';
                    pBtn.disabled = true;
                    pBtn.style.borderColor = '#22c55e';
                    if (pIcon) pIcon.innerHTML = ICONS.clock;
                } else if (data.app_status === 'pending') {
                    pTxt.innerText = 'Анкета на проверке';
                    pBtn.disabled = true;
                    pBtn.style.borderColor = '#eab308';
                    if (pIcon) pIcon.innerHTML = ICONS.clock;
                } else {
                    pTxt.innerText = data.app_status === 'rejected' ? 'Заполнить анкету заново' : 'Начать регистрацию';
                    pBtn.disabled = false;
                    pBtn.style.borderColor = 'var(--accent)';
                    pBtn.onclick = startRegistration;
                    if (pIcon) pIcon.innerHTML = ICONS.userPlus;
                }
            }
            return;
        }

        if (welcomeBlock) welcomeBlock.style.display = 'block';
        if (chestBlock) chestBlock.style.display = 'block';
        document.querySelector('#screen-profile .stats-grid').style.display = 'grid';
        document.querySelector('#screen-profile .profile-details').style.display = 'flex';

        if (data.last_checkin > 0 && checkinBlock) {
            const now = new Date();
            const day = now.getDay() || 7;
            if (day !== 1) now.setHours(-24 * (day - 1));
            now.setHours(0, 0, 0, 0);
            const startTs = Math.floor(now.getTime() / 1000);
            checkinBlock.style.display = data.last_checkin >= startTs ? 'none' : 'block';
        }

        userData = data;

        const pBtn = document.getElementById('profile-action-btn');
        const pTxt = document.getElementById('profile-action-text');
        const pIcon = document.getElementById('profile-action-icon');
        if (pBtn && pTxt) {
            pBtn.disabled = false;
            pTxt.innerText = 'Редактировать профиль';
            pBtn.style.borderColor = '#a855f7';
            pBtn.onclick = () => openSheet('modal-customize');
            if (pIcon) pIcon.innerHTML = ICONS.palette;
        }

        document.getElementById('profile-name').innerText = data.name || "Неизвестный";
        document.getElementById('profile-username').innerText = data.username ? `@${data.username}` : "";

        const profileCard = document.querySelector('#screen-profile .profile-card');
        if (profileCard) {
            profileCard.classList.remove('card-bg-anim-neon', 'card-bg-anim-rainbow', 'card-bg-stars', 'card-bg-lava');
            profileCard.style.background = '';

            if (data.card_bg) {
                if (data.card_bg.startsWith('card-bg-')) {
                    profileCard.classList.add(data.card_bg);
                    void profileCard.offsetWidth;
                } else {
                    profileCard.style.background = data.card_bg;
                }
            }

            ['gold','fire','ice','void','rainbow','neon','neon-pink','neon-cyan','neon-lime','owner','purple'].forEach(f => {
                profileCard.classList.remove(`frame-${f}`);
            });
            if (data.profile_frame) {
                profileCard.classList.add(`frame-${data.profile_frame}`);
                void profileCard.offsetWidth;
            }

            let oldEmoji = document.getElementById('profile-card-emoji');
            if (oldEmoji) oldEmoji.remove();
            const badgeSvg = renderBadgeSvg(data.card_emoji);
            if (badgeSvg) {
                const emojiDiv = document.createElement('div');
                emojiDiv.id = 'profile-card-emoji';
                emojiDiv.className = 'card-emoji-badge';
                emojiDiv.innerHTML = badgeSvg;
                profileCard.appendChild(emojiDiv);
            }
        }

        const nameEl = document.getElementById('profile-name');
        nameEl.className = data.profile_color ? `color-${data.profile_color}` : '';

        let statusText = cleanEmoji(data.custom_status) || (data.is_admin ? "Администратор" : "Игрок");
        if (data.is_premium) statusText += " (Premium)";
        let repTitle = data.rep_title ? `★ ${data.rep_title}` : "";
        const statusEl = document.getElementById('profile-status');
        statusEl.innerText = `${statusText} ${repTitle}`.trim();
        statusEl.className = '';
        if (data.profile_color) statusEl.classList.add(`color-${data.profile_color}`);
        if (data.status_style === 'bold') statusEl.classList.add('status-bold');
        if (data.status_style === 'italic') statusEl.classList.add('status-italic');
        if (data.status_style === 'strike') statusEl.classList.add('status-strike');

        animateNumber(document.getElementById('profile-balance'), data.balance || 0);
        document.getElementById('profile-rep').innerText = `${data.rep_level || 0} ур.`;
        document.getElementById('profile-msgs').innerText = (data.messages_count || 0).toLocaleString();
        document.getElementById('profile-joined').innerText = data.joined_date || "Неизвестно";
        document.getElementById('profile-partner').innerText = data.partner || "Нет";

        const extraInfo = document.getElementById('profile-extra-info');
        if (data.about_me || data.quote) {
            extraInfo.style.display = 'block';
            document.getElementById('profile-about-text').innerHTML = data.about_me ? `<b>О себе:</b> ${cleanEmoji(data.about_me)}` : '';
            document.getElementById('profile-quote-text').innerHTML = data.quote ? `«${cleanEmoji(data.quote)}»` : '';
        } else {
            extraInfo.style.display = 'none';
        }

        const warnBlock = document.getElementById('profile-warn');
        if (data.warns > 0) {
            warnBlock.innerText = `Предупреждения: ${data.warns}`;
            warnBlock.style.display = 'block';
        } else {
            warnBlock.style.display = 'none';
        }

        const avatarImg = document.getElementById('profile-avatar');
        avatarImg.src = data.image ? data.image : DEFAULT_AVATAR_SVG;
        avatarImg.onerror = function() { this.src = DEFAULT_AVATAR_SVG; };
        avatarImg.className = "profile-avatar-img";
        if (data.profile_frame) avatarImg.classList.add(`frame-${data.profile_frame}`);

        const bannerImg = document.getElementById('profile-banner');
        if (data.banner) bannerImg.style.backgroundImage = `url('${data.banner}')`;
        else bannerImg.style.backgroundImage = "linear-gradient(145deg, #0f2823, #050f0c)";

        checkChestStatus();
        updateSpinButton();
    } catch (e) {
        console.error("Ошибка профиля", e);
    }
}

async function doCheckIn() {
    if (!tg) return;
    try {
        const res = await fetch('/api/checkin', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({initData: tg.initData, item: 'checkin'})
        });
        const data = await res.json();
        showAlert(data.message, data.status === "ok" ? "check" : "info", "Отметка");
        const block = document.getElementById('checkin-block');
        if (block) block.style.display = 'none';
    } catch(e) {
        showAlert("Ошибка сети", "cross", "Ошибка");
    }
}

const ROULETTE_PRIZES = [
    {text: "Пусто", full: "Пусто", color: "#64748b", type: "empty", weight: 40.0},
    {text: "500", full: "500 монет", color: "#3b82f6", type: "coins", weight: 20.0},
    {text: "1000", full: "1000 монет", color: "#06b6d4", type: "coins", weight: 15.0},
    {text: "2000", full: "2000 монет", color: "#22c55e", type: "coins", weight: 10.0},
    {text: "4000", full: "4000 монет", color: "#16a34a", type: "coins", weight: 5.0},
    {text: "5000", full: "5000 монет", color: "#84cc16", type: "coins", weight: 3.0},
    {text: "10К", full: "10 000 монет", color: "#eab308", type: "coins", weight: 1.5},
    {text: "-10%", full: "Скидка 10%", color: "#a855f7", type: "discount", weight: 2.5},
    {text: "-50%", full: "Скидка 50% на прокрут", color: "#a855f7", type: "roulette_discount", weight: 1.0},
    {text: "Щит 7д", full: "Защита от чистки на 7 дней", color: "#ef4444", type: "clean_protect", weight: 0.8},
    {text: "x1", full: "Бесплатный прокрут", color: "#ec4899", type: "free_spin", weight: 0.5},
    {text: "x3", full: "3 бесплатных прокрута", color: "#db2777", type: "free_spin", weight: 0.2},
    {text: "VIP 1д", full: "Premium на 1 день", color: "#0ea5e9", type: "premium", weight: 0.3},
    {text: "VIP 7д", full: "Premium на 7 дней", color: "#0284c7", type: "premium", weight: 0.1},
    {text: "VIP 30д", full: "Premium на 30 дней", color: "#7c3aed", type: "premium", weight: 0.05},
    {text: "100К", full: "ДЖЕКПОТ! 100 000 монет", color: "#eab308", type: "coins", weight: 0.05}
];

function renderRouletteWheel() {
    const wheel = document.getElementById('roulette-wheel');
    if (!wheel) return;
    const N = ROULETTE_PRIZES.length;
    const sectorAngle = 360 / N;

    const stops = ROULETTE_PRIZES.map((p, i) => {
        const start = i * sectorAngle;
        const end = (i + 1) * sectorAngle;
        return `${p.color} ${start}deg ${end}deg`;
    }).join(', ');

    wheel.style.background = `conic-gradient(from ${-sectorAngle / 2}deg, ${stops})`;

    wheel.querySelectorAll('.wheel-label').forEach(el => el.remove());

    const radius = 88;
    ROULETTE_PRIZES.forEach((p, i) => {
        const centerAngle = i * sectorAngle;
        const label = document.createElement('div');
        label.className = 'wheel-label';
        label.textContent = p.text;
        label.style.transform = `translate(-50%, -50%) rotate(${centerAngle}deg) translateY(-${radius}px) rotate(-${centerAngle}deg)`;
        wheel.appendChild(label);
    });
}

function loadRoulettePrizes() {
    const container = document.getElementById('roulette-prizes-list');
    if (!container) return;
    const total = ROULETTE_PRIZES.reduce((s, p) => s + p.weight, 0);
    container.innerHTML = ROULETTE_PRIZES.map(p => `
        <div class="prize-row" style="border-left-color: ${p.color};">
            <span style="font-weight: 700; font-size: 13px; color: var(--text-main);">${p.full}</span>
            <span style="font-weight: 900; font-size: 13px; color: ${p.color};">${(p.weight / total * 100).toFixed(2)}%</span>
        </div>
    `).join('');
}

function updateSpinButton() {
    const btn = document.getElementById('btn-spin');
    if (!btn) return;
    const fs = userData?.free_spins || 0;
    if (fs > 0) {
        btn.innerHTML = `<span class="btn-text">Крутить (Бесплатно: ${fs})</span>`;
        btn.style.background = "linear-gradient(135deg, #a855f7, #7e22ce)";
        btn.style.color = "#fff";
    } else {
        btn.innerHTML = `<span class="btn-text">Крутить (2000 монет)</span>`;
        btn.style.background = "linear-gradient(135deg, #fbbf24, #b45309)";
        btn.style.color = "#111";
    }
}

async function spinRoulette() {
    if (!tg) return;
    const btn = document.getElementById('btn-spin');
    const wheel = document.getElementById('roulette-wheel');
    const resultText = document.getElementById('roulette-result');

    btn.disabled = true;
    const oldHtml = btn.innerHTML;
    btn.innerHTML = `<span class="btn-text">Крутим...</span>`;
    resultText.innerText = "Крутим...";
    resultText.classList.remove('win');
    resultText.style.color = "#94a3b8";

    try {
        const res = await fetch('/api/roulette/spin', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({initData: tg.initData, item: 'spin'})
        });
        if (!res.ok) throw new Error("Ошибка сервера");
        const data = await res.json();

        if (data.status !== 'ok') {
            resultText.innerText = cleanEmoji(data.message) || "Ошибка";
            resultText.style.color = "#ef4444";
            showAlert(data.message, "cross", "Ошибка");
            updateSpinButton();
            btn.disabled = false;
            return;
        }

        const prizeIndex = data.prize_index;
        const N = ROULETTE_PRIZES.length;
        const sectorAngle = 360 / N;
        const sectorCenter = prizeIndex * sectorAngle;

        const spins = 8;
        const randomOffset = (Math.random() - 0.5) * (sectorAngle - 4);
        const targetAngle = (360 * spins) + (90 - sectorCenter + randomOffset);

        wheel.classList.add('spinning');
        wheel.style.transition = "transform 7s cubic-bezier(0.2, 0.85, 0.15, 1)";
        wheel.style.transform = `rotate(${targetAngle}deg)`;

        try { tg.HapticFeedback.impactOccurred('light'); } catch(e) {}

        await new Promise(resolve => setTimeout(resolve, 7200));
        try { tg.HapticFeedback.notificationOccurred('success'); } catch(e) {}

        const prize = ROULETTE_PRIZES[prizeIndex] || ROULETTE_PRIZES[0];
        resultText.innerText = prize.full;
        resultText.style.color = "#fbbf24";
        resultText.classList.add('win');

        setTimeout(() => {
            wheel.classList.remove('spinning');
            wheel.style.transition = "none";
            wheel.style.transform = "rotate(0deg)";
            void wheel.offsetWidth;
        }, 800);

        if (data.new_balance !== undefined) {
            userData.balance = data.new_balance;
            userData.free_spins = data.free_spins;
            const balEl = document.getElementById('profile-balance');
            if (balEl) balEl.innerText = data.new_balance.toLocaleString();
        }

        loadProfile();
        loadRouletteHistory();
    } catch (e) {
        console.error(e);
        resultText.innerText = "Ошибка сети";
        resultText.style.color = "#ef4444";
        showAlert("Ошибка соединения с сервером.", "cross", "Ошибка");
    } finally {
        btn.disabled = false;
        if (btn.innerHTML.includes("Крутим")) {
            btn.innerHTML = oldHtml;
            updateSpinButton();
        }
    }
}

async function loadRouletteHistory() {
    if (!isTelegram) return;
    const container = document.getElementById('roulette-history-list');
    if (!container) return;
    try {
        const res = await fetch(`/api/roulette/history?init_data=${encodeURIComponent(tg.initData)}`);
        const data = await res.json();
        const items = data.items || [];
        if (items.length === 0) {
            container.innerHTML = `<p style="font-size: 13px; color: var(--text-muted);">Пока никто не крутил.</p>`;
            return;
        }
        container.innerHTML = items.map(h => {
            let cls = "history-item";
            if (h.type === "empty") cls += " hist-empty";
            if (h.type === "coins" && h.text && h.text.includes("100")) cls += " hist-jackpot";
            return `<div class="${cls}"><div><span class="hist-name">${cleanEmoji(h.name)}</span><span class="hist-time">${h.time}</span></div><span class="hist-prize">${cleanEmoji(h.text)}</span></div>`;
        }).join('');
    } catch (e) {
        container.innerHTML = `<p style="font-size: 13px; color: var(--text-muted);">Не удалось загрузить.</p>`;
    }
}

function filterChars(type, event) {
    currentFilter = type;
    document.querySelectorAll('.filters .filter-btn').forEach(b => b.classList.remove('active-filter'));
    if (event && event.target) event.target.classList.add('active-filter');
    if (allCharsData) renderCharacters(allCharsData.regions, allCharsData.admins || [], allCharsData.users || [], 'chars-container', false);
    else loadCharacters();
}

async function loadShop() {
    if (!isTelegram) return;
    try {
        const res = await fetch(`/api/shop?init_data=${encodeURIComponent(tg.initData)}`);
        const data = await res.json();
        document.getElementById('shop-discount').innerText = data.discount > 0 ? `Скидка: -${data.discount}%` : "Ассортимент лавки";
        document.getElementById('shop-list').innerHTML = data.items.map(item => `
            <div class="shop-item">
                <div class="shop-info"><h3>${cleanEmoji(item.name)}</h3><p>${cleanEmoji(item.desc)}</p></div>
                <button class="buy-btn" onclick="confirmBuy('${item.id}', '${item.name.replace(/'/g, "\\'")}', ${item.price})">${item.price.toLocaleString()}</button>
            </div>
        `).join('');
    } catch (e) {
        console.error("Ошибка магазина", e);
    }
}

function confirmBuy(itemId, itemName, price) {
    if (!userData) return;
    if (userData.balance < price) return showAlert("Недостаточно монет", "cross", "Ошибка");
    showConfirm(`Вы уверены, что хотите купить "${itemName}" за ${price.toLocaleString()} монет?`, () => { processBuy(itemId); });
}

async function processBuy(itemId) {
    try {
        const res = await fetch('/api/buy', { method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({initData: tg.initData, item: itemId}) });
        const result = await res.json();
        if (result.status === "ok") {
            showAlert(result.message, "check", "Успешно");
            loadProfile();
            loadShop();
        } else if (result.status === "upload_ready") {
            loadProfile();
            loadShop();
            openUploadSheet(result.type);
        } else {
            showAlert(result.message, "cross", "Ошибка");
        }
    } catch(e) {
        showAlert("Ошибка сети", "cross", "Ошибка");
    }
}

function confirmBuyPrem(plan, name) {
    showConfirm(`Вы точно хотите купить Обитель Premium на ${name}?`, () => { executeBuyPrem(plan); });
}

async function executeBuyPrem(plan) {
    if (!tg) return;
    try {
        const res = await fetch('/api/buy_premium', { method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({initData: tg.initData, plan: plan}) });
        const data = await res.json();
        showAlert(data.message, data.status === "ok" ? "check" : "cross", "Обитель Premium");
        if (data.status === "ok") { loadProfile(); loadShop(); }
    } catch (e) {
        showAlert("Ошибка сети", "cross", "Ошибка");
    }
}

async function applyCustom(type, value) {
    if (!tg) return;
    try {
        const res = await fetch('/api/customize', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({initData: tg.initData, item_type: type, item_value: value})
        });
        const data = await res.json();
        if (data.status === "ok") {
            showAlert(data.message, "check", "Успешно");
            loadProfile();
            if (allCharsData) loadCharacters();
        } else {
            showAlert(data.message, "cross", "Ошибка");
        }
    } catch (e) {
        showAlert("Ошибка сети", "cross", "Ошибка");
    }
}

async function loadCharacters(retry = 0) {
    if (!isTelegram) return;
    const container = document.getElementById('chars-container');
    if (container) container.innerHTML = "<p class='loading-text'>Загрузка героев...</p>";
    try {
        const res = await fetch(`/api/characters?init_data=${encodeURIComponent(tg.initData)}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        allCharsData = data;
        allRegionsData = data.regions;
        renderCharacters(data.regions, data.admins || [], data.users || [], 'chars-container', false);
        renderCharacters(data.regions, [], [], 'reg-chars-container', true);
    } catch (e) {
        if (retry < 2) setTimeout(() => loadCharacters(retry + 1), 1000);
        else if (container) container.innerHTML = "<p class='loading-text'>Не удалось загрузить. Потяните вниз для повтора.</p>";
    }
}

function renderCharacters(regions, admins, users, containerId, isForReg) {
    const container = document.getElementById(containerId);
    if (!container) return;
    let html = "";

    if (!isForReg && admins && admins.length > 0 && currentFilter === 'all') {
        const rankOrder = { owner: 1, coowner: 2, headadmin: 3, admin: 4, moderator: 5, jrmod: 6, trainee: 7 };
        admins.sort((a, b) => (rankOrder[a.rank] || 99) - (rankOrder[b.rank] || 99));
        html += `<div class="chars-region-title" style="color:#fbbf24; border-color: #fbbf24;">Администрация (${admins.length})</div><div class="admin-list">`;
        admins.forEach(a => {
            const statusHtml = a.is_online ? `<span style="color: #22c55e;">В сети</span>` : `<span style="color: #ef4444;">Не в сети</span>`;
            const titleHtml = a.rank_title ? `<div style="color: #fbbf24; font-weight: 700; margin-bottom: 4px; font-size: 12px;">${cleanEmoji(a.rank_title)}</div>` : "";
            const customTitleHtml = a.title ? `<div style="color: var(--accent); font-weight: 700; margin-bottom: 4px; font-size: 12px;">${cleanEmoji(a.title)}</div>` : "";

            let stClasses = "";
            if (a.profile_color) stClasses += `color-${a.profile_color} `;
            if (a.status_style === 'bold') stClasses += 'status-bold ';
            if (a.status_style === 'italic') stClasses += 'status-italic ';
            if (a.status_style === 'strike') stClasses += 'status-strike ';
            const statusText = a.custom_status ? `<div class="${stClasses}" style="font-size: 12px; margin-bottom: 4px;">${cleanEmoji(a.custom_status)}</div>` : "";

            const sinceHtml = a.admin_since && a.admin_since !== "Неизвестно" ? `<div><b>В должности с:</b> ${a.admin_since}</div>` : "";
            const premStar = a.is_premium ? `<span class="tg-premium-star"></span>` : "";

            let frameClass = a.profile_frame ? `frame-${a.profile_frame}` : "";
            let colorClass = a.profile_color ? `color-${a.profile_color}` : "";
            let emojiHtml = "";
            const badgeSvg = renderBadgeSvg(a.card_emoji);
            if (badgeSvg) emojiHtml = `<div class="card-emoji-badge">${badgeSvg}</div>`;

            let bgClass = "";
            let bgStyle = "";
            if (a.card_bg) {
                if (a.card_bg.startsWith("card-bg-")) bgClass = a.card_bg;
                else bgStyle = `background: ${a.card_bg};`;
            }

            html += `
                <div class="admin-row-card ${a.rank_css} ${frameClass} ${bgClass}" style="position: relative; cursor: pointer; ${bgStyle}" onclick="openFullProfile('${a.user_id}')">
                    ${emojiHtml}
                    <img src="${a.image}" class="admin-row-img" loading="lazy">
                    <div class="admin-row-info">
                        <div class="admin-row-name ${colorClass}">${cleanEmoji(a.rank_icon)} ${cleanEmoji(a.name)} ${premStar}</div>
                        ${titleHtml}${customTitleHtml}${statusText}
                        <div class="admin-row-details">
                            <div><b>Должность:</b> ${cleanEmoji(a.rank_name)}</div><div><b>Регион:</b> ${a.region}</div>
                            ${sinceHtml}<div>${statusHtml}</div>
                        </div>
                    </div>
                </div>`;
        });
        html += `</div>`;
    }

    if (!isForReg && users && users.length > 0 && currentFilter === 'all') {
        html += `<div class="chars-region-title" style="color:#94a3b8; border-color: #94a3b8;">Игроки (${users.length})</div><div class="admin-list">`;
        users.forEach(u => {
            const statusHtml = u.is_online ? `<span style="color: #22c55e;">В сети</span>` : `<span style="color: #ef4444;">Не в сети</span>`;
            const customTitleHtml = u.title ? `<div style="color: var(--accent); font-weight: 700; margin-bottom: 4px; font-size: 12px;">${cleanEmoji(u.title)}</div>` : "";

            let stClasses = "";
            if (u.profile_color) stClasses += `color-${u.profile_color} `;
            if (u.status_style === 'bold') stClasses += 'status-bold ';
            if (u.status_style === 'italic') stClasses += 'status-italic ';
            if (u.status_style === 'strike') stClasses += 'status-strike ';
            const statusText = u.custom_status ? `<div class="${stClasses}" style="font-size: 12px; margin-bottom: 4px;">${cleanEmoji(u.custom_status)}</div>` : "";

            const partnerHtml = u.partner ? `<div><b>${u.is_married ? 'Брак' : 'Пара'}:</b> ${cleanEmoji(u.partner)}</div>` : "";
            const premStar = u.is_premium ? `<span class="tg-premium-star"></span>` : "";

            let frameClass = u.profile_frame ? `frame-${u.profile_frame}` : "";
            let colorClass = u.profile_color ? `color-${u.profile_color}` : "";
            let emojiHtml = "";
            const badgeSvg = renderBadgeSvg(u.card_emoji);
            if (badgeSvg) emojiHtml = `<div class="card-emoji-badge">${badgeSvg}</div>`;

            let bgClass = "";
            let bgStyle = "";
            if (u.card_bg) {
                if (u.card_bg.startsWith("card-bg-")) bgClass = u.card_bg;
                else bgStyle = `background: ${u.card_bg};`;
            }

            html += `
                <div class="admin-row-card user-card-glow ${frameClass} ${bgClass}" style="position: relative; cursor: pointer; ${bgStyle}" onclick="openFullProfile('${u.user_id}')">
                    ${emojiHtml}
                    <img src="${u.image}" class="admin-row-img" loading="lazy">
                    <div class="admin-row-info">
                        <div class="admin-row-name ${colorClass}">${cleanEmoji(u.name)} ${premStar}</div>
                        ${customTitleHtml}${statusText}
                        <div class="admin-row-details">
                            <div><b>Регион:</b> ${u.region}</div><div><b>Репутация:</b> ${u.reputation} очков</div>
                            ${partnerHtml}<div>${statusHtml}</div>
                        </div>
                    </div>
                </div>`;
        });
        html += `</div>`;
    }

    if (isForReg || currentFilter === 'all' || currentFilter === 'free' || currentFilter === 'taken') {
        let hasChars = false;
        let charsHtml = "";
        regions.forEach(reg => {
            let chars = reg.chars;
            if (isForReg || currentFilter === 'free') chars = chars.filter(c => !c.taken);
            else if (currentFilter === 'taken') chars = chars.filter(c => c.taken);

            if (chars.length > 0) {
                hasChars = true;
                charsHtml += `<div class="chars-region-title">${reg.region}</div><div class="chars-grid">`;
                charsHtml += chars.map(c => `
                    <div class="char-card ${c.taken ? 'taken' : ''}" ${!c.taken && isForReg ? `onclick="selectChar('${c.name.replace(/'/g, "\\'")}')"` : ''}>
                        <img src="${c.image}" class="char-img" loading="lazy">
                        <div class="char-name">${c.name}</div>
                    </div>`).join('');
                charsHtml += `</div>`;
            }
        });
        if (hasChars) html += charsHtml;
    }

    if (html === "") html = "<p class='loading-text'>Никого не найдено.</p>";
    container.innerHTML = html;
}

function openFullProfile(userId) {
    if (!allCharsData) return;
    const allUsers = [...(allCharsData.admins || []), ...(allCharsData.users || [])];
    const u = allUsers.find(x => String(x.user_id) === String(userId));
    if (!u) return;

    document.getElementById('vp-banner').style.backgroundImage = `url('${u.image || ''}')`;
    const vpAvatar = document.getElementById('vp-avatar');
    vpAvatar.src = u.image || '';
    vpAvatar.className = "profile-avatar-img";
    if (u.profile_frame) vpAvatar.classList.add(`frame-${u.profile_frame}`);

    document.getElementById('vp-badge').innerHTML = renderBadgeSvg(u.card_emoji);

    document.getElementById('vp-name').innerText = u.name || "Неизвестный";
    document.getElementById('vp-username').innerText = u.username ? `@${u.username}` : "Скрыт";
    document.getElementById('vp-region').innerText = u.region || "Неизвестно";
    document.getElementById('vp-balance').innerText = (u.balance || 0).toLocaleString();
    document.getElementById('vp-rep').innerText = (u.reputation || 0) + " очков";
    document.getElementById('vp-msgs').innerText = u.messages_count || u.msgs_week || 0;
    document.getElementById('vp-partner').innerText = u.partner || "Нет";

    let statusText = (u.rank_name && u.rank_name !== "Игрок") ? u.rank_name : (cleanEmoji(u.custom_status) || "Игрок");
    const st = document.getElementById('vp-status');
    st.innerText = statusText;
    st.className = "";
    if (u.profile_color) st.classList.add(`color-${u.profile_color}`);
    if (u.status_style === 'bold') st.classList.add('status-bold');
    if (u.status_style === 'italic') st.classList.add('status-italic');
    if (u.status_style === 'strike') st.classList.add('status-strike');

    document.getElementById('modal-view-profile').classList.add('active');
}

async function startRegistration() {
    selectedCharForReg = "";
    document.getElementById('form-char-name').value = "";
    document.getElementById('form-age').value = "";
    document.getElementById('form-exp').value = "";
    document.getElementById('form-about').value = "";
    document.getElementById('form-tz').value = "";
    document.getElementById('form-source').value = "";
    document.getElementById('form-activity').value = "";

    ['age','exp','about','tz','source','activity'].forEach(k => _setHint(k, ''));

    if (!allCharsData || !allCharsData.regions) {
        await loadCharacters();
    } else {
        renderCharacters(allCharsData.regions, [], [], 'reg-chars-container', true);
    }

    openSheet('select-char-sheet');
}

function selectChar(charName) {
    selectedCharForReg = charName;
    document.getElementById('form-char-name').value = charName;
    closeSheets();
    setTimeout(() => openSheet('reg-sheet'), 280);
}

const handleSearch = (inputId, containerId, isForReg) => {
    const input = document.getElementById(inputId);
    if (!input) return;
    input.addEventListener('input', (e) => {
        const query = e.target.value.toLowerCase().trim();
        if (!query) {
            if (allCharsData) renderCharacters(allCharsData.regions, [], [], containerId, isForReg);
            return;
        }
        if (!allCharsData) return;
        const filtered = allCharsData.regions.map(reg => {
            const matched = reg.chars.filter(c => c.name.toLowerCase().includes(query));
            return { ...reg, chars: matched };
        }).filter(reg => reg.chars.length > 0);
        renderCharacters(filtered, [], [], containerId, isForReg);
    });
};
handleSearch('char-search', 'chars-container', false);
handleSearch('reg-char-search', 'reg-chars-container', true);

function openUploadSheet(type) {
    currentUploadType = type;
    document.getElementById('upload-title').innerText = (type === 'web_banner') ? 'Загрузка баннера' : 'Загрузка аватарки';
    const preview = document.getElementById('upload-preview');
    preview.style.display = 'none';
    preview.src = '';
    document.getElementById('upload-placeholder').style.display = 'flex';
    document.getElementById('file-input').value = '';
    const btn = document.getElementById('btn-save-image');
    btn.style.display = 'none';
    btn.innerText = 'Сохранить';
    btn.disabled = false;
    closeModal('modal-customize');
    openSheet('upload-image-sheet');
}

document.getElementById('file-input')?.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
        const url = URL.createObjectURL(file);
        const preview = document.getElementById('upload-preview');
        preview.src = url;
        preview.style.display = 'block';
        document.getElementById('upload-placeholder').style.display = 'none';
        document.getElementById('btn-save-image').style.display = 'flex';
    }
});

async function saveImage() {
    const fileInput = document.getElementById('file-input');
    if (!fileInput || !fileInput.files.length) return;
    const btn = document.getElementById('btn-save-image');
    const originalText = btn.innerText;
    btn.innerText = "Загрузка...";
    btn.disabled = true;
    btn.style.opacity = '0.7';

    const formData = new FormData();
    formData.append('init_data', tg.initData);
    formData.append('image_type', currentUploadType);
    formData.append('file', fileInput.files[0]);

    try {
        const res = await fetch('/api/upload_image', { method: 'POST', body: formData });
        const result = await res.json();
        if (result.status === "ok") {
            showAlert("Изображение обновлено", "check", "Успешно");
            closeSheets();
            loadProfile();
        } else {
            showAlert(result.message, "cross", "Ошибка");
        }
    } catch(e) {
        showAlert("Ошибка сети", "cross", "Ошибка");
    } finally {
        btn.innerText = originalText;
        btn.disabled = false;
        btn.style.opacity = '1';
    }
}

document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', () => {
        document.querySelectorAll('.nav-item').forEach(nav => nav.classList.remove('active'));
        document.querySelectorAll('.screen').forEach(screen => screen.classList.remove('active'));
        item.classList.add('active');
        const targetId = item.getAttribute('data-target');
        const targetEl = document.getElementById(targetId);
        if (targetEl) targetEl.classList.add('active');

        if (targetId === 'screen-shop') loadShop();
        if (targetId === 'screen-roulette') { loadRouletteHistory(); loadRoulettePrizes(); }
        if (targetId === 'screen-chars') loadCharacters();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });
});

function openSheet(id) {
    document.getElementById(id).classList.add('active');
    document.getElementById('sheet-overlay').classList.add('active');
}
function closeSheets() {
    document.querySelectorAll('.bottom-sheet').forEach(s => s.classList.remove('active'));
    document.querySelectorAll('.custom-modal-overlay').forEach(m => m.classList.remove('active'));
    document.getElementById('sheet-overlay').classList.remove('active');
}

function _setHint(key, msg) {
    const el = document.getElementById('hint-' + key);
    if (el) el.innerText = msg || '';
}

function _validateApplication() {
    const age = (document.getElementById('form-age').value || '').trim();
    const exp = (document.getElementById('form-exp').value || '').trim();
    const about = (document.getElementById('form-about').value || '').trim();
    const tz = (document.getElementById('form-tz').value || '').trim();
    const source = (document.getElementById('form-source').value || '').trim();
    const activity = (document.getElementById('form-activity').value || '').trim();

    let ok = true;
    ['age','exp','about','tz','source','activity'].forEach(k => _setHint(k, ''));

    if (!selectedCharForReg) {
        showAlert("Сначала выберите персонажа", "warning", "Внимание");
        return false;
    }

    const ageNum = parseInt(age, 10);
    if (!age || isNaN(ageNum) || ageNum < 14) { _setHint('age', 'Возраст должен быть числом от 14 лет'); ok = false; }
    else if (ageNum > 99) { _setHint('age', 'Слишком большой возраст'); ok = false; }

    if (exp.length < 5) { _setHint('exp', 'Минимум 5 символов. Расскажите про опыт'); ok = false; }
    if (about.length < 30) { _setHint('about', 'Минимум 30 символов. Расскажите о себе подробнее'); ok = false; }
    if (tz.length < 3) { _setHint('tz', 'Укажите часовой пояс'); ok = false; }
    if (source.length < 3) { _setHint('source', 'Откуда узнали о нас?'); ok = false; }
    if (activity.length < 3) { _setHint('activity', 'Укажите ожидаемую активность'); ok = false; }
    return ok;
}

async function submitApplication() {
    if (!tg) return;
    if (!_validateApplication()) {
        showAlert("Заполните все поля правильно", "warning", "Проверьте анкету");
        return;
    }
    const btn = document.getElementById('btn-submit-application');
    const oldText = btn.innerText;
    btn.disabled = true;
    btn.innerText = "Отправка...";

    const payload = {
        initData: tg.initData,
        character_name: selectedCharForReg,
        age: document.getElementById('form-age').value.trim(),
        experience: document.getElementById('form-exp').value.trim(),
        about: document.getElementById('form-about').value.trim(),
        timezone: document.getElementById('form-tz').value.trim(),
        source: document.getElementById('form-source').value.trim(),
        activity: document.getElementById('form-activity').value.trim()
    };

    try {
        const res = await fetch('/api/apply', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(payload)
        });
        const result = await res.json();
        showAlert(result.message, result.status === "ok" ? "check" : "cross", "Регистрация");
        if (result.status === "ok") {
            closeSheets();
            loadProfile();
        }
    } catch(e) {
        showAlert("Ошибка сети", "cross", "Ошибка");
    } finally {
        btn.disabled = false;
        btn.innerText = oldText;
    }
}

async function openChest() {
    if (!tg) return;
    const icon = document.getElementById('chest-icon');
    const timer = document.getElementById('chest-timer');
    if (icon.classList.contains('cooldown')) return;

    try {
        icon.classList.remove('ready', 'opened');
        icon.classList.add('shake');
        timer.innerText = "Открываем...";

        const res = await fetch('/api/chest/open', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({initData: tg.initData})
        });
        const data = await res.json();

        if (data.status === "ok") {
            setTimeout(() => {
                icon.classList.remove('shake');
                icon.classList.add('opened');
                showAlert(cleanEmoji(data.reward_text), "gift", "Подарок открыт");
                loadProfile();
            }, 1200);
        } else {
            icon.classList.remove('shake');
            showAlert(data.message, "clock", "Подождите");
            checkChestStatus();
        }
    } catch(e) {
        icon.classList.remove('shake');
        showAlert("Ошибка сети", "cross", "Ошибка");
    }
}

function checkChestStatus() {
    if (!userData) return;
    const now = Math.floor(Date.now() / 1000);
    const last = userData.last_chest || 0;
    const timer = document.getElementById('chest-timer');
    const icon = document.getElementById('chest-icon');
    if (!timer || !icon) return;

    if (now - last < 86400) {
        const left = 86400 - (now - last);
        const h = Math.floor(left / 3600);
        const m = Math.floor((left % 3600) / 60);
        timer.innerText = `Следующий через ${h} ч. ${m} мин.`;
        timer.style.color = "var(--text-muted)";
        icon.classList.remove('ready');
        icon.classList.add('cooldown');
    } else {
        timer.innerText = "Нажмите на подарок";
        timer.style.color = "#facc15";
        icon.classList.remove('cooldown');
        icon.classList.add('ready');
    }
}

async function openAbout() {
    openSheet('about-sheet');
    const el = document.getElementById('about-content');
    if (el.innerText === "Загрузка...") {
        try {
            const res = await fetch('/api/about');
            const data = await res.json();
            let text = cleanEmoji(data.text || '').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
            el.innerHTML = text;
        } catch(e) {
            el.innerText = "Не удалось загрузить информацию.";
        }
    }
}

async function openRules() {
    openSheet('rules-sheet');
    const el = document.getElementById('rules-content');
    el.innerHTML = '<p class="loading-text">Загрузка правил...</p>';
    try {
        const res = await fetch('/rules.html?t=' + Date.now());
        if (!res.ok) throw new Error('HTTP ' + res.status);
        el.innerHTML = await res.text();
    } catch (e) {
        el.innerHTML = '<p style="color:#ef4444; text-align:center;">Не удалось загрузить правила.</p>';
    }
}

async function openGuide() {
    openSheet('guide-sheet');
    const el = document.getElementById('guide-content');
    if (el.innerHTML === "") {
        try {
            const res = await fetch('/api/guide');
            const data = await res.json();
            const icons = ['compass', 'clock', 'coins'];
            el.innerHTML = (data.steps || []).map((s, idx) => `
                <div class="guide-step" style="animation-delay:${idx * 0.06}s">
                    <div class="guide-icon">${ICONS[icons[idx % icons.length]]}</div>
                    <div>
                        <h3>${cleanEmoji(s.title || '')}</h3>
                        <p>${cleanEmoji(s.desc || '')}</p>
                    </div>
                </div>
            `).join('');
        } catch(e) {
            el.innerHTML = '<p class="loading-text">Не удалось загрузить гайд.</p>';
        }
    }
}

async function openFaq() {
    openSheet('faq-sheet');
    const el = document.getElementById('faq-content');
    if (el.innerHTML === "") {
        try {
            const res = await fetch('/api/faq');
            const data = await res.json();
            el.innerHTML = (data.faq || []).map(f => `
                <details class="faq-item">
                    <summary>
                        <span>${cleanEmoji(f.q || '')}</span>
                        ${ICONS.chevron}
                    </summary>
                    <div class="faq-answer">${cleanEmoji(f.a || '')}</div>
                </details>
            `).join('');
        } catch(e) {
            el.innerHTML = '<p class="loading-text">Не удалось загрузить вопросы.</p>';
        }
    }
}

async function openUnions() {
    openSheet('unions-sheet');
    const container = document.getElementById('unions-container');
    container.innerHTML = '<p class="loading-text">Загрузка...</p>';
    try {
        const res = await fetch('/api/unions');
        const data = await res.json();
        if (!data.unions || data.unions.length === 0) {
            container.innerHTML = `<div class="empty-state">${ICONS.users}<span>Союзов пока нет</span></div>`;
            return;
        }
        container.innerHTML = data.unions.map((u, idx) => `
            <div class="union-card" style="animation-delay:${idx * 0.05}s">
                ${u.image ? `<img src="${u.image}" class="union-img" alt="">` : ''}
                <div class="card-body">
                    <h3 class="union-name">${cleanEmoji(u.name || '')}</h3>
                    <p class="union-owner">Владелец: ${cleanEmoji(u.owner_name || '')}</p>
                    <p class="union-desc">${cleanEmoji(u.description || '')}</p>
                    <button class="primary-btn" onclick="openLink('${u.link || ''}')" style="padding: 11px; font-size: 14px; justify-content: center;">
                        Перейти
                    </button>
                </div>
            </div>
        `).join('');
    } catch(e) {
        container.innerHTML = '<p style="color: #ef4444; text-align: center;">Ошибка загрузки союзов.</p>';
    }
}

async function openNews() {
    openSheet('news-sheet');
    const container = document.getElementById('news-container');
    container.innerHTML = '<p class="loading-text">Загрузка...</p>';
    try {
        const res = await fetch('/api/news');
        const data = await res.json();
        if (!data.news || data.news.length === 0) {
            container.innerHTML = `<div class="empty-state">${ICONS.newspaper}<span>Новостей пока нет</span></div>`;
            return;
        }
        container.innerHTML = data.news.map((n, idx) => `
            <div class="news-card" style="animation-delay:${idx * 0.05}s">
                ${n.image ? `<img src="${n.image}" class="news-img" alt="">` : ''}
                <div class="card-body">
                    <h3 class="news-title">${cleanEmoji(n.title || '')}</h3>
                    <p class="news-content">${cleanEmoji(n.content || '')}</p>
                </div>
            </div>
        `).join('');
    } catch(e) {
        container.innerHTML = '<p style="color: #ef4444; text-align: center;">Ошибка загрузки новостей.</p>';
    }
}

function renderBadgePicker() {
    const container = document.getElementById('badge-picker');
    if (!container) return;
    container.innerHTML = BADGES.map(b => `
        <button type="button" class="badge-btn" title="${b.label}" onclick="applyCustom('card_emoji', '${b.key}')">
            ${ICONS[b.key] || ICONS.star}
        </button>
    `).join('') + `
        <button type="button" class="badge-btn badge-remove" title="Убрать" onclick="applyCustom('card_emoji', '')">
            ${ICONS.cross}
        </button>
    `;
}

document.addEventListener('click', (e) => {
    const btn = e.target.closest('button, .secondary-btn, .primary-btn, .filter-btn, .buy-btn, .nav-item');
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    const ripple = document.createElement('span');
    ripple.className = 'ripple';
    ripple.style.width = ripple.style.height = size + 'px';
    ripple.style.left = (e.clientX - rect.left - size / 2) + 'px';
    ripple.style.top = (e.clientY - rect.top - size / 2) + 'px';
    btn.appendChild(ripple);
    setTimeout(() => ripple.remove(), 620);
});

// === СНЕГОПАД (ОПТИМИЗИРОВАННЫЙ) ===
const canvas = document.getElementById('snow-canvas');
const ctx = canvas.getContext('2d');
canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

let flakes = [];
const FLAKES_COUNT = 25;
for (let i = 0; i < FLAKES_COUNT; i++) {
    flakes.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: Math.random() * 2 + 1,
        d: Math.random() * 0.8 + 0.4
    });
}

let lastSnowTime = 0;
function drawSnow(timestamp) {
    requestAnimationFrame(drawSnow);

    // Если снег отключён или вкладка не активна — не рисуем
    if (document.body.classList.contains('no-snow') || document.hidden) return;

    // Ограничиваем до ~24 FPS, чтобы не жечь батарею и не лагать
    if (timestamp - lastSnowTime < 40) return;
    lastSnowTime = timestamp;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
    ctx.beginPath();
    for (let i = 0; i < flakes.length; i++) {
        let f = flakes[i];
        ctx.moveTo(f.x, f.y);
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2, true);
        f.y += f.d;
        f.x += Math.sin(f.y / 30) * 0.4;
        if (f.y > canvas.height) { f.y = 0; f.x = Math.random() * canvas.width; }
    }
    ctx.fill();
}
requestAnimationFrame(drawSnow);

window.addEventListener('resize', () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
});
renderBadgePicker();
if (isTelegram) { loadProfile(); loadRouletteHistory(); }
renderRouletteWheel();
loadRoulettePrizes();
function applyUISettings() {
    const b = document.body;
    const s = {
        uiSize: localStorage.getItem('ui-size') || 'normal',
        font: localStorage.getItem('ui-font') || 'normal',
        snow: localStorage.getItem('ui-snow') || 'on',
        anim: localStorage.getItem('ui-anim') || 'full',
        badges: localStorage.getItem('ui-badges') || 'on',
    };

    b.classList.toggle('ui-compact', s.uiSize === 'compact');
    b.classList.toggle('ui-large', s.uiSize === 'large');
    b.classList.toggle('font-pixel', s.font === 'pixel');
    b.classList.toggle('no-snow', s.snow === 'off');
    b.classList.toggle('ui-lite', s.anim === 'lite');
    b.classList.toggle('ui-no-anim', s.anim === 'off');
    b.classList.toggle('ui-no-badges', s.badges === 'off');
}

function setUISetting(key, value) {
    const map = { uiSize: 'ui-size', font: 'ui-font', snow: 'ui-snow', anim: 'ui-anim', badges: 'ui-badges' };
    localStorage.setItem(map[key], value);
    applyUISettings();
    showAlert('Настройка сохранена', '✅', 'Готово');
}

function resetUISettings() {
    ['ui-size', 'ui-font', 'ui-snow', 'ui-anim', 'ui-badges'].forEach(k => localStorage.removeItem(k));
    applyUISettings();
    showAlert('Настройки сброшены', '♻️', 'Готово');
}

// Вызвать при старте (в самом низу app.js рядом с init)
applyUISettings();