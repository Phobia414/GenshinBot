import hashlib # <--- ДОБАВЛЕНО
from aiogram.utils.keyboard import InlineKeyboardBuilder

from callbacks import (
    MenuCB, RegionCB, CharCB, TaskCB, ShopCB, RelCB, GiftCB,
    GuildCB, FunCB, CasinoCB, TopCB, DungeonCB, CookCB,
    ArtCB, ArtifactCB, ListsCB, CmdCatCB,
)
from characters import REGIONS, get_characters_by_region
from constants import (
    TASKS, GIFTS, DUNGEONS, PLAYER_COMMANDS,
    XP_PER_LEVEL, MAX_LEVEL, WEDDING_LEVEL,
)
from config import (
    PRICE_ROLE_CHANGE, PRICE_REST, PRICE_CLEAN, PRICE_ELIXIR, PRICE_PHOTO_CHANGE, OWNER_ID,
)

def main_menu_kb(uid):
    b = InlineKeyboardBuilder()
    b.button(text="⊱ 👤 Профиль ⊰", callback_data=MenuCB(action="profile", owner_id=uid))
    b.button(text="⊱ 💕 Отношения ⊰", callback_data=MenuCB(action="relations", owner_id=uid))
    b.button(text="⊱ 🏆 Топы ⊰", callback_data=MenuCB(action="tops", owner_id=uid))
    b.button(text="⊱ 📖 Списки ⊰", callback_data=MenuCB(action="lists", owner_id=uid))
    b.button(text="⊱ 🛒 Лавка Тейвата ⊰", callback_data=MenuCB(action="shop", owner_id=uid))
    b.button(text="⊱ 🚨 Написать жалобу ⊰", callback_data=MenuCB(action="report_start", owner_id=uid))
    b.adjust(1)
    return b.as_markup()

def lists_kb(uid):
    b = InlineKeyboardBuilder()
    b.button(text="⊱ 📜 Команды ⊰", callback_data=ListsCB(action="commands", owner_id=uid))
    b.button(text="⊱ 🎭 Персонажи ⊰", callback_data=ListsCB(action="characters", owner_id=uid))
    b.button(text="⊱ ‹ Назад в меню ⊰", callback_data=MenuCB(action="menu", owner_id=uid))
    b.adjust(1)
    return b.as_markup()

def back_kb(uid):
    b = InlineKeyboardBuilder()
    b.button(text="⊱ ‹ Назад в меню ⊰", callback_data=MenuCB(action="menu", owner_id=uid))
    return b.as_markup()

def profile_kb(uid):
    b = InlineKeyboardBuilder()
    b.button(text="⊱ ‹ Назад в меню ⊰", callback_data=MenuCB(action="menu", owner_id=uid))
    b.adjust(1)
    return b.as_markup()

def regions_kb(uid):
    b = InlineKeyboardBuilder()
    for key, name in REGIONS.items():
        b.button(text=f"⊱ {name} ⊰", callback_data=RegionCB(region=key, owner_id=uid))
    b.adjust(2)
    return b.as_markup()

def characters_kb(uid, region_key, taken):
    b = InlineKeyboardBuilder()
    for ch in get_characters_by_region(region_key):
        if ch in taken:
            continue
        # ИСПРАВЛЕНИЕ: Используем хеш для безопасной длины callback_data
        cid = hashlib.md5(ch.encode()).hexdigest()[:10]
        b.button(text=f"⊱ {ch} ⊰", callback_data=CharCB(character=cid, owner_id=uid))
    b.button(text="⊱ ‹ К регионам ⊰", callback_data=MenuCB(action="regions", owner_id=uid))
    b.adjust(2)
    return b.as_markup()

def shop_kb(uid, discount=0):
    def p(x):
        return int(x * (100 - discount) / 100) if discount else x

    b = InlineKeyboardBuilder()
    b.button(text=f"⊱ 🎭 Смена персонажа · {p(PRICE_ROLE_CHANGE)} ⊰", callback_data=ShopCB(item="role", owner_id=uid))
    b.button(text=f"⊱ 😴 Рест · {p(PRICE_REST)} ⊰", callback_data=ShopCB(item="rest", owner_id=uid))
    b.button(text=f"⊱ 🧹 Освобождение от чистки · {p(PRICE_CLEAN)} ⊰", callback_data=ShopCB(item="clean", owner_id=uid))
    b.button(text=f"⊱ 🧪 Эликсир Любви · {p(PRICE_ELIXIR)} ⊰", callback_data=ShopCB(item="elixir", owner_id=uid))
    b.button(text=f"⊱ 🖼 Сменить фото персонажа · {p(PRICE_PHOTO_CHANGE)} ⊰",
             callback_data=ShopCB(item="photo", owner_id=uid))

    b.button(text="⊱ ➕ Создать общее действие · 4000 ⊰", callback_data=ShopCB(item="create_public", owner_id=uid))
    b.button(text="⊱ 🔒 Создать личное действие · 8000 ⊰", callback_data=ShopCB(item="create_private", owner_id=uid))

    b.button(text="⊱ ‹ Назад в меню ⊰", callback_data=MenuCB(action="menu", owner_id=uid))
    b.adjust(1)
    return b.as_markup()


