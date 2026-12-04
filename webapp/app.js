const tg = window.Telegram?.WebApp;
let userData = null;
let allRegionsData = [];
let selectedCharForReg = "";
let currentUploadType = "";
let currentFilter = 'all';
const isTelegram = tg && tg.initData && tg.initData.length > 0;

if (tg) { tg.ready(); tg.expand(); tg.setHeaderColor('#040b0a'); tg.setBackgroundColor('#040b0a'); }

function openLink(url) { if (tg) tg.openTelegramLink(url); else window.open(url, '_blank'); }

// === ТЕМЫ ===
function setTheme(theme) {
    document.body.className = '';
    document.body.classList.add(`theme-${theme}`);
    localStorage.setItem('app-theme', theme);
    closeSheets();
    if(tg && tg.HapticFeedback) {
        try { tg.HapticFeedback.impactOccurred('light'); } catch(e) {}
    }
}

// Загрузка темы при старте
const savedTheme = localStorage.getItem('app-theme') || 'green';
document.body.classList.add(`theme-${savedTheme}`);

// === МОДАЛКИ ===
function showAlert(desc, icon = 'ℹ️', title = 'Уведомление') {
    document.getElementById('modal-alert-icon').innerText = icon;
    document.getElementById('modal-alert-title').innerText = title;
    document.getElementById('modal-alert-desc').innerHTML = desc.replace(/\n/g, '<br>');
    document.getElementById('modal-alert').classList.add('active');
    if (tg && tg.HapticFeedback) {
        try { tg.HapticFeedback.notificationOccurred(icon === '✅' ? 'success' : 'warning'); } catch(e) {}
    }
}
function closeModal(id) { document.getElementById(id).classList.remove('active'); }
function showConfirm(desc, onYes) {
    document.getElementById('modal-confirm-desc').innerText = desc;
    const btn = document.getElementById('btn-confirm-yes');
    const newBtn = btn.cloneNode(true);
    btn.parentNode.replaceChild(newBtn, btn);
    newBtn.onclick = () => { closeModal('modal-confirm'); onYes(); };
    document.getElementById('modal-confirm').classList.add('active');
    if (tg && tg.HapticFeedback) {
        try { tg.HapticFeedback.impactOccurred('medium'); } catch(e) {}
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

        [regBlock, pendingBlock, welcomeBlock, acceptedBlock, rejectedBlock].forEach(el => {
            if (el) el.style.display = 'none';
        });

        if (data.status === "no_char") {
            if (data.app_status === 'accepted') {
                if(acceptedBlock) acceptedBlock.style.display = 'block';
            } else if (data.app_status === 'pending') {
                if(pendingBlock) pendingBlock.style.display = 'block';
            } else if (data.app_status === 'rejected') {
                if(rejectedBlock) rejectedBlock.style.display = 'block';
            } else {
                if(regBlock) regBlock.style.display = 'block';
            }

            document.getElementById('profile-name').innerText = data.name || "Игрок";
            document.getElementById('profile-status').innerText = "Вы еще не выбрали героя";

            const defaultSvg = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%238294a5'><path d='M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z'/></svg>";
            document.getElementById('profile-avatar').src = defaultSvg;
            document.getElementById('profile-banner').style.backgroundImage = "linear-gradient(145deg, #0f2823, #050f0c)";

            document.querySelector('.stats-grid').style.display = 'none';
            document.querySelector('.profile-details').style.display = 'none';
            return;
        }

        if(welcomeBlock) welcomeBlock.style.display = 'block';
        document.querySelector('.stats-grid').style.display = 'grid';
        document.querySelector('.profile-details').style.display = 'flex';

        userData = data;
        document.getElementById('profile-name').innerText = data.name || "Неизвестный";

        let statusText = data.is_admin ? "Администратор" : "Игрок";
        let repTitle = data.rep_title ? `★ ${data.rep_title}` : "";
        document.getElementById('profile-status').innerText = `${statusText} ${repTitle}`;

        document.getElementById('profile-balance').innerText = (data.balance || 0).toLocaleString();
        document.getElementById('profile-rep').innerText = `${data.rep_level || 0} ур.`;
        document.getElementById('profile-msgs').innerText = (data.messages_count || 0).toLocaleString();

        document.getElementById('profile-joined').innerText = data.joined_date || "Неизвестно";
        document.getElementById('profile-partner').innerText = data.partner || "Нет";

        const warnBlock = document.getElementById('profile-warn');
        if (data.warns > 0) {
            warnBlock.innerText = `⚠️ Предупреждения: ${data.warns}`;
            warnBlock.style.display = 'block';
        } else {
            warnBlock.style.display = 'none';
        }

        const avatarImg = document.getElementById('profile-avatar');
        avatarImg.src = data.image ? data.image : defaultSvg;
        avatarImg.onerror = function() { this.src = defaultSvg; };

        const bannerImg = document.getElementById('profile-banner');
        if (data.banner) {
            bannerImg.style.backgroundImage = `url('${data.banner}')`;
        } else {
            bannerImg.style.backgroundImage = "linear-gradient(145deg, #0f2823, #050f0c)";
        }

    } catch (e) { console.error("Ошибка профиля", e); }
}

