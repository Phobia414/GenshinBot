import aiosqlite
import asyncio
import json
from config import DB_PATH, OWNER_ID
from datetime import datetime, timezone


async def init_db():
    async with aiosqlite.connect(DB_PATH) as db:
        for table in ["users", "guilds", "artifacts", "protected_users", "gacha_inventory", "world_boss", "guild_boss",
                      "guild_member_stats"]:
            try:
                async with db.execute(f"PRAGMA table_info({table})") as cur:
                    cols = [row[1] for row in await cur.fetchall()]
                if cols and "chat_id" not in cols:
                    await db.execute(f"ALTER TABLE {table} RENAME TO {table}_old")
                    await db.execute("ALTER TABLE admin_applications ADD COLUMN q_pos TEXT")
                    await db.execute("ALTER TABLE admin_applications ADD COLUMN q_views TEXT")
            except Exception:
                pass

        # ТАБЛИЦЫ
        await db.execute("""
            CREATE TABLE IF NOT EXISTS users (
                user_id INTEGER, chat_id INTEGER DEFAULT 0, username TEXT DEFAULT '',
                join_chat_id INTEGER DEFAULT 0, guild_bonus_claimed INTEGER DEFAULT 0, call_opt_out INTEGER DEFAULT 0,
                gender TEXT, character_name TEXT, balance INTEGER DEFAULT 0, last_board INTEGER DEFAULT 0,
                messages_count INTEGER DEFAULT 0, stickers_count INTEGER DEFAULT 0, replies_count INTEGER DEFAULT 0,
                board_msgs INTEGER DEFAULT 0, board_sts INTEGER DEFAULT 0, board_reps INTEGER DEFAULT 0,
                board_tasks TEXT DEFAULT '', board_claimed TEXT DEFAULT '', board_notified TEXT DEFAULT '',
                board_accepted TEXT DEFAULT '', board_active TEXT DEFAULT '', last_msg_time INTEGER DEFAULT 0,
                char_change_paid INTEGER DEFAULT 0, rest_active INTEGER DEFAULT 0, clean_exempt INTEGER DEFAULT 0,
                partner_id INTEGER DEFAULT 0, partner_name TEXT DEFAULT '', rel_xp INTEGER DEFAULT 0,
                is_married INTEGER DEFAULT 0, rel_started INTEGER DEFAULT 0, married_at INTEGER DEFAULT 0,
                child_id TEXT DEFAULT '', child_name TEXT DEFAULT '', guild_id INTEGER DEFAULT 0,
                guild_rank TEXT DEFAULT 'Участник', guild_contribution INTEGER DEFAULT 0, last_quiz INTEGER DEFAULT 0,
                equip_flower INTEGER DEFAULT 0, equip_plume INTEGER DEFAULT 0, equip_sands INTEGER DEFAULT 0, equip_goblet INTEGER DEFAULT 0,
                warns INTEGER DEFAULT 0, muted_until INTEGER DEFAULT 0, reputation INTEGER DEFAULT 0,
                resin INTEGER DEFAULT 160, last_resin_update INTEGER DEFAULT 0,
                ing_apple INTEGER DEFAULT 0, ing_mushroom INTEGER DEFAULT 0, ing_fish INTEGER DEFAULT 0,
                ing_meat INTEGER DEFAULT 0, ing_wheat INTEGER DEFAULT 0, ing_honey INTEGER DEFAULT 0,
                food_buff_name TEXT DEFAULT '', food_buff_value INTEGER DEFAULT 0, food_buff_until INTEGER DEFAULT 0,
                primogems INTEGER DEFAULT 0, gacha_pity_4 INTEGER DEFAULT 0, gacha_pity_5 INTEGER DEFAULT 0,
                gacha_guaranteed_5 INTEGER DEFAULT 0, gacha_lost_50_50 INTEGER DEFAULT 0, last_daily INTEGER DEFAULT 0,
                guild_char_exp INTEGER DEFAULT 0, guild_rest_exp INTEGER DEFAULT 0, guild_clean_exp INTEGER DEFAULT 0,
                first_seen INTEGER DEFAULT 0, rel_image TEXT DEFAULT '', search_rp_partner TEXT DEFAULT '',
                msgs_week INTEGER DEFAULT 0, msgs_month INTEGER DEFAULT 0, gacha_banner TEXT DEFAULT 'event_char',
                msgs_day INTEGER DEFAULT 0, admin_rank TEXT DEFAULT 'Игрок', sub_passed INTEGER DEFAULT 0,
                admin_since INTEGER DEFAULT 0,
                PRIMARY KEY (user_id, chat_id)
            )
        """)
        await db.execute("""
            CREATE TABLE IF NOT EXISTS guilds (
                guild_id INTEGER PRIMARY KEY AUTOINCREMENT, chat_id INTEGER, name TEXT,
                owner_id INTEGER, owner_name TEXT, created_at INTEGER, treasury INTEGER DEFAULT 0,
                week_points INTEGER DEFAULT 0, description TEXT DEFAULT '', image_url TEXT DEFAULT '',
                level INTEGER DEFAULT 1, max_members INTEGER DEFAULT 5, is_unbroken INTEGER DEFAULT 0,
                ally_id INTEGER DEFAULT 0, bonus_slots INTEGER DEFAULT 0, UNIQUE(chat_id, name)
            )
        """)
        await db.execute("""
            CREATE TABLE IF NOT EXISTS artifacts (
                artifact_id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, chat_id INTEGER,
                slot TEXT, rarity INTEGER, bonus_type TEXT, bonus_value INTEGER, name TEXT
            )
        """)
        await db.execute("""
            CREATE TABLE IF NOT EXISTS world_boss (
                chat_id INTEGER PRIMARY KEY, boss_name TEXT DEFAULT '', current_hp INTEGER DEFAULT 0,
                max_hp INTEGER DEFAULT 0, week_start INTEGER DEFAULT 0
            )
        """)
        await db.execute("""
            CREATE TABLE IF NOT EXISTS guild_boss (
                chat_id INTEGER PRIMARY KEY, boss_name TEXT DEFAULT '', current_hp INTEGER DEFAULT 0,
                max_hp INTEGER DEFAULT 0, week_start INTEGER DEFAULT 0
            )
        """)
        await db.execute("""
            CREATE TABLE IF NOT EXISTS protected_users (
                user_id INTEGER, chat_id INTEGER, owner_id INTEGER NOT NULL, PRIMARY KEY (user_id, chat_id)
            )
        """)
        await db.execute("""
            CREATE TABLE IF NOT EXISTS gacha_inventory (
                id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, chat_id INTEGER,
                item_name TEXT, item_type TEXT, rarity INTEGER, image_url TEXT
            )
        """)
        await db.execute("""
            CREATE TABLE IF NOT EXISTS applications (
                user_id INTEGER, chat_id INTEGER, character_name TEXT,
                age TEXT, experience TEXT, about TEXT, timezone TEXT, triggers TEXT, metagaming TEXT, activity TEXT,
                source TEXT,
                status TEXT DEFAULT 'pending', PRIMARY KEY (user_id, chat_id)
            )
        """)
        await db.execute("""
            CREATE TABLE IF NOT EXISTS chat_cleanup_settings (
                chat_id INTEGER PRIMARY KEY, enabled INTEGER DEFAULT 0,
                min_messages INTEGER DEFAULT 100, frequency_days INTEGER DEFAULT 7, last_cleanup INTEGER DEFAULT 0
            )
        """)
        await db.execute("""
            CREATE TABLE IF NOT EXISTS complaints (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                chat_id INTEGER,
                reporter_id INTEGER,
                target_id INTEGER,
                target_name TEXT,
                reason TEXT,
                is_anonymous INTEGER,
                created_at INTEGER
            )
        """)
        await db.execute("""
            CREATE TABLE IF NOT EXISTS roulette_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER,
                chat_id INTEGER,
                prize_text TEXT,
                prize_type TEXT,
                prize_value INTEGER DEFAULT 0,
                created_at INTEGER
            )
        """)
        await db.execute("""
            CREATE TABLE IF NOT EXISTS apply_messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER,
                chat_id INTEGER,
                admin_id INTEGER,
                message_text TEXT,
                is_from_admin INTEGER,
                created_at INTEGER
            )
        """)
        await db.execute(
            "CREATE TABLE IF NOT EXISTS chat_settings (chat_id INTEGER PRIMARY KEY, list_message_id INTEGER DEFAULT 0)")
        await db.execute(
            "CREATE TABLE IF NOT EXISTS group_channels (group_id INTEGER PRIMARY KEY, channel_id INTEGER, message_id INTEGER, font_style TEXT DEFAULT 'none', custom_alphabet TEXT DEFAULT '{}')")
        await db.execute(
            "CREATE TABLE IF NOT EXISTS custom_names (group_id INTEGER, default_name TEXT, custom_name TEXT, PRIMARY KEY (group_id, default_name))")
        await db.execute(
            "CREATE TABLE IF NOT EXISTS guild_alliances (id INTEGER PRIMARY KEY AUTOINCREMENT, guild1_id INTEGER, guild2_id INTEGER, created_at INTEGER)")
        await db.execute(
            "CREATE TABLE IF NOT EXISTS guild_member_stats (guild_id INTEGER, user_id INTEGER, msgs INTEGER DEFAULT 0, stickers INTEGER DEFAULT 0, replies INTEGER DEFAULT 0, photos INTEGER DEFAULT 0, bosses INTEGER DEFAULT 0, PRIMARY KEY (guild_id, user_id))")
        await db.execute("CREATE TABLE IF NOT EXISTS bot_settings (key TEXT PRIMARY KEY, value TEXT)")
        await db.execute("CREATE TABLE IF NOT EXISTS char_photos (name TEXT PRIMARY KEY, image_url TEXT)")
        await db.execute("CREATE TABLE IF NOT EXISTS custom_chars (name TEXT PRIMARY KEY, region TEXT, image_url TEXT)")
        await db.execute("CREATE TABLE IF NOT EXISTS gacha_gifs (rarity TEXT PRIMARY KEY, file_id TEXT)")
        await db.execute("CREATE TABLE IF NOT EXISTS gacha_custom_images (item_name TEXT PRIMARY KEY, image_url TEXT)")
        await db.execute("CREATE TABLE IF NOT EXISTS known_groups (chat_id INTEGER PRIMARY KEY)")
        await db.execute("CREATE TABLE IF NOT EXISTS blocked_users (user_id INTEGER PRIMARY KEY)")
        await db.execute("CREATE TABLE IF NOT EXISTS trusted_admins (user_id INTEGER PRIMARY KEY)")
        # ===== СОЮЗЫ =====
        await db.execute("""
            CREATE TABLE IF NOT EXISTS unions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT,
                image TEXT,
                description TEXT,
                owner_name TEXT,
                link TEXT,
                sort_order INTEGER DEFAULT 0
            )
        """)

        # ===== НОВОСТИ ПРОЕКТА =====
        await db.execute("""
            CREATE TABLE IF NOT EXISTS project_news (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT,
                content TEXT,
                image TEXT,
                created_at INTEGER
            )
        """)

        # Тестовый союз, если таблица пустая (чтобы вкладка не была пустой)
        try:
            async with db.execute("SELECT COUNT(*) FROM unions") as cur:
                row = await cur.fetchone()
                cnt = row[0] if row else 0
            if cnt == 0:
                await db.execute(
                    "INSERT INTO unions (name, description, image, owner_name, link, sort_order) "
                    "VALUES (?, ?, ?, ?, ?, ?)",
                    (
                        "Союз Тейвата",
                        "Крупнейший союз мира. Объединяем все регионы.",
                        "https://i.pinimg.com/originals/eb/9f/96/eb9f96d6b9ade9759766f4e66f6e5f3a.jpg",
                        "Итэр",
                        "https://t.me/ObitelVetra_RP",
                        1
                    )
                )
        except Exception as e:
            print("⚠️ Не удалось вставить тестовый союз:", e)

        await db.execute("""
            CREATE TABLE IF NOT EXISTS admin_applications (
                user_id INTEGER PRIMARY KEY,
                username TEXT,
                q1 TEXT, q2 TEXT, q_pos TEXT, q3 TEXT, q4 TEXT, q5 TEXT, q6 TEXT,
                q7 TEXT, q8 TEXT, q9 TEXT, q10 TEXT, q11 TEXT, q12 TEXT, q_views TEXT,
                status TEXT DEFAULT 'pending',
                reviewer_id INTEGER DEFAULT 0,
                flaws_text TEXT DEFAULT '',
                created_at INTEGER DEFAULT 0,
                target_chat_id INTEGER DEFAULT 0
            )
        """)
        await db.execute("""
            CREATE TABLE IF NOT EXISTS user_warns (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER,
                chat_id INTEGER,
                admin_id INTEGER,
                reason TEXT,
                expires_at INTEGER DEFAULT 0,
                created_at INTEGER
            )
        """)
        await db.execute("""
            CREATE TABLE IF NOT EXISTS custom_interactions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                chat_id INTEGER,
                creator_id INTEGER,
                creator_name TEXT,
                name TEXT,
                emoji TEXT,
                action_text TEXT DEFAULT '',
                is_private INTEGER DEFAULT 0
            )
        """)
        await db.execute("""
            CREATE TABLE IF NOT EXISTS project_news (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT, content TEXT, image TEXT, created_at INTEGER
            )
        """)
        # Миграция для новых колонок в анкетах админов
        try:
            await db.execute("ALTER TABLE admin_applications ADD COLUMN q_pos TEXT")
        except Exception:
            pass
        try:
            await db.execute("ALTER TABLE admin_applications ADD COLUMN q_views TEXT")
        except Exception:
            pass

        await db.commit()

        # Миграция колонок
        missing_columns = [
            "rel_image TEXT DEFAULT ''", "search_rp_partner TEXT DEFAULT ''",
            "msgs_week INTEGER DEFAULT 0", "msgs_month INTEGER DEFAULT 0", "msgs_day INTEGER DEFAULT 0",
            "gacha_banner TEXT DEFAULT 'event_char'", "gacha_pity_4 INTEGER DEFAULT 0",
            "gacha_pity_5 INTEGER DEFAULT 0",
            "gacha_guaranteed_5 INTEGER DEFAULT 0", "gacha_lost_50_50 INTEGER DEFAULT 0",
            "sub_passed INTEGER DEFAULT 0", "admin_rank TEXT DEFAULT 'Игрок'",
            "admin_since INTEGER DEFAULT 0",
            "web_avatar TEXT DEFAULT ''",
            "web_banner TEXT DEFAULT ''",
            "farm_seeds INTEGER DEFAULT 0",
            "farm_plots TEXT DEFAULT '[]'",
            "farm_last_click INTEGER DEFAULT 0",
            "title TEXT DEFAULT ''",
            "discount_expires INTEGER DEFAULT 0",
            "discount_percent INTEGER DEFAULT 0",
            "clean_prot_expires INTEGER DEFAULT 0",
            "last_checkin INTEGER DEFAULT 0",
            "premium_until INTEGER DEFAULT 0",
            "card_emoji TEXT DEFAULT ''",
            "profile_frame TEXT DEFAULT ''",
            "profile_color TEXT DEFAULT ''",
            "custom_status TEXT DEFAULT ''",
            "card_bg TEXT DEFAULT ''",
            "status_style TEXT DEFAULT 'normal'",
            "free_spins INTEGER DEFAULT 0",
            "roulette_discount_until INTEGER DEFAULT 0",
            "roulette_discount_percent INTEGER DEFAULT 0",
            "last_chest INTEGER DEFAULT 0",
            "about_me TEXT DEFAULT ''",
            "quote TEXT DEFAULT ''",
            "title TEXT DEFAULT ''",
            "about_me TEXT DEFAULT ''",
            "quest_type TEXT DEFAULT ''",
            "quest_target INTEGER DEFAULT 0",
            "quest_progress INTEGER DEFAULT 0",
            "quest_reward INTEGER DEFAULT 0",
            "quest_expires INTEGER DEFAULT 0",
            "quest_cooldown INTEGER DEFAULT 0",
            "quest_monster_hp INTEGER DEFAULT 0",
            "quest_monster_max_hp INTEGER DEFAULT 0",
            "quest_monster_name TEXT DEFAULT ''",
            "quest_monster_element TEXT DEFAULT ''",
        ]
        for col in missing_columns:
            try:
                await db.execute(f"ALTER TABLE users ADD COLUMN {col}")
            except Exception:
                pass

        try:
            await db.execute("ALTER TABLE guilds ADD COLUMN bonus_slots INTEGER DEFAULT 0")
        except Exception:
            pass

        app_cols = ["character_name TEXT", "age TEXT", "experience TEXT", "about TEXT", "timezone TEXT",
                    "triggers TEXT", "metagaming TEXT", "activity TEXT", "source TEXT",
                    "status TEXT DEFAULT 'pending'"]
        for col_def in app_cols:
            try:
                await db.execute(f"ALTER TABLE applications ADD COLUMN {col_def}")
            except Exception:
                pass
        try:
            await db.execute("ALTER TABLE custom_interactions ADD COLUMN action_text TEXT DEFAULT ''")
        except Exception:
            pass


