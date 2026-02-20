#!/bin/bash
set -e
cd backend
source venv/bin/activate
echo "Running migrations..."
alembic upgrade head
echo "Seeding users..."
python seed.py
echo "Starting server..."
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
