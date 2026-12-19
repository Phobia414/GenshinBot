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

function openLink(url) {
    if (tg) tg.openTelegramLink(url);
    else window.open(url, '_blank');
}

function haptic(type = 'light') {
    if (localStorage.getItem('ui-haptics') === 'off') return;
    try {
        if (!tg?.HapticFeedback) return;
        if (type === 'success') tg.HapticFeedback.notificationOccurred('success');
        else if (type === 'error') tg.HapticFeedback.notificationOccurred('error');
        else tg.HapticFeedback.impactOccurred(type);
    } catch (e) {}
}

// === ТЕМЫ ===
function setTheme(theme) {
    document.body.className = document.body.className
        .split(' ')
        .filter(c => !c.startsWith('theme-'))
        .join(' ');
    document.body.classList.add(`theme-${theme}`);
    document.body.setAttribute('data-theme', theme);
    localStorage.setItem('app-theme', theme);
    applyUISettings();
    haptic('light');
}

// === НАСТРОЙКИ ИНТЕРФЕЙСА ===
function applyUISettings() {
    const b = document.body;

    const savedTheme = localStorage.getItem('app-theme') || 'green';
    if (!b.getAttribute('data-theme')) b.setAttribute('data-theme', savedTheme);
    if (!b.classList.contains(`theme-${savedTheme}`)) b.classList.add(`theme-${savedTheme}`);

    const uiSize = localStorage.getItem('ui-size') || 'normal';
    const font = localStorage.getItem('ui-font') || 'normal';
    const snow = localStorage.getItem('ui-snow') || 'on';
    const anim = localStorage.getItem('ui-anim') || 'full';
    const badges = localStorage.getItem('ui-badges') || 'on';
    const haptics = localStorage.getItem('ui-haptics') || 'on';

    b.classList.toggle('ui-compact', uiSize === 'compact');
    b.classList.toggle('ui-large', uiSize === 'large');
    b.classList.toggle('font-pixel', font === 'pixel');
    b.classList.toggle('no-snow', snow === 'off');
    b.classList.toggle('ui-lite', anim === 'lite');
    b.classList.toggle('ui-no-anim', anim === 'off');
    b.classList.toggle('ui-no-badges', badges === 'off');

    document.querySelectorAll('[data-theme-btn]').forEach(el => {
        el.classList.toggle('active-theme', el.dataset.themeBtn === savedTheme);
    });
    document.querySelectorAll('[data-size-btn]').forEach(el => {
        el.classList.toggle('active-seg', el.dataset.sizeBtn === uiSize);
    });
    document.querySelectorAll('[data-font-btn]').forEach(el => {
        el.classList.toggle('active-seg', el.dataset.fontBtn === font);
    });
    document.querySelectorAll('[data-snow-btn]').forEach(el => {
        el.classList.toggle('active-seg', el.dataset.snowBtn === snow);
    });
    document.querySelectorAll('[data-anim-btn]').forEach(el => {
        el.classList.toggle('active-seg', el.dataset.animBtn === anim);
    });
    document.querySelectorAll('[data-badges-btn]').forEach(el => {
        el.classList.toggle('active-seg', el.dataset.badgesBtn === badges);
    });
    document.querySelectorAll('[data-haptics-btn]').forEach(el => {
        el.classList.toggle('active-seg', el.dataset.hapticsBtn === haptics);
    });
}

function setUISetting(key, value) {
    const map = {
        uiSize: 'ui-size',
        font: 'ui-font',
        snow: 'ui-snow',
        anim: 'ui-anim',
        badges: 'ui-badges',
        haptics: 'ui-haptics'
    };
    localStorage.setItem(map[key], value);
    applyUISettings();
    haptic('light');
}

function resetUISettings() {
    ['ui-size', 'ui-font', 'ui-snow', 'ui-anim', 'ui-badges', 'ui-haptics'].forEach(k => localStorage.removeItem(k));
    applyUISettings();
    haptic('success');
    showAlert('Настройки сброшены по умолчанию', '♻️', 'Готово');
}

// === МОДАЛКИ ===
function showAlert(desc, icon = 'ℹ️', title = 'Уведомление') {
    document.getElementById('modal-alert-icon').innerText = icon;
    document.getElementById('modal-alert-title').innerText = title;
    document.getElementById('modal-alert-desc').innerHTML = desc.replace(/\n/g, '<br>');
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
    newBtn.onclick = () => {
        closeModal('modal-confirm');
        haptic('light');
        onYes();
    };
    document.getElementById('modal-confirm').classList.add('active');
}

// === ПРОПУСК ПУТЕШЕСТВЕННИКА ===
const DEFAULT_SVG = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%2389a3b2'><path d='M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z'/></svg>";

const CLIENT_RANK_DISPLAY = {
    owner:     { icon: '👑', name: 'Владелец',       cls: 'rank-owner',     label: 'Должность' },
    coowner:   { icon: '⭐', name: 'Совладелец',     cls: 'rank-coowner',   label: 'Должность' },
    headadmin: { icon: '⚜️', name: 'Гл. Админ',      cls: 'rank-headadmin', label: 'Должность' },
    admin:     { icon: '🛡', name: 'Администратор',  cls: 'rank-admin',     label: 'Должность' },
    moderator: { icon: '🛡', name: 'Модератор',      cls: 'rank-moderator', label: 'Должность' },
    jrmod:     { icon: '🛡', name: 'Мл. Модератор',  cls: 'rank-jrmod',     label: 'Должность' },
    trainee:   { icon: '🎓', name: 'Стажёр',         cls: 'rank-trainee',   label: 'Должность' },
    member:    { icon: '🎭', name: 'Участник',       cls: 'rank-member',    label: 'Статус' }
};

