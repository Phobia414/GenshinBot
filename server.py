import uvicorn
import hashlib
import hmac
import os
import asyncio
import time
import random
import json
from datetime import datetime, timezone, timedelta
from urllib.parse import unquote
from fastapi import FastAPI, HTTPException, File, UploadFile, Form
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse, FileResponse
from pydantic import BaseModel
from typing import Optional

from bot_instance import bot
from config import BOT_TOKEN, OWNER_ID, PRICE_ROLE_CHANGE, PRICE_REST, PRICE_CLEAN, PRICE_ELIXIR, PRICE_PHOTO_CHANGE
from db import (
    get_user, create_user, update_user, fetch_all, get_rep_progress,
    get_taken_characters, save_application, get_trusted_admins,
    get_setting, add_roulette_history, get_roulette_history,
    update_customization, save_char_photo
)
from helpers import get_reputation_bonuses, get_reputation_title, find_region_by_character
from characters import REGIONS, get_characters_by_region, get_character_image
from callbacks import AdminAppCB
from aiogram.utils.keyboard import InlineKeyboardBuilder
from aiogram.types import BufferedInputFile
from aiogram.exceptions import TelegramBadRequest, TelegramForbiddenError

app = FastAPI()
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_credentials=True, allow_methods=["*"],
                   allow_headers=["*"])

FLUD_CHAT_ID = -1003987325220
PRICE_AVATAR = 5000
PRICE_BANNER = 10000

PRICE_PREM_1M = 30000
PRICE_PREM_6M = 180000
PRICE_PREM_1Y = 300000

RANK_DISPLAY = {
    "owner": {"icon": "👑", "name": "Владелец", "css": "owner-card-glow", "title": "Основатель проекта"},
    "coowner": {"icon": "⭐️", "name": "Совладелец", "css": "coowner-card-glow", "title": "Первый советник"},
    "headadmin": {"icon": "⚜️", "name": "Гл. Админ", "css": "headadmin-card-glow", "title": "Верховный страж"},
    "admin": {"icon": "🛡", "name": "Админ", "css": "admin-card-glow", "title": ""},
    "moderator": {"icon": "🛡", "name": "Модератор", "css": "admin-card-glow", "title": ""},
    "jrmod": {"icon": "🛡", "name": "Мл. Модератор", "css": "admin-card-glow", "title": ""},
    "trainee": {"icon": "🎓", "name": "Стажёр", "css": "admin-card-glow", "title": ""},
}


def verify_telegram_data(init_data: str) -> dict:
    try:
        parsed_data = dict(unquote(x).split('=') for x in init_data.split('&'))
        if "hash" not in parsed_data: return None
        hash_val = parsed_data.pop("hash")
        data_check_string = "\n".join(f"{k}={v}" for k, v in sorted(parsed_data.items()))
        secret_key = hmac.new(b"WebAppData", BOT_TOKEN.encode(), hashlib.sha256).digest()
        calculated_hash = hmac.new(secret_key, data_check_string.encode(), hashlib.sha256).hexdigest()
        if calculated_hash == hash_val:
            return json.loads(parsed_data["user"])
    except Exception:
        pass
    return None


async def get_active_user_profile(user_id):
    user = await fetch_all(
        "SELECT * FROM users WHERE user_id = ? AND character_name IS NOT NULL AND character_name != '' ORDER BY last_msg_time DESC LIMIT 1",
        (user_id,)
    )
    if user: return user[0]
    user = await fetch_all("SELECT * FROM users WHERE user_id = ? LIMIT 1", (user_id,))
    return user[0] if user else None


async def transfer_to_owner(user_id, chat_id, amount):
    if amount <= 0: return
    owner = await get_user(OWNER_ID, chat_id)
    if not owner:
        await create_user(OWNER_ID, chat_id)
        owner = await get_user(OWNER_ID, chat_id)
    await update_user(OWNER_ID, chat_id, balance=(owner["balance"] or 0) + amount)


def format_timestamp(ts):
    if not ts or ts == 0: return "Неизвестно"
    return datetime.fromtimestamp(ts).strftime('%d.%m.%Y')


@app.get("/api/get_tg_image/{file_id}")
async def get_tg_image(file_id: str):
    try:
        file = await bot.get_file(file_id)
        return RedirectResponse(url=f"https://api.telegram.org/file/bot{BOT_TOKEN}/{file.file_path}")
    except Exception as e:
        raise HTTPException(status_code=404)