async def init_settings_db(): pass


async def init_known_groups_db(): pass


async def init_gacha_db(): pass


async def init_gacha_images_db(): pass


async def fetch_one(query, params=()):
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        async with db.execute(query, params) as cur:
            row = await cur.fetchone()
            return dict(row) if row else None


async def fetch_all(query, params=()):
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        async with db.execute(query, params) as cur:
            return [dict(r) for r in await cur.fetchall()]


async def execute(query, params=()):
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("PRAGMA journal_mode=WAL;")
        await db.execute("PRAGMA busy_timeout=5000;")

        for attempt in range(3):
            try:
                cur = await db.execute(query, params)
                await db.commit()
                return cur.lastrowid
            except aiosqlite.OperationalError as e:
                if "database is locked" in str(e):
                    await asyncio.sleep(1)
                else:
                    raise e

# ================= ПОЛЬЗОВАТЕЛИ =================
async def get_user(user_id, chat_id=0):
    return await fetch_one("SELECT * FROM users WHERE user_id = ? AND chat_id = ?", (user_id, chat_id))


async def create_user(user_id, chat_id=0):
    now = int(datetime.now(timezone.utc).timestamp())
    await execute(
        "INSERT OR IGNORE INTO users (user_id, chat_id, resin, last_resin_update, first_seen) VALUES (?, ?, 160, ?, ?)",
        (user_id, chat_id, now, now))


