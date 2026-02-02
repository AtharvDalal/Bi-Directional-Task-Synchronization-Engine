#!/bin/bash

echo "🚀 Starting Task Management System"
echo ""

# Check if PostgreSQL is running
echo "1️⃣ Checking PostgreSQL..."
if pg_isready > /dev/null 2>&1; then
    echo "   ✅ PostgreSQL is running"
else
    echo "   ⚠️  PostgreSQL is not running"
    echo "   Starting PostgreSQL..."
    brew services start postgresql@14 > /dev/null 2>&1
    sleep 2
    if pg_isready > /dev/null 2>&1; then
        echo "   ✅ PostgreSQL started"
    else
        echo "   ❌ Could not start PostgreSQL - please start manually"
    fi
fi

echo ""
echo "2️⃣ Starting Node.js server..."
echo "   Server will run on http://localhost:3000"
echo ""
echo "📋 IMPORTANT:"
echo "   - If you need webhooks, open a NEW terminal and run: ngrok http 3000"
echo "   - Then update the webhook URL in Todoist console"
echo "   - See RESTART_GUIDE.md for details"
echo ""
echo "🔥 Starting server now..."
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

npm run dev
