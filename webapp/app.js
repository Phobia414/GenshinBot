const tg = window.Telegram?.WebApp;
let userData = null;
let allRegionsData = [];
let selectedCharForReg = "";
let currentUploadType = "";
const isTelegram = tg && tg.initData && tg.initData.length > 0;

if (tg) { tg.ready(); tg.expand(); tg.setHeaderColor('#040b0a'); tg.setBackgroundColor('#040b0a'); }

function openLink(url) { if (tg) tg.openTelegramLink(url); else window.open(url, '_blank'); }

// --- ПРОФИЛЬ ---
async function loadProfile() {
    if (!isTelegram) return;
    try {
        const res = await fetch(`/api/profile?init_data=${encodeURIComponent(tg.initData)}`);
        const data = await res.json();

        // Проверяем статус анкеты
        if (data.app_status === 'pending') {
            document.getElementById('reg-block').style.display = 'none';
            document.getElementById('pending-block').style.display = 'block';
        } else if (data.app_status === 'none') {
            document.getElementById('reg-block').style.display = 'block';
            document.getElementById('pending-block').style.display = 'none';
        }

        if (data.status === "no_char") {
            document.getElementById('profile-name').innerText = data.name;
            document.getElementById('profile-status').innerText = "Вы еще не выбрали героя";
            return;
        }

        userData = data;
        document.getElementById('profile-name').innerText = data.name;
        document.getElementById('profile-status').innerText = data.is_admin ? "Администратор" : "Игрок";
        document.getElementById('profile-balance').innerText = data.balance.toLocaleString();
        document.getElementById('profile-rep').innerText = `${data.rep_level} ур.`;
        document.getElementById('profile-resin').innerText = data.resin;
        document.getElementById('profile-partner').innerText = data.partner;
        document.getElementById('profile-guild').innerText = data.guild;

        document.getElementById('profile-avatar').src = data.image;
        document.getElementById('profile-banner').style.backgroundImage = `url('${data.banner}')`;
        document.getElementById('top-avatar').innerText = data.name.charAt(0).toUpperCase();

    } catch (e) { console.error("Ошибка профиля", e); }
}

// --- ГЕНЕРАЦИЯ ОДНОРАЗОВОЙ ССЫЛКИ ---
async function joinGroup() {
    if (!tg) return;
    tg.showAlert("Генерация ссылки...");
    try {
        const res = await fetch(`/api/get_invite?init_data=${encodeURIComponent(tg.initData)}`);
        const data = await res.json();

        if (data.status === "ok") {
            tg.openTelegramLink(data.link);
        } else {
            tg.showAlert(data.message || "Ошибка получения ссылки.");
        }
    } catch(e) {
        tg.showAlert("Ошибка сети.");
    }
}

document.getElementById('btn-join-group').onclick = joinGroup;
document.getElementById('btn-join-group-profile').onclick = joinGroup;

// --- МАГАЗИН ---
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
    if (userData.balance < price) return tg.showAlert("Недостаточно монет!");

    tg.showConfirm(`Вы уверены, что хотите купить "${itemName}" за ${price.toLocaleString()} монет?`, (ok) => {
        if (ok) processBuy(itemId);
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
            tg.showAlert(result.message);
            tg.HapticFeedback.notificationOccurred('success');
            loadProfile(); loadShop();
        } else if (result.status === "upload_ready") {
            tg.HapticFeedback.notificationOccurred('success');
            loadProfile(); loadShop();
            openUploadSheet(result.type);
        } else {
            tg.showAlert(result.message);
            tg.HapticFeedback.notificationOccurred('error');
        }
    } catch(e) { tg.showAlert("Ошибка сети."); }
}

// --- ПЕРСОНАЖИ ---
async function loadCharacters() {
    if (!isTelegram) return;
    try {
        const res = await fetch(`/api/characters?init_data=${encodeURIComponent(tg.initData)}`);
        const data = await res.json();
        allRegionsData = data.regions;
        renderCharacters(allRegionsData, 'chars-container', false);
        renderCharacters(allRegionsData, 'reg-chars-container', true);
    } catch (e) { console.error("Ошибка персонажей", e); }
}

