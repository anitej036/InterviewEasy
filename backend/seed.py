"""
Run once to create the 3 seed users.
Usage: python seed.py
"""
import asyncio
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import AsyncSessionLocal
from app.models.user import User, UserRole
from app.core.security import hash_password


SEED_USERS = [
    {"email": "hr@company.com",         "name": "Alex HR",          "role": UserRole.HR,        "password": "password"},
    {"email": "employee@company.com",   "name": "Sam Employee",     "role": UserRole.EMPLOYEE,  "password": "password"},
    {"email": "employee2@company.com",  "name": "Jamie Employee",   "role": UserRole.EMPLOYEE,  "password": "password"},
    {"email": "candidate@company.com",  "name": "Jordan Candidate", "role": UserRole.CANDIDATE, "password": "password"},
]


async def seed():
    async with AsyncSessionLocal() as db:
        for u in SEED_USERS:
            result = await db.execute(select(User).where(User.email == u["email"]))
            existing = result.scalar_one_or_none()
            if existing:
                print(f"  SKIP {u['email']} — already exists")
                continue
            user = User(
                email=u["email"],
                name=u["name"],
                role=u["role"],
                password_hash=hash_password(u["password"]),
            )
            db.add(user)
            print(f"  CREATE {u['email']} ({u['role'].value})")
        await db.commit()
    print("Seeding complete.")


if __name__ == "__main__":
    asyncio.run(seed())
