import uvicorn
import hashlib
import hmac
import os
import logging
from urllib.parse import unquote
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from bot_instance import bot
from config import BOT_TOKEN, OWNER_ID, PRICE_ROLE_CHANGE, PRICE_REST, PRICE_CLEAN, PRICE_ELIXIR
from db import (
    get_user, update_user, fetch_all, fetch_one, get_rep_progress, get_taken_characters,
    update_resin, save_application, get_trusted_admins
)
from helpers import get_reputation_bonuses, get_reputation_title, find_region_by_character
from characters import REGIONS, get_characters_by_region, CHARACTERS

app = FastAPI()
logger = logging.getLogger("uvicorn.error")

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


async def get_custom_image(char_name):
    # Сначала ищем в кастомных фото
    row = await fetch_one("SELECT image_url FROM char_photos WHERE name = ?", (char_name,))
    if row and row["image_url"]:
        return row["image_url"]
    # Потом в кастомных персонажах
    row = await fetch_one("SELECT image_url FROM custom_chars WHERE name = ?", (char_name,))
    if row and row["image_url"]:
        return row["image_url"]
    # Если нет, берем стандартную
    data = CHARACTERS.get(char_name)
    if data: return data["image"]
    return "https://genshin.jmp.blue/characters/aether/portrait"


@app.get("/api/profile")
async def get_profile(init_data: str):
    user_info = verify_telegram_data(init_data)
    if not user_info: raise HTTPException(status_code=403)

    user_id = user_info['id']
    user = await get_active_user_profile(user_id)

    if not user or not user.get("character_name"):
        return {"status": "no_char", "name": user_info.get('first_name', 'Игрок')}

    chat_id = user.get("chat_id", 0)

    # Пересчитываем смолу
    actual_resin = await update_resin(user_id, chat_id)

    rep = user.get("reputation", 0) or 0
    rep_level, _, _ = get_rep_progress(rep)
    reg_info = find_region_by_character(user.get("character_name"))
    reg_name = reg_info[1].split(" ", 1)[1] if reg_info else "Тейват"
    rep_title = get_reputation_title(rep, reg_name)

    char_name = user.get("character_name")
    char_image = await get_custom_image(char_name)

    return {
        "status": "ok",
        "name": char_name,
        "image": char_image,
        "balance": user.get("balance", 0),
        "reputation": rep,
        "rep_title": rep_title,
        "rep_level": rep_level,
        "resin": actual_resin,
        "partner": user.get("partner_name") or "Нет",
        "is_admin": user_id == OWNER_ID or user.get("admin_rank") not in (None, "", "Игрок"),
        "chat_id": chat_id
    }


@app.get("/api/shop")
async def get_shop(init_data: str):
    user_info = verify_telegram_data(init_data)
    if not user_info: raise HTTPException(status_code=403)

    user = await get_active_user_profile(user_info['id'])
    rep = user.get("reputation", 0) if user else 0
    _, _, discount = get_reputation_bonuses(rep)

    def calc_price(price):
        return int(price * (100 - discount) / 100) if discount else price

    return {
        "balance": user.get("balance", 0) if user else 0,
        "discount": discount,
        "items": [
            {"id": "role", "name": "Смена персонажа", "desc": "Выбор новой роли",
             "price": calc_price(PRICE_ROLE_CHANGE)},
            {"id": "rest", "name": "Рест", "desc": "Защита от авто-чистки", "price": calc_price(PRICE_REST)},
            {"id": "clean", "name": "Чистка", "desc": "Освобождение от чистки", "price": calc_price(PRICE_CLEAN)},
            {"id": "elixir", "name": "Эликсир Любви", "desc": "Опыт для отношений", "price": calc_price(PRICE_ELIXIR)}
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

    if discount: price = int(price * (100 - discount) / 100)

    if user["balance"] < price:
        return {"status": "error", "message": "Недостаточно монет!"}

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
            msg = "Эликсир выпит. +50 XP к отношениям."

    return {"status": "ok", "message": msg}


@app.get("/api/characters")
async def get_characters(init_data: str):
    user_info = verify_telegram_data(init_data)
    if not user_info: raise HTTPException(status_code=403)

    user = await get_active_user_profile(user_info['id'])
    chat_id = user.get("chat_id", 0) if user else 0
    taken = await get_taken_characters(chat_id)

    result = []
    for reg_key, reg_name in REGIONS.items():
        chars = []
        for name in get_characters_by_region(reg_key):
            chars.append({
                "name": name,
                "taken": name in taken,
                "image": await get_custom_image(name)
            })
        if chars:
            result.append({"region": reg_name, "chars": chars})

    return {"regions": result}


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
    if not user_info: raise HTTPException(status_code=403)

    user_id = user_info['id']
    try:
        await save_application(
            user_id, 0, "Не выбран", data.age, data.experience, data.about,
            data.timezone, "Нет", "", data.activity, data.source
        )
        await update_user(user_id, 0, first_seen=1)

        admins = await get_trusted_admins()
        if OWNER_ID not in admins: admins.append(OWNER_ID)

        text = (
            f"<b>НОВАЯ АНКЕТА (Mini App)</b>\n"
            f"User ID: <code>{user_id}</code>\n"
            f"Возраст: {data.age}\n"
            f"Опыт: {data.experience[:200]}\n"
            f"О себе: {data.about[:200]}\n"
            f"Источник: {data.source}"
        )
        for admin in admins:
            try:
                await bot.send_message(admin, text, parse_mode="HTML")
            except Exception as e:
                logger.error(f"Ошибка отправки анкеты админу {admin}: {e}")

        return {"status": "ok", "message": "Анкета отправлена!"}
    except Exception as e:
        logger.error(f"Ошибка сохранения анкеты: {e}")
        return {"status": "error", "message": "Ошибка сервера при отправке."}


app.mount("/", StaticFiles(directory="webapp", html=True), name="webapp")