@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 22 nao encontrado. Instale em https://nodejs.org e rode de novo.
  exit /b 1
)
if not exist node_modules (
  echo Instalando os drivers de banco na primeira execucao...
  call npm install --omit=dev --no-audit --no-fund
)
node "%~dp0coletor.mjs" %*
