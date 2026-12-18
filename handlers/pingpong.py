from aiogram import types, F
from aiogram.filters import Command, StateFilter
from starlette.types import StatefulLifespan

from bot_instance import dp

@dp.message(StateFilter(None), F.text.lower() == "пинг")
async def word_ping(message: types.Message):
    await message.answer("Понг!")

@dp.message(StateFilter(None), F.text.lower() == "понг")
async def word_pong(message: types.Message):
    await message.answer("Пинг!")