function formatSerial(id) {
    const s = String(id || 0).padStart(6, '0');
    return s.slice(0, 3) + '-' + s.slice(3);
}

function fillPass(container, user, opts = {}) {
    if (!container) return;
    const empty = !!opts.empty;

    const avatarImg = container.querySelector('.pass-avatar img');
    const nameEl = container.querySelector('.pass-holder-name');
    const handleEl = container.querySelector('.pass-holder-handle');
    const idEl = container.querySelector('.pass-holder-id');

    const badge = container.querySelector('.pass-rank-badge');
    const rIcon = container.querySelector('.prb-icon');
    const rLabel = container.querySelector('.prb-label');
    const rValue = container.querySelector('.prb-value');

    const sDot = container.querySelector('.status-dot');
    const sText = container.querySelector('.status-online-text');
    const sSep = container.querySelector('.status-sep');
    const custom = container.querySelector('.custom-status');

    const fRegion = container.querySelector('.pf-region');
    const fDate = container.querySelector('.pf-date');
    const fTerm = container.querySelector('.pf-term');
    const fTitle = container.querySelector('.pf-title');

    const serialEl = container.querySelector('.pass-serial b');
    const stamp = container.querySelector('.pass-stamp');

    const name = empty ? (user.name || 'Гость') : (user.name || 'Неизвестный');
    const username = user.username ? `@${user.username}` : '@—';
    const userId = user.user_id || 0;
    const rawId = userId ? `ID: ${userId}` : 'ID: —';

    if (nameEl) nameEl.textContent = name;
    if (handleEl) handleEl.textContent = empty ? '@—' : username;
    if (idEl) idEl.textContent = empty ? 'ID: —' : rawId;

    if (avatarImg) {
        const src = (!empty && user.image) ? user.image : DEFAULT_SVG;
        avatarImg.src = src;
        avatarImg.onerror = function () { this.src = DEFAULT_SVG; };
    }

    // Должность / статус
    let rankKey = 'member';
    if (!empty) {
        if (user.rank && CLIENT_RANK_DISPLAY[user.rank]) rankKey = user.rank;
        else if (user.admin_rank && CLIENT_RANK_DISPLAY[user.admin_rank]) rankKey = user.admin_rank;
        else if (user.is_admin) rankKey = 'admin';
    }
    const r = CLIENT_RANK_DISPLAY[rankKey] || CLIENT_RANK_DISPLAY.member;

    if (badge) {
        badge.className = 'pass-rank-badge ' + r.cls;
        if (rIcon) rIcon.textContent = user.rank_icon || r.icon;
        if (rLabel) rLabel.textContent = r.label;
        if (rValue) {
            let val = user.rank_name || r.name;
            if (empty) val = 'Гость';
            rValue.textContent = val;
        }
    }

    // Статусная строка
    const online = empty ? false : (user.is_online !== undefined ? !!user.is_online : true);
    if (sDot) sDot.className = 'status-dot ' + (online ? 'online' : 'offline');
    if (sText) sText.textContent = online ? 'В сети' : 'Не в сети';

    if (custom) {
        if (user.custom_status && !empty) {
            custom.textContent = user.custom_status;
            custom.style.display = '';
            custom.className = 'custom-status';
            if (user.profile_color) custom.classList.add(`color-${user.profile_color}`);
            if (user.status_style === 'bold') custom.classList.add('status-bold');
            if (user.status_style === 'italic') custom.classList.add('status-italic');
            if (user.status_style === 'strike') custom.classList.add('status-strike');
            if (sSep) sSep.style.display = '';
        } else {
            custom.style.display = 'none';
            if (sSep) sSep.style.display = 'none';
        }
    }

    // Поля
    const setField = (el, val) => {
        if (!el) return;
        if (val) {
            el.textContent = val;
            el.classList.remove('empty');
        } else {
            el.textContent = '—';
            el.classList.add('empty');
        }
    };

    setField(fRegion, empty ? '' : (user.region || ''));
    setField(fDate, empty ? '' : (user.joined_date || user.joined || ''));
    setField(fTerm, empty ? '' : (user.term || 'Бессрочно'));
    setField(fTitle, empty ? '' : (user.title || user.rep_title || user.rank_title || ''));

    if (serialEl) serialEl.textContent = empty ? '000-000' : formatSerial(userId);

    if (stamp) {
        if (empty) {
            stamp.textContent = 'НЕ ВЫДАН';
            stamp.classList.add('danger');
        } else {
            stamp.textContent = 'ОДОБРЕНО';
            stamp.classList.remove('danger');
        }
    }
}