// === ЧЕКИН ===
function checkFriday() {
    const today = new Date();
    // 5 - это пятница (0 - воскресенье, 1 - понедельник...)
    if (today.getDay() === 5) {
        document.getElementById('checkin-block').style.display = 'block';
    }
}

async function doCheckIn() {
    if (!tg) return;
    try {
        const res = await fetch('/api/checkin', {
            method: 'POST', headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({initData: tg.initData, item: 'checkin'})
        });
        const data = await res.json();
        if(data.status === "ok") {
            showAlert("Вы успешно отметились!", "✅", "Успех");
            document.getElementById('checkin-block').style.display = 'none';
        } else {
            showAlert(data.message, "❌", "Ошибка");
        }
    } catch(e) {
        showAlert("Ошибка сети", "❌", "Ошибка");
    }
}

// === РУЛЕТКА ===
async function spinRoulette() {
    if (!tg) return;
    const btn = document.getElementById('btn-spin');
    btn.disabled = true;
    btn.innerText = "Крутим...";

    try {
        const res = await fetch('/api/roulette/spin', {
            method: 'POST', headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({initData: tg.initData, item: 'spin'})
        });
        const data = await res.json();

        if(data.status === 'ok') {
            document.getElementById('roulette-result').innerText = data.result.text;
            if(tg) tg.HapticFeedback.notificationOccurred('success');
            userData.balance = data.new_balance;
            document.getElementById('profile-balance').innerText = data.new_balance.toLocaleString();
        } else {
            showAlert(data.message, "❌", "Ошибка");
        }
    } catch(e) {
        showAlert("Ошибка сети", "❌", "Ошибка");
    } finally {
        btn.disabled = false;
        btn.innerText = "Крутить (2000 💰)";
    }
}

// === ФИЛЬТРЫ ПЕРСОНАЖЕЙ ===
function filterChars(type, event) {
    currentFilter = type;
    document.querySelectorAll('.filters .filter-btn').forEach(b => b.classList.remove('active-filter'));
    if(event && event.target) event.target.classList.add('active-filter');

    if(allRegionsData.length > 0) loadCharacters();
}

// === ГЕНЕРАЦИЯ ССЫЛКИ ===
async function joinGroup() {
    if (!tg) return;
    showAlert("Генерация ссылки...", "⏳", "Подождите");

    try {
        const res = await fetch(`/api/get_invite?init_data=${encodeURIComponent(tg.initData)}`);
        const data = await res.json();

        if (data.status === "ok") {
            showAlert(
                `Нажмите на ссылку ниже, чтобы войти в группу:\n\n<a href="${data.link}" target="_blank" style="color: #2dd4bf; font-weight: bold; text-decoration: underline;">ВОЙТИ В ГРУППУ</a>`,
                "🔗",
                "Вход в чат"
            );

            setTimeout(() => {
                if (tg.openTelegramLink) {
                    tg.openTelegramLink(data.link);
                }
            }, 500);

        } else {
            showAlert(data.message, "❌", "Ошибка доступа");
        }
    } catch(e) {
        showAlert("Ошибка сети. Проверьте интернет.", "❌", "Ошибка");
    }
}

