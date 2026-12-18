from aiogram import types, F
from aiogram.filters import Command, StateFilter
from sentry_sdk.ai.utils import target_role, parse_data_uri

from bot_instance import dp
from helpers import esc

@dp.message (StateFilter(None), Command("дурка", prefix="/!"))
async def cmd_durka(message: types.Message):
    if not message.reply_to_message:
        return await message.answer("❌ Ответьте на сообщение игрока, чтобы использовать команду.")
    target_user=None
    target_username=None
    if message.reply_to_message and message.reply_to_message.from_user:
        target_user = message.reply_to_message.from_user
    elif message.entities:
        for entity in message.entities:
            if entity.type == "text_mention" and entity.user:
                target_user = entity.user
                break
            if entity.type == "mention":
                uname = message.text[entity.offset + 1: entity.offset + entity.length]
                target_username = uname
                break

    if not target_user and not target_username:
        return await message.answer(
            "Ответь на сообщение пользователя или напиши <code>Дурка @юзернейм</code>", parse_mode="HTML"
        )
    if target_user:
        name = esc(target_user.first_name)
        mention = f'<a href="tg://user?id={target_user.id}">{name}</a>'
    else:
        mention = f"@{esc(target_username)}"
    await message.answer(
        f"Отправляем {mention} в дурку на лечение!",
        parse_mode="HTML"
    )