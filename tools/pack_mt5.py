"""Збирає dist/forex-mt5.zip: python3 tools/pack_mt5.py (після node tools/build.js)"""
import os, zipfile
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
with zipfile.ZipFile(os.path.join(R, "dist", "forex-mt5.zip"), "w", zipfile.ZIP_DEFLATED) as z:
    for src in ("mt5/start.bat", "mt5/mt5_bridge.py", "dist/forex.html"):
        z.write(os.path.join(R, src), "forex-mt5/" + os.path.basename(src))
