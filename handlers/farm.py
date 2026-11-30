import time
import random
from aiogram import types, F
from aiogram.filters import Command
from aiogram.utils.keyboard import InlineKeyboardBuilder
from aiogram.exceptions import TelegramBadRequest

from bot_instance import bot, dp
from db import get_user, update_user
from constants import DIV
from callbacks import MenuCB

# ===== НАСТРОЙКИ =====
FARM_COOLDOWN = 3600  # кулдаун между сборами (1 час)

FARM_REWARDS = [
    (1000, 1200, 40),
    (1200, 1500, 30),
    (1500, 1800, 15),
    (1800, 2200, 10),
    (2200, 2600, 4),
    (2600, 3000, 1),
]


def _roll_reward() -> int:
    ranges = [(lo, hi) for lo, hi, _ in FARM_REWARDS]
    weights = [w for _, _, w in FARM_REWARDS]
    lo, hi = random.choices(ranges, weights=weights, k=1)[0]
    return random.randint(lo, hi)


def get_farm_text_and_kb(user, last_reward: int | None = None):
    now = int(time.time())
    last = user.get("farm_last_click") or 0
    cooldown_left = last + FARM_COOLDOWN - now

    text = f"🌾 <b>ФЕРМА ОБИТЕЛИ</b>\n{DIV}\n\n"
    b = InlineKeyboardBuilder()

    if cooldown_left > 0:
        if last_reward is not None:
            text += f"🎉 Ты собрал урожай и получил <b>{last_reward} монет</b>!\n\n"
        minutes = max(1, cooldown_left // 60)
        text += f"⏳ Ферма отдыхает... Возвращайся через <b>{minutes} мин.</b>"
    else:
        text += (
            "🌱 Нажми на кнопку ниже, чтобы собрать урожай!\n\n"
            "💰 Возможная награда: <b>1000 – 3000</b> монет\n"
            "<i>Чем больше сумма — тем реже она выпадает</i>"
        )
        b.button(text="🧺 Собрать урожай", callback_data="farm_collect")

    b.button(
        text="‹ Назад в меню",
        callback_data=MenuCB(action="menu", owner_id=user["user_id"])
    )
    b.adjust(1)
    return text, b.as_markup()


# Безопасное редактирование (если меню с картинкой - удалит и отправит текст)
async def safe_edit(query: types.CallbackQuery, text: str, kb):
    try:
        await query.message.edit_text(text, reply_markup=kb, parse_mode="HTML")
    except TelegramBadRequest as e:
        if "message is not modified" in str(e):
            return
        # Если это фото или другая ошибка - удаляем и шлем заново
        try:
            await query.message.delete()
        except Exception:
            pass
        await query.bot.send_message(chat_id=query.message.chat.id, text=text, reply_markup=kb, parse_mode="HTML")
    except Exception:
        pass


@dp.callback_query(MenuCB.filter(F.action == "farm"))
async def cb_farm_menu(query: types.CallbackQuery, callback_data: MenuCB):
    if query.from_user.id != callback_data.owner_id:
        return await query.answer("⚠️ Это чужое меню!", show_alert=True)

    user = await get_user(query.from_user.id, query.message.chat.id)
    if not user:
        return await query.answer("❌ Ошибка: пользователь не найден.", show_alert=True)

    text, kb = get_farm_text_and_kb(user)
    await safe_edit(query, text, kb)
    await query.answer()  # Обязательно убираем часики загрузки


@dp.message(Command("farm"))
async def cmd_farm(message: types.Message):
    user = await get_user(message.from_user.id, message.chat.id)
    if not user:
        return
    text, kb = get_farm_text_and_kb(user)
    await message.answer(text, reply_markup=kb, parse_mode="HTML")


@dp.callback_query(F.data == "farm_collect")
async def cb_collect(query: types.CallbackQuery):
    if not query.message:
        return await query.answer()

    user = await get_user(query.from_user.id, query.message.chat.id)
    if not user:
        return await query.answer("❌ Ошибка.", show_alert=True)

    now = int(time.time())
    last = user.get("farm_last_click") or 0
    cooldown_left = last + FARM_COOLDOWN - now
    if cooldown_left > 0:
        minutes = max(1, cooldown_left // 60)
        return await query.answer(
            f"⏳ Урожай ещё не вырос! Через {minutes} мин.", show_alert=True
        )

    reward = _roll_reward()
    await update_user(
        user["user_id"],
        user["chat_id"],
        balance=(user["balance"] or 0) + reward,
        farm_last_click=now,
    )

    await query.answer(f"💰 +{reward} монет!", show_alert=True)

    user = await get_user(query.from_user.id, query.message.chat.id)
    text, kb = get_farm_text_and_kb(user, last_reward=reward)
    await safe_edit(query, text, kb)


# Защита от старых сообщений с кнопками старой фермы
@dp.callback_query(F.data.startswith("farm_plant") | F.data.startswith("farm_harvest_"))
async def cb_old_farm(query: types.CallbackQuery):
    await query.answer("⚠️ Ферма обновлена! Открой её заново из меню.", show_alert=True)