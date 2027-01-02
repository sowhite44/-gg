@echo off
chcp 65001 >nul
cd /d "%~dp0"
where py >nul 2>nul || (echo Install Python from python.org first, then run this file again. & pause & exit /b 1)
py -3 -m pip install --quiet --disable-pip-version-check MetaTrader5 tzdata || (echo Could not install packages. & pause & exit /b 1)
py -3 mt5_bridge.py
pause
