param(
  [Parameter(Mandatory = $true)]
  [string]$InputFile
)

if (-not (Test-Path -LiteralPath $InputFile)) {
  throw "Backup file not found: $InputFile"
}

Get-Content -LiteralPath $InputFile -Raw |
  docker compose exec -T db sh -lc 'mysql -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE"'

if ($LASTEXITCODE -ne 0) {
  throw "Database restore failed"
}

Write-Output "Restore completed from $InputFile"
