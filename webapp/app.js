const tg = window.Telegram?.WebApp;
let userData = null;
let allRegionsData = [];
let allCharsData = null;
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

// По умолчанию ставим winter
const savedTheme = localStorage.getItem('app-theme') || 'winter';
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

        // === ПРОВЕРКА ОТМЕТКИ НА НЕДЕЛЕ ===
        const checkinBlock = document.getElementById('checkin-block');
        if (checkinBlock && data.last_checkin > 0) {
            const now = new Date();
            const day = now.getDay() || 7;
            if (day !== 1) now.setHours(-24 * (day - 1));
            now.setHours(0,0,0,0);
            const startTs = Math.floor(now.getTime() / 1000);

            if (data.last_checkin >= startTs) {
                checkinBlock.style.display = 'none';
            } else {
                checkinBlock.style.display = 'block';
            }
        }

        if (data.status === "no_char") {
            if (data.app_status === 'accepted') {
                if(acceptedBlock) {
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
    if (today.getDay() === 5) {
        const block = document.getElementById('checkin-block');
        if (block && block.style.display === 'none') return;
        if (block) block.style.display = 'block';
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

        showAlert(data.message, data.status === "ok" ? "✅" : "ℹ️", "Отметка");

        const block = document.getElementById('checkin-block');
        if (block) block.style.display = 'none';

    } catch(e) { showAlert("Ошибка сети", "❌", "Ошибка"); }
}

// === РУЛЕТКА ===
async function spinRoulette() {
    if (!tg) return;
    const btn = document.getElementById('btn-spin');
    const wheel = document.getElementById('roulette-wheel');
    const resultText = document.getElementById('roulette-result');

    btn.disabled = true;
    btn.innerText = "Крутим...";
    resultText.innerText = "🎲 Крутим...";
    resultText.style.color = "#94a3b8";

    try {
        const res = await fetch('/api/roulette/spin', {
            method: 'POST', headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({initData: tg.initData, item: 'spin'})
        });
        const data = await res.json();

        if (data.status !== 'ok') {
            resultText.innerText = data.message || "Ошибка";
            resultText.style.color = "#ef4444";
            showAlert(data.message, "❌", "Ошибка");
            btn.disabled = false;
            btn.innerText = "Крутить (2000 💰)";
            return;
        }

        const prizeIndex = data.prize_index;
        const sectorCenter = (prizeIndex * 45) + 22.5;

        const spins = 5;
        const randomOffset = (Math.random() - 0.5) * 30;
        const targetAngle = (360 * spins) + (360 - sectorCenter + randomOffset);

        wheel.style.transition = "transform 4.5s cubic-bezier(0.15, 0.9, 0.2, 1)";
        wheel.style.transform = `rotate(${targetAngle}deg)`;

        if (tg && tg.HapticFeedback) {
            try { tg.HapticFeedback.impactOccurred('medium'); } catch(e) {}
        }

        await new Promise(resolve => setTimeout(resolve, 4700));

        resultText.innerText = data.result.text;
        resultText.style.color = "#fbbf24";
        if (tg && tg.HapticFeedback) {
            try { tg.HapticFeedback.notificationOccurred('success'); } catch(e) {}
        }

        userData.balance = data.new_balance;
        const balEl = document.getElementById('profile-balance');
        if (balEl) balEl.innerText = data.new_balance.toLocaleString();

        wheel.style.transition = "none";
        wheel.style.transform = `rotate(0deg)`;
        void wheel.offsetWidth;
        wheel.style.transition = "transform 4.5s cubic-bezier(0.15, 0.9, 0.2, 1)";

        loadRouletteHistory();

    } catch (e) {
        console.error("Ошибка рулетки:", e);
        resultText.innerText = "Ошибка сети";
        resultText.style.color = "#ef4444";
        showAlert("Ошибка сети", "❌", "Ошибка");
    } finally {
        btn.disabled = false;
        btn.innerText = "Крутить (2000 💰)";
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
            if (h.type === "coins" && h.text.includes("5000")) cls += " hist-jackpot";

            return `
                <div class="${cls}">
                    <div>
                        <span class="hist-name">${h.name}</span>
                        <span class="hist-time">${h.time}</span>
                    </div>
                    <span class="hist-prize">${h.text}</span>
                </div>`;
        }).join('');
    } catch (e) {
        console.error("Ошибка истории:", e);
        container.innerHTML = `<p style="font-size: 13px; color: var(--text-muted);">Не удалось загрузить.</p>`;
    }
}

