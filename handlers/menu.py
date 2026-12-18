from datetime import datetime, timezone, timedelta
from aiogram import types, F
from aiogram.filters import Command
from aiogram.utils.keyboard import InlineKeyboardBuilder  # <--- ДОБАВЛЕНО ДЛЯ КНОПОК

from bot_instance import bot, dp
from callbacks import MenuCB
from config import CREATOR_USERNAME, PRICE_ROLE_CHANGE
from constants import DIV, WARN_LIMIT, REP_PER_MESSAGE, REP_PER_BOARD_TASK, REP_PER_DUNGEON, REP_PER_WORLD_BOSS_KILL, \
    REP_PER_GUILD_BOSS_KILL, REP_PER_GUILD_CREATE, REP_PER_DONATE_UNIT, REP_PER_DONATE_MAX
from db import get_user, update_user, get_rep_level, get_rep_progress, get_local_setting
from helpers import esc, user_display_name, find_region_by_character, get_reputation_bonuses, get_reputation_title, \
    edit_or_send, _ensure_user, get_section_image, inject_user, format_text
from keyboards import main_menu_kb, profile_kb, reputation_kb, regions_kb, back_kb
from characters import get_character_image, REGIONS
from handlers.chat_list import update_chat_list
from aiogram.types import FSInputFile


@dp.callback_query(MenuCB.filter(F.action == "menu"))
@inject_user
async def cb_menu(query, callback_data, user, chat_id):
    if query.from_user.id != callback_data.owner_id: return
    if user.get("char_change_paid") == 1:
        return await edit_or_send(query, f"── 〔 🖼 ВЫБОР ПЕРСОНАЖА 〕 ──\n\nТы оплатил смену!\nВыбери регион:",
                                  regions_kb(query.from_user.id), image_url="")

    name = esc(user_display_name(user))
    first_seen = user.get("first_seen") or int(datetime.now(timezone.utc).timestamp())
    days = (int(datetime.now(timezone.utc).timestamp()) - first_seen) // 86400 + 1

    region_display = "Тейват"
    if user.get("character_name"):
        from helpers import get_character_region
        r_key = get_character_region(user["character_name"])
        if r_key and r_key in REGIONS and r_key != "other":
            region_display = REGIONS[r_key].split(" ", 1)[1] if " " in REGIONS[r_key] else REGIONS[r_key]

    rep = user.get("reputation", 0) or 0
    reg_info = find_region_by_character(user.get("character_name"))
    reg_name_for_title = reg_info[1] if reg_info else "Тейват"
    if " " in reg_name_for_title: reg_name_for_title = reg_name_for_title.split(" ", 1)[1]
    rep_title = get_reputation_title(rep, reg_name_for_title)

    text = (
        f" ─ [ 🖼 ГЛАВНОЕ МЕНЮ ] ─\n\n"
        f"🍃 <b>{name}</b> · {region_display}\n\n"
        f"📊 Статус: {rep_title}\n\n"
        f"⏳ В Тейвате: <b>{days}</b> дн."
    )
    final_text = format_text(await get_local_setting("text_menu", chat_id, text), user, DIV)

    # ВОЗВРАЩЕНО: подстановка картинки персонажа, если нет кастомной
    fallback = get_character_image(user["character_name"]) if user["character_name"] else None
    image = await get_section_image("menu", fallback, chat_id)
    await edit_or_send(query, final_text, main_menu_kb(query.from_user.id), image_url=image)


