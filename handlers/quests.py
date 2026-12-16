import time
import random
from aiogram import types, F
from aiogram.filters import Command
from aiogram.utils.keyboard import InlineKeyboardBuilder

from bot_instance import bot, dp
from constants import DIV
from db import get_user, update_user
from helpers import esc

QUEST_COOLDOWN = 3 * 3600     # кулдаун 3 часа
QUEST_DURATION = 2 * 3600     # время на выполнение 2 часа

REGION_ELEMENT = {
    "mondstadt": "Анемо", "liyue": "Гео", "inazuma": "Электро",
    "sumeru": "Дендро", "fontaine": "Гидро", "natlan": "Пиро",
    "snezhnaya": "Крио", "nodkrai": "Крио", "fatui": "Крио",
    "hexenzirkel": "Анемо", "shades": "Гео", "other": "Анемо",
}
SPECIAL_ELEMENT = {
    # Путешественники — универсалы
    "Итэр": "Универсал", "Люмин": "Универсал",

    # Явные стихии у NPC
    "Дурин": "Пиро",
    "Элой": "Крио",
    "Царица": "Крио",
    "Синьора": "Крио",

    # NPC без видения — физический урон
    "Паймон": "Физ", "Дайнслейф": "Физ", "Фанет": "Физ",
    "Икор": "Физ", "Толиндис": "Физ", "Рери": "Физ",

    # Фатуи-Предвестники
    "Сандроне": "Физ", "Пульчинелла": "Физ", "Панталоне": "Физ",
    "Дотторе": "Физ", "Капитано": "Физ", "Пьеро": "Физ",
    "Коломбина": "Физ",

    # Ведьмин круг
    "Алиса": "Физ", "Николь": "Физ", "Октавия": "Физ", "Иванова": "Физ",
    "Рэйндоттир": "Физ", "Барбелот": "Физ", "Андерсдоттер": "Физ",

    # Тени Фанеса
    "Асмодей": "Физ", "Астарот": "Физ", "Ронова": "Физ", "Набериус": "Физ",

    # NPC Снежной
    "Алёша": "Физ", "Одетта": "Физ", "Весна": "Физ", "Водяница": "Физ",
    "Валерий": "Физ", "Митя": "Физ", "Даника": "Физ", "Ной": "Физ",
}
CHARACTER_ELEMENT = {
    "Дилюк": "Пиро", "Кэйа": "Крио", "Эола": "Крио", "Розария": "Крио", "Диона": "Крио",
    "Фишль": "Электро", "Лиза": "Электро", "Барбара": "Гидро", "Мона": "Гидро", "Мика": "Крио",
    "Син Цю": "Гидро", "Сян Лин": "Пиро", "Чунь Юнь": "Крио", "Бэй Доу": "Электро", "Гань Юй": "Крио",
    "Ху Тао": "Пиро", "Янь Фэй": "Пиро", "Шэнь Хэ": "Крио", "Цици": "Крио",
    "Ёимия": "Пиро", "Кокоми": "Гидро", "Яэ Мико": "Электро", "Хэйдзо": "Анемо", "Тома": "Пиро",
    "Кирара": "Дендро", "Аяка Камисато": "Крио", "Аято Камисато": "Гидро",
    "Аль-Хайтам": "Дендро", "Тигнари": "Дендро", "Коллеи": "Дендро", "Нилу": "Гидро",
    "Сайно": "Электро", "Дори": "Электро", "Лайла": "Крио", "Фарузан": "Анемо",
    "Фурина": "Гидро", "Нёвиллет": "Гидро", "Лини": "Пиро", "Линнет": "Анемо",
    "Навия": "Гео", "Ризли": "Крио", "Шарлотта": "Крио", "Шеврёз": "Пиро", "Клоринда": "Электро",
    "Мавуика": "Пиро", "Муалани": "Гидро", "Кинич": "Дендро", "Часка": "Анемо",
    "Ситлали": "Крио", "Оророн": "Электро", "Иансан": "Электро",
    "Арлекино": "Пиро", "Тарталья": "Гидро", "Странник": "Анемо",
}

ELEMENTS = ["Пиро", "Гидро", "Анемо", "Электро", "Дендро", "Крио", "Гео"]
MONSTER_SLIME_NAMES = ["Слайм", "Большой слайм", "Крио слайм", "Электро слайм", "Пиро слайм", "Гидро слайм"]
MONSTER_HILI_NAMES = ["Хиличурл", "Хиличурл-воин", "Хиличурл-стрелок", "Хиличурл-берсерк", "Митачурл"]


def get_character_element(name):
    if not name:
        return "Анемо"
    if name in CHARACTER_ELEMENT:
        return CHARACTER_ELEMENT[name]
    try:
        from characters import get_character_region
        reg = get_character_region(name)
    except Exception:
        reg = "other"
    return REGION_ELEMENT.get(reg, "Анемо")