@app.get("/api/rules")
async def get_rules_api():
    rules = await get_setting("app_rules", "Правила пока не добавлены.")
    return {"rules": rules}


@app.get("/api/profile")
async def get_profile(init_data: str):
    user_info = verify_telegram_data(init_data)
    if not user_info: raise HTTPException(status_code=403)

    user_id = user_info['id']
    app_data = await fetch_all("SELECT status FROM applications WHERE user_id = ? AND chat_id = 0", (user_id,))
    app_status = app_data[0]['status'] if app_data else "none"

    user = await get_active_user_profile(user_id)
    user_check = await get_user(user_id, 0)
    if user_check and user_check.get("character_name") and app_status == 'pending':
        app_status = 'accepted'

    if not user or not user.get("character_name"):
        return {"status": "no_char", "name": user_info.get('first_name', 'Игрок'), "app_status": app_status,
                "last_checkin": 0}

    rep = user.get("reputation", 0) or 0
    rep_level, _, _ = get_rep_progress(rep)
    reg_info = find_region_by_character(user.get("character_name"))
    reg_name = reg_info[1].split(" ", 1)[1] if reg_info and len(reg_info) > 1 else "Тейват"

    raw_avatar = user.get("web_avatar")
    raw_banner = user.get("web_banner")

    char_image = raw_avatar if (raw_avatar and raw_avatar.startswith("http")) else (
        f"/api/get_tg_image/{raw_avatar}" if raw_avatar else get_character_image(user.get("character_name")))
    banner_image = raw_banner if (raw_banner and raw_banner.startswith("http")) else (
        f"/api/get_tg_image/{raw_banner}" if raw_banner else get_character_image(user.get("character_name")))

    prem_until = user.get("premium_until") or 0

    return {
        "status": "ok", "name": user.get("character_name"), "image": char_image, "banner": banner_image,
        "balance": user.get("balance", 0), "reputation": rep, "rep_title": get_reputation_title(rep, reg_name),
        "rep_level": rep_level, "messages_count": user.get("messages_count", 0), "warns": user.get("warns", 0),
        "joined_date": format_timestamp(user.get("first_seen")), "partner": user.get("partner_name") or "Нет",
        "is_admin": user_id == OWNER_ID or user.get("admin_rank") not in (None, "", "Игрок"),
        "chat_id": user.get("chat_id"), "app_status": app_status, "last_checkin": user.get("last_checkin", 0),
        "premium_until": prem_until, "is_premium": prem_until > int(time.time()),
        "card_emoji": user.get("card_emoji", ""), "profile_frame": user.get("profile_frame", ""),
        "profile_color": user.get("profile_color", ""), "custom_status": user.get("custom_status", ""),
        "status_style": user.get("status_style", "normal"),
        "username": user.get("username", ""), "card_bg": user.get("card_bg", ""),
        "last_chest": user.get("last_chest", 0),
        "about_me": user.get("about_me", ""),
        "quote": user.get("quote", ""),
        "free_spins": user.get("free_spins", 0),
        "roulette_discount_until": user.get("roulette_discount_until", 0),
        "roulette_discount_percent": user.get("roulette_discount_percent", 0),
        "discount_expires": user.get("discount_expires", 0),
        "discount_percent": user.get("discount_percent", 0),
    }


@app.get("/api/get_invite")
async def get_invite(init_data: str):
    user_info = verify_telegram_data(init_data)
    if not user_info: raise HTTPException(status_code=403)
    try:
        link = await bot.create_chat_invite_link(chat_id=FLUD_CHAT_ID, member_limit=1)
        return {"status": "ok", "link": link.invite_link}
    except Exception as e:
        return {"status": "error", "message": f"Ошибка Telegram: {str(e)}"}