@dp.callback_query(MenuCB.filter(F.action == "profile"))
@inject_user
async def cb_profile(query, callback_data, user, chat_id):
    if query.from_user.id != callback_data.owner_id: return
    if user.get("char_change_paid") == 1:
        return await edit_or_send(query, f"── 〔 🖼 ВЫБОР ПЕРСОНАЖА 〕 ──\n\nТы оплатил смену!\nВыбери регион:",
                                  regions_kb(query.from_user.id), image_url="")

    name = esc(user_display_name(user))

    # Вывод титула и "О себе"
    title_line = f"🏷 <b>{esc(user['title'])}</b>\n" if user.get("title") else ""
    about_line = f"\n📝 <i>{esc(user['about_me'])}</i>\n" if user.get("about_me") else ""

    if user["partner_id"]:
        await update_user(user["partner_id"], chat_id, partner_name=name)
        partner_line = f"❤️ {esc(user['partner_name'])}"
    else:
        partner_line = "❤️ Свободен(а)"

    rep = user["reputation"] or 0
    reg_info = find_region_by_character(user.get("character_name"))
    reg_name_for_title = reg_info[1] if reg_info else "Тейват"
    if " " in reg_name_for_title: reg_name_for_title = reg_name_for_title.split(" ", 1)[1]
    rep_title = get_reputation_title(rep, reg_name_for_title)

    admin_rank_text = ""
    if user.get("admin_rank"):
        ranks = await get_ranks_config()
        r_data = ranks.get(user["admin_rank"])
        if r_data:
            display_rank = r_data.get("profile_text") or r_data.get("name", "")
            admin_rank_text = f"👑 Должность: <b>{display_rank}</b>\n"

    text = (
        f"─ [ 🖼 ПРОФИЛЬ ] ─\n\n"
        f"🍃 {name}{prem_star}\n\n"
        f"{title_line}"
        f"{admin_rank_text}\n"
        f"💬 Всего сообщений: {user['messages_count']}\n"
        f"☀️ За сегодня: {user.get('msgs_day', 0)}\n"
        f"📅 За неделю: {user.get('msgs_week', 0)}\n"
        f"🗓 За месяц: {user.get('msgs_month', 0)}\n\n"
        f"💰 Баланс: <b>{user['balance']}</b>\n\n"
        f"🎖️ Репутация: <b>{rep_title}</b>\n"
        f"{about_line}\n"
        f"{partner_line}"
    )

    fallback = get_character_image(user["character_name"]) if user["character_name"] else None
    image = await get_section_image("profile", fallback, chat_id)
    await edit_or_send(query, text, profile_kb(query.from_user.id), image_url=image)

# ==================== ОСТАЛЬНЫЕ МЕНЮ ====================

@dp.callback_query(MenuCB.filter(F.action == "adventurers"))
@inject_user
async def cb_adventurers(query, callback_data, user, chat_id):
    if query.from_user.id != callback_data.owner_id: return
    text = (
        f"─ [ 🏛 ГИЛЬДИЯ ИСКАТЕЛЕЙ ] ─\n\n"
        f"🍃 Добро пожаловать,\n"
        f"<b>{esc(user_display_name(user))}</b>!\n\n"
        f"Здесь ты можешь посмотреть свою репутацию."
    )
    image = await get_section_image("adventurers", chat_id=chat_id)
    await edit_or_send(query, text, adventurers_kb(query.from_user.id), image_url=image)


@dp.callback_query(MenuCB.filter(F.action == "reputation"))
@inject_user
async def cb_reputation(query, callback_data, user, chat_id):
    if query.from_user.id != callback_data.owner_id: return
    rep = user["reputation"] or 0
    level, cur, need = get_rep_progress(rep)

    reg_info = find_region_by_character(user.get("character_name"))
    reg_name_for_title = reg_info[1] if reg_info else "Тейват"
    if " " in reg_name_for_title: reg_name_for_title = reg_name_for_title.split(" ", 1)[1]

    title = get_reputation_title(rep, reg_name_for_title)
    pt = "Максимум!" if level >= 10 else f"{'█' * (cur * 10 // 500)}{'░' * (10 - (cur * 10 // 500))} {cur}/500"

    text = (
        f"─ [ 🎖️ РЕПУТАЦИЯ ] ─\n\n"
        f"{title}\n\n"
        f"📊 Уровень: <b>{level} / 10</b>\n\n"
        f"🌟 Очки: <b>{rep}</b>\n\n"
        f"📈 Прогресс: {pt}"
    )
    image = await get_section_image("reputation", chat_id=chat_id)
    await edit_or_send(query, text, reputation_kb(query.from_user.id), image_url=image)
@dp.message(Command("profile_text"))
@inject_user
async def cmd_profile_text(message: types.Message, user: dict, chat_id: int):
    # Просто вызываем логику кнопки, но через фейковый query
    class FakeQuery:
        def __init__(self, msg):
            self.from_user = msg.from_user
            self.message = msg
        async def answer(self, *args, **kwargs):
            pass

    fake_query = FakeQuery(message)
    await cb_profile(fake_query, MenuCB(action="profile", owner_id=message.from_user.id), user=user, chat_id=chat_id)


