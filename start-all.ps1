# Nastartuje celý Grind stack: PostgreSQL + API server + frontend.
# Spusť v PowerShellu:  .\start-all.ps1
$ErrorActionPreference = 'Stop'
$BIN  = "C:\Users\novos\pg\pgsql\bin"
$DATA = "C:\Users\novos\pg\data"
$ROOT = $PSScriptRoot

Write-Host "1/3  PostgreSQL..." -ForegroundColor Cyan
& "$BIN\pg_ctl.exe" -D $DATA status *> $null
if ($LASTEXITCODE -ne 0) {
  & "$BIN\pg_ctl.exe" -D $DATA -l "C:\Users\novos\pg\server.log" -o "-p 5432" start
} else {
  Write-Host "     už běží" -ForegroundColor DarkGray
}

Write-Host "2/3  API server (:4000) v novém okně..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit","-Command","cd `"$ROOT\server`"; npm start"

Write-Host "3/3  Frontend (:5173) v novém okně..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit","-Command","cd `"$ROOT`"; npm run dev"

Write-Host "`nHotovo. Appka poběží na http://localhost:5173" -ForegroundColor Green
Write-Host "Zastavení DB:  & `"$BIN\pg_ctl.exe`" -D `"$DATA`" stop" -ForegroundColor DarkGray