// === ПРОФИЛЬ ===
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

        [regBlock, pendingBlock, welcomeBlock, acceptedBlock, rejectedBlock, chestBlock].forEach(el => {
            if (el) el.style.display = 'none';
        });

        const checkinBlock = document.getElementById('checkin-block');
        if (checkinBlock && data.last_checkin > 0) {
            const now = new Date();
            const day = now.getDay() || 7;
            if (day !== 1) now.setHours(-24 * (day - 1));
            now.setHours(0, 0, 0, 0);
            const startTs = Math.floor(now.getTime() / 1000);
            if (data.last_checkin >= startTs) checkinBlock.style.display = 'none';
            else checkinBlock.style.display = 'block';
        }

        const pBtn = document.getElementById('profile-action-btn');
        const pTxt = document.getElementById('profile-action-text');
        const profilePass = document.querySelector('#profile-pass');

        const tgUser = tg?.initDataUnsafe?.user || {};

        if (data.status === "no_char") {
            if (data.app_status === 'accepted') {
                if (acceptedBlock) {
                    const seenTime = localStorage.getItem('app_accepted_seen');
                    if (!seenTime) {
                        localStorage.setItem('app_accepted_seen', Date.now());
                        acceptedBlock.style.display = 'block';
                        setTimeout(() => { acceptedBlock.style.display = 'none'; }, 5 * 60 * 1000);
                    } else if (Date.now() - parseInt(seenTime) < 5 * 60 * 1000) {
                        acceptedBlock.style.display = 'block';
                    }
                }
            } else if (data.app_status === 'pending') {
                if (pendingBlock) pendingBlock.style.display = 'block';
            } else if (data.app_status === 'rejected') {
                if (rejectedBlock) rejectedBlock.style.display = 'block';
            } else {
                if (regBlock) regBlock.style.display = 'block';
            }

            document.querySelector('#screen-profile .stats-grid').style.display = 'none';
            document.querySelector('#screen-profile .profile-details').style.display = 'none';
            document.getElementById('profile-extra-info').style.display = 'none';

            if (profilePass) {
                fillPass(profilePass, {
                    name: data.name || tgUser.first_name || 'Гость',
                    username: tgUser.username || '',
                    user_id: tgUser.id || 0,
                    is_online: false
                }, { isSelf: true, empty: true });
            }

            if (pBtn && pTxt) {
                pTxt.innerText = 'Начать регистрацию';
                pBtn.classList.add('pass-empty-btn');
                pBtn.onclick = startRegistration;
            }
            return;
        }

        if (welcomeBlock) welcomeBlock.style.display = 'block';
        if (chestBlock) chestBlock.style.display = 'block';
        document.querySelector('#screen-profile .stats-grid').style.display = 'grid';
        document.querySelector('#screen-profile .profile-details').style.display = 'flex';

        userData = data;

        // Пропуск своего профиля
        if (profilePass) {
            fillPass(profilePass, {
                image: data.image,
                name: data.name,
                username: data.username,
                user_id: data.user_id || tgUser.id,
                admin_rank: data.admin_rank,
                rank_name: data.rank_name,
                rank_icon: data.rank_icon,
                is_admin: data.is_admin,
                region: data.region,
                joined_date: data.joined_date,
                title: data.title || data.rep_title,
                custom_status: data.custom_status,
                profile_color: data.profile_color,
                status_style: data.status_style,
                is_online: true
            }, { isSelf: true });
        }

        document.getElementById('profile-balance').innerText = (data.balance || 0).toLocaleString();
        document.getElementById('profile-rep').innerText = `${data.rep_level || 0} ур.`;
        document.getElementById('profile-msgs').innerText = (data.messages_count || 0).toLocaleString();
        document.getElementById('profile-joined').innerText = data.joined_date || "Неизвестно";
        document.getElementById('profile-partner').innerText = data.partner || "Нет";

        if (data.about_me || data.quote) {
            document.getElementById('profile-extra-info').style.display = 'block';
            document.getElementById('profile-about-text').innerHTML = data.about_me ? `<b>📝 О себе:</b> ${data.about_me}` : '';
            document.getElementById('profile-quote-text').innerHTML = data.quote ? `«${data.quote}»` : '';
        } else {
            document.getElementById('profile-extra-info').style.display = 'none';
        }

        const warnBlock = document.getElementById('profile-warn');
        if (data.warns > 0) {
            warnBlock.innerText = `⚠️ Предупреждения: ${data.warns}`;
            warnBlock.style.display = 'block';
        } else {
            warnBlock.style.display = 'none';
        }

        if (pBtn && pTxt) {
            pTxt.innerText = 'Редактировать профиль';
            pBtn.classList.remove('pass-empty-btn');
            pBtn.onclick = () => openSheet('modal-customize');
        }

        checkChestStatus();
        updateSpinButton();
    } catch (e) {
        console.error("Ошибка профиля", e);
    }
}

// === ЧЕКИН ===
async function doCheckIn() {
    if (!tg) return;
    try {
        const res = await fetch('/api/checkin', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ initData: tg.initData, item: 'checkin' })
        });
        const data = await res.json();
        showAlert(data.message, data.status === "ok" ? "✅" : "ℹ️", "Отметка");
        haptic(data.status === "ok" ? 'success' : 'error');
        const block = document.getElementById('checkin-block');
        if (block) block.style.display = 'none';
    } catch (e) {
        showAlert("Ошибка сети", "❌", "Ошибка");
    }
}

