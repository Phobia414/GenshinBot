import uvicorn
import hashlib
import hmac
import os
from urllib.parse import unquote
from fastapi import FastAPI, Request, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, Dict, Any

from bot_instance import bot
from config import BOT_TOKEN, OWNER_ID, PRICE_ROLE_CHANGE, PRICE_REST, PRICE_CLEAN, PRICE_ELIXIR

# ИСПРАВЛЕНИЕ: Перенесли get_rep_progress и get_rep_level в импорт из db
from db import (
    get_user, update_user, create_user, get_trusted_admins,
    fetch_all, get_rep_progress, get_rep_level, get_guild, get_taken_characters
)
from helpers import (
    get_reputation_bonuses, get_reputation_title,
    find_region_by_character, user_display_name
)
from characters import REGIONS, get_characters_by_region, CHARACTERS

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def verify_telegram_data(init_data: str) -> dict:
    try:
        parsed_data = dict(unquote(x).split('=') for x in init_data.split('&'))
        if "hash" not in parsed_data:
            return None
        hash_val = parsed_data.pop("hash")
        data_check_string = "\n".join(f"{k}={v}" for k, v in sorted(parsed_data.items()))
        secret_key = hmac.new(b"WebAppData", BOT_TOKEN.encode(), hashlib.sha256).digest()
        calculated_hash = hmac.new(secret_key, data_check_string.encode(), hashlib.sha256).hexdigest()
        if calculated_hash == hash_val:
            import json
            user_data = json.loads(parsed_data["user"])
            return user_data
    except Exception as e:
        print(f"Ошибка валидации: {e}")
    return None


# --- ЭНДПОИНТЫ ---

@app.get("/api/profile")
async def get_profile(init_data: str):
    user_info = verify_telegram_data(init_data)
    if not user_info: raise HTTPException(status_code=403, detail="Invalid auth")

    user_id = user_info['id']
    chat_id = 0  # Глобальный профиль

    user = await get_user(user_id, chat_id)
    if not user:
        return {"status": "no_char", "name": user_info.get('first_name', 'Игрок')}

    # Получаем доп. данные
    g = await get_guild(user["guild_id"]) if user.get("guild_id") else None
    guild_name = g["name"] if g else "Нет"

    partner_name = user.get("partner_name") or "Нет"

    rep = user.get("reputation", 0) or 0
    rep_level, _, _ = get_rep_progress(rep)
    reg_info = find_region_by_character(user.get("character_name"))
    reg_name = reg_info[1].split(" ", 1)[1] if reg_info else "Тейват"
    rep_title = get_reputation_title(rep, reg_name)

    is_admin = user_id == OWNER_ID or user.get("admin_rank") not in (None, "", "Игрок")

    return {
        "status": "ok",
        "name": user.get("character_name") or user_info.get('first_name', 'Игрок'),
        "balance": user.get("balance", 0),
        "reputation": rep,
        "rep_title": rep_title,
        "rep_level": rep_level,
        "resin": user.get("resin", 160),
        "primogems": user.get("primogems", 0),
        "guild": guild_name,
        "partner": partner_name,
        "is_admin": is_admin
    }


@app.get("/api/shop")
async def get_shop(init_data: str):
    user_info = verify_telegram_data(init_data)
    if not user_info: raise HTTPException(status_code=403)

    user_id = user_info['id']
    user = await get_user(user_id, 0)

    rep = user.get("reputation", 0) if user else 0
    _, _, discount = get_reputation_bonuses(rep)

    def calc_price(price):
        return int(price * (100 - discount) / 100) if discount else price

    return {
        "balance": user.get("balance", 0) if user else 0,
        "discount": discount,
        "items": [
            {"id": "role", "name": "🎭 Смена персонажа", "desc": "Выбор новой роли",
             "price": calc_price(PRICE_ROLE_CHANGE), "base_price": PRICE_ROLE_CHANGE},
            {"id": "rest", "name": "😴 Рест", "desc": "Защита от авто-чистки", "price": calc_price(PRICE_REST),
             "base_price": PRICE_REST},
            {"id": "clean", "name": "🧹 Чистка", "desc": "Освобождение от чистки", "price": calc_price(PRICE_CLEAN),
             "base_price": PRICE_CLEAN},
            {"id": "elixir", "name": "🧪 Эликсир Любви", "desc": "Опыт для отношений", "price": calc_price(PRICE_ELIXIR),
             "base_price": PRICE_ELIXIR}
        ]
    }