// === МАГАЗИН ===
async function loadShop() {
    if (!isTelegram) return;
    try {
        const res = await fetch(`/api/shop?init_data=${encodeURIComponent(tg.initData)}`);
        const data = await res.json();

        document.getElementById('shop-discount').innerText = data.discount > 0
            ? `Скидка от репутации: -${data.discount}%` : "Ассортимент лавки";

        document.getElementById('shop-list').innerHTML = data.items.map(item => `
            <div class="shop-item">
                <div class="shop-info">
                    <h3>${item.name}</h3>
                    <p>${item.desc}</p>
                </div>
                <button class="buy-btn" onclick="confirmBuy('${item.id}', '${item.name}', ${item.price})">${item.price.toLocaleString()}</button>
            </div>
        `).join('');
    } catch (e) { console.error("Ошибка магазина", e); }
}

function confirmBuy(itemId, itemName, price) {
    if (!userData) return;
    if (userData.balance < price) return showAlert("Недостаточно монет!", "❌", "Ошибка");
    showConfirm(`Вы уверены, что хотите купить "${itemName}" за ${price.toLocaleString()} монет?`, () => {
        processBuy(itemId);
    });
}

async function processBuy(itemId) {
    try {
        const res = await fetch('/api/buy', {
            method: 'POST', headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({initData: tg.initData, item: itemId})
        });
        const result = await res.json();

        if (result.status === "ok") {
            showAlert(result.message, "✅", "Успешно");
            loadProfile(); loadShop();
        } else if (result.status === "upload_ready") {
            loadProfile(); loadShop();
            openUploadSheet(result.type);
        } else {
            showAlert(result.message, "❌", "Ошибка");
        }
    } catch(e) { showAlert("Ошибка сети.", "❌", "Ошибка"); }
}

// === ПЕРСОНАЖИ ===
async function loadCharacters() {
    if (!isTelegram) return;
    try {
        const res = await fetch(`/api/characters?init_data=${encodeURIComponent(tg.initData)}`);
        const data = await res.json();
        allRegionsData = data.regions;
        renderCharacters(data.regions, data.admins, data.users, 'chars-container', false);
        renderCharacters(data.regions, [], [], 'reg-chars-container', true);
    } catch (e) { console.error("Ошибка персонажей", e); }
}

