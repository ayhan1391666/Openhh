#!/bin/sh
set -e

echo "===================================================="
echo "🚀 [Nyx Panel] Starting..."
echo "===================================================="

cd /app/backend

# Try to migrate database (ignore errors on fresh start)
npx prisma db push --skip-generate 2>/dev/null || echo "DB migration skipped"

# Start application
echo "🚀 Starting Node.js server..."
exec node dist/index.js
