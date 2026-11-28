const tg = window.Telegram?.WebApp;
let userData = null;
const isTelegram = tg && tg.initData && tg.initData.length > 0;

// Инициализация
if (tg) {
    tg.ready();
    tg.expand();
    tg.setHeaderColor('#060e0d');
    tg.setBackgroundColor('#060e0d');
}

// --- ЗАГРУЗКА ПРОФИЛЯ ---
async function loadProfile() {
    if (!isTelegram) {
        document.getElementById('profile-name').innerText = "Гость";
        document.getElementById('profile-status').innerText = "Откройте через Telegram";
        return;
    }

    try {
        const res = await fetch(`/api/profile?init_data=${encodeURIComponent(tg.initData)}`);
        const data = await res.json();

        if (data.status === "no_char") {
            document.getElementById('profile-name').innerText = data.name;
            document.getElementById('profile-status').innerText = "Вы не выбрали персонажа";
            return;
        }

        userData = data;
        document.getElementById('profile-name').innerText = data.name;
        document.getElementById('profile-balance').innerText = data.balance.toLocaleString() + " 💰";
        document.getElementById('profile-rep').innerText = `${data.rep_level} ур. (${data.rep_title})`;
        document.getElementById('profile-resin').innerText = data.resin + " 💧";
        document.getElementById('profile-primo').innerText = data.primogems + " 💎";
        document.getElementById('profile-partner').innerText = data.partner;
        document.getElementById('profile-guild').innerText = data.guild;

        document.getElementById('profile-avatar').innerText = data.name.charAt(0).toUpperCase();
        document.getElementById('top-avatar').innerText = data.name.charAt(0).toUpperCase();
        document.getElementById('profile-status').innerText = data.is_admin ? "Ранг: Администратор" : "Ранг: Игрок";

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

        const shopList = document.getElementById('shop-list');
        const discText = document.getElementById('shop-discount');

        if (data.discount > 0) {
            discText.innerHTML = `🎖️ Ваша скидка от репутации: <b>-${data.discount}%</b>`;
        } else {
            discText.innerText = "Ассортимент лавки";
        }

        shopList.innerHTML = data.items.map(item => `
            <div class="shop-item">
                <div class="shop-info">
                    <h3>${item.name}</h3>
                    <p>${item.desc}</p>
                </div>
                <button class="buy-btn" onclick="buyItem('${item.id}', ${item.price})">
                    ${item.price.toLocaleString()} 💰
                </button>
            </div>
        `).join('');
    } catch (e) {
        console.error("Ошибка магазина", e);
    }
}

// --- ЗАГРУЗКА ПЕРСОНАЖЕЙ ---
async function loadCharacters() {
    if (!isTelegram) return;
    try {
        const res = await fetch(`/api/characters?init_data=${encodeURIComponent(tg.initData)}`);
        const data = await res.json();

        const container = document.getElementById('chars-container');
        container.innerHTML = data.regions.map(reg => `
            <div class="chars-region-title">${reg.region}</div>
            <div class="chars-grid">
                ${reg.chars.map(c => `
                    <div class="char-card ${c.taken ? 'taken' : ''}">
                        <img src="${c.image}" class="char-img" alt="${c.name}">
                        <div>${c.name}</div>
                        <div style="font-size:10px; color:${c.taken ? '#ef4444' : '#22c55e'}">
                            ${c.taken ? 'Занят' : 'Свободен'}
                        </div>
                    </div>
                `).join('')}
            </div>
        `).join('');
    } catch (e) {
        console.error("Ошибка персонажей", e);
    }
}

// --- ПОКУПКА ---
async function buyItem(item, price) {
    if (!isTelegram) return alert("Доступно только в Telegram");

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
            loadProfile(); // Обновляем баланс
            loadShop();    // Обновляем магазин (вдруг баланс изменился)
        } else {
            tg.HapticFeedback.notificationOccurred('error');
        }
    } catch(e) {
        tg.showAlert("Ошибка сети.");
    }
}

// --- НАВИГАЦИЯ ---
const navItems = document.querySelectorAll('.nav-item');
const screens = document.querySelectorAll('.screen');

navItems.forEach(item => {
    item.addEventListener('click', () => {
        if (tg) tg.HapticFeedback.impactOccurred('light');
        navItems.forEach(nav => nav.classList.remove('active'));
        screens.forEach(screen => screen.classList.remove('active'));

        item.classList.add('active');
        document.getElementById(item.getAttribute('data-target')).classList.add('active');

        // Ленивая загрузка
        const target = item.getAttribute('data-target');
        if (target === 'screen-shop') loadShop();
        if (target === 'screen-chars') loadCharacters();
    });
});

// --- ШТОРКА ---
function openSheet(id) {
    if (tg) tg.HapticFeedback.impactOccurred('medium');
    document.getElementById(id).classList.add('active');
    document.getElementById('sheet-overlay').classList.add('active');
}
function closeSheet() {
    document.getElementById('reg-sheet').classList.remove('active');
    document.getElementById('sheet-overlay').classList.remove('active');
}

document.getElementById('btn-open-sheet').addEventListener('click', () => openSheet('reg-sheet'));

document.getElementById('btn-join-group').addEventListener('click', () => {
    if (tg) tg.openTelegramLink("https://t.me/+7cLFwSbNJJ1hZTA6"); // Замени на ссылку группы!
});

document.getElementById('btn-rules').addEventListener('click', () => {
    if (tg) tg.showAlert("📜 ПРАВИЛА ОБИТЕЛИ ВЕТРА:\n\n1. Уважайте друг друга.\n2. Не спамьте.\n3. Слушайтесь администрации.\n\n(Здесь ты можешь вставить полный текст)");
});

// --- ОТПРАВКА АНКЕТЫ ---
async function submitApplication() {
    if (!tg) return alert("Доступно только в Telegram");
    const age = document.getElementById('form-age').value;
    if (!age || isNaN(age)) return tg.showAlert("Введите корректный возраст.");

    const payload = {
        initData: tg.initData,
        age: age,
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
        tg.showAlert(result.message || "Анкета отправлена!");
        closeSheet();
    } catch(e) {
        tg.showAlert("Ошибка сети.");
    }
}

// Инициализация при загрузке
if (isTelegram) {
    loadProfile();
}