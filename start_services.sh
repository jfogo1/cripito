#!/bin/bash

echo "🚀 Iniciando CryptoP2P Platform..."

# Start MongoDB if not running
if ! pgrep mongod > /dev/null; then
    echo "📦 Iniciando MongoDB..."
    sudo systemctl start mongod || sudo service mongod start || mongod --fork --syslog --dbpath /var/lib/mongodb
    sleep 3
fi

# Check MongoDB connection
echo "🔍 Verificando conexão MongoDB..."
cd /app/backend
python -c "
import asyncio
from motor.motor_asyncio import AsyncIOMotorClient

async def test_mongo():
    try:
        client = AsyncIOMotorClient('mongodb://localhost:27017')
        await client.admin.command('ismaster')
        print('✅ MongoDB conectado com sucesso!')
        client.close()
    except Exception as e:
        print(f'❌ Erro MongoDB: {e}')

asyncio.run(test_mongo())
"

# Start Backend
echo "🔧 Iniciando Backend (FastAPI)..."
cd /app/backend
python -m uvicorn server:app --host 0.0.0.0 --port 8001 --reload > /tmp/backend.log 2>&1 &
BACKEND_PID=$!
echo "Backend rodando (PID: $BACKEND_PID)"

# Wait for backend to start
sleep 5

# Test backend
echo "🧪 Testando Backend..."
curl -s http://localhost:8001/api/health | grep "healthy" && echo "✅ Backend funcionando!" || echo "❌ Backend com problemas"

# Start Frontend
echo "🎨 Iniciando Frontend (React)..."
cd /app
yarn start > /tmp/frontend.log 2>&1 &
FRONTEND_PID=$!
echo "Frontend rodando (PID: $FRONTEND_PID)"

echo "
🎉 CryptoP2P Platform iniciado com sucesso!

📊 Serviços:
- Backend (FastAPI): http://localhost:8001
- Frontend (React): http://localhost:3000
- API Docs: http://localhost:8001/docs

📋 Logs:
- Backend: tail -f /tmp/backend.log
- Frontend: tail -f /tmp/frontend.log

🛑 Para parar os serviços:
kill $BACKEND_PID $FRONTEND_PID
"

# Keep script running
wait