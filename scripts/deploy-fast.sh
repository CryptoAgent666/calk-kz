#!/bin/bash
# Быстрый деплой calk.kz: один zip по FTP + распаковка PHP-скриптом на сервере.
#
# Зачем: хост — Plesk без SSH (порт 22 закрыт), RTT 366 мс. Классический
# lftp mirror = 774 файла × ~5 RTT ≈ 25-35 минут. Здесь: zip (~13 МБ) одним
# потоком + серверная распаковка ≈ 2-3 минуты. Семантика удаления сохранена
# (экстрактор удаляет файлы, которых нет в пакете), app-updates/ неприкосновенен.
#
# Фолбэк: ./deploy.sh (классический mirror) — если PHP-путь сломался.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$SCRIPT_DIR"
source .env.deploy

DIST=dist
[ -f "$DIST/index.html" ] || { echo "ОШИБКА: нет dist/index.html — сначала npm run build:prerender"; exit 1; }
[ -f "$DIST/prerender-errors.json" ] && { echo "ОШИБКА: dist/prerender-errors.json существует — пререндер битый, деплой запрещён"; exit 1; }
HTML_COUNT=$(find "$DIST" -name index.html | wc -l | tr -d ' ')
[ "$HTML_COUNT" -ge 570 ] || { echo "ОШИБКА: в dist только $HTML_COUNT index.html (гейт 570)"; exit 1; }
# Сборка без .env проходит оба гейта выше, но несёт заглушки RevenueCat и не
# знает Supabase (18.09.2026 так ушёл бандл 20260918082602 — и сайтом, и OTA).
node scripts/check-dist-env.mjs "$DIST" || { echo "ОШИБКА: env-гейт — деплой запрещён"; exit 1; }

# Транспорт: TLS обязателен, включая канал данных (сервер поддерживает AUTH TLS).
# Проверка сертификата отключена осознанно — хост задан голым IP, имя в серте
# совпасть не может; шифрование от пассивного перехвата это всё равно даёт.
LFTP_TLS='set ftp:ssl-allow yes; set ftp:ssl-force yes; set ftp:ssl-protect-data yes; set ssl:verify-certificate no;'

RAND=$(openssl rand -hex 6)
TOKEN=$(openssl rand -hex 24)
TOKEN_HASH=$(printf '%s' "$TOKEN" | shasum -a 256 | cut -d' ' -f1)
ZIP_NAME="deploy-package-$RAND.zip"
EXTRACT_NAME="deploy-extract-$RAND.php"
ZIP_LOCAL="/tmp/$ZIP_NAME"
EXTRACT_LOCAL="/tmp/$EXTRACT_NAME"

cleanup() {
  rm -f "$ZIP_LOCAL" "$EXTRACT_LOCAL"
  # подчистить артефакты на сервере (экстрактор самоудаляется, но не при обрыве)
  # Пароль передаём через stdin, а не в argv: аргументы процесса видны в `ps`.
  lftp >/dev/null 2>&1 <<LFTP_CLEANUP || true
$LFTP_TLS
set net:timeout 20
set net:max-retries 1
open -u $FTP_USER,$FTP_PASS $FTP_HOST
rm -f $FTP_REMOTE_DIR/$ZIP_NAME
rm -f $FTP_REMOTE_DIR/$EXTRACT_NAME
quit
LFTP_CLEANUP
}
trap cleanup EXIT

echo "[1/5] Пакую dist ($HTML_COUNT страниц)..."
( cd "$DIST" && zip -qr "$ZIP_LOCAL" . -x "app-updates/*" )
echo "      $(du -h "$ZIP_LOCAL" | cut -f1) → $ZIP_NAME"

sed -e "s/__TOKEN_HASH__/$TOKEN_HASH/" -e "s/__ZIP_NAME__/$ZIP_NAME/" \
  scripts/deploy-extract.php.tpl > "$EXTRACT_LOCAL"

echo "[2/5] Заливаю пакет и экстрактор (FTP, один поток)..."
lftp <<LFTP_UPLOAD
$LFTP_TLS
set net:timeout 60
set net:max-retries 3
open -u $FTP_USER,$FTP_PASS $FTP_HOST
put "$ZIP_LOCAL" -o $FTP_REMOTE_DIR/$ZIP_NAME
put "$EXTRACT_LOCAL" -o $FTP_REMOTE_DIR/$EXTRACT_NAME
quit
LFTP_UPLOAD

echo "[3/5] Распаковка на сервере..."
# Пакет заливается по IP ($FTP_HOST), а экстрактор дёргается по имени — если
# резолвер на машине отдаёт по calk.kz что-то другое, POST уходит на ЧУЖОЙ хост
# и возвращает мусор (09.09.2026 локальный DNS отдавал малформед-пакет, запрос
# ушёл на датахаб и вернул nginx 405 — деплой встал, хотя прод был цел).
# Прибиваем имя к тому же адресу, куда только что залили пакет.
# Без массива: /bin/bash на macOS — 3.2, где "${arr[@]}" на пустом массиве
# падает по set -u. Значение проверено как IPv4, поэтому словоделение безопасно.
RESOLVE_OPT=""
if printf '%s' "$FTP_HOST" | grep -qE '^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$'; then
  RESOLVE_OPT="--resolve calk.kz:443:$FTP_HOST"
fi
RESP=$(curl -sS -m 300 $RESOLVE_OPT -X POST --data-urlencode "token=$TOKEN" "https://calk.kz/$EXTRACT_NAME")
echo "      ответ: $RESP"
echo "$RESP" | grep -q '"ok":true' || { echo "ОШИБКА распаковки — прод НЕ обновлён консистентно, прогоните ./deploy.sh"; exit 1; }

echo "[4/5] Публикую OTA-бандл..."
if npm run --silent publish:app; then
  echo "OTA bundle published."
else
  echo "WARNING: OTA publish failed — сайт задеплоен, приложения обновятся после успешного publish:app."
fi

echo "[5/5] IndexNow: изменившиеся страницы → Яндекс и api.indexnow.org..."
# Не роняет деплой: сайт уже обновлён. Состояние — .deploy/indexnow-hashes.json (вне git).
if ! node scripts/indexnow-changed.mjs; then
  echo "WARNING: IndexNow не отправлен — повторится при следующем деплое (или: node scripts/indexnow-changed.mjs)."
fi

echo "DEPLOY-FAST OK"
