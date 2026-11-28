import asyncio
import aiosqlite
from config import DB_PATH

async def fix():
    async with aiosqlite.connect(DB_PATH) as db:
        # Сбрасываем анкеты на вступление
        await db.execute("UPDATE applications SET status = 'rejected' WHERE status = 'pending'")
        # Сбрасываем анкеты на админов
        await db.execute("UPDATE admin_applications SET status = 'rejected' WHERE status = 'pending'")
        await db.commit()
    print("✅ Все зависшие анкеты сброшены! Теперь пользователи могут подать заново.")

if __name__ == "__main__":
    asyncio.run(fix())