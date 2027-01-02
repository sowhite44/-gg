import json, os, sys, threading, types, unittest, urllib.error, urllib.request
from collections import namedtuple
from datetime import datetime, timedelta, timezone
from http.server import ThreadingHTTPServer
from zoneinfo import ZoneInfo
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
sys.path.insert(0, os.path.join(ROOT, "mt5"))
import mt5_bridge as b

NY = ZoneInfo("America/New_York")


def week_bars(start, end):
    """Справжні UTC-часи свічок M5, коли форекс відкритий."""
    t, out = start, []
    while t < end:
        ny = t.astimezone(NY)
        wd, h = ny.weekday(), ny.hour
        if not (wd == 5 or (wd == 4 and h >= 17) or (wd == 6 and h < 17)):
            out.append(int(t.timestamp()))
        t += timedelta(minutes=5)
    return out


def server(ts, zone, shift=0):
    w = datetime.fromtimestamp(ts, zone).replace(tzinfo=None) + timedelta(seconds=shift)
    return int(w.replace(tzinfo=timezone.utc).timestamp())


class Clock(unittest.TestCase):
    def check(self, zone, shift):
        # з лютого до грудня: обидва переведення годинників у США та Європі
        utc = week_bars(datetime(2026, 2, 2, tzinfo=timezone.utc), datetime(2026, 12, 1, tzinfo=timezone.utc))
        srv = [server(t, zone, shift) for t in utc]
        clock = b.find_clock(srv)
        self.assertEqual([b.to_utc(t, clock) for t in srv], utc)

    def test_new_york_plus_7(self): self.check(NY, 7 * 3600)
    def test_utc(self): self.check(timezone.utc, 0)
    def test_utc_plus_3(self): self.check(timezone.utc, 3 * 3600)
    def test_kyiv(self): self.check(ZoneInfo("Europe/Kyiv"), 0)

    def test_short_history_is_refused(self):
        with self.assertRaises(b.BridgeError):
            b.find_clock([0, 300, 600])


Sym, Tick = namedtuple("Sym", "name"), namedtuple("Tick", "bid ask")


def fake(bars, connected=True):
    m = types.SimpleNamespace(TIMEFRAME_M5=5, ACCOUNT_TRADE_MODE_DEMO=0)
    m.initialize = lambda: True
    m.terminal_info = lambda: types.SimpleNamespace(connected=connected)
    m.symbols_get = lambda g: [Sym(g.strip("*") + ".x")]
    m.symbol_select = lambda *a: True
    m.last_error = lambda: (0, "")
    m.copy_rates_from_pos = lambda s, tf, pos, n: bars[max(0, len(bars) - pos - n):len(bars) - pos]
    m.account_info = lambda: types.SimpleNamespace(balance=5000.0, equity=4990.5, currency="USD", server="Fake-Server", trade_mode=2, login=123456, name="Secret")
    m.symbol_info_tick = lambda s: Tick(1.1, 1.10008)
    return m


class Http(unittest.TestCase):
    def setUp(self):
        self.utc = week_bars(datetime(2026, 9, 1, tzinfo=timezone.utc), datetime(2026, 12, 1, tzinfo=timezone.utc))
        rows = [dict(time=server(t, NY, 7 * 3600), open=1.1, high=1.2, low=1.0, close=1.15) for t in self.utc]
        self.srv = ThreadingHTTPServer(("127.0.0.1", 0), b.handler(b.Feed(fake(rows)), os.path.join(ROOT, "dist", "forex.html")))
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        self.base = f"http://127.0.0.1:{self.srv.server_address[1]}"

    def tearDown(self):
        self.srv.shutdown(); self.srv.server_close()

    def get(self, path, **h):
        with urllib.request.urlopen(urllib.request.Request(self.base + path, headers=h)) as r:
            return r.read()

    def test_bars_are_utc_and_closed(self):
        got = json.loads(self.get("/bars?pair=EURUSD&n=10000"))["bars"]
        self.assertEqual([x[0] for x in got], self.utc[:-1][-10000:])
        self.assertEqual(got[-1][1:], [1.1, 1.2, 1.0, 1.15])

    def test_live_has_no_login_or_name(self):
        raw = self.get("/live").decode()
        self.assertEqual(json.loads(raw)["balance"], 5000.0)
        self.assertFalse(json.loads(raw)["demo"])
        self.assertNotIn("123456", raw); self.assertNotIn("Secret", raw)

    def test_other_host_and_unknown_pair_are_refused(self):
        for path, h, code in (("/live", {"Host": "evil.example"}, 403), ("/bars?pair=XAUUSD", {}, 503)):
            with self.assertRaises(urllib.error.HTTPError) as e:
                self.get(path, **h)
            self.assertEqual(e.exception.code, code)


class ReadOnly(unittest.TestCase):
    def test_no_trading_calls(self):
        src = open(os.path.join(ROOT, "mt5", "mt5_bridge.py"), encoding="utf-8").read()
        for word in ("order_send", "order_check", "TRADE_ACTION", "login("):
            self.assertNotIn(word, src)


if __name__ == "__main__":
    unittest.main()
