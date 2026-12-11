import asyncio
from aiogram import types, F
from aiogram.fsm.context import FSMContext
from aiogram.fsm.state import State, StatesGroup
from aiogram.filters import StateFilter, Command
from aiogram.utils.keyboard import InlineKeyboardBuilder
import time

from bot_instance import bot, dp
from config import OWNER_ID
from constants import DIV
from db import get_user, update_user, get_application, update_application_status, get_taken_characters, \
    save_application, get_trusted_admins, save_apply_message
from characters import CHARACTERS
from helpers import esc


# ================= СОСТОЯНИЯ =================
class ApplyForm(StatesGroup):
    age = State()
    age_visibility = State()
    experience = State()
    about = State()
    timezone = State()
    triggers = State()
    activity = State()
    source = State()


class ApplyComment(StatesGroup):
    waiting_for_comment = State()
class ApplyReply(StatesGroup):
    waiting_for_reply = State()

FORM_STEPS = [
    (ApplyForm.age, "age"),
    (ApplyForm.age_visibility, "age_visibility"),
    (ApplyForm.experience, "experience"),
    (ApplyForm.about, "about"),
    (ApplyForm.timezone, "timezone"),
    (ApplyForm.triggers, "triggers"),
    (ApplyForm.activity, "activity"),
    (ApplyForm.source, "source")
]


async def send_step(chat_id: int, step_index: int, state: FSMContext):
    if step_index >= len(FORM_STEPS):
        return

    st, key = FORM_STEPS[step_index]
    await state.set_state(st)
    data = await state.get_data()

    b = InlineKeyboardBuilder()
    is_answered = data.get(key) is not None and data.get(key) != ""

    text = ""
    if st == ApplyForm.age:
        text = "🎂 <b>Сколько вам лет?</b>\n\nПожалуйста, укажите ваш реальный возраст цифрой. Мы принимаем участников строго с 14 лет."
    elif st == ApplyForm.age_visibility:
        text = "👁 <b>Показывать ваш возраст в анкете при вступлении?</b>\n\nВозраст будет виден другим участникам в приветственном сообщении."
        b.button(text="✅ Показывать", callback_data="apply_age_show")
        b.button(text="❌ Скрыть", callback_data="apply_age_hide")
    elif st == ApplyForm.experience:
        text = "📖 <b>Расскажите о вашем опыте в ролевых/флудах.</b>\n\nГде вы были раньше и как давно это было? Если вы новичок — просто напишите об этом."
    elif st == ApplyForm.about:
        text = "🌟 <b>Расскажите немного о себе.</b>\n\nУвлечения, достижения, образ жизни. <i>Вся ваша анкета будет автоматически отправлена в чат при вступлении!</i>"
    elif st == ApplyForm.timezone:
        text = "🕒 <b>Укажите ваш часовой пояс.</b>\n\nНапример: МСК+2 И удобное для вас время для общения."
    elif st == ApplyForm.triggers:
        text = "⚠️ <b>Будете ли вы ролить в нашем проекте?</b>\n\nНаша ролевая не обязательная. Если вы не планируете отыгрывать роль, просто напишите «Нет»."
    elif st == ApplyForm.activity:
        text = "⚡ <b>Какова ваша ожидаемая активность?</b>\n\nКак часто или сколько сообщений в неделю вы сможете писать?"
    elif st == ApplyForm.source:
        text = "📢 <b>Откуда вы о нас узнали?</b>\n\nТик ток, пиар чаты или кто-то посоветовал? Если вы связывались с участником или администратором нашего проекта для вступления, напишите его юзернейм пожалуйста или имя/никнейм."

    if step_index > 0:
        b.button(text="⬅️ Назад", callback_data="apply_nav_back")
    b.button(text="🔄 Заново", callback_data="apply_nav_rewrite")
    if is_answered and step_index < len(FORM_STEPS) - 1:
        b.button(text="➡️ Далее", callback_data="apply_nav_next")

    if st == ApplyForm.age_visibility:
        b.adjust(2, 2, 1)
    else:
        b.adjust(2, 1)

    await bot.send_chat_action(chat_id, 'typing')
    await asyncio.sleep(0.7)
    await bot.send_message(chat_id, text, reply_markup=b.as_markup(), parse_mode="HTML")