@app.get("/api/shop")
async def get_shop(init_data: str):
    user_info = verify_telegram_data(init_data)
    if not user_info: raise HTTPException(status_code=403)
    user = await get_active_user_profile(user_info['id'])
    rep = user.get("reputation", 0) if user else 0
    _, _, rep_discount = get_reputation_bonuses(rep)

    roulette_discount = 0
    if user and user.get("discount_expires", 0) > int(time.time()):
        roulette_discount = user.get("discount_percent", 0)

    total_discount = max(rep_discount, roulette_discount)

    def calc_price(price):
        return int(price * (100 - total_discount) / 100) if total_discount else price

    return {
        "balance": user.get("balance", 0) if user else 0, "discount": total_discount,
        "items": [
            {"id": "role", "name": "Смена персонажа", "desc": "Выбор новой роли",
             "price": calc_price(PRICE_ROLE_CHANGE)},
            {"id": "rest", "name": "Рест", "desc": "Защита от авто-чистки", "price": calc_price(PRICE_REST)},
            {"id": "clean", "name": "Чистка", "desc": "Освобождение от чистки", "price": calc_price(PRICE_CLEAN)},
            {"id": "elixir", "name": "Эликсир Любви", "desc": "Опыт для отношений", "price": calc_price(PRICE_ELIXIR)},
            {"id": "photo", "name": "Смена фото персонажа", "desc": "Личная аватарка для всех",
             "price": calc_price(PRICE_PHOTO_CHANGE)}
        ]
    }


class BuyData(BaseModel):
    initData: str
    item: str


@app.post("/api/buy")
async def buy_item(data: BuyData):
    user_info = verify_telegram_data(data.initData)
    if not user_info: raise HTTPException(status_code=403)
    user = await get_active_user_profile(user_info['id'])
    if not user: return {"status": "error", "message": "Профиль не найден."}

    chat_id = user.get("chat_id", 0)
    rep = user.get("reputation", 0)
    _, _, discount = get_reputation_bonuses(rep)

    price = 0
    if data.item == "role":
        price = PRICE_ROLE_CHANGE
    elif data.item == "rest":
        price = PRICE_REST
    elif data.item == "clean":
        price = PRICE_CLEAN
    elif data.item == "elixir":
        price = PRICE_ELIXIR
    elif data.item == "photo":
        price = PRICE_PHOTO_CHANGE
    if discount: price = int(price * (100 - discount) / 100)
    if user["balance"] < price: return {"status": "error", "message": "Недостаточно монет!"}

    if data.item == "role":
        await update_user(user["user_id"], chat_id, balance=user["balance"] - price, char_change_paid=1)
        msg = "Смена персонажа куплена."
    elif data.item == "rest":
        await update_user(user["user_id"], chat_id, balance=user["balance"] - price, rest_active=1)
        msg = "Рест активирован."
    elif data.item == "clean":
        await update_user(user["user_id"], chat_id, balance=user["balance"] - price, clean_exempt=1)
        msg = "Защита от чистки активирована."
    elif data.item == "elixir":
        if not user.get("partner_id"): return {"status": "error", "message": "У вас нет партнера."}
        partner = await get_user(user["partner_id"], chat_id)
        if partner:
            new_xp = (user.get("rel_xp", 0) + 50)
            await update_user(user["user_id"], chat_id, balance=user["balance"] - price, rel_xp=new_xp)
            await update_user(partner["user_id"], chat_id, rel_xp=partner.get("rel_xp", 0) + 50)
            msg = "Эликсир выпит. +50 XP."
    elif data.item == "photo":
        return {"status": "upload_ready", "message": "Выберите фото.", "type": "web_avatar"}

    await transfer_to_owner(user["user_id"], chat_id, price)
    return {"status": "ok", "message": msg}


class PremiumData(BaseModel):
    initData: str
    plan: str


@app.post("/api/buy_premium")
async def buy_premium(data: PremiumData):
    user_info = verify_telegram_data(data.initData)
    if not user_info: raise HTTPException(status_code=403)
    user = await get_active_user_profile(user_info['id'])
    chat_id = user.get("chat_id", 0)

    prices = {"1m": PRICE_PREM_1M, "6m": PRICE_PREM_6M, "1y": PRICE_PREM_1Y}
    days = {"1m": 30, "6m": 180, "1y": 365}

    price = prices.get(data.plan)
    if not price: return {"status": "error", "message": "Неверный тариф."}
    if user["balance"] < price: return {"status": "error", "message": "Недостаточно монет!"}

    await update_user(user["user_id"], chat_id, balance=user["balance"] - price)
    await transfer_to_owner(user["user_id"], chat_id, price)

    now = int(time.time())
    curr = user.get("premium_until", 0)
    if curr < now: curr = now
    new_until = curr + (days[data.plan] * 86400)

    await update_user(user["user_id"], chat_id, premium_until=new_until)
    return {"status": "ok", "message": "Обитель Premium успешно активирован!"}


