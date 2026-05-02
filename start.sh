#!/usr/bin/env bash
set -e

PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"

echo "=== Cursor Source Analyzer ==="
echo ""

# Backend
echo "[1/2] 启动后端 (Flask) ..."
cd "$PROJECT_DIR/backend"
if [ ! -d "venv" ]; then
    echo "  创建 Python 虚拟环境 ..."
    python3 -m venv venv
fi
source venv/bin/activate
pip install -q -r requirements.txt
python app.py &
BACKEND_PID=$!
echo "  后端 PID: $BACKEND_PID (http://localhost:5001)"

# Frontend
echo "[2/2] 启动前端 (Vite) ..."
cd "$PROJECT_DIR/frontend"
if [ ! -d "node_modules" ]; then
    echo "  安装 npm 依赖 ..."
    npm install
fi
npm run dev &
FRONTEND_PID=$!
echo "  前端 PID: $FRONTEND_PID (http://localhost:5173)"

echo ""
echo "=== 启动完成 ==="
echo "  前端: http://localhost:5173"
echo "  后端: http://localhost:5001"
echo "  按 Ctrl+C 停止"

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit" INT TERM
wait