def _clear_quest_fields():
    return {
        "quest_type": "", "quest_target": 0, "quest_progress": 0, "quest_reward": 0,
        "quest_expires": 0, "quest_monster_hp": 0, "quest_monster_max_hp": 0,
        "quest_monster_name": "", "quest_monster_element": "",
    }


def generate_quest(user):
    qtype = random.choice(["msg", "sticker", "reply", "slime", "hilichurl"])

    if qtype == "msg":
        target = random.randint(10, 50)
        reward = random.randint(400, 1000)
        return {"type": "msg", "target": target, "reward": reward}

    if qtype == "sticker":
        target = random.randint(3, 10)
        reward = random.randint(300, 800)
        return {"type": "sticker", "target": target, "reward": reward}

    if qtype == "reply":
        target = random.randint(5, 20)
        reward = random.randint(300, 1000)
        return {"type": "reply", "target": target, "reward": reward}

    if qtype == "slime":
        element = random.choice(ELEMENTS)
        player_elem = get_character_element(user.get("character_name"))
        base = random.randint(3, 5)
        # Универсал, Нет и Физ — не штрафуются на слаймах
        same = (player_elem not in ("Универсал", "Нет", "Физ")) and (player_elem == element)
        attacks = base * 2 if same else base
        reward = random.randint(400, 1200)
        monster = random.choice(MONSTER_SLIME_NAMES) + f" ({element})"
        return {"type": "slime", "target": attacks, "reward": reward,
                "hp": attacks, "monster": monster, "element": element}

    # hilichurl
    attacks = random.randint(4, 7)
    reward = random.randint(500, 1200)
    monster = random.choice(MONSTER_HILI_NAMES)
    return {"type": "hilichurl", "target": attacks, "reward": reward,
            "hp": attacks, "monster": monster, "element": ""}


async def _progress_quest(user_id, chat_id, quest_type_match):
    """Инкрементит прогресс квеста. Возвращает True, если квест завершён."""
    user = await get_user(user_id, chat_id)
    if not user:
        return False
    if user.get("quest_type") != quest_type_match:
        return False

    now = int(time.time())
    expires = user.get("quest_expires", 0) or 0
    if expires and now > expires:
        await update_user(user_id, chat_id, **_clear_quest_fields())
        return False

    prog = (user.get("quest_progress", 0) or 0) + 1
    target = user.get("quest_target", 0) or 0
    reward = user.get("quest_reward", 0) or 0

    if target and prog >= target:
        balance = (user.get("balance", 0) or 0) + reward
        fields = _clear_quest_fields()
        fields["balance"] = balance
        await update_user(user_id, chat_id, **fields)
        try:
            await bot.send_message(
                chat_id,
                f"✅ <b>Задание выполнено!</b>\n💰 Награда: <b>+{reward}</b> монет",
                parse_mode="HTML"
            )
        except Exception:
            pass
        return True

    await update_user(user_id, chat_id, quest_progress=prog)
    return False


async def   _build_quest_text(user):
    qtype = user.get("quest_type", "")
    reward = user.get("quest_reward", 0) or 0
    expires = user.get("quest_expires", 0) or 0
    now = int(time.time())
    left = max(0, expires - now)
    mins = left // 60

    if qtype in ("slime", "hilichurl"):
        hp = user.get("quest_monster_hp", 0) or 0
        max_hp = user.get("quest_monster_max_hp", hp) or hp
        monster = user.get("quest_monster_name", "Монстр")
        bar_len = 10
        filled = int(hp / max_hp * bar_len) if max_hp else 0
        bar = "🟥" * filled + "⬛" * (bar_len - filled)
        text = (
            f"— [ 🗡 ЗАДАНИЕ ] —\n{DIV}\n\n"
            f"👹 <b>{esc(monster)}</b>\n"
            f"{bar}  {hp}/{max_hp}\n\n"
            f"💰 Награда: <b>{reward}</b> монет\n"
            f"⏳ Осталось: {mins} мин.\n\n"
            f"Жми кнопку, чтобы бить!"
        )
        b = InlineKeyboardBuilder()
        b.button(text="⚔️ Атаковать", callback_data="quest_attack")
        b.adjust(1)
        return text, b.as_markup()

    target = user.get("quest_target", 0) or 0
    prog = user.get("quest_progress", 0) or 0
    labels = {"msg": "сообщений", "sticker": "стикеров", "reply": "ответов"}
    label = labels.get(qtype, "действий")

    text = (
        f"— [ 📜 ЗАДАНИЕ ] —\n{DIV}\n\n"
        f"📊 Прогресс: <b>{prog} / {target}</b> {label}\n\n"
        f"💰 Награда: <b>{reward}</b> монет\n"
        f"⏳ Осталось: {mins} мин."
    )
    player_elem = get_character_element(user.get("character_name"))
    hint = ""
    if qtype == "slime":
        if player_elem == "Физ":
            hint = "\n💡 Твой персонаж бьёт физикой — слайм не сопротивляется."
        elif player_elem in ("Универсал", "Нет"):
            hint = "\n💡 Твой персонаж не имеет стихии — слайм не сопротивляется."
        else:
            slime_elem = user.get("quest_monster_element", "")
            if player_elem == slime_elem:
                hint = f"\n⚠️ Твоя стихия ({player_elem}) совпадает со слаймом — он сопротивляется!"
            else:
                hint = f"\n💡 Твоя стихия ({player_elem}) не совпадает — обычная сложность."
    return text, None