function renderCharacters(regions, containerId, isForReg) {
    const container = document.getElementById(containerId);
    if (regions.length === 0) { container.innerHTML = "<p>Никого не найдено.</p>"; return; }

    container.innerHTML = regions.map(reg => `
        <div class="chars-region-title">${reg.region}</div>
        <div class="chars-grid">
            ${reg.chars.map(c => `
                <div class="char-card ${c.taken ? 'taken' : ''}" ${!c.taken && isForReg ? `onclick="selectChar('${c.name}')"` : ''}>
                    <img src="${c.image}" class="char-img" alt="${c.name}" loading="lazy">
                    <div class="char-name">${c.name}</div>
                </div>
            `).join('')}
        </div>
    `).join('');
}

function selectChar(charName) {
    if (tg) tg.HapticFeedback.notificationOccurred('success');
    selectedCharForReg = charName;
    document.getElementById('form-char-name').value = charName;
    closeSheets();
    setTimeout(() => openSheet('reg-sheet'), 300);
}

const handleSearch = (inputId, containerId, isForReg) => {
    document.getElementById(inputId).addEventListener('input', (e) => {
        const query = e.target.value.toLowerCase().trim();
        if (!query) { renderCharacters(allRegionsData, containerId, isForReg); return; }
        const filtered = allRegionsData.map(reg => {
            const matched = reg.chars.filter(c => c.name.toLowerCase().includes(query));
            return { ...reg, chars: matched };
        }).filter(reg => reg.chars.length > 0);
        renderCharacters(filtered, containerId, isForReg);
    });
};
handleSearch('char-search', 'chars-container', false);
handleSearch('reg-char-search', 'reg-chars-container', true);

// --- ЗАГРУЗКА ФОТО ---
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

document.getElementById('file-input').addEventListener('change', (e) => {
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
    if (!fileInput.files.length) return;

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
            tg.HapticFeedback.notificationOccurred('success');
            tg.showAlert("✅ Изображение успешно обновлено!");
            closeSheets();
            loadProfile();
        } else {
            tg.HapticFeedback.notificationOccurred('error');
            tg.showAlert(result.message);
        }
    } catch(e) {
        tg.HapticFeedback.notificationOccurred('error');
        tg.showAlert("Ошибка сети при загрузке.");
    } finally {
        btn.innerText = originalText;
        btn.disabled = false;
        btn.style.opacity = '1';
    }
}

// --- НАВИГАЦИЯ ---
document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', () => {
        if (tg) tg.HapticFeedback.impactOccurred('light');
        document.querySelectorAll('.nav-item').forEach(nav => nav.classList.remove('active'));
        document.querySelectorAll('.screen').forEach(screen => screen.classList.remove('active'));
        item.classList.add('active');
        document.getElementById(item.getAttribute('data-target')).classList.add('active');

        const target = item.getAttribute('data-target');
        if (target === 'screen-shop') loadShop();
        if (target === 'screen-chars' && allRegionsData.length === 0) loadCharacters();
    });
});

// --- ШТОРКИ ---
function openSheet(id) {
    if (tg) tg.HapticFeedback.impactOccurred('medium');
    document.getElementById(id).classList.add('active');
    document.getElementById('sheet-overlay').classList.add('active');
}
function closeSheets() {
    document.querySelectorAll('.bottom-sheet').forEach(s => s.classList.remove('active'));
    document.getElementById('sheet-overlay').classList.remove('active');
}

document.getElementById('btn-start-reg').addEventListener('click', () => {
    if (userData && userData.name) {
        selectedCharForReg = userData.name;
        document.getElementById('form-char-name').value = selectedCharForReg;
        openSheet('reg-sheet');
    } else {
        if (allRegionsData.length === 0) loadCharacters();
        openSheet('select-char-sheet');
    }
});

async function submitApplication() {
    if (!tg) return;
    if (!selectedCharForReg) return tg.showAlert("Сначала выберите персонажа!");

    const payload = {
        initData: tg.initData,
        character_name: selectedCharForReg,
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

        tg.showAlert(result.message);

        if (result.status === "ok") {
            closeSheets();
            loadProfile(); // Перезагружаем профиль, чтобы включилась плашка "На рассмотрении"
        }
    } catch(e) { tg.showAlert("Ошибка сети."); }
}

if (isTelegram) loadProfile();