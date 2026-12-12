import time
from aiogram import types
from aiogram.filters import Command
from bot_instance import dp
from config import OWNER_ID
from db import get_user, update_user
from helpers import esc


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