@dp.callback_query(F.data == "apply_nav_back", StateFilter(ApplyForm))
async def cb_nav_back(query: types.CallbackQuery, state: FSMContext):
    current_st = await state.get_state()
    idx = next((i for i, (st, _) in enumerate(FORM_STEPS) if st.state == current_st), 0)
    if idx > 0:
        try:
            await query.message.delete()
        except:
            pass
        await send_step(query.from_user.id, idx - 1, state)
    await query.answer()


@dp.callback_query(F.data == "apply_nav_next", StateFilter(ApplyForm))
async def cb_nav_next(query: types.CallbackQuery, state: FSMContext):
    current_st = await state.get_state()
    idx = next((i for i, (st, _) in enumerate(FORM_STEPS) if st.state == current_st), 0)
    if idx < len(FORM_STEPS) - 1:
        try:
            await query.message.delete()
        except:
            pass
        await send_step(query.from_user.id, idx + 1, state)
    await query.answer()


@dp.callback_query(F.data == "apply_nav_rewrite", StateFilter(ApplyForm))
async def cb_nav_rewrite(query: types.CallbackQuery, state: FSMContext):
    data = await state.get_data()
    target_chat_id = data.get("target_chat_id")

    await state.clear()
    if target_chat_id:
        await state.update_data(target_chat_id=target_chat_id)

    try:
        await query.message.delete()
    except:
        pass

    await bot.send_message(query.from_user.id, "🔄 <b>Анкета полностью сброшена. Начинаем заново!</b>",
                           parse_mode="HTML")
    await send_step(query.from_user.id, 0, state)
    await query.answer("Анкета сброшена")


@dp.callback_query(F.data == "apply_age_show", StateFilter(ApplyForm.age_visibility))
async def cb_age_show(query: types.CallbackQuery, state: FSMContext):
    data = await state.get_data()
    raw_age = data.get("age_raw", data.get("age", "18"))
    await state.update_data(age=raw_age)
    try:
        await query.message.delete()
    except:
        pass
    await send_step(query.from_user.id, 2, state)
    await query.answer()


@dp.callback_query(F.data == "apply_age_hide", StateFilter(ApplyForm.age_visibility))
async def cb_age_hide(query: types.CallbackQuery, state: FSMContext):
    await state.update_data(age="Скрыт")
    try:
        await query.message.delete()
    except:
        pass
    await send_step(query.from_user.id, 2, state)
    await query.answer()


@dp.message(ApplyForm.age, F.text, ~F.text.startswith("/"))
async def process_age(message: types.Message, state: FSMContext):
    text = message.text.strip()
    if not text.isdigit():
        await message.answer("❌ Пожалуйста, напишите возраст цифрой (например: 18).")
        return
    age = int(text)
    if age < 14:
        await state.clear()
        await message.answer("❌ К сожалению, мы принимаем участников только с 14 лет. Ваша анкета отклонена.")
        return
    await state.update_data(age_raw=str(age), age=str(age))
    await send_step(message.chat.id, 1, state)


@dp.message(ApplyForm.experience, F.text, ~F.text.startswith("/"))
async def process_experience(message: types.Message, state: FSMContext):
    await state.update_data(experience=message.text)
    await send_step(message.chat.id, 3, state)


@dp.message(ApplyForm.about, F.text, ~F.text.startswith("/"))
async def process_about(message: types.Message, state: FSMContext):
    await state.update_data(about=message.text)
    await send_step(message.chat.id, 4, state)


