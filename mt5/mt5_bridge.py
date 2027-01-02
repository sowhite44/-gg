"""Міст MetaTrader 5 -> програма. ТІЛЬКИ ЧИТАННЯ: у файлі немає жодної команди, яка відкриває чи змінює угоди.

Запуск на Windows: відкрийте MT5, увійдіть у рахунок, двічі клацніть start.bat.
Пароль не потрібен: міст бере дані з уже відкритого термінала. Сторінка доступна лише з цього комп'ютера.
"""
import json, os, sys, threading, time, webbrowser
from collections import Counter
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse
from zoneinfo import ZoneInfo

PORT = 8765
NY = ZoneInfo("America/New_York")
ZONES = [NY, timezone.utc, ZoneInfo("Europe/Kyiv")]
PAIRS = ("EURUSD", "GBPUSD")
LOCK = threading.Lock()  # пакет MetaTrader5 не розрахований на паралельні виклики
HERE = os.path.dirname(os.path.abspath(__file__))


class BridgeError(Exception):
    pass


def naive(ts):
    return datetime.fromtimestamp(int(ts), timezone.utc).replace(tzinfo=None)


def off(zone, wall):
    """Зсув зони від UTC у секундах для місцевого часу wall."""
    return int(wall.replace(tzinfo=zone).utcoffset().total_seconds())


def find_clock(times):
    """MT5 віддає час сервера брокера, а не UTC. Шукаємо його за відкриттям тижня:
    форекс завжди відкривається в неділю о 17:00 за Нью-Йорком."""
    opens = []
    for a, b in zip(times, times[1:]):
        gap = int(b) - int(a)
        if 40 * 3600 < gap < 60 * 3600 and naive(b).weekday() in (6, 0):
            opens.append(naive(b))
    if len(opens) < 2:
        raise BridgeError("Замало історії, щоб визначити час сервера. Відкрийте в MT5 графік M5 і прокрутіть назад на місяць.")
    best = None
    for zone in ZONES:
        shifts = Counter()
        for w in opens:
            # неділя 17:00 NY -> UTC -> місцевий час зони
            for h in range(-13, 14):
                utc = w - timedelta(hours=h)
                ny = utc.replace(tzinfo=timezone.utc).astimezone(NY)
                if ny.weekday() == 6 and ny.hour == 17 and ny.minute < 30:
                    local = utc.replace(tzinfo=timezone.utc).astimezone(zone).replace(tzinfo=None)
                    shifts[round((w - local).total_seconds() / 1800) * 1800] += 1
        if shifts:
            shift, n = shifts.most_common(1)[0]
            if best is None or n > best[2]:
                best = (zone, shift, n)
    if best is None or best[2] < 0.75 * len(opens):
        raise BridgeError("Не вдалося надійно визначити час сервера MT5. Не торгуйте за цими даними.")
    return best[0], best[1]


def to_utc(ts, clock):
    zone, shift = clock
    wall = naive(ts) - timedelta(seconds=shift)
    return int(ts) - shift - off(zone, wall)


class Feed:
    def __init__(self, mt5):
        self.mt5, self.names, self.clock = mt5, {}, None

    def ready(self):
        info = self.mt5.terminal_info()
        if info is None and not self.mt5.initialize():
            raise BridgeError("MetaTrader 5 не відповідає. Відкрийте термінал і увійдіть у рахунок.")
        info = self.mt5.terminal_info()
        if info is None or not info.connected:
            raise BridgeError("MT5 відкритий, але не має зв'язку з сервером.")

    def symbol(self, pair):
        if pair not in PAIRS:
            raise BridgeError("Невідома пара")
        if pair not in self.names:
            found = sorted((s.name for s in self.mt5.symbols_get(f"*{pair}*") or []), key=lambda n: (n != pair, len(n), n))
            if not found:
                raise BridgeError(f"У вашому MT5 немає {pair}")
            self.mt5.symbol_select(found[0], True)
            self.names[pair] = found[0]
        return self.names[pair]

    def bars(self, pair, n):
        with LOCK:
            self.ready()
            sym, tf = self.symbol(pair), self.mt5.TIMEFRAME_M5
            # MT5 догружає історію у фоні, тому перший запит може бути неповним
            for _ in range(6):
                # зсув 1 пропускає незакриту свічку
                rates = self.mt5.copy_rates_from_pos(sym, tf, 1, n)
                if rates is not None and len(rates) >= n:
                    break
                time.sleep(0.5)
            if rates is None or not len(rates):
                raise BridgeError(f"MT5 не віддав історію {sym}: {self.mt5.last_error()}")
            if self.clock is None or n > 5000:
                self.clock = find_clock([r["time"] for r in rates])
            return [[to_utc(r["time"], self.clock)] + [float(r[k]) for k in ("open", "high", "low", "close")] for r in rates]

    def live(self):
        with LOCK:
            self.ready()
            a = self.mt5.account_info()
            if a is None:
                raise BridgeError("У MT5 не виконано вхід у рахунок.")
            out = {"balance": a.balance, "equity": a.equity, "currency": a.currency, "server": a.server,
                   "demo": a.trade_mode == self.mt5.ACCOUNT_TRADE_MODE_DEMO, "ticks": {}}
            for p in PAIRS:
                t = self.mt5.symbol_info_tick(self.symbol(p))
                if t is not None:
                    out["ticks"][p] = {"bid": t.bid, "ask": t.ask}
            return out


def handler(feed, page):
    class H(BaseHTTPRequestHandler):
        def send(self, code, body, kind):
            self.send_response(code)
            self.send_header("Content-Type", kind)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)

        def do_GET(self):
            port = self.server.server_address[1]
            if self.headers.get("Host") not in (f"127.0.0.1:{port}", f"localhost:{port}"):
                return self.send(403, b"", "text/plain")
            u = urlparse(self.path)
            q = parse_qs(u.query)
            if u.path == "/":
                with open(page, "rb") as f:
                    return self.send(200, f.read(), "text/html; charset=utf-8")
            try:
                if u.path == "/bars":
                    data = {"bars": feed.bars(q.get("pair", [""])[0], max(1, min(22000, int(q.get("n", ["5"])[0]))))}
                elif u.path == "/live":
                    data = feed.live()
                else:
                    return self.send(404, b"", "text/plain")
                code = 200
            except (BridgeError, ValueError) as e:
                code, data = 503, {"error": str(e)}
            self.send(code, json.dumps(data, ensure_ascii=False).encode(), "application/json; charset=utf-8")

        def log_message(self, *a):
            pass
    return H


def main():
    try:
        import MetaTrader5 as mt5
    except ImportError:
        sys.exit("Не встановлено пакет MetaTrader5. Запустіть start.bat (потрібна Windows).")
    page = next((p for p in (os.path.join(HERE, "forex.html"), os.path.join(HERE, "..", "dist", "forex.html")) if os.path.exists(p)), None)
    if page is None:
        sys.exit("Поруч немає файлу forex.html")
    server = ThreadingHTTPServer(("127.0.0.1", PORT), handler(Feed(mt5), page))
    url = f"http://127.0.0.1:{PORT}/"
    print(f"Працює: {url}\nНе закривайте це вікно та MetaTrader 5.")
    threading.Timer(1, webbrowser.open, [url]).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
