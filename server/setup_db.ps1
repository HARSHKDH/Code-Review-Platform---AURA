# ─────────────────────────────────────────────────────────────
# Aura Database Setup Script
# Run this once to create the database user and tables
# ─────────────────────────────────────────────────────────────

$pgBin = "C:\Program Files\PostgreSQL\18\bin"
$psql  = "$pgBin\psql.exe"

Write-Host "`n🔧 Aura Database Setup" -ForegroundColor Cyan
Write-Host "======================================`n"

# Ask for postgres superuser password
$pgPassword = Read-Host "Enter your PostgreSQL 'postgres' user password" -AsSecureString
$pgPasswordPlain = [Runtime.InteropServices.Marshal]::PtrToStringAuto(
    [Runtime.InteropServices.Marshal]::SecureStringToBSTR($pgPassword)
)

$env:PGPASSWORD = $pgPasswordPlain

# Test connection
Write-Host "`n⏳ Testing connection to PostgreSQL..." -ForegroundColor Yellow
$testResult = & $psql -U postgres -h localhost -p 5432 -c "SELECT 1 AS test;" 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Cannot connect. Wrong password or postgres not running." -ForegroundColor Red
    Write-Host $testResult
    exit 1
}
Write-Host "✅ Connected successfully!" -ForegroundColor Green

# Create user
Write-Host "`n⏳ Creating user 'aura_user'..." -ForegroundColor Yellow
& $psql -U postgres -h localhost -p 5432 -c "DO `$`$ BEGIN IF NOT EXISTS (SELECT FROM pg_user WHERE usename = 'aura_user') THEN CREATE USER aura_user WITH PASSWORD 'aura_password'; END IF; END `$`$;" 2>&1
Write-Host "✅ User ready." -ForegroundColor Green

# Create database
Write-Host "`n⏳ Creating database 'aura'..." -ForegroundColor Yellow
$dbExists = & $psql -U postgres -h localhost -p 5432 -tAc "SELECT 1 FROM pg_database WHERE datname='aura';" 2>&1
if ($dbExists -ne "1") {
    & $psql -U postgres -h localhost -p 5432 -c "CREATE DATABASE aura OWNER aura_user;" 2>&1
    Write-Host "✅ Database 'aura' created." -ForegroundColor Green
} else {
    Write-Host "✅ Database 'aura' already exists." -ForegroundColor Green
}

# Grant privileges
Write-Host "`n⏳ Granting privileges..." -ForegroundColor Yellow
& $psql -U postgres -h localhost -p 5432 -c "GRANT ALL PRIVILEGES ON DATABASE aura TO aura_user;" 2>&1
& $psql -U postgres -h localhost -p 5432 -d aura -c "GRANT ALL ON SCHEMA public TO aura_user;" 2>&1
Write-Host "✅ Privileges granted." -ForegroundColor Green

# Clear password from env
$env:PGPASSWORD = ""

Write-Host "`n✅ Database setup complete!" -ForegroundColor Green
Write-Host "`n📋 Next step: Run Prisma migrations." -ForegroundColor Cyan
Write-Host "   In the 'server' directory, run:`n"
Write-Host "   npx prisma migrate dev --name init" -ForegroundColor White
Write-Host "`n"
