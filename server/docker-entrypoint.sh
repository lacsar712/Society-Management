#!/bin/sh
set -e

echo "⏳ Waiting for MongoDB..."
until node -e "
const mongoose = require('mongoose');
mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 2000 })
  .then(async () => { await mongoose.disconnect(); process.exit(0); })
  .catch(() => process.exit(1));
" >/dev/null 2>&1; do
  echo "   MongoDB is unavailable - retrying..."
  sleep 2
done
echo "✅ MongoDB is ready"

if [ "${SEED_ON_START:-true}" = "true" ]; then
  echo "🌱 Seeding demo data (safe to re-run)..."
  node scripts/seedData.js || echo "⚠️  Seed skipped or failed, continuing..."
fi

echo "🚀 Starting API server..."
exec node server.js