async def update_user(user_id, chat_id=0, **kwargs):
    if not kwargs: return
    fields = ", ".join(f"{k} = ?" for k in kwargs.keys())
    values = list(kwargs.values()) + [user_id, chat_id]
    await execute(f"UPDATE users SET {fields} WHERE user_id = ? AND chat_id = ?", values)


async def increment_user_field(user_id, chat_id, field, amount=1):
    await execute(f"UPDATE users SET {field} = IFNULL({field}, 0) + ? WHERE user_id = ? AND chat_id = ?",
                  (amount, user_id, chat_id))


async def get_user_by_username(username):
    res = await fetch_one("SELECT user_id FROM users WHERE LOWER(username) = ?", (username,))
    return res['user_id'] if res else None


async def update_customization(user_id, chat_id, **kwargs):
    if not kwargs: return
    fields = ", ".join(f"{k} = ?" for k in kwargs.keys())
    # Обновляем сразу во всех записях этого пользователя (и в группе, и в ЛС)
    values = list(kwargs.values()) + [user_id]
    await execute(f"UPDATE users SET {fields} WHERE user_id = ?", values)


# ================= ПЕРСОНАЖИ =================
async def is_character_taken(character, chat_id=0):
    res = await fetch_one("SELECT user_id FROM users WHERE character_name = ? AND chat_id = ?", (character, chat_id))
    return res is not None