function renderCharacters(regions, admins, users, containerId, isForReg) {
    const container = document.getElementById(containerId);
    if (!container) return;
    let html = "";

    // РЕНДЕР АДМИНИСТРАЦИИ
    if (!isForReg && admins && admins.length > 0) {
        const rankOrder = { owner: 1, coowner: 2, headadmin: 3, admin: 4, moderator: 5, jrmod: 6, trainee: 7 };
        admins.sort((a, b) => (rankOrder[a.rank] || 99) - (rankOrder[b.rank] || 99));

        html += `<div class="chars-region-title" style="color:#fbbf24; border-color: #fbbf24;">★ Администрация</div>`;
        html += `<div class="admin-list">`;

        admins.forEach(a => {
            let cardClass = "admin-card-glow";
            let icon = "🛡";
            let position = "Администратор";
            let title = "";

            if (a.rank === "owner") { cardClass = "owner-card-glow"; icon = "👑"; position = "Владелец"; title = "Основатель проекта"; }
            else if (a.rank === "coowner") { cardClass = "coowner-card-glow"; icon = "⭐️"; position = "Совладелец"; title = "Первый советник"; }
            else if (a.rank === "headadmin") { cardClass = "headadmin-card-glow"; icon = "⚜️"; position = "Главный администратор"; title = "Верховный страж"; }
            else if (a.rank === "trainee") { cardClass = "admin-card-glow"; icon = "🎓"; position = "Стажер"; }

            let statusHtml = a.is_online ? `<span style="color: #22c55e;">🟢 В сети</span>` : `<span style="color: #ef4444;">🔴 Не в сети</span>`;
            let titleHtml = title ? `<div style="color: #fbbf24; font-weight: 700; margin-bottom: 4px; font-size: 12px;">${title}</div>` : "";

            html += `
                <div class="admin-row-card ${cardClass}">
                    <img src="${a.image}" class="admin-row-img" alt="${a.name}" loading="lazy">
                    <div class="admin-row-info">
                        <div class="admin-row-name">${icon} ${a.name}</div>
                        ${titleHtml}
                        <div class="admin-row-details">
                            <div><b>Должность:</b> ${position}</div>
                            <div><b>На посту с:</b> ${a.admin_since}</div>
                            <div>${statusHtml}</div>
                        </div>
                    </div>
                </div>
            `;
        });
        html += `</div>`;
    }

    // РЕНДЕР ОБЫЧНЫХ ИГРОКОВ (Если не для регистрации)
    if (!isForReg && users && users.length > 0) {
        let filteredUsers = users.filter(u => {
            if (currentFilter === 'free') return false;
            return true;
        });
        if (filteredUsers.length > 0 && currentFilter !== 'free') {
            html += `<div class="chars-region-title" style="color:#94a3b8; border-color: #94a3b8;">★ Игроки</div><div class="admin-list">`;
            filteredUsers.forEach(u => {
                let titleHtml = u.title ? `<div style="color: var(--accent); font-weight: 700; margin-bottom: 4px; font-size: 12px;">${u.title}</div>` : "";
                let statusHtml = u.is_online ? `<span style="color: #22c55e;">🟢 В сети</span>` : `<span style="color: #ef4444;">🔴 Не в сети</span>`;

                html += `
                    <div class="admin-row-card user-card-glow">
                        <img src="${u.image}" class="admin-row-img" loading="lazy">
                        <div class="admin-row-info">
                            <div class="admin-row-name">👤 ${u.name}</div>
                            ${titleHtml}
                            <div class="admin-row-details"><div>${statusHtml}</div></div>
                        </div>
                    </div>
                `;
            });
            html += `</div>`;
        }
    }

    // СЕТКА ПЕРСОНАЖЕЙ (Для регистрации или при выборе фильтров)
    if (isForReg || currentFilter !== 'all') {
        let hasChars = false; let charsHtml = "";
        regions.forEach(reg => {
            let chars = reg.chars;
            if (currentFilter === 'free') chars = chars.filter(c => !c.taken);
            if (currentFilter === 'taken') chars = chars.filter(c => c.taken);

            if (chars.length > 0) {
                hasChars = true;
                charsHtml += `<div class="chars-region-title">${reg.region}</div><div class="chars-grid">${chars.map(c => `
                    <div class="char-card ${c.taken ? 'taken' : ''}" ${!c.taken && isForReg ? `onclick="selectChar('${c.name}')"` : ''}>
                        <img src="${c.image}" class="char-img" loading="lazy">
                        <div class="char-name">${c.name}</div>
                    </div>
                `).join('')}</div>`;
            }
        });
        if (hasChars) html += charsHtml;
    }

    // Если ничего не найдено
    if (html === "") {
        html = "<p class='loading-text'>Никого не найдено.</p>";
    }

    container.innerHTML = html;
}

function selectChar(charName) {
    if (tg && tg.HapticFeedback) {
        try { tg.HapticFeedback.notificationOccurred('success'); } catch(e) {}
    }
    selectedCharForReg = charName;
    document.getElementById('form-char-name').value = charName;
    closeSheets();
    setTimeout(() => openSheet('reg-sheet'), 300);
}

const handleSearch = (inputId, containerId, isForReg) => {
    const input = document.getElementById(inputId);
    if(!input) return;
    input.addEventListener('input', (e) => {
        const query = e.target.value.toLowerCase().trim();
        if (!query) { loadCharacters(); return; }

        const filtered = allRegionsData.map(reg => {
            const matched = reg.chars.filter(c => c.name.toLowerCase().includes(query));
            return { ...reg, chars: matched };
        }).filter(reg => reg.chars.length > 0);
        renderCharacters(filtered, [], [], containerId, isForReg);
    });
};
handleSearch('char-search', 'chars-container', false);
handleSearch('reg-char-search', 'reg-chars-container', true);

// === ЗАГРУЗКА ФОТО ===
function openUploadSheet(type) {
    currentUploadType = type;
    const title = type === 'web_avatar' ? 'Загрузка аватарки' : 'Загрузка баннера';
    document.getElementById('upload-title').innerText = title;
    document.getElementById('upload-preview').style.display = 'none';
    document.getElementById('upload-preview').src = '';
    document.getElementById('upload-placeholder').style.display = 'block';
    document.getElementById('file-input').value = '';

    const btn = document.getElementById('btn-save-image');
    btn.style.display = 'none';
    btn.innerText = 'Сохранить';
    btn.disabled = false;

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
            showAlert("✅ Изображение успешно обновлено!", "✅", "Успешно");
            closeSheets();
            loadProfile();
        } else {
            showAlert(result.message, "❌", "Ошибка");
        }
    } catch(e) {
        showAlert("Ошибка сети.", "❌", "Ошибка");
    } finally {
        btn.innerText = originalText;
        btn.disabled = false;
        btn.style.opacity = '1';
    }
}

