#!/usr/bin/env bash
set -Eeuo pipefail

# 1) depends on
command -v docker >/dev/null || { echo "❌ Docker לא מותקן"; exit 1; }
docker compose version >/dev/null || { echo "❌ צריך Docker Compose v2"; exit 1; }

# 2) .env
[[ -f .env ]] || { cp .env.example .env && echo "📄 נוצר .env מ-.env.example"; }

# 3) run docker compose
echo "🚀 מריץ docker compose up..."
# אם יש לך compose חדש תוכל להשתמש ב --wait
docker compose up -d --build

# 4) wait and smoke test
echo "⏳ מחכה ש-API יעלה..."
for i in {1..60}; do
  if curl -fsS http://localhost:3000/health >/dev/null 2>&1; then
    echo "✅ API למעלה"
    break
  fi
  sleep 2
  if [[ $i -eq 60 ]]; then
    echo "❌ Timeout ל-API. לוגים:"
    docker compose logs --tail=200 api
    exit 1
  fi
done

# 5) Print
echo
echo "✅ המערכת עלתה!"
echo "   UI:    http://localhost:8080"
echo "   API:   http://localhost:3000"
echo "   Kafka: kafka:9092 בתוך הרשת של compose"
echo
echo "ℹ️  לוגים חיים:  docker compose logs -f --tail=200"