@dp.message(ApplyForm.timezone, F.text, ~F.text.startswith("/"))
async def process_timezone(message: types.Message, state: FSMContext):
    await state.update_data(timezone=message.text)
    await send_step(message.chat.id, 5, state)


@dp.message(ApplyForm.triggers, F.text, ~F.text.startswith("/"))
async def process_triggers(message: types.Message, state: FSMContext):
    await state.update_data(triggers=message.text)
    await send_step(message.chat.id, 6, state)


@dp.message(ApplyForm.activity, F.text, ~F.text.startswith("/"))
async def process_activity(message: types.Message, state: FSMContext):
    await state.update_data(activity=message.text)
    await send_step(message.chat.id, 7, state)


@dp.message(ApplyForm.source, F.text, ~F.text.startswith("/"))
async def process_source(message: types.Message, state: FSMContext):
    try:
        await state.update_data(source=message.text)
        data = await state.get_data()

        if "target_chat_id" not in data or not data["target_chat_id"]:
            await state.clear()
            await message.answer(
                "❌ Ошибка: не найден ID ролевой. Пожалуйста, начните заполнение анкеты заново по ссылке.")
            return

        await save_application(
            message.from_user.id, data["target_chat_id"], "Не выбран",
            data.get("age", "Не указан"), data.get("experience", "Не указан"),
            data.get("about", "Не указано"), data.get("timezone", "Не указан"),
            data.get("triggers", "Не указаны"), "", data.get("activity", "Не указана"),
            data.get("source", "Не указан")
        )
        await state.clear()

        await message.answer(
            "✅ <b>Ваша анкета отправлена на проверку администраторам!</b>\nПожалуйста, ожидайте ответа.",
            parse_mode="HTML")

        text = (
            f"📩 <b>НОВАЯ АНКЕТА</b>\n{DIV}\n\n"
            f"👤 <b>Пользователь:</b> {esc(message.from_user.first_name)} (@{message.from_user.username})\n"
            f"🎭 <b>Роль:</b> Будет выбрана при входе\n\n"
            f"🎂 <b>Возраст:</b> {esc(data.get('age', 'Не указан'))}\n"
            f"📖 <b>Опыт:</b> {esc(data.get('experience', 'Не указан'))}\n"
            f"🌟 <b>О себе:</b> {esc(data.get('about', 'Не указано'))}\n"
            f"🕒 <b>Часовой пояс:</b> {esc(data.get('timezone', 'Не указан'))}\n"
            f"🎭 <b>Вопрос о ролевой:</b> {esc(data.get('triggers', 'Не указаны'))}\n"
            f"⚡ <b>Активность:</b> {esc(data.get('activity', 'Не указана'))}\n"
            f"📢 <b>Откуда узнал(а):</b> {esc(data.get('source', 'Не указан'))}"
        )

        b = InlineKeyboardBuilder()
        b.button(text="✅ Принять", callback_data=f"appr_accept_{message.from_user.id}_{data['target_chat_id']}")
        b.button(text="❌ Отклонить", callback_data=f"appr_decline_{message.from_user.id}_{data['target_chat_id']}")
        b.button(text="✍️ Комментарий", callback_data=f"appr_comment_{message.from_user.id}_{data['target_chat_id']}")
        b.button(text="💬 Связаться", url=f"tg://user?id={message.from_user.id}")
        b.adjust(2, 1)

        admins = await get_trusted_admins()
        if OWNER_ID not in admins: admins.append(OWNER_ID)

        for admin_id in admins:
            try:
                await bot.send_message(admin_id, text, reply_markup=b.as_markup(), parse_mode="HTML")
            except Exception as e:
                print(f"Не удалось отправить анкету админу {admin_id}: {e}")

    except Exception as e:
        print(f"Ошибка при отправке анкеты: {e}")
        await message.answer(
            "❌ Произошла ошибка при сохранении анкеты. Пожалуйста, напишите ответ еще раз или начните заново.")