@dp.message(Command("checkin", "отметится"))
async def cmd_checkin(message: types.Message):
    chat_id = message.chat.id
    now = datetime.now(timezone.utc)

    user = await get_user(message.from_user.id, chat_id)
    if not user or not user["character_name"]:
        return await message.answer("❌ Сначала выберите персонажа.")

    start_of_week = now - timedelta(days=now.weekday())
    start_ts = int(start_of_week.replace(hour=0, minute=0, second=0).timestamp())

    if user.get("last_checkin", 0) >= start_ts:
        return await message.answer("✅ Ты уже отметился на этой неделе.")

    await update_user(message.from_user.id, chat_id, last_checkin=int(now.timestamp()))
    await message.answer(
        f"✅ <b>{esc(user['character_name'])}</b> успешно отметился! Ты защищен от чистки на этой неделе.",
        parse_mode="HTML")


@dp.callback_query(F.data == "do_checkin")
async def cb_do_checkin(query: types.CallbackQuery):
    chat_id = query.message.chat.id if query.message else query.from_user.id
    now = datetime.now(timezone.utc)

    user = await get_user(query.from_user.id, chat_id)
    if not user or not user["character_name"]:
        return await query.answer("❌ Сначала выберите персонажа.", show_alert=True)

    start_of_week = now - timedelta(days=now.weekday())
    start_ts = int(start_of_week.replace(hour=0, minute=0, second=0).timestamp())

    if user.get("last_checkin", 0) >= start_ts:
        return await query.answer("✅ Ты уже отметился на этой неделе.", show_alert=True)

    await update_user(query.from_user.id, chat_id, last_checkin=int(now.timestamp()))

    # Показываем всплывающее окно. Само сообщение с кнопкой НЕ трогаем!
    await query.answer(f"✅ {user['character_name']}, ты отметился! Ты защищён от чистки.", show_alert=True)


# ===== PREMIUM ФИШКИ =====
import time
from aiogram.filters import Command


def is_premium(user):
    return (user.get("premium_until", 0) or 0) > int(time.time()) or user.get("user_id") == OWNER_ID


@dp.message(Command("settitle"))
async def cmd_settitle(message: types.Message):
    user = await get_user(message.from_user.id, message.chat.id)
    if not user or not is_premium(user):
        return await message.reply("❌ Титулы доступны только с подпиской Обитель Premium!")

    title_text = message.text.replace("/settitle", "").strip()
    if not title_text:
        return await message.reply("Используй: <code>/settitle Мой крутой титул</code>", parse_mode="HTML")
    if len(title_text) > 30:
        return await message.reply("❌ Титул слишком длинный (макс. 30 символов).")

    await update_user(message.from_user.id, message.chat.id, title=title_text)
    await message.reply(f"✅ Твой титул обновлен: <b>{esc(title_text)}</b>", parse_mode="HTML")


@dp.message(Command("setabout"))
async def cmd_setabout(message: types.Message):
    user = await get_user(message.from_user.id, message.chat.id)
    if not user:
        return

    about_text = message.text.replace("/setabout", "").strip()
    if not about_text:
        return await message.reply("Используй: <code>/setabout Текст о себе</code>", parse_mode="HTML")

    max_len = 500 if is_premium(user) else 200
    if len(about_text) > max_len:
        return await message.reply(f"❌ Максимальная длина: {max_len} символов. (У тебя {len(about_text)})")

    await update_user(message.from_user.id, message.chat.id, about_me=about_text)
    await message.reply(f"✅ Твое описание обновлено!", parse_mode="HTML")


@dp.message(Command("cleartitle"))
async def cmd_cleartitle(message: types.Message):
    user = await get_user(message.from_user.id, message.chat.id)
    if not user or not is_premium(user):
        return await message.reply("❌ Доступно только с Premium.")

    await update_user(message.from_user.id, message.chat.id, title="")
    await message.reply("✅ Твой титул удален.")


@dp.message(Command("clearabout"))
async def cmd_clearabout(message: types.Message):
    user = await get_user(message.from_user.id, message.chat.id)
    if not user:
        return

    await update_user(message.from_user.id, message.chat.id, about_me="")
    await message.reply("✅ Твое описание «О себе» удалено.")