class CustomizeData(BaseModel):
    initData: str
    item_type: str
    item_value: str


@app.post("/api/customize")
async def customize_profile(data: CustomizeData):
    user_info = verify_telegram_data(data.initData)
    if not user_info: raise HTTPException(status_code=403)
    user = await get_active_user_profile(user_info['id'])
    if not user: return {"status": "error", "message": "Профиль не найден."}

    if (user.get("premium_until") or 0) <= int(time.time()):
        return {"status": "error", "message": "У вас нет активной подписки Premium!"}

    allowed_fields = ["card_emoji", "profile_frame", "profile_color", "custom_status", "status_style", "web_avatar",
                      "web_banner", "card_bg"]
    if data.item_type not in allowed_fields:
        return {"status": "error", "message": "Недопустимое поле."}

    await update_customization(user["user_id"], user["chat_id"], **{f"{data.item_type}": data.item_value})
    return {"status": "ok", "message": "Успешно обновлено!"}


@app.post("/api/checkin")
async def api_checkin(data: BuyData):
    user_info = verify_telegram_data(data.initData)
    if not user_info: raise HTTPException(status_code=403)

    user = await get_active_user_profile(user_info['id'])
    if not user: return {"status": "error", "message": "Профиль не найден."}

    now = int(time.time())
    start_of_week = datetime.now(timezone.utc) - timedelta(days=datetime.now(timezone.utc).weekday())
    start_ts = int(start_of_week.replace(hour=0, minute=0, second=0, microsecond=0).timestamp())

    if user.get("last_checkin", 0) >= start_ts:
        return {"status": "error", "message": "Вы уже отметились на этой неделе."}

    await update_user(user["user_id"], user["chat_id"], last_checkin=now)
    return {"status": "ok", "message": "✅ Вы успешно отметились! Защита от чистки активна."}


@app.post("/api/upload_image")
async def upload_image(init_data: str = Form(...), image_type: str = Form(...), file: UploadFile = File(...)):
    user_info = verify_telegram_data(init_data)
    if not user_info: raise HTTPException(status_code=403)

    user_id = user_info['id']
    content = await file.read()
    user = await get_active_user_profile(user_id)
    if not user: return {"status": "error", "message": "Профиль не найден."}

    chat_id = user.get("chat_id", 0)
    prem_until = user.get("premium_until") or 0

    if prem_until <= int(time.time()):
        rep = user.get("reputation", 0)
        _, _, discount = get_reputation_bonuses(rep)
        price = PRICE_PHOTO_CHANGE
        if discount: price = int(price * (100 - discount) / 100)
        if user["balance"] < price: return {"status": "error", "message": "Недостаточно монет!"}
        await update_user(user_id, chat_id, balance=user["balance"] - price)
        await transfer_to_owner(user_id, chat_id, price)

    if len(content) > 5 * 1024 * 1024:
        return {"status": "error", "message": "Файл слишком большой! Максимум 5 МБ."}

    try:
        msg = await bot.send_photo(
            chat_id=user_id,
            photo=BufferedInputFile(content, filename="image.jpg"),
            caption="✅ Изображение сохранено!"
        )
        file_id = msg.photo[-1].file_id
        field = "web_avatar" if image_type == "web_avatar" else "web_banner"

        if image_type in ["web_avatar", "avatar"]:
            await save_char_photo(user["character_name"], file_id)
            import state as bot_state
            bot_state._char_photos[user["character_name"]] = file_id
            field = "web_avatar"

        await update_user(user_id, chat_id, **{field: file_id})

        try:
            await asyncio.sleep(3)
            await msg.delete()
        except Exception:
            pass

        return {"status": "ok", "message": "Успешно сохранено!"}

    except Exception as e:
        return {"status": "error", "message": f"Ошибка: {str(e)}"}