// === РУЛЕТКА (без изменений логики) ===
const ROULETTE_PRIZES = [
    {text: "😔 Пусто", full: "😔 Пусто", color: "#64748b", type: "empty", weight: 40.0},
    {text: "💰 500", full: "💰 500 монет", color: "#3b82f6", type: "coins", weight: 20.0},
    {text: "💰 1000", full: "💰 1000 монет", color: "#06b6d4", type: "coins", weight: 15.0},
    {text: "💰 2000", full: "💰 2000 монет", color: "#22c55e", type: "coins", weight: 10.0},
    {text: "💰 4000", full: "💰 4000 монет", color: "#16a34a", type: "coins", weight: 5.0},
    {text: "💰 5000", full: "💰 5000 монет", color: "#84cc16", type: "coins", weight: 3.0},
    {text: "💰 10К", full: "💰 10 000 монет", color: "#eab308", type: "coins", weight: 1.5},
    {text: "🏷 -10%", full: "🏷 Скидка 10%", color: "#a855f7", type: "discount", weight: 2.5},
    {text: "🏷 -50%", full: "🏷 Скидка 50% на прокрут", color: "#a855f7", type: "roulette_discount", weight: 1.0},
    {text: "🛡 7д", full: "🛡 Защита от чистки на 7 дней", color: "#ef4444", type: "clean_protect", weight: 0.8},
    {text: "🎁 ×1", full: "🎁 Бесплатный прокрут", color: "#ec4899", type: "free_spin", weight: 0.5},
    {text: "🎁 ×3", full: "🎁 3 бесплатных прокрута", color: "#db2777", type: "free_spin", weight: 0.2},
    {text: "👑 1д", full: "👑 Premium на 1 день", color: "#0ea5e9", type: "premium", weight: 0.3},
    {text: "👑 7д", full: "👑 Premium на 7 дней", color: "#0284c7", type: "premium", weight: 0.1},
    {text: "👑 30д", full: "👑 Premium на 30 дней", color: "#7c3aed", type: "premium", weight: 0.05},
    {text: "🏆 100К", full: "🏆 ДЖЕКПОТ! 100 000 монет!", color: "#eab308", type: "coins", weight: 0.05},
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

    const radius = 90;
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
        <div class="prize-row" style="display: flex; justify-content: space-between; align-items: center; padding: 9px 11px; background: rgba(0,0,0,0.18); border-radius: 8px; margin-bottom: 5px; border-left: 3px solid ${p.color};">
            <span style="font-weight: 700; font-size: 12.5px; color: var(--text-main);">${p.full}</span>
            <span style="font-weight: 900; font-size: 12.5px; color: ${p.color};">${(p.weight / total * 100).toFixed(2)}%</span>
        </div>
    `).join('');
}

function updateSpinButton() {
    const btn = document.getElementById('btn-spin');
    if (!btn) return;
    const fs = userData?.free_spins || 0;

    if (fs > 0) {
        btn.innerHTML = `<span class="btn-text">Крутить (Бесплатно: ${fs} 🎁)</span>`;
        btn.style.background = "linear-gradient(135deg, #a855f7, #7e22ce)";
        btn.style.color = "#fff";
    } else {
        btn.innerHTML = `<span class="btn-text">Крутить (2000 💰)</span>`;
        btn.style.background = "linear-gradient(135deg, #fbbf24, #b45309)";
        btn.style.color = "#000";
    }
}

async function spinRoulette() {
    if (!tg) return;
    const btn = document.getElementById('btn-spin');
    const wheel = document.getElementById('roulette-wheel');
    const resultText = document.getElementById('roulette-result');

    btn.disabled = true;
    const oldText = btn.innerHTML;
    btn.innerHTML = `<span class="btn-text">Крутим...</span>`;
    resultText.innerText = "🎲 Крутим...";
    resultText.style.color = "#94a3b8";

    try {
        const res = await fetch('/api/roulette/spin', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ initData: tg.initData, item: 'spin' })
        });

        if (!res.ok) throw new Error("Ошибка сервера");
        const data = await res.json();

        if (data.status !== 'ok') {
            resultText.innerText = data.message || "Ошибка";
            resultText.style.color = "#ef4444";
            showAlert(data.message, "❌", "Ошибка");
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

        haptic('light');

        await new Promise(resolve => setTimeout(resolve, 7200));
        haptic('success');

        resultText.innerText = data.result.text;
        resultText.style.color = "#fbbf24";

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
        resultText.innerText = "Ошибка сети";
        resultText.style.color = "#ef4444";
        showAlert("Ошибка соединения с сервером.", "❌", "Ошибка");
    } finally {
        btn.disabled = false;
        if (btn.innerHTML.includes("Крутим")) {
            btn.innerHTML = oldText;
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
            if (h.type === "coins" && h.text.includes("100")) cls += " hist-jackpot";
            return `<div class="${cls}"><div><span class="hist-name">${h.name}</span><span class="hist-time">${h.time}</span></div><span class="hist-prize">${h.text}</span></div>`;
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
                <div class="shop-info"><h3>${item.name}</h3><p>${item.desc}</p></div>
                <button class="buy-btn" onclick="confirmBuy('${item.id}', '${item.name}', ${item.price})">${item.price.toLocaleString()}</button>
            </div>
        `).join('');
    } catch (e) {
        console.error("Ошибка магазина", e);
    }
}