// === ФИЛЬТРЫ ПЕРСОНАЖЕЙ ===
function filterChars(type, event) {
    currentFilter = type;
    document.querySelectorAll('.filters .filter-btn').forEach(b => b.classList.remove('active-filter'));
    if(event && event.target) event.target.classList.add('active-filter');

    if (allCharsData) {
        renderCharacters(allCharsData.regions, allCharsData.admins || [], allCharsData.users || [], 'chars-container', false);
    } else {
        loadCharacters();
    }
}

// === МАГАЗИН ===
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
    } catch (e) { console.error("Ошибка магазина", e); }
}

function confirmBuy(itemId, itemName, price) {
    if (!userData) return;
    if (userData.balance < price) return showAlert("Недостаточно монет!", "❌", "Ошибка");
    showConfirm(`Вы уверены, что хотите купить "${itemName}" за ${price.toLocaleString()} монет?`, () => { processBuy(itemId); });
}

async function processBuy(itemId) {
    try {
        const res = await fetch('/api/buy', {
            method: 'POST', headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({initData: tg.initData, item: itemId})
        });
        const result = await res.json();
        if (result.status === "ok") {
            showAlert(result.message, "✅", "Успешно"); loadProfile(); loadShop();
        } else if (result.status === "upload_ready") {
            loadProfile(); loadShop(); openUploadSheet(result.type);
        } else { showAlert(result.message, "❌", "Ошибка"); }
    } catch(e) { showAlert("Ошибка сети.", "❌", "Ошибка"); }
}

async function buyPrem(plan) {
    if (!tg) return;
    try {
        const res = await fetch('/api/buy_premium', {
            method: 'POST', headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({initData: tg.initData, plan: plan})
        });
        const data = await res.json();
        showAlert(data.message, data.status === "ok" ? "✅" : "❌", "Обитель Premium");
        if (data.status === "ok") { loadProfile(); loadShop(); }
    } catch (e) { showAlert("Ошибка сети", "❌", "Ошибка"); }
}

async function buyCustom(type, value) {
    if (!tg) return;
    try {
        const res = await fetch('/api/customize', {
            method: 'POST', headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({initData: tg.initData, item_type: type, item_value: value})
        });
        const data = await res.json();
        if (data.status === "ok") {
            showAlert(data.message, "✅", "Успешно");
            loadProfile();
            if (allCharsData) loadCharacters();
            closeModal('modal-customize');
        } else {
            showAlert(data.message, "❌", "Ошибка");
        }
    } catch (e) { showAlert("Ошибка сети", "❌", "Ошибка"); }
}

// === ПЕРСОНАЖИ ===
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
        console.error("Ошибка загрузки персонажей", e);
        if (retry < 2) {
            setTimeout(() => loadCharacters(retry + 1), 1000);
        } else if (container) {
            container.innerHTML = "<p class='loading-text'>❌ Не удалось загрузить. Потяните вниз для повтора.</p>";
        }
    }
}

