import json
import time
from datetime import datetime, timezone
from aiogram import types, F
from aiogram.filters import Command
from aiogram.utils.keyboard import InlineKeyboardBuilder

from bot_instance import bot, dp
from db import get_user, update_user
from constants import DIV
from callbacks import MenuCB

GROW_TIME = 3600  # 1 час
SEED_COST = 500
HARVEST_REWARD = 1500


def get_farm_text_and_kb(user):
    plots = json.loads(user.get("farm_plots", "[]"))
    now = int(time.time())
    text = f"🌾 <b>ФЕРМА ОБИТЕЛИ</b>\n{DIV}\n\n"

    b = InlineKeyboardBuilder()

    if not plots:
        text += "У вас пока нет грядок. Купите семена и посадите!"
    else:
        for i, p in enumerate(plots):
            time_left = p["plant_time"] + GROW_TIME - now
            if time_left > 0:
                minutes = max(1, time_left // 60)
                text += f"🌿 Грядка {i + 1}: Растет... (осталось {minutes} мин.)\n"
            else:
                text += f"🌟 Грядка {i + 1}: <b>Готово к сбору!</b>\n"
                b.button(text=f"🧺 Собрать урожай", callback_data=f"farm_harvest_{i}")

        if len(plots) < 3:
            b.button(text=f"🌱 Посадить еще ({SEED_COST} монет)", callback_data="farm_plant")

    b.button(text="‹ Назад в меню", callback_data=MenuCB(action="menu", owner_id=user["user_id"]))
    b.adjust(1)
    return text, b.as_markup()


@dp.callback_query(MenuCB.filter(F.action == "farm"))
async def cb_farm_menu(query: types.CallbackQuery, callback_data: MenuCB):
    if query.from_user.id != callback_data.owner_id: return
    user = await get_user(query.from_user.id, query.message.chat.id)
    text, kb = get_farm_text_and_kb(user)
    await query.message.edit_text(text, reply_markup=kb, parse_mode="HTML")


@dp.message(Command("farm"))
async def cmd_farm(message: types.Message):
    user = await get_user(message.from_user.id, message.chat.id)
    if not user: return
    text, kb = get_farm_text_and_kb(user)
    await message.answer(text, reply_markup=kb, parse_mode="HTML")


@dp.callback_query(F.data == "farm_plant")
async def cb_plant(query: types.CallbackQuery):
    user = await get_user(query.from_user.id, query.message.chat.id)
    plots = json.loads(user.get("farm_plots", "[]"))

    if len(plots) >= 3:
        return await query.answer("У вас максимум 3 грядки!", show_alert=True)
    if user["balance"] < SEED_COST:
        return await query.answer("Недостаточно монет!", show_alert=True)

    plots.append({"plant_time": int(time.time())})
    await update_user(user["user_id"], user["chat_id"], balance=user["balance"] - SEED_COST,
                      farm_plots=json.dumps(plots))

    await query.answer("Семена посажены!")
    user = await get_user(query.from_user.id, query.message.chat.id)
    text, kb = get_farm_text_and_kb(user)
    await query.message.edit_text(text, reply_markup=kb, parse_mode="HTML")


@dp.callback_query(F.data.startswith("farm_harvest_"))
async def cb_harvest(query: types.CallbackQuery):
    idx = int(query.data.replace("farm_harvest_", ""))
    user = await get_user(query.from_user.id, query.message.chat.id)
    plots = json.loads(user.get("farm_plots", "[]"))

    if idx >= len(plots):
        return await query.answer("Ошибка.", show_alert=True)

    p = plots[idx]
    now = int(time.time())
    if now < p["plant_time"] + GROW_TIME:
        return await query.answer("Урожай еще не созрел!", show_alert=True)

    plots.pop(idx)
    await update_user(user["user_id"], user["chat_id"], balance=user["balance"] + HARVEST_REWARD,
                      farm_plots=json.dumps(plots))

    await query.answer(f"Вы собрали урожай и получили {HARVEST_REWARD} монет!")
    user = await get_user(query.from_user.id, query.message.chat.id)
    text, kb = get_farm_text_and_kb(user)
    await query.message.edit_text(text, reply_markup=kb, parse_mode="HTML")