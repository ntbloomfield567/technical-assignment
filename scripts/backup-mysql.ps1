param(
  [string]$OutputFile = ("backups\assessment-{0}.sql" -f (Get-Date -Format "yyyyMMdd-HHmmss"))
)

$directory = Split-Path -Parent $OutputFile
if ($directory -and -not (Test-Path -LiteralPath $directory)) {
  New-Item -ItemType Directory -Path $directory | Out-Null
}

docker compose exec -T db sh -lc 'mysqldump -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE"' |
  Set-Content -LiteralPath $OutputFile -Encoding utf8

if ($LASTEXITCODE -ne 0) {
  throw "Database backup failed"
}

Write-Output "Backup written to $OutputFile"