function renderCharacters(regions, admins, users, containerId, isForReg) {
    const container = document.getElementById(containerId);
    if (!container) return;
    let html = "";

    if (!isForReg && admins && admins.length > 0 && currentFilter === 'all') {
        const rankOrder = { owner: 1, coowner: 2, headadmin: 3, admin: 4, moderator: 5, jrmod: 6, trainee: 7 };
        admins.sort((a, b) => (rankOrder[a.rank] || 99) - (rankOrder[b.rank] || 99));

        html += `<div class="chars-region-title" style="color:#fbbf24; border-color: #fbbf24;">★ Администрация (${admins.length})</div>`;
        html += `<div class="admin-list">`;

        admins.forEach(a => {
            const statusHtml = a.is_online ? `<span style="color: #22c55e;">🟢 В сети</span>` : `<span style="color: #ef4444;">🔴 Не в сети</span>`;
            const titleHtml = a.rank_title ? `<div style="color: #fbbf24; font-weight: 700; margin-bottom: 4px; font-size: 12px;">${a.rank_title}</div>` : "";
            const customTitleHtml = a.title ? `<div style="color: var(--accent); font-weight: 700; margin-bottom: 4px; font-size: 12px;">${a.title}</div>` : "";
            const statusText = a.custom_status ? `<div style="color: #cbd5e1; font-style: italic; font-size: 12px; margin-bottom: 4px;">"${a.custom_status}"</div>` : "";
            const sinceHtml = a.admin_since && a.admin_since !== "Неизвестно" ? `<div><b>В должности с:</b> ${a.admin_since}</div>` : "";
            const premStar = a.is_premium ? `<span class="tg-premium-star"></span>` : "";

            let frameClass = "";
            if (a.profile_frame === "gold") frameClass = "frame-gold";
            if (a.profile_frame === "fire") frameClass = "frame-fire";
            if (a.profile_frame === "ice") frameClass = "frame-ice";
            if (a.profile_frame === "void") frameClass = "frame-void";

            let colorClass = "";
            if (a.profile_color === "red") colorClass = "color-red";
            if (a.profile_color === "gold") colorClass = "color-gold";
            if (a.profile_color === "blue") colorClass = "color-blue";

            let emojiHtml = a.card_emoji ? `<div class="card-emoji-badge">${a.card_emoji}</div>` : "";

            html += `
                <div class="admin-row-card ${a.rank_css} ${frameClass}" style="position: relative; cursor: pointer;" onclick="openFullProfile(${a.user_id})">
                    ${emojiHtml}
                    <img src="${a.image}" class="admin-row-img" loading="lazy" onerror="this.src='data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'%238294a5\'><path d=\'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z\'/></svg>'">
                    <div class="admin-row-info">
                        <div class="admin-row-name ${colorClass}">${a.rank_icon} ${a.name} ${premStar}</div>
                        ${titleHtml}
                        ${customTitleHtml}
                        ${statusText}
                        <div class="admin-row-details">
                            <div><b>Должность:</b> ${a.rank_name}</div>
                            <div><b>Регион:</b> ${a.region}</div>
                            ${sinceHtml}
                            <div>${statusHtml}</div>
                        </div>
                    </div>
                </div>`;
        });
        html += `</div>`;
    }

    if (!isForReg && users && users.length > 0 && currentFilter === 'all') {
        html += `<div class="chars-region-title" style="color:#94a3b8; border-color: #94a3b8;">★ Игроки (${users.length})</div>`;
        html += `<div class="admin-list">`;

        users.forEach(u => {
            const statusHtml = u.is_online ? `<span style="color: #22c55e;">🟢 В сети</span>` : `<span style="color: #ef4444;">🔴 Не в сети</span>`;
            const customTitleHtml = u.title ? `<div style="color: var(--accent); font-weight: 700; margin-bottom: 4px; font-size: 12px;">${u.title}</div>` : "";
            const statusText = u.custom_status ? `<div style="color: #cbd5e1; font-style: italic; font-size: 12px; margin-bottom: 4px;">"${u.custom_status}"</div>` : "";
            const partnerHtml = u.partner ? `<div><b>${u.is_married ? '💍' : '❤️'}:</b> ${u.partner}</div>` : "";
            const premStar = u.is_premium ? `<span class="tg-premium-star"></span>` : "";

            let frameClass = "";
            if (u.profile_frame === "gold") frameClass = "frame-gold";
            if (u.profile_frame === "fire") frameClass = "frame-fire";
            if (u.profile_frame === "ice") frameClass = "frame-ice";
            if (u.profile_frame === "void") frameClass = "frame-void";

            let colorClass = "";
            if (u.profile_color === "red") colorClass = "color-red";
            if (u.profile_color === "gold") colorClass = "color-gold";
            if (u.profile_color === "blue") colorClass = "color-blue";

            let emojiHtml = u.card_emoji ? `<div class="card-emoji-badge">${u.card_emoji}</div>` : "";

            html += `
                <div class="admin-row-card ${frameClass}" style="position: relative; cursor: pointer;" onclick="openFullProfile(${u.user_id})">
                    ${emojiHtml}
                    <img src="${u.image}" class="admin-row-img" loading="lazy" onerror="this.src='data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'%238294a5\'><path d=\'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z\'/></svg>'">
                    <div class="admin-row-info">
                        <div class="admin-row-name ${colorClass}">👤 ${u.name} ${premStar}</div>
                        ${customTitleHtml}
                        ${statusText}
                        <div class="admin-row-details">
                            <div><b>Регион:</b> ${u.region}</div>
                            <div><b>Репутация:</b> ${u.reputation} очков</div>
                            ${partnerHtml}
                            <div>${statusHtml}</div>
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
            if (isForReg) {
                chars = chars.filter(c => !c.taken);
            } else if (currentFilter === 'free') {
                chars = chars.filter(c => !c.taken);
            } else if (currentFilter === 'taken') {
                chars = chars.filter(c => c.taken);
            }

            if (chars.length > 0) {
                hasChars = true;
                charsHtml += `<div class="chars-region-title">${reg.region}</div><div class="chars-grid">`;
                charsHtml += chars.map(c => `
                    <div class="char-card ${c.taken ? 'taken' : ''}" ${!c.taken && isForReg ? `onclick="selectChar('${c.name}')"` : ''}>
                        <img src="${c.image}" class="char-img" loading="lazy" onerror="this.src='data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'%238294a5\'><path d=\'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z\'/></svg>'">
                        <div class="char-name">${c.name}</div>
                    </div>
                `).join('');
                charsHtml += `</div>`;
            }
        });

        if (hasChars) html += charsHtml;
    }

    if (html === "") {
        if (currentFilter === 'free') html = "<p class='loading-text'>Свободных персонажей нет 😔</p>";
        else if (currentFilter === 'taken') html = "<p class='loading-text'>Занятых персонажей нет.</p>";
        else html = "<p class='loading-text'>Никого не найдено.</p>";
    }

    container.innerHTML = html;
}

// === ПОЛНЫЙ ПРОФИЛЬ ===
function openFullProfile(userId) {
    if (!allCharsData) return;
    const allUsers = [...(allCharsData.admins || []), ...(allCharsData.users || [])];
    const u = allUsers.find(x => x.user_id === userId);
    if (!u) return;

    document.getElementById('fp-banner').style.backgroundImage = `url('${u.image}')`;
    document.getElementById('fp-avatar').src = u.image;
    document.getElementById('fp-name').innerText = u.name;

    let statusText = u.rank_name !== "Игрок" ? u.rank_name : (u.custom_status || "Игрок");
    if (u.is_premium) statusText += " 👑";
    document.getElementById('fp-status').innerText = statusText;

    document.getElementById('fp-balance').innerText = (u.balance || 0).toLocaleString();
    document.getElementById('fp-rep').innerText = u.reputation + " очков";
    document.getElementById('fp-msgs').innerText = u.messages_count || u.msgs_week || 0;
    document.getElementById('fp-partner').innerText = u.partner || "Нет";

    const av = document.getElementById('fp-avatar');
    av.className = "profile-avatar-img";
    if (u.profile_frame) av.classList.add(`frame-${u.profile_frame}`);

    document.getElementById('modal-full-profile').classList.add('active');
}

function selectChar(charName) {
    if (tg && tg.HapticFeedback) { try { tg.HapticFeedback.notificationOccurred('success'); } catch(e) {} }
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
        if (!query) {
            if (allCharsData) renderCharacters(allCharsData.regions, allCharsData.admins || [], allCharsData.users || [], containerId, isForReg);
            return;
        }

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
    document.getElementById('upload-title').innerText = type === 'web_avatar' ? 'Загрузка аватарки' : 'Загрузка баннера';
    document.getElementById('upload-preview').style.display = 'none';
    document.getElementById('upload-preview').src = '';
    document.getElementById('upload-placeholder').style.display = 'block';
    document.getElementById('file-input').value = '';
    const btn = document.getElementById('btn-save-image');
    btn.style.display = 'none'; btn.innerText = 'Сохранить'; btn.disabled = false;
    openSheet('upload-image-sheet');
}

document.getElementById('file-input')?.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
        const url = URL.createObjectURL(file);
        const preview = document.getElementById('upload-preview');
        preview.src = url; preview.style.display = 'block';
        document.getElementById('upload-placeholder').style.display = 'none';
        document.getElementById('btn-save-image').style.display = 'flex';
    }
});

async function saveImage() {
    const fileInput = document.getElementById('file-input');
    if (!fileInput || !fileInput.files.length) return;
    const btn = document.getElementById('btn-save-image');
    const originalText = btn.innerText;
    btn.innerText = "Загрузка..."; btn.disabled = true; btn.style.opacity = '0.7';

    const formData = new FormData();
    formData.append('init_data', tg.initData);
    formData.append('image_type', currentUploadType);
    formData.append('file', fileInput.files[0]);

    try {
        const res = await fetch('/api/upload_image', { method: 'POST', body: formData });
        const result = await res.json();
        if (result.status === "ok") { showAlert("✅ Изображение успешно обновлено!", "✅", "Успешно"); closeSheets(); loadProfile(); }
        else { showAlert(result.message, "❌", "Ошибка"); }
    } catch(e) { showAlert("Ошибка сети.", "❌", "Ошибка"); }
    finally { btn.innerText = originalText; btn.disabled = false; btn.style.opacity = '1'; }
}

// === НАВИГАЦИЯ ===
document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', () => {
        if (tg && tg.HapticFeedback) { try { tg.HapticFeedback.impactOccurred('light'); } catch(e) {} }
        document.querySelectorAll('.nav-item').forEach(nav => nav.classList.remove('active'));
        document.querySelectorAll('.screen').forEach(screen => screen.classList.remove('active'));
        item.classList.add('active');
        const targetId = item.getAttribute('data-target');
        const targetEl = document.getElementById(targetId);
        if(targetEl) targetEl.classList.add('active');

        if (targetId === 'screen-shop') loadShop();
        if (targetId === 'screen-roulette') loadRouletteHistory();
        if (targetId === 'screen-chars') loadCharacters();
    });
});

// === ШТОРКИ ===
function openSheet(id) {
    if (tg && tg.HapticFeedback) { try { tg.HapticFeedback.impactOccurred('medium'); } catch(e) {} }
    document.getElementById(id).classList.add('active');
    document.getElementById('sheet-overlay').classList.add('active');
}
function closeSheets() {
    document.querySelectorAll('.bottom-sheet').forEach(s => s.classList.remove('active'));
    document.querySelectorAll('.custom-modal-overlay').forEach(m => m.classList.remove('active'));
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

// === СНЕГОПАД ===
const canvas = document.getElementById('snow-canvas');
const ctx = canvas.getContext('2d');
canvas.width = window.innerWidth;
canvas.height = window.innerHeight;
let flakes = [];
for (let i = 0; i < 50; i++) {
    flakes.push({ x: Math.random() * canvas.width, y: Math.random() * canvas.height, r: Math.random() * 2 + 1, d: Math.random() * 1 + 0.5 });
}
function drawSnow() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
    ctx.beginPath();
    for (let i = 0; i < flakes.length; i++) {
        let f = flakes[i];
        ctx.moveTo(f.x, f.y);
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2, true);
        f.y += f.d;
        f.x += Math.sin(f.y / 30) * 0.5;
        if (f.y > canvas.height) { f.y = 0; f.x = Math.random() * canvas.width; }
    }
    ctx.fill();
    requestAnimationFrame(drawSnow);
}
drawSnow();

window.addEventListener('resize', () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
});

if (isTelegram) {
    loadProfile();
    checkFriday();
    loadRouletteHistory();
}