@dp.message(StateFilter(ApplyForm), ~F.text)
async def process_non_text(message: types.Message, state: FSMContext):
    await message.answer("⚠️ Пожалуйста, отвечайте на вопросы <b>текстом</b> (сообщением).", parse_mode="HTML")


async def is_admin_of_chat(user_id: int, chat_id: int) -> bool:
    if user_id == OWNER_ID: return True
    try:
        member = await bot.get_chat_member(chat_id, user_id)
        return member.status in ("administrator", "creator")
    except Exception:
        return False


@dp.callback_query(F.data.startswith("appr_accept_"))
async def cb_appr_accept(query: types.CallbackQuery):
    parts = query.data.replace("appr_accept_", "").split("_")
    user_id, chat_id = int(parts[0]), int(parts[1])

    real_chat_id = chat_id if chat_id != 0 else -1003987325220

    if not await is_admin_of_chat(query.from_user.id, real_chat_id):
        await query.answer("❌ Вы не являетесь админом этой группы.", show_alert=True)
        return

    try:
        link = await bot.create_chat_invite_link(real_chat_id, member_limit=1)
        invite_link = link.invite_link
    except Exception as e:
        await query.message.edit_text(
            f"{query.message.html_text}\n\n❌ <b>Ошибка создания ссылки:</b> {e}",
            parse_mode="HTML"
        )
        return

    await update_application_status(user_id, chat_id, "accepted")
    await update_application_status(user_id, 0, "accepted")

    new_text = (
        f"{query.message.html_text}\n\n"
        f"✅ <b>СТАТУС: ПРИНЯТ</b>\n"
        f"👮 Принял: <b>{esc(query.from_user.first_name)}</b>"
    )
    await query.message.edit_text(new_text, parse_mode="HTML")

    # 👇 НОВОЕ: уведомляем других доверенных админов
    try:
        admins = await get_trusted_admins()
        if OWNER_ID not in admins:
            admins.append(OWNER_ID)
        for a_id in admins:
            if a_id == query.from_user.id:
                continue
            try:
                await bot.send_message(
                    a_id,
                    f"✅ <b>АНКЕТА ОДОБРЕНА</b>\n\n"
                    f"👤 Игрок: <a href='tg://user?id={user_id}'><code>{user_id}</code></a>\n"
                    f"👮 Принял: <b>{esc(query.from_user.first_name)}</b>",
                    parse_mode="HTML"
                )
            except Exception:
                pass
    except Exception:
        pass

    try:
        await bot.send_message(
            user_id,
            f"🎉 <b>Поздравляем! Ваша анкета одобрена!</b>\n\n"
            f"🔗 <b>Ссылка для вступления в группу:</b>\n{invite_link}\n\n"
            f"<i>Как только вы зайдете в группу, бот попросит вас выбрать персонажа.</i>",
            parse_mode="HTML"
        )
    except Exception:
        await query.message.answer(
            f"⚠️ <b>Не удалось отправить ЛС пользователю!</b>\n"
            f"Он мог заблокировать бота.\n\nСсылка для него: {invite_link}",
            parse_mode="HTML"
        )
