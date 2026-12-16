@echo off
cd /d "%~dp0"
node tools\build.js
start "" http://localhost:8080
node tools\serve.js 8080
