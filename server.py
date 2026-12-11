import uvicorn
import random
import hashlib
import hmac
import os
import asyncio
import time
from datetime import datetime, timezone, timedelta
from urllib.parse import unquote
from fastapi import FastAPI, HTTPException, File, UploadFile, Form
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from pydantic import BaseModel
from typing import Optional

from bot_instance import bot
from config import BOT_TOKEN, OWNER_ID, PRICE_ROLE_CHANGE, PRICE_REST, PRICE_CLEAN, PRICE_ELIXIR
from db import (
    get_user, update_user, fetch_all, get_rep_progress,
    get_taken_characters, save_application, get_trusted_admins,
    get_setting,
    add_roulette_history, get_roulette_history,   # 👈 ДОБАВИТЬ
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

# ⚠️ ВАЖНО: ID твоего чата (флуда)
FLUD_CHAT_ID = -1003987325220  # <--- ЗАМЕНИТЕ НА ВАШ ID (если он другой)

PRICE_AVATAR = 5000
PRICE_BANNER = 10000


def verify_telegram_data(init_data: str) -> dict:
    try:
        parsed_data = dict(unquote(x).split('=') for x in init_data.split('&'))
        if "hash" not in parsed_data: return None
        hash_val = parsed_data.pop("hash")
        data_check_string = "\n".join(f"{k}={v}" for k, v in sorted(parsed_data.items()))
        secret_key = hmac.new(b"WebAppData", BOT_TOKEN.encode(), hashlib.sha256).digest()
        calculated_hash = hmac.new(secret_key, data_check_string.encode(), hashlib.sha256).hexdigest()
        if calculated_hash == hash_val:
            import json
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
    return await get_user(user_id, 0)


def format_timestamp(ts):
    if not ts or ts == 0: return "Неизвестно"
    return datetime.fromtimestamp(ts).strftime('%d.%m.%Y')


@app.get("/api/get_tg_image/{file_id}")
async def get_tg_image(file_id: str):
    try:
        file = await bot.get_file(file_id)
        return RedirectResponse(url=f"https://api.telegram.org/file/bot{BOT_TOKEN}/{file.file_path}")
    except Exception as e:
        print(f"Ошибка загрузки фото из ТГ: {e}")
        raise HTTPException(status_code=404)


@app.get("/api/rules")
async def get_rules_api():
    rules = await get_setting("app_rules", "Правила пока не добавлены. Администрация скоро их обновит.")
    return {"rules": rules}


@app.get("/api/profile")
async def get_profile(init_data: str):
    user_info = verify_telegram_data(init_data)
    if not user_info: raise HTTPException(status_code=403)

    user_id = user_info['id']
    app_data = await fetch_all("SELECT status FROM applications WHERE user_id = ? AND chat_id = 0", (user_id,))
    app_status = app_data[0]['status'] if app_data else "none"

    user = await get_active_user_profile(user_id)

    # ФИКС: Если у пользователя уже есть персонаж, принудительно ставим статус "accepted"
    user_check = await get_user(user_id, 0)
    if user_check and user_check.get("character_name") and app_status == 'pending':
        app_status = 'accepted'

    if not user or not user.get("character_name"):
        return {"status": "no_char", "name": user_info.get('first_name', 'Игрок'), "app_status": app_status}

    rep = user.get("reputation", 0) or 0
    rep_level, _, _ = get_rep_progress(rep)
    reg_info = find_region_by_character(user.get("character_name"))
    reg_name = "Тейват"
    if reg_info and len(reg_info) > 1:
        raw_name = reg_info[1]
        parts = raw_name.split(" ", 1)
        if len(parts) > 1:
            reg_name = parts[1]
        else:
            reg_name = raw_name

    raw_avatar = user.get("web_avatar")
    raw_banner = user.get("web_banner")

    char_image = raw_avatar if (raw_avatar and raw_avatar.startswith("http")) else (
        f"/api/get_tg_image/{raw_avatar}" if raw_avatar else get_character_image(user.get("character_name")))
    banner_image = raw_banner if (raw_banner and raw_banner.startswith("http")) else (
        f"/api/get_tg_image/{raw_banner}" if raw_banner else get_character_image(user.get("character_name")))

    joined_date = format_timestamp(user.get("first_seen"))

    return {
        "status": "ok", "name": user.get("character_name"), "image": char_image, "banner": banner_image,
        "balance": user.get("balance", 0), "reputation": rep, "rep_title": get_reputation_title(rep, reg_name),
        "rep_level": rep_level,
        "messages_count": user.get("messages_count", 0),
        "warns": user.get("warns", 0),
        "joined_date": joined_date,
        "partner": user.get("partner_name") or "Нет",
        "is_admin": user_id == OWNER_ID or user.get("admin_rank") not in (None, "", "Игрок"),
        "chat_id": user.get("chat_id"), "app_status": app_status,
        "last_checkin": user.get("last_checkin", 0)
    }


@app.get("/api/get_invite")
async def get_invite(init_data: str):
    user_info = verify_telegram_data(init_data)
    if not user_info: raise HTTPException(status_code=403)

    try:
        # Создаем ОДНОРАЗОВУЮ ссылку
        link = await bot.create_chat_invite_link(
            chat_id=FLUD_CHAT_ID,
            member_limit=1
        )
        return {"status": "ok", "link": link.invite_link}
    except Exception as e:
        print(f"Ошибка создания ссылки: {e}")
        return {"status": "error", "message": f"Ошибка Telegram: {str(e)}"}


@app.get("/api/shop")
async def get_shop(init_data: str):
    user_info = verify_telegram_data(init_data)
    if not user_info: raise HTTPException(status_code=403)
    user = await get_active_user_profile(user_info['id'])
    rep = user.get("reputation", 0) if user else 0
    _, _, rep_discount = get_reputation_bonuses(rep)

    # Проверка скидки из рулетки
    roulette_discount = 0
    if user and user.get("discount_expires", 0) > int(time.time()):
        roulette_discount = user.get("discount_percent", 0)

    total_discount = max(rep_discount, roulette_discount)  # Берем лучшую скидку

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
            {"id": "web_avatar", "name": "Кастомная аватарка", "desc": "Уникальная иконка",
             "price": calc_price(PRICE_AVATAR)},
            {"id": "web_banner", "name": "Кастомный баннер", "desc": "Уникальный фон профиля",
             "price": calc_price(PRICE_BANNER)}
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
    elif data.item == "web_avatar":
        price = PRICE_AVATAR
    elif data.item == "web_banner":
        price = PRICE_BANNER
    if discount: price = int(price * (100 - discount) / 100)
    if user["balance"] < price: return {"status": "error", "message": "Недостаточно монет!"}

    if data.item == "role":
        await update_user(user["user_id"], chat_id, balance=user["balance"] - price, char_change_paid=1)
        msg = "Смена персонажа куплена. Выберите её в боте."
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
    elif data.item in ["web_avatar", "web_banner"]:
        return {"status": "upload_ready", "message": "Выберите фото.", "type": data.item}

    return {"status": "ok", "message": msg}


@app.post("/api/upload_image")
async def upload_image(init_data: str = Form(...), image_type: str = Form(...), file: UploadFile = File(...)):
    user_info = verify_telegram_data(init_data)
    if not user_info: raise HTTPException(status_code=403)

    user_id = user_info['id']
    content = await file.read()
    user = await get_active_user_profile(user_id)
    if not user: return {"status": "error", "message": "Профиль не найден."}

    chat_id = user.get("chat_id", 0)
    rep = user.get("reputation", 0)
    _, _, discount = get_reputation_bonuses(rep)
    price = PRICE_AVATAR if image_type == "web_avatar" else PRICE_BANNER
    if discount: price = int(price * (100 - discount) / 100)
    if user["balance"] < price: return {"status": "error", "message": "Недостаточно монет!"}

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

        await update_user(user_id, chat_id, balance=user["balance"] - price, **{field: file_id})

        try:
            await asyncio.sleep(3)
            await msg.delete()
        except Exception as delete_err:
            print(f"Не удалось удалить сообщение: {delete_err}")

        return {"status": "ok", "message": "Успешно сохранено!"}

    except TelegramForbiddenError:
        return {"status": "error", "message": "Бот заблокирован. Разблокируйте его и нажмите /start."}
    except TelegramBadRequest as e:
        print(f"Ошибка Telegram API: {e}")
        return {"status": "error", "message": f"Ошибка Telegram: {e}"}
    except Exception as e:
        print(f"Системная ошибка: {e}")
        return {"status": "error", "message": f"Системная ошибка: {str(e)}"}


RANK_DISPLAY = {
    "owner":     {"icon": "👑", "name": "Владелец",       "css": "owner-card-glow",     "title": "Основатель проекта"},
    "coowner":   {"icon": "⭐️", "name": "Совладелец",     "css": "coowner-card-glow",   "title": "Первый советник"},
    "headadmin": {"icon": "⚜️", "name": "Гл. Админ",      "css": "headadmin-card-glow", "title": "Верховный страж"},
    "admin":     {"icon": "🛡", "name": "Админ",          "css": "admin-card-glow",     "title": ""},
    "moderator": {"icon": "🛡", "name": "Модератор",       "css": "admin-card-glow",     "title": ""},
    "jrmod":     {"icon": "🛡", "name": "Мл. Модератор",   "css": "admin-card-glow",     "title": ""},
    "trainee":   {"icon": "🎓", "name": "Стажёр",          "css": "admin-card-glow",     "title": ""},
}


@app.get("/api/characters")
async def get_characters(init_data: str):
    user_info = verify_telegram_data(init_data)
    if not user_info: raise HTTPException(status_code=403)

    chat_id = FLUD_CHAT_ID
    taken = await get_taken_characters(chat_id)

    all_users = await fetch_all(
        "SELECT user_id, character_name, admin_rank, admin_since, first_seen, last_msg_time, "
        "title, reputation, partner_name, is_married, msgs_week "
        "FROM users WHERE chat_id = ? AND character_name IS NOT NULL AND character_name != ''",
        (chat_id,)
    )

    admins_list = []
    users_list = []
    now_ts = time.time()

    for a in all_users:
        char = a["character_name"]

        # Безопасное получение региона
        reg_info = find_region_by_character(char)
        reg_name = "Тейват"
        if reg_info and len(reg_info) > 1:
            parts = reg_info[1].split(" ", 1)
            if len(parts) > 1:
                reg_name = parts[1]
            else:
                reg_name = parts[0]

        # ФИКС КАРТИНОК: Если это file_id, оборачиваем в наш API
        img_val = get_character_image(char)
        if img_val and not img_val.startswith("http"):
            img_val = f"/api/get_tg_image/{img_val}"

        rank_key = a.get("admin_rank") or ""
        rank_info = RANK_DISPLAY.get(rank_key)

        user_data = {
            "name": char,
            "user_id": a["user_id"],
            "rank": rank_key,
            "rank_name": rank_info["name"] if rank_info else "Игрок",
            "rank_icon": rank_info["icon"] if rank_info else "👤",
            "rank_css": rank_info["css"] if rank_info else "user-card-glow",
            "rank_title": rank_info["title"] if rank_info else "",
            "title": a.get("title", "") or "",
            "admin_since": format_timestamp(a.get("admin_since")),
            "joined": format_timestamp(a.get("first_seen")),
            "image": img_val,  # <--- ТУТ БУДЕТ РАБОЧАЯ ССЫЛКА
            "is_online": (now_ts - (a.get("last_msg_time") or 0)) < 900,
            "reputation": a.get("reputation") or 0,
            "region": reg_name,
            "partner": a.get("partner_name") or "",
            "is_married": a.get("is_married", 0),
            "msgs_week": a.get("msgs_week") or 0,
        }

        if rank_info:
            admins_list.append(user_data)
        else:
            users_list.append(user_data)

    # Владелец — если его нет в базе
    if not any(a['user_id'] == OWNER_ID for a in admins_list):
        owner_data = await fetch_all(
            "SELECT character_name, last_msg_time, first_seen FROM users WHERE user_id = ? AND chat_id = ?",
            (OWNER_ID, chat_id))
        if owner_data and owner_data[0]["character_name"]:
            char = owner_data[0]["character_name"]
            img_val = get_character_image(char)
            if img_val and not img_val.startswith("http"):
                img_val = f"/api/get_tg_image/{img_val}"

            reg_info = find_region_by_character(char)
            admins_list.append({
                "name": char,
                "user_id": OWNER_ID,
                "rank": "owner",
                "rank_name": "Владелец",
                "rank_icon": "👑",
                "rank_css": "owner-card-glow",
                "rank_title": "Основатель проекта",
                "title": "",
                "admin_since": format_timestamp(owner_data[0].get("first_seen")),
                "joined": format_timestamp(owner_data[0].get("first_seen")),
                "image": img_val,
                "is_online": (now_ts - (owner_data[0].get("last_msg_time") or 0)) < 900,
                "reputation": 0,
                "region": reg_info[1].split(" ", 1)[1] if reg_info and len(reg_info) > 1 else "Тейват",
                "partner": "",
                "is_married": 0,
                "msgs_week": 0,
            })

    result = []
    for reg_key, reg_name in REGIONS.items():
        chars = []
        for name in get_characters_by_region(reg_key):
            img_val = get_character_image(name)
            if img_val and not img_val.startswith("http"):
                img_val = f"/api/get_tg_image/{img_val}"
            chars.append({"name": name, "taken": name in taken, "image": img_val})
        if chars:
            result.append({"region": reg_name, "chars": chars})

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

    existing_app = await fetch_all("SELECT status FROM applications WHERE user_id = ? AND chat_id = ?",
                                   (user_id, chat_id))
    if existing_app:
        status = existing_app[0]['status']
        if status == 'pending':
            return {"status": "error", "message": "Вы уже подали анкету."}
        elif status == 'accepted':
            return {"status": "error", "message": "Ваша анкета уже принята!"}

    if data.character_name:
        await update_user(user_id, chat_id, character_name=data.character_name)

    await save_application(user_id, chat_id, data.character_name, data.age, data.experience, data.about, data.timezone,
                           "Нет", "", data.activity, data.source)
    await update_user(user_id, chat_id, first_seen=int(time.time()))

    admins = await get_trusted_admins()
    if OWNER_ID not in admins:
        admins.append(OWNER_ID)

    text = (
        f"📥 <b>НОВАЯ АНКЕТА (Mini App)</b>\n\n"
        f"👤 <b>Пользователь:</b> <a href='tg://user?id={user_id}'>{user_info.get('first_name')}</a>\n"
        f"🎭 <b>Роль:</b> {data.character_name}\n"
        f"🎂 <b>Возраст:</b> {data.age}\n"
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

    for admin in admins:
        try:
            await bot.send_message(admin, text, parse_mode="HTML", reply_markup=b.as_markup())
        except Exception as e:
            print(f"ОШИБКА ОТПРАВКИ АНКЕТЫ АДМИНУ {admin}: {e}")

    return {"status": "ok", "message": "Анкета отправлена!"}


import random


@app.post("/api/roulette/spin")
async def spin_roulette(data: BuyData):
    user_info = verify_telegram_data(data.initData)
    if not user_info: raise HTTPException(status_code=403)

    user = await get_active_user_profile(user_info['id'])
    if not user: return {"status": "error", "message": "Профиль не найден"}

    if user["balance"] < 2000:
        return {"status": "error", "message": "Недостаточно монет! Нужно 2000."}

    new_balance = user["balance"] - 2000
    chat_id = user.get("chat_id", 0)

    # 8 секторов — фиксированный порядок (совпадает с CSS conic-gradient)
    prizes = [
        {"type": "coins", "val": 500,  "text": "💰 500 монет",          "weight": 20},
        {"type": "empty",              "text": "😔 Пусто",              "weight": 20},
        {"type": "coins", "val": 1000, "text": "💰 1000 монет",         "weight": 15},
        {"type": "empty",              "text": "😔 Пусто",              "weight": 15},
        {"type": "coins", "val": 5000, "text": "🎉 Джекпот! 5000",      "weight": 3},
        {"type": "empty",              "text": "😔 Пусто",              "weight": 12},
        {"type": "discount", "val": 20,"text": "🏷 Скидка 20%",         "weight": 7},
        {"type": "clean",              "text": "🛡 Защита от чистки 7д", "weight": 8},
    ]

    choices = []
    for i, p in enumerate(prizes):
        choices.extend([i] * p["weight"])

    prize_index = random.choice(choices)
    result = prizes[prize_index]
    expires = int(time.time()) + 86400

    if result["type"] == "coins":
        new_balance += result["val"]
        await update_user(user["user_id"], chat_id, balance=new_balance)
    elif result["type"] == "discount":
        await update_user(user["user_id"], chat_id, balance=new_balance,
                          discount_expires=expires, discount_percent=result["val"])
    elif result["type"] == "clean":
        prot_expires = int(time.time()) + (86400 * 7)
        await update_user(user["user_id"], chat_id, balance=new_balance, clean_prot_expires=prot_expires)
    else:
        await update_user(user["user_id"], chat_id, balance=new_balance)

    # Сохраняем в историю
    try:
        await add_roulette_history(
            user["user_id"], chat_id, result["text"],
            result["type"], result.get("val", 0)
        )
    except Exception as e:
        print(f"Ошибка сохранения истории рулетки: {e}")

    return {
        "status": "ok",
        "prize_index": prize_index,
        "result": result,
        "new_balance": new_balance
    }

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

@app.get("/api/roulette/history")
async def get_roulette_history_api(init_data: str):
    user_info = verify_telegram_data(init_data)
    if not user_info: raise HTTPException(status_code=403)

    chat_id = FLUD_CHAT_ID
    history = await get_roulette_history(chat_id, limit=10)

    return {
        "items": [
            {
                "name": h.get("character_name") or "Игрок",
                "text": h["prize_text"],
                "type": h["prize_type"],
                "time": datetime.fromtimestamp(h["created_at"]).strftime("%H:%M"),
            }
            for h in history
        ]
    }
from fastapi.responses import FileResponse

# Главная страница
@app.get("/")
async def serve_index():
    return FileResponse("webapp/index.html")

# Раздача остальных файлов (css, js)
app.mount("/", StaticFiles(directory="webapp"), name="webapp")