@dp.callback_query(F.data.startswith("appr_decline_"))
async def cb_appr_decline(query: types.CallbackQuery):
    parts = query.data.replace("appr_decline_", "").split("_")
    user_id, chat_id = int(parts[0]), int(parts[1])
    real_chat_id = chat_id if chat_id != 0 else -1003987325220

    if not await is_admin_of_chat(query.from_user.id, real_chat_id):
        await query.answer("❌ Вы не являетесь админом этой группы.", show_alert=True)
        return

    await update_application_status(user_id, chat_id, "rejected")
    await update_application_status(user_id, 0, "rejected")

    new_text = (
        f"{query.message.html_text}\n\n"
        f"❌ <b>СТАТУС: ОТКЛОНЕН</b>\n"
        f"👮 Отклонил: <b>{esc(query.from_user.first_name)}</b>"
    )
    await query.message.edit_text(new_text, parse_mode="HTML")

    # 👇 НОВОЕ: уведомляем других доверенных админов
    try:
        admins = await get_trusted_admins()
        if OWNER_ID not in admins:
            admins.append(OWNER_ID)
        for a_id in admins:
            if a_id == query.from_user.id:
                continue
            try:
                await bot.send_message(
                    a_id,
                    f"❌ <b>АНКЕТА ОТКЛОНЕНА</b>\n\n"
                    f"👤 Игрок: <a href='tg://user?id={user_id}'><code>{user_id}</code></a>\n"
                    f"👮 Отклонил: <b>{esc(query.from_user.first_name)}</b>",
                    parse_mode="HTML"
                )
            except Exception:
                pass
    except Exception:
        pass

    try:
        await bot.send_message(
            user_id,
            "😔 <b>К сожалению, ваша анкета была отклонена.</b>",
            parse_mode="HTML"
        )
    except Exception:
        pass


@dp.callback_query(F.data.startswith("appr_comment_"))
async def cb_appr_comment(query: types.CallbackQuery, state: FSMContext):
    parts = query.data.replace("appr_comment_", "").split("_")
    user_id, chat_id = int(parts[0]), int(parts[1])

    real_chat_id = chat_id if chat_id != 0 else -1003987325220

    if not await is_admin_of_chat(query.from_user.id, real_chat_id):
        await query.answer("❌ Вы не являетесь админом этой группы.", show_alert=True)
        return

    await state.update_data(appr_user_id=user_id, appr_chat_id=chat_id)
    await state.set_state(ApplyComment.waiting_for_comment)

    b = InlineKeyboardBuilder()
    b.button(text="❌ Отмена", callback_data="appr_cancel_comment")

    await query.message.reply(
        "✍️ <b>Напишите сообщение для этого игрока.</b>\n\n"
        "Ваш текст будет отправлен ему в личные сообщения. "
        "Игрок сможет ответить, и вы получите его ответ с кнопками «Принять» / «Отклонить».\n\n"
        "Анкета <b>НЕ будет отклонена</b> — это просто диалог.",
        reply_markup=b.as_markup(),
        parse_mode="HTML"
    )
    await query.answer()

@dp.callback_query(F.data == "appr_cancel_comment")
async def cb_appr_cancel_comment(query: types.CallbackQuery, state: FSMContext):
    await state.clear()
    await query.message.delete()


@dp.message(ApplyComment.waiting_for_comment, F.text)
async def process_appr_comment_text(message: types.Message, state: FSMContext):
    data = await state.get_data()
    user_id = data.get("appr_user_id")
    chat_id = data.get("appr_chat_id")

    if not user_id or chat_id is None:
        await message.answer("❌ Ошибка: данные анкеты утеряны.")
        await state.clear()
        return

    comment = message.text
    admin_id = message.from_user.id
    await state.clear()

    # Сохраняем в БД для истории
    try:
        await save_apply_message(user_id, chat_id, admin_id, comment, 1)
    except Exception:
        pass

    # Кнопка для ответа пользователя
    b = InlineKeyboardBuilder()
    b.button(text="💬 Ответить", callback_data=f"apply_reply_btn_{admin_id}_{chat_id}")
    b.adjust(1)

    try:
        await bot.send_message(
            user_id,
            f"💬 <b>Сообщение от администрации:</b>\n\n"
            f"<i>{esc(comment)}</i>\n\n"
            f"Вы можете ответить прямо через кнопку ниже.",
            reply_markup=b.as_markup(),
            parse_mode="HTML"
        )
        await message.answer("✅ Сообщение отправлено игроку!")
    except Exception as e:
        await message.answer(
            f"⚠️ Не удалось отправить сообщение игроку.\n"
            f"<i>{esc(str(e))}</i>",
            parse_mode="HTML"
        )