async def get_taken_characters(chat_id=0):
    rows = await fetch_all(
        "SELECT character_name FROM users WHERE character_name IS NOT NULL AND character_name != '' AND chat_id = ?",
        (chat_id,))
    return {r['character_name'] for r in rows}


# ================= ТОПЫ =================
async def get_top_balance(chat_id=0, limit=50):
    return await fetch_all(
        "SELECT user_id, character_name, balance FROM users "
        "WHERE chat_id = ? AND character_name IS NOT NULL AND TRIM(character_name) != '' AND LOWER(character_name) != 'none' "
        "ORDER BY balance DESC LIMIT ?", (chat_id, limit))


async def get_top_messages(chat_id=0, limit=50):
    return await fetch_all(
        "SELECT user_id, character_name, messages_count FROM users "
        "WHERE chat_id = ? AND character_name IS NOT NULL AND TRIM(character_name) != '' AND LOWER(character_name) != 'none' "
        "ORDER BY messages_count DESC LIMIT ?", (chat_id, limit))


async def get_top_reputation(chat_id=0, limit=50):
    return await fetch_all(
        "SELECT user_id, character_name, reputation FROM users "
        "WHERE chat_id = ? AND character_name IS NOT NULL AND TRIM(character_name) != '' AND LOWER(character_name) != 'none' "
        "ORDER BY reputation DESC LIMIT ?", (chat_id, limit))