@app.get("/api/characters")
async def get_characters(init_data: str):
    user_info = verify_telegram_data(init_data)
    if not user_info: raise HTTPException(status_code=403)

    chat_id = FLUD_CHAT_ID
    taken = await get_taken_characters(chat_id)

    all_users = await fetch_all(
        "SELECT user_id, character_name, admin_rank, admin_since, first_seen, last_msg_time, "
        "title, reputation, partner_name, is_married, msgs_week, balance, messages_count, premium_until, "
        "card_emoji, profile_frame, profile_color, custom_status, status_style, username, web_avatar, web_banner, card_bg "
        "FROM users WHERE chat_id = ? AND character_name IS NOT NULL AND character_name != ''",
        (chat_id,)
    )

    admins_list, users_list = [], []
    now_ts = time.time()

    for a in all_users:
        char = a["character_name"]
        reg_info = find_region_by_character(char)
        reg_name = "Тейват"
        if reg_info and len(reg_info) > 1:
            parts = reg_info[1].split(" ", 1)
            reg_name = parts[1] if len(parts) > 1 else parts[0]

        raw_av = a.get("web_avatar")
        img_val = raw_av if (raw_av and raw_av.startswith("http")) else (
            f"/api/get_tg_image/{raw_av}" if raw_av else get_character_image(char))

        rank_key = a.get("admin_rank") or ""
        if a["user_id"] == OWNER_ID:
            rank_key = "owner"

        rank_info = RANK_DISPLAY.get(rank_key)
        prem_until = a.get("premium_until") or 0

        user_data = {
            "name": char, "user_id": a["user_id"], "rank": rank_key,
            "rank_name": rank_info["name"] if rank_info else "Игрок",
            "rank_icon": rank_info["icon"] if rank_info else "👤",
            "rank_css": rank_info["css"] if rank_info else "user-card-glow",
            "rank_title": rank_info["title"] if rank_info else "", "title": a.get("title", "") or "",
            "admin_since": format_timestamp(a.get("admin_since")), "joined": format_timestamp(a.get("first_seen")),
            "image": img_val, "is_online": (now_ts - (a.get("last_msg_time") or 0)) < 900,
            "reputation": a.get("reputation") or 0, "region": reg_name, "partner": a.get("partner_name") or "",
            "is_married": a.get("is_married", 0), "msgs_week": a.get("msgs_week") or 0,
            "balance": a.get("balance") or 0, "messages_count": a.get("messages_count") or 0,
            "is_premium": prem_until > now_ts, "card_emoji": a.get("card_emoji", ""),
            "profile_frame": a.get("profile_frame", ""), "profile_color": a.get("profile_color", ""),
            "custom_status": a.get("custom_status", ""), "status_style": a.get("status_style", "normal"),
            "username": a.get("username", ""), "card_bg": a.get("card_bg", "")
        }

        if rank_info:
            admins_list.append(user_data)
        else:
            users_list.append(user_data)

    result = []
    for reg_key, reg_name in REGIONS.items():
        chars = []
        for name in get_characters_by_region(reg_key):
            img_val = get_character_image(name)
            if img_val and not img_val.startswith("http"): img_val = f"/api/get_tg_image/{img_val}"
            chars.append({"name": name, "taken": name in taken, "image": img_val})
        if chars: result.append({"region": reg_name, "chars": chars})

    return {"regions": result, "admins": admins_list, "users": users_list}


class ApplicationData(BaseModel):
    initData: str
    character_name: str
    age: str
    experience: str
    about: str
    timezone: str
    source: str
    activity: str