# ================= ДИАЛОГ: ОТВЕТ ИГРОКА =================

@dp.callback_query(F.data.startswith("apply_reply_btn_"))
async def cb_apply_reply_btn(query: types.CallbackQuery, state: FSMContext):
    parts = query.data.replace("apply_reply_btn_", "").split("_")
    try:
        admin_id = int(parts[0])
        chat_id = int(parts[1])
    except (ValueError, IndexError):
        await query.answer("❌ Ошибка данных.", show_alert=True)
        return

    await state.update_data(reply_admin_id=admin_id, reply_chat_id=chat_id)
    await state.set_state(ApplyReply.waiting_for_reply)

    b = InlineKeyboardBuilder()
    b.button(text="❌ Отмена", callback_data="apply_reply_cancel")

    await query.message.answer(
        "✍️ <b>Напишите ваш ответ администратору:</b>",
        reply_markup=b.as_markup(),
        parse_mode="HTML"
    )
    await query.answer()


@dp.callback_query(F.data == "apply_reply_cancel")
async def cb_apply_reply_cancel(query: types.CallbackQuery, state: FSMContext):
    await state.clear()
    try:
        await query.message.edit_text("❌ Ответ отменён.")
    except Exception:
        await query.message.answer("❌ Ответ отменён.")
    await query.answer()


@dp.message(Command("cancel"), StateFilter(ApplyReply))
async def cmd_cancel_reply(message: types.Message, state: FSMContext):
    await state.clear()
    await message.answer("❌ Ответ отменён.")


@dp.message(ApplyReply.waiting_for_reply, F.text, ~F.text.startswith("/"))
async def process_user_reply(message: types.Message, state: FSMContext):
    data = await state.get_data()
    admin_id = data.get("reply_admin_id")
    chat_id = data.get("reply_chat_id")

    if not admin_id or chat_id is None:
        await message.answer("❌ Ошибка: данные диалога утеряны.")
        await state.clear()
        return

    reply_text = message.text
    user_id = message.from_user.id
    await state.clear()

    try:
        await save_apply_message(user_id, chat_id, admin_id, reply_text, 0)
    except Exception:
        pass

    # Отправляем админу, который инициировал диалог
    admin_text = (
        f"💬 <b>ОТВЕТ ОТ ИГРОКА</b>\n\n"
        f"👤 <b>От:</b> <a href='tg://user?id={user_id}'>{esc(message.from_user.first_name)}</a> "
        f"(<code>{user_id}</code>)\n\n"
        f"📩 <b>Сообщение:</b>\n<i>{esc(reply_text)}</i>"
    )

    b = InlineKeyboardBuilder()
    b.button(text="✍️ Ответить ещё", callback_data=f"appr_comment_{user_id}_{chat_id}")
    b.button(text="✅ Принять", callback_data=f"appr_accept_{user_id}_{chat_id}")
    b.button(text="❌ Отклонить", callback_data=f"appr_decline_{user_id}_{chat_id}")
    b.adjust(1, 2)

    # Уведомляем инициатора диалога
    try:
        await bot.send_message(admin_id, admin_text, reply_markup=b.as_markup(), parse_mode="HTML")
    except Exception:
        pass

    # Уведомляем остальных доверенных админов
    try:
        admins = await get_trusted_admins()
        if OWNER_ID not in admins:
            admins.append(OWNER_ID)
        for a_id in admins:
            if a_id == admin_id:
                continue
            try:
                await bot.send_message(
                    a_id,
                    f"📢 <b>Ответ от игрока</b> в диалоге по анкете\n"
                    f"👤 <a href='tg://user?id={user_id}'>{esc(message.from_user.first_name)}</a>\n\n"
                    f"<i>{esc(reply_text[:300])}</i>",
                    parse_mode="HTML"
                )
            except Exception:
                pass
    except Exception:
        pass

    await message.answer("✅ Ваш ответ отправлен администрации!")