def relations_kb(uid, has_partner, married, can_marry, child_count, gender):
    b = InlineKeyboardBuilder()
    if has_partner:
        b.button(text="⊱ 🖼 Фото пары ⊰", callback_data=RelCB(action="set_image", owner_id=uid))
        b.button(text="⊱ 🎁 Подарить подарок ⊰", callback_data=RelCB(action="gifts", owner_id=uid))

        if can_marry and not married:
            b.button(text="⊱ 💍 Сыграть свадьбу ⊰", callback_data=RelCB(action="marry", owner_id=uid))

        max_children = 2 if married else 1

        # Если есть свободные слоты для детей — показываем кнопку усыновления
        if child_count < max_children:
            if gender == "male":
                b.button(text="⊱ 👶 Усыновить ⊰", callback_data=RelCB(action="adopt_hint", owner_id=uid))
            elif gender == "female":
                b.button(text="⊱ 👶 Удочерить ⊰", callback_data=RelCB(action="adopt_hint", owner_id=uid))
            else:
                b.button(text="⊱ 👶 Усыновить/Удочерить ⊰", callback_data=RelCB(action="adopt_hint", owner_id=uid))

        # Если есть хотя бы один ребенок — показываем кнопку отказа
        if child_count > 0:
            b.button(text="⊱ 💔 Отказаться от ребенка ⊰", callback_data=RelCB(action="remove_child", owner_id=uid))

        b.button(text="⊱ 💔 Разорвать отношения ⊰", callback_data=RelCB(action="breakup", owner_id=uid))
    b.button(text="⊱ ‹ Назад в меню ⊰", callback_data=MenuCB(action="menu", owner_id=uid))
    b.adjust(1)
    return b.as_markup()

def gifts_kb(uid):
    b = InlineKeyboardBuilder()
    for k, g in GIFTS.items():
        b.button(text=f"⊱ {g['name']} · {g['price']} ⊰", callback_data=GiftCB(item=k, owner_id=uid))
    b.button(text="⊱ ‹ Назад ⊰", callback_data=MenuCB(action="relations", owner_id=uid))
    b.adjust(1)
    return b.as_markup()

def fun_menu_kb(uid):
    b = InlineKeyboardBuilder()
    b.button(text="⊱ ⚔ Дуэль ⊰", callback_data=FunCB(action="duel_help", owner_id=uid))
    b.button(text="⊱ ‹ Назад в меню ⊰", callback_data=MenuCB(action="menu", owner_id=uid))
    b.adjust(1)
    return b.as_markup()

def tops_kb(uid):
    b = InlineKeyboardBuilder()
    b.button(text="⊱ 💰 По балансу ⊰", callback_data=TopCB(action="balance", owner_id=uid))
    b.button(text="⊱ 💬 По сообщениям ⊰", callback_data=TopCB(action="messages", owner_id=uid))
    b.button(text="⊱ 🎖 По репутации ⊰", callback_data=TopCB(action="reputation", owner_id=uid))
    b.button(text="⊱ ‹ Назад в меню ⊰", callback_data=MenuCB(action="menu", owner_id=uid))
    b.adjust(1)
    return b.as_markup()

def reputation_kb(uid):
    b = InlineKeyboardBuilder()
    b.button(text="⊱ 🏆 Топ по репутации ⊰", callback_data=TopCB(action="reputation", owner_id=uid))
    b.button(text="⊱ ‹ Назад ⊰", callback_data=MenuCB(action="adventurers", owner_id=uid))
    b.adjust(1)
    return b.as_markup()

def commands_cats_kb(uid, is_chat_admin=False):
    b = InlineKeyboardBuilder()
    b.button(text="⊱ 🎮 Основные ⊰", callback_data=CmdCatCB(cat="main", owner_id=uid))
    b.button(text="⊱ 🎭 Взаимодействия ⊰", callback_data=CmdCatCB(cat="interactions", owner_id=uid))
    b.button(text="⊱ 💕 Отношения ⊰", callback_data=CmdCatCB(cat="relations", owner_id=uid))
    b.button(text="⊱ ⚔ Дуэль ⊰", callback_data=CmdCatCB(cat="duel", owner_id=uid))
    b.button(text="⊱ 📢 Позывной ⊰", callback_data=CmdCatCB(cat="call", owner_id=uid))

    if is_chat_admin:
        b.button(text="⊱ ⚙️ Панель Админа Чата ⊰", callback_data=CmdCatCB(cat="admin_chat", owner_id=uid))

    if uid == OWNER_ID:
        b.button(text="⊱ 👑 Панель Владельца ⊰", callback_data=CmdCatCB(cat="admin_owner", owner_id=uid))
        b.button(text="⊱ ⚙ Личная админ-панель (ЛС) ⊰", url="https://t.me/OrionGenshin_bot?start=admin")

    b.button(text="⊱ ‹ К спискам ⊰", callback_data=MenuCB(action="lists", owner_id=uid))

    if uid == OWNER_ID:
        b.adjust(2, 2, 2, 1, 1, 1, 1, 1)
    elif is_chat_admin:
        b.adjust(2, 2, 2, 1, 1, 1, 1)
    else:
        b.adjust(2, 2, 2, 1, 1, 1)

    return b.as_markup()