@app.post("/api/apply")
async def apply_form(data: ApplicationData):
    user_info = verify_telegram_data(data.initData)
    if not user_info: raise HTTPException(status_code=403)

    user_id = user_info['id']
    chat_id = 0

    # === ВАЛИДАЦИЯ ===
    if not (data.character_name or "").strip():
        return {"status": "error", "message": "Не выбран персонаж."}
    age_str = (data.age or "").strip()
    if not age_str.isdigit() or int(age_str) < 14:
        return {"status": "error", "message": "Возраст должен быть числом от 14 лет."}
    if len((data.experience or "").strip()) < 5:
        return {"status": "error", "message": "Опыт слишком короткий (мин. 5 символов)."}
    if len((data.about or "").strip()) < 30:
        return {"status": "error", "message": "О себе слишком коротко (мин. 30 символов)."}
    if len((data.timezone or "").strip()) < 3:
        return {"status": "error", "message": "Укажите часовой пояс."}
    if len((data.source or "").strip()) < 3:
        return {"status": "error", "message": "Укажите, откуда узнали."}
    if len((data.activity or "").strip()) < 3:
        return {"status": "error", "message": "Укажите ожидаемую активность."}

    existing_app = await fetch_all("SELECT status FROM applications WHERE user_id = ? AND chat_id = ?",
                                   (user_id, chat_id))
    if existing_app:
        status = existing_app[0]['status']
        if status == 'pending':
            return {"status": "error", "message": "Вы уже подали анкету."}
        elif status == 'accepted':
            return {"status": "error", "message": "Ваша анкета уже принята!"}

    await update_user(user_id, chat_id, character_name=data.character_name.strip())

    await save_application(
        user_id, chat_id, data.character_name.strip(),
        age_str, data.experience.strip(), data.about.strip(),
        data.timezone.strip(), "Нет", "", data.activity.strip(), data.source.strip()
    )
    await update_user(user_id, chat_id, first_seen=int(time.time()))

    admins = await get_trusted_admins()
    if OWNER_ID not in admins: admins.append(OWNER_ID)

    text = (
        f"📥 <b>НОВАЯ АНКЕТА (Mini App)</b>\n\n"
        f"👤 <b>Пользователь:</b> <a href='tg://user?id={user_id}'>{user_info.get('first_name')}</a>\n"
        f"🎭 <b>Роль:</b> {data.character_name}\n"
        f"🎂 <b>Возраст:</b> {age_str}\n"
        f"📖 <b>Опыт:</b> {data.experience}\n"
        f"🌟 <b>О себе:</b> {data.about}\n"
        f"⏰ <b>Часовой пояс:</b> {data.timezone}\n"
        f"⚡ <b>Активность:</b> {data.activity}\n"
        f"📢 <b>Источник:</b> {data.source}"
    )

    b = InlineKeyboardBuilder()
    b.button(text="✅ Принять", callback_data=f"appr_accept_{user_id}_0")
    b.button(text="❌ Отклонить", callback_data=f"appr_decline_{user_id}_0")
    b.button(text="✍️ Недочеты", callback_data=f"appr_comment_{user_id}_0")
    b.adjust(2, 1)

    tasks = [bot.send_message(admin, text, parse_mode="HTML", reply_markup=b.as_markup()) for admin in admins]
    await asyncio.gather(*tasks, return_exceptions=True)

    return {"status": "ok", "message": "Анкета отправлена!"}


# ================= РУЛЕТКА =================

ROULETTE_PRIZES = [
    {"type": "coins", "val": 100000, "text": "🏆 ДЖЕКПОТ! 100 000 монет!", "weight": 1},
    {"type": "coins", "val": 500, "text": "💰 500 монет", "weight": 18},
    {"type": "coins", "val": 1000, "text": "💰 1000 монет", "weight": 15},
    {"type": "empty", "text": "😔 Пусто", "weight": 10},
    {"type": "coins", "val": 2000, "text": "💰 2000 монет", "weight": 10},
    {"type": "coins", "val": 4000, "text": "💰 4000 монет", "weight": 7},
    {"type": "coins", "val": 5000, "text": "💰 5000 монет", "weight": 5},
    {"type": "coins", "val": 10000, "text": "💰 10 000 монет!", "weight": 3},
    {"type": "discount", "val": 10, "text": "🏷 Скидка 10%", "weight": 6},
    {"type": "free_spin", "val": 1, "text": "🎁 Бесплатный прокрут", "weight": 5},
    {"type": "free_spin", "val": 3, "text": "🎁 3 бесплатных прокрута", "weight": 3},
    {"type": "premium", "val": 1, "text": "👑 Premium на 1 день", "weight": 4},
    {"type": "premium", "val": 7, "text": "👑 Premium на 7 дней", "weight": 2},
    {"type": "premium", "val": 30, "text": "👑 Premium на 30 дней", "weight": 2},
    {"type": "clean_protect", "val": 7, "text": "🛡 Защита от чистки на 7 дней", "weight": 4},
    {"type": "roulette_discount", "val": 50, "text": "🏷 Скидка 50% на прокрут", "weight": 5},
]


