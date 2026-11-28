import asyncio
import aiosqlite
from config import DB_PATH

async def fix_columns():
    print("Начинаю добавление недостающих колонок...")
    async with aiosqlite.connect(DB_PATH) as db:
        # Добавляем колонку web_avatar
        try:
            await db.execute("ALTER TABLE users ADD COLUMN web_avatar TEXT DEFAULT ''")
            print("✅ Колонка 'web_avatar' успешно добавлена.")
        except aiosqlite.OperationalError as e:
            if "duplicate column name" in str(e).lower():
                print("ℹ️ Колонка 'web_avatar' уже существует.")
            else:
                print(f"❌ Ошибка при добавлении 'web_avatar': {e}")

        # Добавляем колонку web_banner
        try:
            await db.execute("ALTER TABLE users ADD COLUMN web_banner TEXT DEFAULT ''")
            print("✅ Колонка 'web_banner' успешно добавлена.")
        except aiosqlite.OperationalError as e:
            if "duplicate column name" in str(e).lower():
                print("ℹ️ Колонка 'web_banner' уже существует.")
            else:
                print(f"❌ Ошибка при добавлении 'web_banner': {e}")

        await db.commit()
    print("Готово! Перезапустите основного бота и попробуйте загрузить фото снова.")

if __name__ == "__main__":
    asyncio.run(fix_columns())