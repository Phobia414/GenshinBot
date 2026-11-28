const tg = window.Telegram?.WebApp;
let userData = null;
let allRegionsData = []; // Кэш для поиска
const isTelegram = tg && tg.initData && tg.initData.length > 0;

// Инициализация Telegram
if (tg) {
    tg.ready();
    tg.expand();
    tg.setHeaderColor('#040d0c');
    tg.setBackgroundColor('#040d0c');
}

// --- ЗАГРУЗКА ПРОФИЛЯ ---
async function loadProfile() {
    if (!isTelegram) return;
    try {
        const res = await fetch(`/api/profile?init_data=${encodeURIComponent(tg.initData)}`);
        const data = await res.json();

        if (data.status === "no_char") {
            document.getElementById('profile-name').innerText = data.name;
            document.getElementById('profile-status').innerText = "Вы еще не выбрали героя";
            document.getElementById('profile-avatar').src = "https://genshin.jmp.blue/characters/aether/portrait";
            return;
        }

        userData = data;

        // 1. Данные для экрана "Профиль"
        document.getElementById('profile-name').innerText = data.name;
        document.getElementById('profile-status').innerText = data.is_admin ? "Администратор" : "Игрок";
        document.getElementById('profile-balance').innerText = data.balance.toLocaleString();
        document.getElementById('profile-rep').innerText = `${data.rep_level} ур.`;
        document.getElementById('profile-resin').innerText = data.resin;
        document.getElementById('profile-partner').innerText = data.partner;

        document.getElementById('profile-avatar').src = data.image;
        document.getElementById('profile-banner').style.backgroundImage = `url('${data.image}')`;
        document.getElementById('top-avatar').innerText = data.name.charAt(0).toUpperCase();

        // 2. Данные для карточки на главной странице
        document.getElementById('home-char-card').style.display = 'block';
        document.getElementById('home-char-img').src = data.image;
        document.getElementById('home-char-name').innerText = data.name;

        if (data.partner && data.partner !== "Нет") {
            document.getElementById('home-char-status').innerText = `В паре с ${data.partner}`;
        } else {
            document.getElementById('home-char-status').innerText = "Свободен(а)";
        }

    } catch (e) {
        console.error("Ошибка профиля", e);
    }
}

// --- ЗАГРУЗКА МАГАЗИНА ---
async function loadShop() {
    if (!isTelegram) return;
    try {
        const res = await fetch(`/api/shop?init_data=${encodeURIComponent(tg.initData)}`);
        const data = await res.json();

        document.getElementById('shop-discount').innerText = data.discount > 0
            ? `Скидка от репутации: -${data.discount}%`
            : "Ассортимент лавки";

        // SVG иконки для товаров
        const icons = {
            "role": `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>`,
            "rest": `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>`,
            "clean": `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>`,
            "elixir": `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2"><path d="M10 2v7.31"></path><path d="M14 9.3V1.99"></path><path d="M8.5 2h7"></path><path d="M14 9.3a6.5 6.5 0 1 1-4 0"></path><path d="M5.52 16h12.96"></path></svg>`
        };

        document.getElementById('shop-list').innerHTML = data.items.map(item => `
            <div class="shop-item">
                <div class="shop-icon-box">${icons[item.id] || ''}</div>
                <div class="shop-info">
                    <h3>${item.name}</h3>
                    <p>${item.desc}</p>
                </div>
                <button class="buy-btn" onclick="buyItem('${item.id}', ${item.price})">
                    ${item.price.toLocaleString()}
                </button>
            </div>
        `).join('');
    } catch (e) {
        console.error("Ошибка магазина", e);
    }
}

// --- ЗАГРУЗКА ПЕРСОНАЖЕЙ ---
async function loadCharacters() {
    if (!isTelegram || allRegionsData.length > 0) return; // Загружаем только 1 раз
    try {
        const res = await fetch(`/api/characters?init_data=${encodeURIComponent(tg.initData)}`);
        const data = await res.json();
        allRegionsData = data.regions;
        renderCharacters(allRegionsData);
    } catch (e) {
        console.error("Ошибка персонажей", e);
    }
}

function renderCharacters(regions) {
    const container = document.getElementById('chars-container');
    if (regions.length === 0) {
        container.innerHTML = "<p class='loading-text'>Никого не найдено.</p>";
        return;
    }

    container.innerHTML = regions.map(reg => `
        <div class="chars-region-title">${reg.region}</div>
        <div class="chars-grid">
            ${reg.chars.map(c => `
                <div class="char-card ${c.taken ? 'taken' : ''}">
                    <img src="${c.image}" class="char-img" alt="${c.name}" loading="lazy">
                    <div class="char-name">${c.name}</div>
                </div>
            `).join('')}
        </div>
    `).join('');
}

// --- ПОИСК ПО ИМЕНИ ---
const searchInput = document.getElementById('char-search');
if (searchInput) {
    searchInput.addEventListener('input', (e) => {
        const query = e.target.value.toLowerCase().trim();

        if (!query) {
            renderCharacters(allRegionsData);
            return;
        }

        const filtered = allRegionsData.map(reg => {
            const matchedChars = reg.chars.filter(c => c.name.toLowerCase().includes(query));
            return { ...reg, chars: matchedChars };
        }).filter(reg => reg.chars.length > 0);

        renderCharacters(filtered);
    });
}

// --- ПОКУПКА ---
async function buyItem(item, price) {
    if (!isTelegram) return;
    if (userData && userData.balance < price) {
        return tg.showAlert("Недостаточно монет!");
    }

    try {
        const res = await fetch('/api/buy', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({initData: tg.initData, item: item})
        });
        const result = await res.json();
        tg.showAlert(result.message);

        if (result.status === "ok") {
            tg.HapticFeedback.notificationOccurred('success');
            loadProfile(); // Обновляем баланс и данные
            loadShop();    // Перерисовываем магазин
        } else {
            tg.HapticFeedback.notificationOccurred('error');
        }
    } catch(e) {
        tg.showAlert("Ошибка сети.");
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

        // Ленивая загрузка данных при переходе
        const target = item.getAttribute('data-target');
        if (target === 'screen-shop') loadShop();
        if (target === 'screen-chars') loadCharacters();
    });
});

// --- ШТОРКИ (Анкета и Правила) ---
function openSheet(id) {
    if (tg) tg.HapticFeedback.impactOccurred('medium');
    document.getElementById(id).classList.add('active');
    document.getElementById('sheet-overlay').classList.add('active');
}

function closeSheets() {
    document.querySelectorAll('.bottom-sheet').forEach(s => s.classList.remove('active'));
    document.getElementById('sheet-overlay').classList.remove('active');
}

document.getElementById('btn-open-sheet').addEventListener('click', () => openSheet('reg-sheet'));

// --- ОТПРАВКА АНКЕТЫ ---
async function submitApplication() {
    if (!tg) return;

    const payload = {
        initData: tg.initData,
        age: document.getElementById('form-age').value,
        experience: document.getElementById('form-exp').value || "Не указан",
        about: document.getElementById('form-about').value || "Не указано",
        timezone: document.getElementById('form-tz').value || "Не указан",
        source: document.getElementById('form-source').value || "Не указан",
        activity: document.getElementById('form-activity').value || "Не указана"
    };

    try {
        const res = await fetch('/api/apply', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(payload)
        });
        const result = await res.json();
        tg.showAlert(result.message || "Анкета отправлена!");
        closeSheets();
    } catch(e) {
        tg.showAlert("Ошибка сети.");
    }
}

// Запускаем загрузку профиля при старте
if (isTelegram) {
    loadProfile();
}