@app.get("/api/roulette/prizes")
async def get_roulette_prizes():
    total = sum(p["weight"] for p in ROULETTE_PRIZES)
    return {"prizes": [
        {"text": p["text"], "type": p["type"], "chance": round(p["weight"] / total * 100, 1),
         "val": p.get("val", 0)} for p in ROULETTE_PRIZES
    ]}


@app.post("/api/roulette/spin")
async def spin_roulette(data: BuyData):
    user_info = verify_telegram_data(data.initData)
    if not user_info: raise HTTPException(status_code=403)
    user = await get_active_user_profile(user_info['id'])
    if not user: return {"status": "error", "message": "Профиль не найден"}

    chat_id = user.get("chat_id", 0)
    now = int(time.time())
    free_spins = int(user.get("free_spins", 0) or 0)
    rd_until = int(user.get("roulette_discount_until", 0) or 0)
    rd_pct = int(user.get("roulette_discount_percent", 0) or 0) if rd_until > now else 0

    base_price = 2000
    if free_spins > 0:
        final_price = 0
    elif rd_pct > 0:
        final_price = int(base_price * (100 - rd_pct) / 100)
    else:
        final_price = base_price

    if (user["balance"] or 0) < final_price:
        return {"status": "error", "message": f"Недостаточно монет! Нужно {final_price}."}

    new_balance = (user["balance"] or 0) - final_price

    choices = []
    for i, p in enumerate(ROULETTE_PRIZES):
        choices.extend([i] * p["weight"])
    prize_index = random.choice(choices)
    result = ROULETTE_PRIZES[prize_index]

    updates = {"balance": new_balance}
    if free_spins > 0:
        updates["free_spins"] = free_spins - 1

    if result["type"] == "coins":
        updates["balance"] = new_balance + result["val"]
    elif result["type"] == "discount":
        updates["discount_expires"] = now + 86400
        updates["discount_percent"] = result["val"]
    elif result["type"] == "clean_protect":
        updates["clean_prot_expires"] = now + 86400 * result["val"]
    elif result["type"] == "free_spin":
        cur_fs = updates.get("free_spins", free_spins)
        updates["free_spins"] = (cur_fs or 0) + result["val"]
    elif result["type"] == "premium":
        curr = int(user.get("premium_until", 0) or 0)
        if curr < now: curr = now
        updates["premium_until"] = curr + 86400 * result["val"]
    elif result["type"] == "roulette_discount":
        updates["roulette_discount_until"] = now + 3600
        updates["roulette_discount_percent"] = result["val"]

    await update_user(user["user_id"], chat_id, **updates)
    if final_price > 0:
        await transfer_to_owner(user["user_id"], chat_id, final_price)

    try:
        await add_roulette_history(user["user_id"], chat_id, result["text"], result["type"], result.get("val", 0))
    except Exception:
        pass

    return {
        "status": "ok", "prize_index": prize_index, "result": result,
        "new_balance": updates["balance"], "free_spins": updates.get("free_spins", free_spins),
        "price_paid": final_price, "was_free": free_spins > 0,
    }


@app.get("/api/roulette/history")
async def get_roulette_history_api(init_data: str):
    user_info = verify_telegram_data(init_data)
    if not user_info: raise HTTPException(status_code=403)
    history = await get_roulette_history(FLUD_CHAT_ID, limit=10)
    return {"items": [{"name": h.get("character_name") or "Игрок", "text": h["prize_text"], "type": h["prize_type"],
                       "time": datetime.fromtimestamp(h["created_at"]).strftime("%H:%M")} for h in history]}


# ================= СУНДУК, FAQ, ГАЙД =================

class ChestData(BaseModel):
    initData: str