class BuyData(BaseModel):
    initData: str
    item: str


@app.post("/api/buy")
async def buy_item(data: BuyData):
    user_info = verify_telegram_data(data.initData)
    if not user_info: raise HTTPException(status_code=403)

    user_id = user_info['id']
    chat_id = 0
    user = await get_user(user_id, chat_id)
    if not user: return {"status": "error", "message": "Профиль не найден. Зайдите в бота."}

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

    if discount: price = int(price * (100 - discount) / 100)

    if user["balance"] < price:
        return {"status": "error", "message": "Недостаточно монет!"}

    # Списание и выдача
    if data.item == "role":
        await update_user(user_id, chat_id, balance=user["balance"] - price, char_change_paid=1)
        msg = "Смена персонажа куплена! Выберите её в боте через /start."
    elif data.item == "rest":
        await update_user(user_id, chat_id, balance=user["balance"] - price, rest_active=1)
        msg = "Рест активирован."
    elif data.item == "clean":
        await update_user(user_id, chat_id, balance=user["balance"] - price, clean_exempt=1)
        msg = "Защита от чистки активирована."
    elif data.item == "elixir":
        if not user.get("partner_id"):
            return {"status": "error", "message": "У вас нет партнера!"}
        partner = await get_user(user["partner_id"], chat_id)
        if partner:
            new_xp = (user.get("rel_xp", 0) + 50)
            await update_user(user_id, chat_id, balance=user["balance"] - price, rel_xp=new_xp)
            await update_user(partner["user_id"], chat_id, rel_xp=partner.get("rel_xp", 0) + 50)
            msg = "Эликсир выпит! +50 XP к отношениям."

    return {"status": "ok", "message": msg}


@app.get("/api/characters")
async def get_characters(init_data: str):
    user_info = verify_telegram_data(init_data)
    if not user_info: raise HTTPException(status_code=403)

    taken = await get_taken_characters(0)

    result = []
    for reg_key, reg_name in REGIONS.items():
        chars = []
        for name in get_characters_by_region(reg_key):
            chars.append({
                "name": name,
                "taken": name in taken,
                "image": CHARACTERS.get(name, {}).get("image", "")
            })
        if chars:
            result.append({"region": reg_name, "chars": chars})

    return {"regions": result}


# --- АНКЕТЫ И АДМИНКА ---
class ApplicationData(BaseModel):
    initData: str
    age: str
    experience: str
    about: str
    timezone: str
    source: str
    activity: str


@app.post("/api/apply")
async def apply_form(data: ApplicationData):
    user_info = verify_telegram_data(data.initData)
    if not user_info: raise HTTPException(status_code=403, detail="Invalid auth")

    user_id = user_info['id']
    chat_id = 0

    from db import save_application
    await save_application(
        user_id, chat_id, "Не выбран", data.age, data.experience, data.about,
        data.timezone, "Нет", "", data.activity, data.source
    )
    await update_user(user_id, chat_id, first_seen=1)

    admins = await get_trusted_admins()
    if OWNER_ID not in admins: admins.append(OWNER_ID)

    text = (
        f"📩 <b>НОВАЯ АНКЕТА (Mini App)</b>\n"
        f"👤 <b>User ID:</b> <code>{user_id}</code>\n"
        f"🎂 Возраст: {data.age}\n"
        f"📖 Опыт: {data.experience[:200]}\n"
        f"🌟 О себе: {data.about[:200]}\n"
        f"📢 Источник: {data.source}"
    )
    for admin in admins:
        try:
            await bot.send_message(admin, text, parse_mode="HTML")
        except:
            pass

    return {"status": "ok", "message": "Анкета отправлена!"}


@app.get("/api/admin/apps")
async def get_admin_apps(init_data: str):
    user_info = verify_telegram_data(init_data)
    if not user_info: raise HTTPException(status_code=403)

    user_id = user_info['id']
    if user_id != OWNER_ID: return {"apps": []}

    apps = await fetch_all("SELECT user_id, age, experience, source FROM applications WHERE status = 'pending'")
    return {"apps": apps}


# Статика
app.mount("/", StaticFiles(directory="webapp", html=True), name="webapp")