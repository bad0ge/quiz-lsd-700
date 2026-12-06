@echo off
cd /d "%~dp0"
start "" "http://localhost:8700"
python -m http.server 8700 --bind 127.0.0.1