@app.post("/api/chest/open")
async def open_daily_chest(data: ChestData):
    user_info = verify_telegram_data(data.initData)
    if not user_info: raise HTTPException(status_code=403)

    user = await get_active_user_profile(user_info['id'])
    if not user: return {"status": "error", "message": "Профиль не найден."}

    chat_id = user.get("chat_id", 0)
    now = int(time.time())
    last_chest = user.get("last_chest", 0) or 0

    if now - last_chest < 86400:
        left = 86400 - (now - last_chest)
        h = left // 3600
        m = (left % 3600) // 60
        return {"status": "error", "message": f"Подарок появится через {h} ч. {m} мин."}

    rand = random.random()
    if rand < 0.60:
        reward_val = random.choice([100, 200, 300, 500, 800])
        reward_text = f"💰 {reward_val} монет"
        await update_user(user["user_id"], chat_id, balance=(user["balance"] or 0) + reward_val)
    elif rand < 0.85:
        reward_val = random.choice([5, 10, 15, 20])
        reward_text = f"💎 {reward_val} примогемов"
        await update_user(user["user_id"], chat_id, primogems=(user.get("primogems", 0) or 0) + reward_val)
    elif rand < 0.95:
        reward_val = 1000
        reward_text = f"💰 1000 монет"
        await update_user(user["user_id"], chat_id, balance=(user["balance"] or 0) + reward_val)
    else:
        reward_val = 5000
        reward_text = f"🏆 ДЖЕКПОТ! 5000 монет"
        await update_user(user["user_id"], chat_id, balance=(user["balance"] or 0) + reward_val)

    await update_user(user["user_id"], chat_id, last_chest=now)
    return {"status": "ok", "reward_text": reward_text}

@app.get("/api/about")
async def get_about():
    return {
        "text": "🌸 **Обитель Ветра** — это уютный ролевой флуд, где каждый найдет себе место.\n\nМы создали этот мир для общения, творчества и интересных историй. У нас есть уникальные персонажи, система отношений, экономика и союзы.\n\nПрисоединяйся к нам, чтобы стать частью большой семьи!"}


@app.get("/api/faq")
async def get_faq():
    return {"faq": [
        {"q": "Как выбрать персонажа?",
         "a": "Нажмите «Начать регистрацию» на главной странице, выберите героя из сетки и заполните анкету."},
        {"q": "Сколько ждать одобрения анкеты?",
         "a": "Обычно от 1 до 24 часов. Как только админ проверит, вам придет уведомление."},
        {"q": "Как получать монеты?",
         "a": "За общение в чате, выполнение заданий, открытие сундука дня и игру в рулетку."},
        {"q": "Что такое Premium?",
         "a": "Это подписка, открывающая доступ к кастомизации профиля (рамки, фоны, аватарки)."},
        {"q": "Как завести пару?", "a": "Напишите в чат «Брак» в ответ на сообщение понравившегося игрока."}
    ]}


@app.get("/api/guide")
async def get_guide():
    return {"steps": [
        {"icon": "🎭", "title": "1. Выберите героя",
         "desc": "Откройте Mini App и подайте анкету, выбрав свободного персонажа."},
        {"icon": "⏳", "title": "2. Дождитесь одобрения",
         "desc": "Администрация проверит вашу заявку и пришлет ссылку на группу."},
        {"icon": "💬", "title": "3. Общайтесь",
         "desc": "Заходите в чат, знакомьтесь, участвуйте в ролевых взаимодействиях."},
        {"icon": "💰", "title": "4. Зарабатывайте",
         "desc": "Открывайте сундук дня, отмечайтесь на неделе, играйте в рулетку."},
        {"icon": "❤️", "title": "5. Создайте семью",
         "desc": "Найдите вторую половинку, заведите детей и живите счастливо!"}
    ]}
@app.get("/")
async def serve_index():
    return FileResponse("webapp/index.html")


app.mount("/", StaticFiles(directory="webapp"), name="webapp")


# ================= ПРОФИЛЬ И СОЮЗЫ =================
class ProfileUpdateData(BaseModel):
    initData: str
    about_me: str = None
    quote: str = None


@app.post("/api/profile/update")
async def update_profile_text(data: ProfileUpdateData):
    user_info = verify_telegram_data(data.initData)
    if not user_info: raise HTTPException(status_code=403)
    user = await get_active_user_profile(user_info['id'])
    if not user: return {"status": "error", "message": "Профиль не найден."}

    updates = {}
    if data.about_me is not None: updates["about_me"] = data.about_me[:200]
    if data.quote is not None: updates["quote"] = data.quote[:120]

    if updates:
        await update_user(user["user_id"], user["chat_id"], **updates)
    return {"status": "ok", "message": "Профиль обновлён!"}


@app.get("/api/unions")
async def get_unions():
    unions = await fetch_all("SELECT * FROM unions ORDER BY sort_order ASC")
    return {"unions": unions}
