import random
from aiogram import random
from aiogram.filters import Command
from bot_instance import dp
@dp.message(Command("кубик", "dice"))
async def cmd_dice (message: types.Message):
    number = random.randint(1, 6)
    faces = {
        1: "⚀",
        2: "⚁",
        3: "⚂",
        4: "⚃",
        5: "⚄",
        6: "⚅"
    }
    face = faces[number]
    await message.answer(
        f"🎲 <b>{message.from_user.first_name}</b> бросает кубик...\n\n"
        f"{face} Выпало число: <b>{number}</b>", parse_mode="HTML"
    )