// === НАВИГАЦИЯ ===
document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', () => {
        if (tg && tg.HapticFeedback) {
            try { tg.HapticFeedback.impactOccurred('light'); } catch(e) {}
        }
        document.querySelectorAll('.nav-item').forEach(nav => nav.classList.remove('active'));
        document.querySelectorAll('.screen').forEach(screen => screen.classList.remove('active'));
        item.classList.add('active');
        const targetId = item.getAttribute('data-target');
        const targetEl = document.getElementById(targetId);
        if(targetEl) targetEl.classList.add('active');

        if (targetId === 'screen-shop') loadShop();
        if (targetId === 'screen-chars' && allRegionsData.length === 0) loadCharacters();
    });
});

// === ШТОРКИ ===
function openSheet(id) {
    if (tg && tg.HapticFeedback) {
        try { tg.HapticFeedback.impactOccurred('medium'); } catch(e) {}
    }
    document.getElementById(id).classList.add('active');
    document.getElementById('sheet-overlay').classList.add('active');
}
function closeSheets() {
    document.querySelectorAll('.bottom-sheet').forEach(s => s.classList.remove('active'));
    document.getElementById('sheet-overlay').classList.remove('active');
}

// === РЕГИСТРАЦИЯ ===
function startRegistration() {
    selectedCharForReg = "";
    document.getElementById('form-char-name').value = "";

    document.getElementById('form-age').value = "";
    document.getElementById('form-exp').value = "";
    document.getElementById('form-about').value = "";
    document.getElementById('form-tz').value = "";
    document.getElementById('form-source').value = "";
    document.getElementById('form-activity').value = "";

    if (allRegionsData.length === 0) loadCharacters();
    openSheet('select-char-sheet');
}

async function submitApplication() {
    if (!tg) return;
    if (!selectedCharForReg) return showAlert("Сначала выберите персонажа!", "⚠️", "Внимание");

    const payload = {
        initData: tg.initData, character_name: selectedCharForReg,
        age: document.getElementById('form-age').value,
        experience: document.getElementById('form-exp').value || "Не указан",
        about: document.getElementById('form-about').value || "Не указано",
        timezone: document.getElementById('form-tz').value || "Не указан",
        source: document.getElementById('form-source').value || "Не указан",
        activity: document.getElementById('form-activity').value || "Не указана"
    };

    try {
        const res = await fetch('/api/apply', {
            method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload)
        });
        const result = await res.json();

        showAlert(result.message, result.status === "ok" ? "✅" : "❌", "Регистрация");
        if (result.status === "ok") { closeSheets(); loadProfile(); }
    } catch(e) { showAlert("Ошибка сети.", "❌", "Ошибка"); }
}

// === ЗАГРУЗКА ПРАВИЛ ===
async function loadRules() {
    try {
        const res = await fetch('/api/rules?t=' + Date.now());
        const data = await res.json();
        const container = document.getElementById('rules-content');
        if (container) {
            if (!data.rules || data.rules === "Правила пока не добавлены.") {
                container.innerHTML = "Правила пока не добавлены.";
            } else {
                container.innerHTML = data.rules.replace(/\n/g, '<br>');
            }
        }
    } catch(e) {
        console.error("Ошибка загрузки правил", e);
    }
}

// --- БЕЗОПАСНАЯ ПРИВЯЗКА КНОПОК ---
if (document.getElementById('btn-join-group')) document.getElementById('btn-join-group').onclick = joinGroup;
if (document.getElementById('btn-join-group-profile')) document.getElementById('btn-join-group-profile').onclick = joinGroup;
if (document.getElementById('btn-join-group-accepted')) document.getElementById('btn-join-group-accepted').onclick = joinGroup;

// Запуск при старте
if (isTelegram) {
    loadProfile();
    loadRules();
    checkFriday();
}