# ================= КАНАЛЫ И СПИСКИ =================
async def set_group_channel(group_id, channel_id, message_id):
    await execute("INSERT OR REPLACE INTO group_channels (group_id, channel_id, message_id) VALUES (?, ?, ?)",
                  (group_id, channel_id, message_id))


async def get_group_channel(group_id):
    res = await fetch_one("SELECT channel_id, message_id FROM group_channels WHERE group_id = ?", (group_id,))
    if res: return res['channel_id'], res['message_id']
    return None, None


async def set_group_font(group_id, font_style):
    await execute(
        "INSERT INTO group_channels (group_id, font_style) VALUES (?, ?) ON CONFLICT(group_id) DO UPDATE SET font_style = excluded.font_style",
        (group_id, font_style))


async def get_group_font(group_id):
    res = await fetch_one("SELECT font_style FROM group_channels WHERE group_id = ?", (group_id,))
    return res['font_style'] if res else "none"


async def set_custom_name(group_id, default_name, custom_name):
    await execute("INSERT OR REPLACE INTO custom_names (group_id, default_name, custom_name) VALUES (?, ?, ?)",
                  (group_id, default_name, custom_name))


async def get_custom_names(group_id):
    rows = await fetch_all("SELECT default_name, custom_name FROM custom_names WHERE group_id = ?", (group_id,))
    return {r['default_name']: r['custom_name'] for r in rows}

# ================= ВАРНЫ И РЕПУТАЦИЯ =================
async def add_warn(user_id, chat_id, amount=1):
    user = await get_user(user_id, chat_id)
    if not user: return 0
    new_warns = (user["warns"] or 0) + amount
    await update_user(user_id, chat_id, warns=new_warns)
    return new_warns


async def remove_warn(user_id, chat_id, amount=1):
    user = await get_user(user_id, chat_id)
    if not user: return 0
    new_warns = max(0, (user["warns"] or 0) - amount)
    await update_user(user_id, chat_id, warns=new_warns)
    return new_warns


async def add_user_warn(user_id, chat_id, admin_id, reason, expires_at=0):
    now = int(datetime.now(timezone.utc).timestamp())
    return await execute(
        "INSERT INTO user_warns (user_id, chat_id, admin_id, reason, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        (user_id, chat_id, admin_id, reason, expires_at, now)
    )


async def remove_user_warn(warn_id):
    await execute("DELETE FROM user_warns WHERE id = ?", (warn_id,))


async def remove_last_warn(user_id: int, chat_id: int):
    res = await fetch_one("SELECT id FROM user_warns WHERE user_id = ? AND chat_id = ? ORDER BY id DESC LIMIT 1",
                          (user_id, chat_id))
    if res:
        await execute("DELETE FROM user_warns WHERE id = ?", (res['id'],))
        return True
    return False