@dp.message(Command("задание", "quest", prefix="!/"))
async def cmd_quest(message: types.Message):
    chat_id = message.chat.id
    if message.chat.type not in ("group", "supergroup"):
        return await message.answer("❌ Задания доступны только в группе.")

    user = await get_user(message.from_user.id, chat_id)
    if not user or not user.get("character_name"):
        return await message.answer("❌ Сначала выбери персонажа: /start")

    now = int(time.time())

    # Если уже есть активное задание
    if user.get("quest_type"):
        expires = user.get("quest_expires", 0) or 0
        if expires and now > expires:
            await update_user(message.from_user.id, chat_id, **_clear_quest_fields())
        else:
            text, kb = await _build_quest_text(user)
            if kb:
                return await message.answer(text, parse_mode="HTML", reply_markup=kb)
            return await message.answer(text, parse_mode="HTML")

    # Проверка кулдауна
    cd = user.get("quest_cooldown", 0) or 0
    if cd > now:
        left = cd - now
        h = left // 3600
        m = (left % 3600) // 60
        return await message.answer(f"⏳ Следующее задание через <b>{h} ч. {m} мин.</b>", parse_mode="HTML")

    # Генерация нового задания
    q = generate_quest(user)
    expires = now + QUEST_DURATION

    fields = {
        "quest_type": q["type"],
        "quest_target": q.get("target", 0),
        "quest_progress": 0,
        "quest_reward": q["reward"],
        "quest_expires": expires,
        "quest_cooldown": now + QUEST_COOLDOWN,
        "quest_monster_hp": q.get("hp", 0),
        "quest_monster_max_hp": q.get("hp", 0),
        "quest_monster_name": q.get("monster", ""),
        "quest_monster_element": q.get("element", ""),
    }
    await update_user(message.from_user.id, chat_id, **fields)

    user = await get_user(message.from_user.id, chat_id)
    text, kb = await _build_quest_text(user)
    if kb:
        await message.answer(text, parse_mode="HTML", reply_markup=kb)
    else:
        await message.answer(text, parse_mode="HTML")


@dp.callback_query(F.data == "quest_attack")
async def cb_quest_attack(query: types.CallbackQuery):
    chat_id = query.message.chat.id
    user = await get_user(query.from_user.id, chat_id)
    if not user or user.get("quest_type") not in ("slime", "hilichurl"):
        return await query.answer("❌ У тебя нет боевого задания.", show_alert=True)

    now = int(time.time())
    expires = user.get("quest_expires", 0) or 0
    if expires and now > expires:
        await update_user(query.from_user.id, chat_id, **_clear_quest_fields())
        try:
            await query.message.edit_text("⏳ Время задания истекло.")
        except Exception:
            pass
        return await query.answer("⏳ Время вышло.", show_alert=True)

    hp = user.get("quest_monster_hp", 0) or 0
    max_hp = user.get("quest_monster_max_hp", hp) or hp
    reward = user.get("quest_reward", 0) or 0
    monster = user.get("quest_monster_name", "Монстр")

    new_hp = max(0, hp - 1)

    if new_hp <= 0:
        fields = _clear_quest_fields()
        fields["balance"] = (user.get("balance", 0) or 0) + reward
        await update_user(query.from_user.id, chat_id, **fields)
        try:
            await query.message.edit_text(
                f"— [ 🏆 ПОБЕДА! ] —\n{DIV}\n\n"
                f"Ты одолел <b>{esc(monster)}</b>!\n\n"
                f"💰 Награда: <b>+{reward}</b> монет",
                parse_mode="HTML"
            )
        except Exception:
            pass
        await query.answer("🎉 Победа!")
    else:
        await update_user(query.from_user.id, chat_id, quest_monster_hp=new_hp)
        bar_len = 10
        filled = int(new_hp / max_hp * bar_len) if max_hp else 0
        bar = "🟥" * filled + "⬛" * (bar_len - filled)
        text = (
            f"— [ 🗡 ЗАДАНИЕ ] —\n{DIV}\n\n"
            f"👹 <b>{esc(monster)}</b>\n"
            f"{bar}  {new_hp}/{max_hp}\n\n"
            f"💰 Награда: <b>{reward}</b> монет"
        )
        b = InlineKeyboardBuilder()
        b.button(text="⚔️ Атаковать", callback_data="quest_attack")
        b.adjust(1)
        try:
            await query.message.edit_text(text, parse_mode="HTML", reply_markup=b.as_markup())
        except Exception:
            pass
        await query.answer("⚔️ -1 HP")