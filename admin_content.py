from aiogram import types
from aiogram.filters import Command
from bot_instance import bot, dp
from config import OWNER_ID
from db import execute
import time


@dp.message(Command("addunion"))
async def cmd_addunion(message: types.Message):
    if message.from_user.id != OWNER_ID: return
    # Формат: /addunion Название | Описание | Ссылка_на_фото | Ссылка_на_канал
    try:
        parts = message.text.replace("/addunion", "").strip().split("|")
        if len(parts) < 4: raise ValueError
        name, desc, img, link = [p.strip() for p in parts]

        await execute(
            "INSERT INTO unions (name, description, image, owner_name, link) VALUES (?, ?, ?, 'Владелец', ?)",
            (name, desc, img, link)
        )
        await message.reply("✅ Союз добавлен!")
    except Exception:
        await message.reply("❌ Формат: /addunion Название | Описание | URL_фото | URL_канала")


@dp.message(Command("addnews"))
async def cmd_addnews(message: types.Message):
    if message.from_user.id != OWNER_ID: return
    # Формат: /addnews Заголовок | Текст | URL_фото (или оставь пустым)
    try:
        parts = message.text.replace("/addnews", "").strip().split("|")
        if len(parts) < 2: raise ValueError
        title = parts[0].strip()
        content = parts[1].strip()
        image = parts[2].strip() if len(parts) > 2 else ""

        await execute(
            "INSERT INTO project_news (title, content, image, created_at) VALUES (?, ?, ?, ?)",
            (title, content, image, int(time.time()))
        )
        await message.reply("✅ Новость добавлена!")
    except Exception:
        await message.reply("❌ Формат: /addnews Заголовок | Текст | URL_фото (ссылка на фото необязательна)")


@dp.message(Command("delunion"))
async def cmd_delunion(message: types.Message):
    if message.from_user.id != OWNER_ID: return

    arg = message.text.replace("/delunion", "").strip()
    if not arg:
        return await message.reply(
            "❌ Используй: `/delunion Название` или `/delunion ID`\n(Например: `/delunion 1` или `/delunion Союз Тейвата`)",
            parse_mode="Markdown")

    if arg.isdigit():
        await execute("DELETE FROM unions WHERE id = ?", (int(arg),))
    else:
        await execute("DELETE FROM unions WHERE name = ?", (arg,))

    await message.reply(f"✅ Союз `{arg}` удален (если он существовал).", parse_mode="Markdown")


@dp.message(Command("delnews"))
async def cmd_delnews(message: types.Message):
    if message.from_user.id != OWNER_ID: return

    arg = message.text.replace("/delnews", "").strip()
    if not arg.isdigit():
        return await message.reply("❌ Укажи ID новости (цифру).")

    await execute("DELETE FROM project_news WHERE id = ?", (int(arg),))
    await message.reply("✅ Новость удалена.")