function confirmBuy(itemId, itemName, price) {
    if (!userData) return;
    if (userData.balance < price) return showAlert("Недостаточно монет!", "❌", "Ошибка");
    showConfirm(`Вы уверены, что хотите купить "${itemName}" за ${price.toLocaleString()} монет?`, () => { processBuy(itemId); });
}

async function processBuy(itemId) {
    try {
        const res = await fetch('/api/buy', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ initData: tg.initData, item: itemId })
        });
        const result = await res.json();
        if (result.status === "ok") {
            showAlert(result.message, "✅", "Успешно");
            loadProfile();
            loadShop();
        } else if (result.status === "upload_ready") {
            loadProfile();
            loadShop();
            openUploadSheet(result.type);
        } else {
            showAlert(result.message, "❌", "Ошибка");
        }
    } catch (e) {
        showAlert("Ошибка сети.", "❌", "Ошибка");
    }
}

function confirmBuyPrem(plan, name) {
    showConfirm(`Вы точно хотите купить Обитель Premium на ${name}?`, () => { executeBuyPrem(plan); });
}

async function executeBuyPrem(plan) {
    if (!tg) return;
    try {
        const res = await fetch('/api/buy_premium', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ initData: tg.initData, plan: plan })
        });
        const data = await res.json();
        showAlert(data.message, data.status === "ok" ? "✅" : "❌", "Обитель Premium");
        if (data.status === "ok") { loadProfile(); loadShop(); }
    } catch (e) {
        showAlert("Ошибка сети", "❌", "Ошибка");
    }
}

async function applyCustom(type, value) {
    if (!tg) return;
    try {
        const res = await fetch('/api/customize', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ initData: tg.initData, item_type: type, item_value: value })
        });
        const data = await res.json();

        if (data.status === "ok") {
            showAlert(data.message, "✅", "Успешно");
            haptic('success');
            loadProfile();
            if (allCharsData) loadCharacters();
        } else {
            showAlert(data.message, "❌", "Ошибка");
        }
    } catch (e) {
        showAlert("Ошибка сети", "❌", "Ошибка");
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
        else if (container) container.innerHTML = "<p class='loading-text'>❌ Не удалось загрузить.</p>";
    }
}

