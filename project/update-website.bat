@echo off
cd /d "%~dp0"
rem Puts your edits into the offline file (dist\HTM-offline.html) and the website (dist\web). Needs Node.js (nodejs.org).
node tools\build.js && node tools\pack.js && echo. && echo Done. Deploy the contents of dist\web
pause
