import uvicorn
import hashlib
import hmac
import os
from urllib.parse import unquote
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional

from bot_instance import bot
from config import BOT_TOKEN, OWNER_ID, PRICE_ROLE_CHANGE, PRICE_REST, PRICE_CLEAN, PRICE_ELIXIR
from db import (
    get_user, update_user, fetch_all, get_rep_progress, get_guild, get_taken_characters
)
from helpers import get_reputation_bonuses, get_reputation_title, find_region_by_character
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


async def get_active_user_profile(user_id):
    """Ищет профиль пользователя с выбранным персонажем в любой группе, иначе возвращает глобальный"""
    user = await fetch_all(
        "SELECT * FROM users WHERE user_id = ? AND character_name IS NOT NULL AND character_name != '' ORDER BY last_msg_time DESC LIMIT 1",
        (user_id,)
    )
    if user:
        return user[0]
    return await get_user(user_id, 0)


@app.get("/api/profile")
async def get_profile(init_data: str):
    user_info = verify_telegram_data(init_data)
    if not user_info: raise HTTPException(status_code=403, detail="Invalid auth")

    user_id = user_info['id']
    user = await get_active_user_profile(user_id)

    if not user or not user.get("character_name"):
        return {"status": "no_char", "name": user_info.get('first_name', 'Игрок')}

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
        "name": user.get("character_name"),
        "balance": user.get("balance", 0),
        "reputation": rep,
        "rep_title": rep_title,
        "rep_level": rep_level,
        "resin": user.get("resin", 160),
        "primogems": user.get("primogems", 0),
        "guild": guild_name,
        "partner": partner_name,
        "is_admin": is_admin,
        "chat_id": user.get("chat_id")  # Возвращаем chat_id для правильной синхронизации
    }


@app.get("/api/shop")
async def get_shop(init_data: str):
    user_info = verify_telegram_data(init_data)
    if not user_info: raise HTTPException(status_code=403)

    user_id = user_info['id']
    user = await get_active_user_profile(user_id)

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

    user_id = user_info['id']
    user = await get_active_user_profile(user_id)

    if not user: return {"status": "error", "message": "Профиль не найден."}

    chat_id = user.get("chat_id", 0)  # Покупаем в том чате, где играет юзер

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
        await update_user(user_id, chat_id, balance=user["balance"] - price, char_change_paid=1)
        msg = "Смена персонажа куплена. Выберите её в боте."
    elif data.item == "rest":
        await update_user(user_id, chat_id, balance=user["balance"] - price, rest_active=1)
        msg = "Рест активирован."
    elif data.item == "clean":
        await update_user(user_id, chat_id, balance=user["balance"] - price, clean_exempt=1)
        msg = "Защита от чистки активирована."
    elif data.item == "elixir":
        if not user.get("partner_id"):
            return {"status": "error", "message": "У вас нет партнера."}
        partner = await get_user(user["partner_id"], chat_id)
        if partner:
            new_xp = (user.get("rel_xp", 0) + 50)
            await update_user(user_id, chat_id, balance=user["balance"] - price, rel_xp=new_xp)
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
                "image": CHARACTERS.get(name, {}).get("image", "")
            })
        if chars:
            result.append({"region": reg_name, "chars": chars})

    return {"regions": result}


app.mount("/", StaticFiles(directory="webapp", html=True), name="webapp")