function renderCharacters(regions, admins, users, containerId, isForReg) {
    const container = document.getElementById(containerId);
    if (!container) return;
    let html = "";

    if (!isForReg && admins && admins.length > 0 && currentFilter === 'all') {
        const rankOrder = { owner: 1, coowner: 2, headadmin: 3, admin: 4, moderator: 5, jrmod: 6, trainee: 7 };
        admins.sort((a, b) => (rankOrder[a.rank] || 99) - (rankOrder[b.rank] || 99));
        html += `<div class="chars-region-title" style="color:#fbbf24; border-color: #fbbf24;">★ Администрация (${admins.length})</div><div class="admin-list">`;
        admins.forEach(a => {
            const statusHtml = a.is_online ? `<span style="color: #22c55e;">🟢 В сети</span>` : `<span style="color: #ef4444;">🔴 Не в сети</span>`;
            const titleHtml = a.rank_title ? `<div style="color: #fbbf24; font-weight: 700; margin-bottom: 3px; font-size: 11.5px;">${a.rank_title}</div>` : "";
            const customTitleHtml = a.title ? `<div style="color: var(--accent); font-weight: 700; margin-bottom: 3px; font-size: 11.5px;">${a.title}</div>` : "";

            let stClasses = "";
            if (a.profile_color) stClasses += `color-${a.profile_color} `;
            if (a.status_style === 'bold') stClasses += 'status-bold ';
            if (a.status_style === 'italic') stClasses += 'status-italic ';
            if (a.status_style === 'strike') stClasses += 'status-strike ';
            const statusText = a.custom_status ? `<div class="${stClasses}" style="font-size: 12px; margin-bottom: 3px;">${a.custom_status}</div>` : "";

            const sinceHtml = a.admin_since && a.admin_since !== "Неизвестно" ? `<div><b>В должности с:</b> ${a.admin_since}</div>` : "";
            const premStar = a.is_premium ? `<span class="tg-premium-star"></span>` : "";

            let frameClass = a.profile_frame ? `frame-${a.profile_frame}` : "";
            let colorClass = a.profile_color ? `color-${a.profile_color}` : "";
            let emojiHtml = a.card_emoji ? `<div class="card-emoji-badge">${a.card_emoji}</div>` : "";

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
                        <div class="admin-row-name ${colorClass}">${a.rank_icon} ${a.name} ${premStar}</div>
                        ${titleHtml}${customTitleHtml}${statusText}
                        <div class="admin-row-details">
                            <div><b>Должность:</b> ${a.rank_name}</div>
                            <div><b>Регион:</b> ${a.region}</div>
                            ${sinceHtml}<div>${statusHtml}</div>
                        </div>
                    </div>
                </div>`;
        });
        html += `</div>`;
    }

    if (!isForReg && users && users.length > 0 && currentFilter === 'all') {
        html += `<div class="chars-region-title" style="color:#94a3b8; border-color: #94a3b8;">★ Игроки (${users.length})</div><div class="admin-list">`;
        users.forEach(u => {
            const statusHtml = u.is_online ? `<span style="color: #22c55e;">🟢 В сети</span>` : `<span style="color: #ef4444;">🔴 Не в сети</span>`;
            const customTitleHtml = u.title ? `<div style="color: var(--accent); font-weight: 700; margin-bottom: 3px; font-size: 11.5px;">${u.title}</div>` : "";

            let stClasses = "";
            if (u.profile_color) stClasses += `color-${u.profile_color} `;
            if (u.status_style === 'bold') stClasses += 'status-bold ';
            if (u.status_style === 'italic') stClasses += 'status-italic ';
            if (u.status_style === 'strike') stClasses += 'status-strike ';
            const statusText = u.custom_status ? `<div class="${stClasses}" style="font-size: 12px; margin-bottom: 3px;">${u.custom_status}</div>` : "";

            const partnerHtml = u.partner ? `<div><b>${u.is_married ? '💍' : '❤️'}:</b> ${u.partner}</div>` : "";
            const premStar = u.is_premium ? `<span class="tg-premium-star"></span>` : "";

            let frameClass = u.profile_frame ? `frame-${u.profile_frame}` : "";
            let colorClass = u.profile_color ? `color-${u.profile_color}` : "";
            let emojiHtml = u.card_emoji ? `<div class="card-emoji-badge">${u.card_emoji}</div>` : "";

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
                        <div class="admin-row-name ${colorClass}">👤 ${u.name} ${premStar}</div>
                        ${customTitleHtml}${statusText}
                        <div class="admin-row-details">
                            <div><b>Регион:</b> ${u.region}</div>
                            <div><b>Репутация:</b> ${u.reputation} очков</div>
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
                    <div class="char-card ${c.taken ? 'taken' : ''}" ${!c.taken && isForReg ? `onclick="selectChar('${c.name}')"` : ''}>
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

    const vpPass = document.getElementById('vp-pass');
    if (vpPass) {
        fillPass(vpPass, {
            image: u.image,
            name: u.name,
            username: u.username,
            user_id: u.user_id,
            rank: u.rank,
            rank_name: u.rank_name,
            rank_icon: u.rank_icon,
            region: u.region,
            joined_date: u.joined || '—',
            title: u.title || u.rank_title || '',
            custom_status: u.custom_status,
            profile_color: u.profile_color,
            status_style: u.status_style,
            is_online: u.is_online
        }, { isSelf: false });
    }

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

    ['age','exp','about','tz','source','activity'].forEach(k => {
        const h = document.getElementById('hint-' + k);
        if (h) h.innerText = '';
    });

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
    setTimeout(() => openSheet('reg-sheet'), 250);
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
    const title = (type === 'web_banner') ? 'Загрузка баннера' : 'Загрузка аватарки';
    document.getElementById('upload-title').innerText = title;
    document.getElementById('upload-preview').style.display = 'none';
    document.getElementById('upload-preview').src = '';
    document.getElementById('upload-placeholder').style.display = 'block';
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

    const formData = new FormData();
    formData.append('init_data', tg.initData);
    formData.append('image_type', currentUploadType);
    formData.append('file', fileInput.files[0]);

    try {
        const res = await fetch('/api/upload_image', { method: 'POST', body: formData });
        const result = await res.json();
        if (result.status === "ok") {
            showAlert("✅ Изображение успешно обновлено!", "✅", "Успешно");
            closeSheets();
            loadProfile();
        } else {
            showAlert(result.message, "❌", "Ошибка");
        }
    } catch (e) {
        showAlert("Ошибка сети.", "❌", "Ошибка");
    } finally {
        btn.innerText = originalText;
        btn.disabled = false;
    }
}

// === НАВИГАЦИЯ ===
document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', () => {
        document.querySelectorAll('.nav-item').forEach(nav => nav.classList.remove('active'));
        document.querySelectorAll('.screen').forEach(screen => screen.classList.remove('active'));
        item.classList.add('active');
        const targetId = item.getAttribute('data-target');
        const targetEl = document.getElementById(targetId);
        if (targetEl) targetEl.classList.add('active');
        haptic('light');

        if (targetId === 'screen-shop') loadShop();
        if (targetId === 'screen-roulette') { loadRouletteHistory(); loadRoulettePrizes(); }
        if (targetId === 'screen-chars') loadCharacters();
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
        showAlert("Сначала выберите персонажа!", "⚠️", "Внимание");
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
        showAlert("Заполните все поля правильно (см. подсказки под полями).", "⚠️", "Проверьте анкету");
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
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const result = await res.json();
        showAlert(result.message, result.status === "ok" ? "✅" : "❌", "Регистрация");
        if (result.status === "ok") { closeSheets(); loadProfile(); }
    } catch (e) {
        showAlert("Ошибка сети.", "❌", "Ошибка");
    } finally {
        btn.disabled = false;
        btn.innerText = oldText;
    }
}

async function openChest() {
    if (!tg) return;
    const icon = document.getElementById('chest-icon');
    const timer = document.getElementById('chest-timer');

    if (timer.innerText.includes('через')) return;

    try {
        icon.classList.add('shake');
        timer.innerText = "Открываем...";

        const res = await fetch('/api/chest/open', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ initData: tg.initData })
        });
        const data = await res.json();

        if (data.status === "ok") {
            setTimeout(() => {
                icon.classList.remove('shake');
                icon.innerText = "✨";
                showAlert(`Вы получили: ${data.reward_text}`, "🎉", "Подарок открыт!");
                haptic('success');
                loadProfile();
            }, 1200);
        } else {
            icon.classList.remove('shake');
            showAlert(data.message, "⏳", "Подождите");
            checkChestStatus();
        }
    } catch (e) {
        icon.classList.remove('shake');
        showAlert("Ошибка сети", "❌", "Ошибка");
    }
}

function checkChestStatus() {
    if (!userData) return;
    const now = Math.floor(Date.now() / 1000);
    const last = userData.last_chest || 0;
    const timer = document.getElementById('chest-timer');
    const icon = document.getElementById('chest-icon');

    if (now - last < 86400) {
        const left = 86400 - (now - last);
        const h = Math.floor(left / 3600);
        const m = Math.floor((left % 3600) / 60);
        timer.innerText = `Следующий через ${h} ч. ${m} мин.`;
        timer.style.color = "var(--text-muted)";
        icon.style.filter = "grayscale(100%)";
    } else {
        timer.innerText = "Нажмите, чтобы открыть!";
        timer.style.color = "#facc15";
        icon.style.filter = "none";
        icon.innerText = "🎁";
    }
}

async function openAbout() {
    openSheet('about-sheet');
    const el = document.getElementById('about-content');
    if (el.dataset.loaded === "1") return;

    try {
        const res = await fetch('/api/about');
        const data = await res.json();
        const raw = (data.text || "").trim();
        el.dataset.loaded = "1";

        if (!raw) {
            el.innerHTML = "<p>Информация скоро появится.</p>";
            return;
        }

        let intro = raw;
        let goals = [];
        let tags = [];

        const goalsIdx = raw.indexOf("Наши цели");
        if (goalsIdx !== -1) {
            intro = raw.slice(0, goalsIdx).trim();
            const afterGoals = raw.slice(goalsIdx + 9).trim();
            const lines = afterGoals.split(/\n+/).map(s => s.trim()).filter(Boolean);
            lines.forEach(line => {
                const m = line.match(/^(\d+)[\.\)]\s*(.+)/);
                if (m) {
                    goals.push(m[2].trim());
                } else if (/^(Фандом|Возраст|Ограничение|Статус)/i.test(line)) {
                    tags.push(line);
                }
            });
        } else {
            const lines = intro.split(/\n+/).map(s => s.trim()).filter(Boolean);
            const keep = [];
            lines.forEach(l => {
                if (/^(Фандом|Возраст|Ограничение|Статус)/i.test(l)) tags.push(l);
                else keep.push(l);
            });
            intro = keep.join("\n");
        }

        let html = "";

        if (intro) {
            const paragraphs = intro.split(/\n+/).filter(Boolean);
            html += `<div class="about-hero-box">`;
            html += paragraphs.map(p => `<p style="margin-bottom: 8px;">${p}</p>`).join('');
            html += `</div>`;
        }

        if (goals.length > 0) {
            html += `<div class="about-goals-title">Наши цели</div>`;
            goals.forEach((g, idx) => {
                html += `
                    <div class="about-goal-card">
                        <div class="about-goal-num">0${idx + 1}</div>
                        <div style="font-size: 13px; font-weight: 600;">${g}</div>
                    </div>`;
            });
        }

        if (tags.length > 0) {
            html += `<div class="about-tags">`;
            tags.forEach(t => html += `<span class="about-tag">${t}</span>`);
            html += `</div>`;
        }

        el.innerHTML = html;
    } catch (e) {
        el.innerHTML = "<p style='color: #ef4444;'>Ошибка загрузки информации.</p>";
    }
}

const GUIDE_ICONS = [
    // 1. Выбор героя
    `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
    // 2. Роль / маска
    `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2z"/></svg>`,
    // 3. Анкета / документ
    `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`,
    // 4. Одобрение / щит
    `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>`,
    // 5. Роль в чате
    `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`
];

async function openGuide() {
    openSheet('guide-sheet');
    const el = document.getElementById('guide-content');
    if (el.dataset.loaded === "1") return;

    try {
        const res = await fetch('/api/guide');
        const data = await res.json();
        el.dataset.loaded = "1";

        const steps = data.steps || [];
        if (!steps.length) {
            el.innerHTML = "<p style='color: var(--text-muted);'>Гайд скоро появится.</p>";
            return;
        }

        el.innerHTML = steps.map((s, i) => `
            <div style="display: flex; gap: 12px; align-items: flex-start; margin-bottom: 12px; background: rgba(0,0,0,0.16); padding: 12px; border-radius: 12px; border: 1px solid var(--border-color);">
                <div style="width: 40px; height: 40px; flex-shrink: 0; border-radius: 10px; background: rgba(var(--accent-rgb), 0.12); color: var(--accent); display: flex; align-items: center; justify-content: center;">
                    ${GUIDE_ICONS[i % GUIDE_ICONS.length]}
                </div>
                <div>
                    <h3 style="font-size: 14px; margin-bottom: 3px; color: var(--text-main);">${s.title || ''}</h3>
                    <p style="font-size: 12.5px; color: var(--text-muted); margin: 0; line-height: 1.45;">${s.desc || ''}</p>
                </div>
            </div>
        `).join('');
    } catch (e) {
        el.innerHTML = "<p style='color: #ef4444;'>Ошибка загрузки гайда.</p>";
    }
}

async function openFaq() {
    openSheet('faq-sheet');
    const el = document.getElementById('faq-content');
    if (el.innerHTML === "") {
        const res = await fetch('/api/faq');
        const data = await res.json();
        el.innerHTML = data.faq.map(f => `
            <details style="margin-bottom: 8px; background: rgba(0,0,0,0.16); border-radius: 12px; padding: 12px; cursor: pointer;">
                <summary style="font-weight: 700; font-size: 13.5px; outline: none; list-style: none; display: flex; justify-content: space-between;">
                    ${f.q} <span>▼</span>
                </summary>
                <div style="margin-top: 8px; font-size: 12.5px; color: var(--text-muted); line-height: 1.45;">
                    ${f.a}
                </div>
            </details>
        `).join('');
    }
}

async function openUnions() {
    openSheet('unions-sheet');
    const container = document.getElementById('unions-container');
    container.innerHTML = "<p style='color: var(--text-muted);'>Загрузка...</p>";

    try {
        const res = await fetch('/api/unions');
        const data = await res.json();

        if (!data.unions || data.unions.length === 0) {
            container.innerHTML = "<p>Союзов пока нет.</p>";
            return;
        }

        container.innerHTML = data.unions.map(u => `
            <div style="margin-bottom: 14px; background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 14px; overflow: hidden;">
                <img src="${u.image}" style="width: 100%; height: 115px; object-fit: cover;">
                <div style="padding: 14px;">
                    <h3 style="color: var(--accent); font-size: 17px; margin-bottom: 4px;">${u.name}</h3>
                    <p style="font-size: 12px; color: var(--text-muted); margin-bottom: 6px;">Владелец: ${u.owner_name}</p>
                    <p style="font-size: 13px; margin-bottom: 10px;">${u.description}</p>
                    <button class="primary-btn" onclick="openLink('${u.link}')" style="padding: 10px; font-size: 13px; justify-content: center;">Перейти</button>
                </div>
            </div>
        `).join('');
    } catch (e) {
        container.innerHTML = "<p style='color: #ef4444;'>Ошибка загрузки союзов.</p>";
    }
}

async function openNews() {
    openSheet('news-sheet');
    const container = document.getElementById('news-container');
    container.innerHTML = "<p style='color: var(--text-muted); text-align: center;'>Загрузка...</p>";

    try {
        const res = await fetch('/api/news');
        const data = await res.json();

        if (!data.news || data.news.length === 0) {
            container.innerHTML = "<p style='text-align: center;'>Новостей пока нет.</p>";
            return;
        }

        container.innerHTML = data.news.map(n => `
            <div style="background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 14px; padding: 14px;">
                ${n.image ? `<img src="${n.image}" style="width: 100%; height: 145px; object-fit: cover; border-radius: 10px; margin-bottom: 10px;">` : ''}
                <h3 style="color: var(--accent); font-size: 15.5px; margin-bottom: 5px;">${n.title}</h3>
                <p style="font-size: 13px; color: var(--text-main); line-height: 1.45;">${n.content}</p>
            </div>
        `).join('');
    } catch (e) {
        container.innerHTML = "<p style='color: #ef4444; text-align: center;'>Ошибка загрузки новостей.</p>";
    }
}

// === СНЕГОПАД ===
const canvas = document.getElementById('snow-canvas');
const ctx = canvas.getContext('2d');
canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

let flakes = [];
const FLAKES_COUNT = 24;
for (let i = 0; i < FLAKES_COUNT; i++) {
    flakes.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: Math.random() * 2 + 1,
        d: Math.random() * 0.8 + 0.4
    });
}

function getParticleColor() {
    const theme = document.body.getAttribute('data-theme') || 'green';
    if (theme === 'green') return 'rgba(110, 231, 183, 0.55)';
    if (theme === 'blue') return 'rgba(125, 211, 252, 0.65)';
    if (theme === 'purple') return 'rgba(216, 180, 254, 0.6)';
    if (theme === 'red') return 'rgba(252, 165, 165, 0.6)';
    if (theme === 'yellow') return 'rgba(253, 224, 71, 0.55)';
    if (theme === 'light') return 'rgba(15, 118, 110, 0.25)';
    return 'rgba(255, 255, 255, 0.6)';
}

let lastSnowTime = 0;
function drawSnow(timestamp) {
    requestAnimationFrame(drawSnow);

    if (document.body.classList.contains('no-snow') || document.hidden) return;
    if (timestamp - lastSnowTime < 40) return;
    lastSnowTime = timestamp;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = getParticleColor();
    ctx.beginPath();

    for (let i = 0; i < flakes.length; i++) {
        let f = flakes[i];
        ctx.moveTo(f.x, f.y);
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2, true);
        f.y += f.d;
        f.x += Math.sin(f.y / 30) * 0.4;
        if (f.y > canvas.height) {
            f.y = 0;
            f.x = Math.random() * canvas.width;
        }
    }
    ctx.fill();
}
requestAnimationFrame(drawSnow);

window.addEventListener('resize', () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
});

// === ИНИЦИАЛИЗАЦИЯ ===
applyUISettings();
if (isTelegram) {
    loadProfile();
    loadRouletteHistory();
}
renderRouletteWheel();
loadRoulettePrizes();