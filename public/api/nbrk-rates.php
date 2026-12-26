<?php
/**
 * Официальные курсы НБРК для калькуляторов (конвертер валют, посылки, хадж).
 *
 * RSS НБРК (nationalbank.kz/rss/get_rates.cfm) не отдаёт CORS-заголовков, и браузер
 * не может читать его со страницы. Этот скрипт забирает RSS на сервере и отдаёт
 * JSON того же происхождения: {"source", "date": "YYYY-MM-DD", "nominals": {"UZS": 100, …},
 * "changes": {"USD": -2.5, …}, "rates": {"USD": 453.65, …}}. Курс — за 1 единицу валюты
 * (RSS даёт за <quant> единиц), изменение — за номинал, к предыдущему рабочему дню.
 *
 * Параметр один: ?date=YYYY-MM-DD — курс на дату (архив RSS — с декабря 1999 года, вперёд —
 * до ближайшего рабочего дня, на который курс уже установлен). Без параметра — сегодня.
 *
 * Кэш — файл во временном каталоге: сегодня и вперёд 30 минут, прошедшие даты — год (курс уже
 * не изменится). Если НБРК не ответил, отдаём последний удачный ответ с "stale": true.
 */

declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('X-Robots-Tag: noindex');

date_default_timezone_set('Asia/Almaty');

const CACHE_TTL = 1800;
const PAST_TTL = 31536000;
const MIN_DATE = '2000-01-01';

function respond(string $json, int $maxAge): void
{
    header('Cache-Control: public, max-age=' . $maxAge);
    echo $json;
    exit;
}

function fetch_rss(string $url): ?string
{
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_TIMEOUT => 8,
            CURLOPT_USERAGENT => 'calk.kz rates proxy',
        ]);
        $body = curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        return ($body !== false && $code === 200) ? (string) $body : null;
    }
    $ctx = stream_context_create(['http' => ['timeout' => 8, 'user_agent' => 'calk.kz rates proxy']]);
    $body = @file_get_contents($url, false, $ctx);
    return $body === false ? null : $body;
}

/**
 * Курсы — десятичные строки («453.65»): json_encode на хостинге с serialize_precision=17
 * писал 453.64999999999998, а ini_set там не помог, поэтому JSON собираем сами.
 *
 * Все валюты RSS, кроме СДР (XDR): это расчётная единица МВФ, а не валюта для обмена.
 *
 * @return array{date: string, rates: array<string, string>, nominals: array<string, int>, changes: array<string, string>}|null
 */
function parse_rss(string $xml): ?array
{
    if (!preg_match('~<date>(\d{2})\.(\d{2})\.(\d{4})</date>~', $xml, $d)) {
        return null;
    }
    $rates = [];
    $nominals = [];
    $changes = [];
    preg_match_all('~<item>(.*?)</item>~s', $xml, $items);
    foreach ($items[1] as $item) {
        if (!preg_match('~<title>([A-Z]{3})</title>~', $item, $t)
            || !preg_match('~<description>([\d.]+)</description>~', $item, $v)) {
            continue;
        }
        $quant = preg_match('~<quant>(\d+)</quant>~', $item, $q) ? max(1, (int) $q[1]) : 1;
        $rate = (float) $v[1] / $quant;
        if ($t[1] === 'XDR' || $rate <= 0) {
            continue;
        }
        $rates[$t[1]] = rtrim(rtrim(sprintf('%.8F', $rate), '0'), '.');
        if ($quant !== 1) {
            $nominals[$t[1]] = $quant;
        }
        if (preg_match('~<change>([-+]?\d+(?:\.\d+)?)</change>~', $item, $c)) {
            $changes[$t[1]] = sprintf('%.2F', (float) $c[1]);
        }
    }
    if (!isset($rates['USD'], $rates['EUR'])) {
        return null;
    }
    return ['date' => "{$d[3]}-{$d[2]}-{$d[1]}", 'rates' => $rates, 'nominals' => $nominals, 'changes' => $changes];
}

/** Коды валют — [A-Z]{3}, дата и числа проверены выше: экранировать нечего. */
function encode_map(array $map): string
{
    $parts = [];
    foreach ($map as $code => $value) {
        $parts[] = '"' . $code . '":' . $value;
    }
    return '{' . implode(',', $parts) . '}';
}

/** rates — последним: по «}}» в конце файла видно, что кэш записан целиком. */
function encode_payload(array $parsed): string
{
    return '{"source":"nationalbank.kz","date":"' . $parsed['date'] . '","nominals":' . encode_map($parsed['nominals'])
        . ',"changes":' . encode_map($parsed['changes']) . ',"rates":' . encode_map($parsed['rates']) . '}';
}

$today = date('Y-m-d');
$date = $today;
if (isset($_GET['date'])) {
    $raw = $_GET['date'];
    if (!is_string($raw)
        || !preg_match('~^(\d{4})-(\d{2})-(\d{2})$~D', $raw, $p)
        || !checkdate((int) $p[2], (int) $p[3], (int) $p[1])
        || $raw < MIN_DATE
        || $raw > date('Y-m-d', strtotime('+14 days'))) {
        http_response_code(400);
        respond('{"error":"bad_date"}', 3600);
    }
    $date = $raw;
}
$isPast = $date < $today;
$maxAge = $isPast ? 604800 : 900;

$cacheDir = is_writable(sys_get_temp_dir()) ? sys_get_temp_dir() : null;
// Сегодняшний ответ — в файле без даты: он же запасной, если завтра НБРК не ответит.
$cacheFile = $cacheDir ? $cacheDir . '/calk_kz_nbrk_rates_v3' . ($date === $today ? '' : '_' . $date) . '.json' : null;

if ($cacheFile && is_file($cacheFile) && time() - filemtime($cacheFile) < ($isPast ? PAST_TTL : CACHE_TTL)) {
    respond((string) file_get_contents($cacheFile), $maxAge);
}

$xml = fetch_rss('https://nationalbank.kz/rss/get_rates.cfm?fdate=' . date('d.m.Y', strtotime($date)));
$parsed = $xml !== null ? parse_rss($xml) : null;

if ($parsed !== null) {
    $json = encode_payload($parsed);
    if ($cacheFile) {
        $tmp = $cacheFile . '.' . getmypid();
        if (@file_put_contents($tmp, $json) !== false) {
            @rename($tmp, $cacheFile);
        }
    }
    respond($json, $maxAge);
}

if ($cacheFile && is_file($cacheFile)) {
    $cached = (string) file_get_contents($cacheFile);
    if (str_ends_with($cached, '}}')) {
        respond(substr($cached, 0, -1) . ',"stale":true}', 300);
    }
}

// RSS ответил, но без валют: на эту дату курс ещё не установлен.
if ($xml !== null && $date > $today && str_contains($xml, '</rates>')) {
    http_response_code(404);
    respond('{"error":"not_set"}', 300);
}

http_response_code(502);
respond('{"error":"nbrk_unavailable"}', 60);