async def get_user_warns(user_id, chat_id):
    return await fetch_all("SELECT * FROM user_warns WHERE user_id = ? AND chat_id = ?", (user_id, chat_id))


async def get_active_warns(user_id: int, chat_id: int):
    now = int(datetime.now(timezone.utc).timestamp())
    return await fetch_all(
        "SELECT * FROM user_warns WHERE user_id = ? AND chat_id = ? AND (expires_at = 0 OR expires_at > ?)",
        (user_id, chat_id, now))


async def clear_user_warns(user_id: int, chat_id: int):
    await execute("DELETE FROM user_warns WHERE user_id = ? AND chat_id = ?", (user_id, chat_id))


async def get_all_warns(chat_id: int = 0):
    if chat_id:
        return await fetch_all("SELECT * FROM user_warns WHERE chat_id = ?", (chat_id,))
    return await fetch_all("SELECT * FROM user_warns")


def get_rep_level(reputation):
    if reputation is None: reputation = 0
    return min(10, reputation // 500 + 1)


def get_rep_progress(reputation):
    if reputation is None: reputation = 0
    level = get_rep_level(reputation)
    if level >= 10: return 10, reputation - 4500, 500
    current = reputation % 500
    return level, current, 500


async def add_reputation(user_id, chat_id, amount=1):
    user = await get_user(user_id, chat_id)
    if not user: return 0
    new_rep = (user["reputation"] or 0) + amount
    await update_user(user_id, chat_id, reputation=new_rep)
    return new_rep

# ================= ЗАЩИТА И НАСТРОЙКИ =================
async def add_protected_user(user_id, chat_id, owner_id):
    await execute("INSERT OR REPLACE INTO protected_users (user_id, chat_id, owner_id) VALUES (?, ?, ?)",
                  (user_id, chat_id, owner_id))


async def remove_protected_user(user_id, chat_id):
    await execute("DELETE FROM protected_users WHERE user_id = ? AND chat_id = ?", (user_id, chat_id))


async def get_protected_owner(user_id, chat_id):
    res = await fetch_one("SELECT owner_id FROM protected_users WHERE user_id = ? AND chat_id = ?", (user_id, chat_id))
    return res['owner_id'] if res else None


async def get_setting(key, default=""):
    res = await fetch_one("SELECT value FROM bot_settings WHERE key = ?", (key,))
    return res['value'] if res else default


async def set_setting(key, value):
    await execute("INSERT OR REPLACE INTO bot_settings (key, value) VALUES (?, ?)", (key, value))


async def get_local_setting(key, chat_id=0, default=""):
    if chat_id:
        local_val = await get_setting(f"chat_{chat_id}_{key}")
        if local_val: return local_val
    return await get_setting(key, default)


async def set_local_setting(key, value, chat_id=0):
    if chat_id:
        await set_setting(f"chat_{chat_id}_{key}", value)
    else:
        await set_setting(key, value)


# ================= АВТО-ЧИСТКА =================
async def get_cleanup_settings(chat_id):
    return await fetch_one("SELECT * FROM chat_cleanup_settings WHERE chat_id = ?", (chat_id,))


async def update_cleanup_settings(chat_id, enabled, min_messages, frequency_days):
    await execute("""
        INSERT INTO chat_cleanup_settings (chat_id, enabled, min_messages, frequency_days)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(chat_id) DO UPDATE SET 
            enabled = excluded.enabled,
            min_messages = excluded.min_messages,
            frequency_days = excluded.frequency_days
    """, (chat_id, enabled, min_messages, frequency_days))


async def get_all_cleanup_settings():
    return await fetch_all("SELECT * FROM chat_cleanup_settings")


# ================= КАСТОМНЫЕ ДАННЫЕ =================
async def load_custom_data_to_state():
    import state
    rows = await fetch_all("SELECT name, image_url FROM char_photos")
    for r in rows: state._char_photos[r['name']] = r['image_url']

    rows = await fetch_all("SELECT name, region, image_url FROM custom_chars")
    for r in rows: state._custom_chars[r['name']] = {"region": r['region'], "image": r['image_url']}


async def save_char_photo(name, image_url):
    await execute("INSERT OR REPLACE INTO char_photos (name, image_url) VALUES (?, ?)", (name, image_url))


async def save_custom_char(name, region, image_url):
    await execute("INSERT OR REPLACE INTO custom_chars (name, region, image_url) VALUES (?, ?, ?)",
                  (name, region, image_url))


async def delete_custom_char(name):
    await execute("DELETE FROM custom_chars WHERE name = ?", (name,))
    import state
    state._custom_chars.pop(name, None)


async def load_gacha_images():
    import state
    rows = await fetch_all("SELECT item_name, image_url FROM gacha_custom_images")
    for r in rows:
        state._gacha_images[r['item_name']] = r['image_url']


async def save_gacha_image(item_name, image_url):
    await execute("INSERT OR REPLACE INTO gacha_custom_images (item_name, image_url) VALUES (?, ?)",
                  (item_name, image_url))
    import state
    state._gacha_images[item_name] = image_url


async def set_gacha_gif(rarity, file_id):
    await execute("INSERT OR REPLACE INTO gacha_gifs (rarity, file_id) VALUES (?, ?)", (rarity, file_id))


async def get_gacha_gif(rarity):
    res = await fetch_one("SELECT file_id FROM gacha_gifs WHERE rarity = ?", (rarity,))
    return res['file_id'] if res else None


# ================= ГАЧА =================
async def update_primogems(user_id, chat_id, amount):
    user = await get_user(user_id, chat_id)
    if user:
        new_val = max(0, user.get("primogems", 0) + amount)
        await update_user(user_id, chat_id, primogems=new_val)


async def add_gacha_item(user_id, chat_id, item_name, item_type, rarity, image_url):
    await execute(
        "INSERT INTO gacha_inventory (user_id, chat_id, item_name, item_type, rarity, image_url) VALUES (?, ?, ?, ?, ?, ?)",
        (user_id, chat_id, item_name, item_type, rarity, image_url))


async def get_gacha_inventory(user_id, chat_id):
    return await fetch_all(
        "SELECT * FROM gacha_inventory WHERE user_id = ? AND chat_id = ? ORDER BY id DESC",
        (user_id, chat_id))


# ================= АНКЕТЫ (ВСТУПЛЕНИЕ) =================
async def save_application(user_id, chat_id, char_name, age, exp, about, tz, triggers, meta, activity, source=""):
    await execute("""
         INSERT OR REPLACE INTO applications 
         (user_id, chat_id, character_name, age, experience, about, timezone, triggers, metagaming, activity, source, status) 
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')
    """, (user_id, chat_id, char_name, age, exp, about, tz, triggers, meta, activity, source))


async def get_application(user_id, chat_id):
    return await fetch_one("SELECT * FROM applications WHERE user_id = ? AND chat_id = ?", (user_id, chat_id))


async def update_application_status(user_id, chat_id, status):
    await execute("UPDATE applications SET status = ? WHERE user_id = ? AND chat_id = ?", (status, user_id, chat_id))


# ================= ЖАЛОБЫ =================
async def save_complaint(chat_id, reporter_id, target_id, target_name, reason, is_anonymous):
    now = int(datetime.now(timezone.utc).timestamp())
    await execute("""
        INSERT INTO complaints (chat_id, reporter_id, target_id, target_name, reason, is_anonymous, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    """, (chat_id, reporter_id, target_id, target_name, reason, is_anonymous, now))


# ================= ИЗВЕСТНЫЕ ГРУППЫ =================
async def add_known_group(chat_id):
    await execute("INSERT OR IGNORE INTO known_groups (chat_id) VALUES (?)", (chat_id,))


async def get_known_groups():
    rows = await fetch_all("SELECT chat_id FROM known_groups")
    return [r['chat_id'] for r in rows]


# ================= КАСТОМНЫЕ ВЗАИМОДЕЙСТВИЯ =================
async def add_custom_interaction(chat_id, creator_id, creator_name, name, emoji, is_private, action_text=""):
    await execute("""
        INSERT INTO custom_interactions (chat_id, creator_id, creator_name, name, emoji, is_private, action_text)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    """, (chat_id, creator_id, creator_name, name, emoji, is_private, action_text))

async def get_all_custom_interactions(chat_id):
    return await fetch_all("SELECT * FROM custom_interactions WHERE chat_id = ?", (chat_id,))


async def delete_custom_interaction(inter_id):
    await execute("DELETE FROM custom_interactions WHERE id = ?", (inter_id,))


# ================= АДМИН-АНКЕТЫ =================
async def save_admin_application(user_id, username, answers: dict):
    now = int(datetime.now(timezone.utc).timestamp())
    await execute("""
        INSERT OR REPLACE INTO admin_applications 
        (user_id, username, q1, q2, q_pos, q3, q4, q5, q6, q7, q8, q9, q10, q11, q12, q_views, status, created_at, target_chat_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)
    """, (
        user_id, username, answers.get('q1'), answers.get('q2'), answers.get('q_pos'),
        answers.get('q3'), answers.get('q4'), answers.get('q5'), answers.get('q6'),
        answers.get('q7'), answers.get('q8'), answers.get('q9'), answers.get('q10'),
        answers.get('q11'), answers.get('q12'), answers.get('q_views'),
        now, answers.get('target_chat_id', 0)
    ))


async def get_pending_admin_applications():
    return await fetch_all("SELECT * FROM admin_applications WHERE status = 'pending' ORDER BY created_at DESC")


async def get_all_admin_applications():
    return await fetch_all("SELECT * FROM admin_applications ORDER BY created_at DESC")


async def get_admin_application(user_id):
    return await fetch_one("SELECT * FROM admin_applications WHERE user_id = ?", (user_id,))


async def update_admin_application_status(user_id, status, reviewer_id=0, flaws_text=""):
    await execute("""
        UPDATE admin_applications 
        SET status = ?, reviewer_id = ?, flaws_text = ? 
        WHERE user_id = ?
    """, (status, reviewer_id, flaws_text, user_id))


# ================= БЛОКИРОВКА ПОЛЬЗОВАТЕЛЕЙ =================
async def block_user_db(user_id: int):
    await execute("INSERT OR IGNORE INTO blocked_users (user_id) VALUES (?)", (user_id,))


async def unblock_user_db(user_id: int):
    await execute("DELETE FROM blocked_users WHERE user_id = ?", (user_id,))


async def is_user_blocked(user_id: int):
    res = await fetch_one("SELECT user_id FROM blocked_users WHERE user_id = ?", (user_id,))
    return res is not None


# ================= ДОВЕРЕННЫЕ АДМИНЫ =================
async def add_trusted_admin(user_id: int):
    await execute("INSERT OR IGNORE INTO trusted_admins (user_id) VALUES (?)", (user_id,))


async def remove_trusted_admin(user_id: int):
    await execute("DELETE FROM trusted_admins WHERE user_id = ?", (user_id,))

async def get_trusted_admins():
    rows = await fetch_all("SELECT user_id FROM trusted_admins")
    users = [r['user_id'] for r in rows]

    rank_rows = await fetch_all("SELECT user_id FROM users WHERE admin_rank IN ('owner', 'coowner', 'headadmin')")
    for r in rank_rows:
        if r['user_id'] not in users:
            users.append(r['user_id'])

    # Владелец всегда первый в списке, чтобы анкета приходила моментально
    if OWNER_ID in users:
        users.remove(OWNER_ID)
    users.insert(0, OWNER_ID)

    return users

async def reset_user_applications(user_id):
    await execute("DELETE FROM applications WHERE user_id = ?", (user_id,))
    await execute("DELETE FROM admin_applications WHERE user_id = ?", (user_id,))


# ================= ИСТОРИЯ РУЛЕТКИ И СООБЩЕНИЙ =================
async def add_roulette_history(user_id, chat_id, prize_text, prize_type, prize_value=0):
    now = int(datetime.now(timezone.utc).timestamp())
    await execute(
        "INSERT INTO roulette_history (user_id, chat_id, prize_text, prize_type, prize_value, created_at) "
        "VALUES (?, ?, ?, ?, ?, ?)",
        (user_id, chat_id, prize_text, prize_type, prize_value, now)
    )


async def get_roulette_history(chat_id, limit=10):
    return await fetch_all(
        "SELECT rh.*, u.character_name FROM roulette_history rh "
        "LEFT JOIN users u ON u.user_id = rh.user_id AND u.chat_id = rh.chat_id "
        "WHERE rh.chat_id = ? ORDER BY rh.id DESC LIMIT ?",
        (chat_id, limit)
    )

async def save_apply_message(user_id, chat_id, admin_id, text, is_from_admin):
    now = int(datetime.now(timezone.utc).timestamp())
    await execute(
        "INSERT INTO apply_messages (user_id, chat_id, admin_id, message_text, is_from_admin, created_at) "
        "VALUES (?, ?, ?, ?, ?, ?)",
        (user_id, chat_id, admin_id, text, is_from_admin, now)
    )
async def get_world_boss(chat_id: int):
    return await fetch_one("SELECT * FROM world_boss WHERE chat_id = ?", (chat_id,))

async def set_world_boss(chat_id: int, boss_name: str, max_hp: int, week_start: int):
    await execute(
        "INSERT OR REPLACE INTO world_boss (chat_id, boss_name, current_hp, max_hp, week_start) VALUES (?, ?, ?, ?, ?)",
        (chat_id, boss_name, max_hp, max_hp, week_start)
    )

async def set_guild_boss(chat_id: int, boss_name: str, max_hp: int, week_start: int):
    await execute(
        "INSERT OR REPLACE INTO guild_boss (chat_id, boss_name, current_hp, max_hp, week_start) VALUES (?, ?, ?, ?, ?)",
        (chat_id, boss_name, max_hp, max_hp, week_start)
    )
async def init_unions_db():
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("""
            CREATE TABLE IF NOT EXISTS unions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT, image TEXT, description TEXT, 
                owner_name TEXT, link TEXT, sort_order INTEGER DEFAULT 0
            )
        """)
        # Добавим пару тестовых союзов, чтобы было что смотреть
        await db.execute("INSERT INTO unions (name, image, description, owner_name, link, sort_order) SELECT 'Союз Тейвата', 'https://i.pinimg.com/originals/eb/9f/96/eb9f96d6b9ade9759766f4e66f6e5f3a.jpg', 'Крупнейший союз мира. Объединяем все регионы.', 'Итэр', 'https://t.me/ObitelVetra_RP', 1 WHERE NOT EXISTS (SELECT 1 FROM unions)")
        await db.commit()