# Lei Direta. No administrator, global install or execution-policy changes.
[CmdletBinding()]
param([switch]$Abrir, [ValidateRange(1,65535)][int]$Porta=8010)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$root = $PSScriptRoot
$version = '3.4.19'
$exitCode = 0
Push-Location -LiteralPath $root
try {
    foreach ($relative in @('server.py','tools/build_transaction.py','tools/build_css.py','tools/build_public.py','tests/public_test.py','tailwind.config.cjs','design/tailwind.input.css','package.json','package-lock.json','tools/tailwind-release.json','tools/windows/check_tailwind_lock.py')) {
        if (-not (Test-Path -LiteralPath (Join-Path $root $relative) -PathType Leaf)) { throw "Arquivo ausente: $relative. Use o pacote completo de entrega." }
    }
    $pyCommand = $null
    $pyPrefix = @()
    foreach ($candidate in @('py.exe','python.exe')) {
        $found = Get-Command $candidate -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
        if (-not $found) { continue }
        $prefix = @()
        if ($candidate -eq 'py.exe') { $prefix = @('-3') }
        try {
            & $found.Source @prefix -c "import sys; sys.exit(0 if sys.version_info >= (3,10) else 1)" 2>$null
            if ($LASTEXITCODE -eq 0) { $pyCommand = $found.Source; $pyPrefix = $prefix; break }
        } catch { continue }
    }
    if (-not $pyCommand) { throw 'Python 3.10+ nao encontrado. Instale pelo site oficial python.org e execute novamente.' }
    # PROCESSOR_ARCHITEW6432 identifies the host on an emulated process.
    $arch = $env:PROCESSOR_ARCHITECTURE
    if ($env:PROCESSOR_ARCHITEW6432) { $arch = $env:PROCESSOR_ARCHITEW6432 }
    if (-not $arch) { throw 'Nao foi possivel identificar a arquitetura do Windows.' }
    switch ($arch.ToUpperInvariant()) {
        'AMD64' { $asset = 'tailwindcss-windows-x64.exe' }
        'ARM64' { $asset = 'tailwindcss-windows-arm64.exe' }
        default { throw "Arquitetura sem binario oficial previsto: $arch" }
    }
    # Windows PowerShell 5.1 cannot deserialize package-lock.json's packages[""]
    # with ConvertFrom-Json. Use the same Python already required for the build.
    $expected = & $pyCommand @pyPrefix 'tools/windows/check_tailwind_lock.py' $asset
    if ($LASTEXITCODE -ne 0) { throw 'Falha na verificacao das versoes e hashes fixados.' }
    $expected = ([string]$expected).Trim()
    if ($expected -notmatch '^[a-f0-9]{64}$') { throw 'SHA-256 esperado ausente ou invalido.' }
    $cache = Join-Path $root ".tools/tailwind/$version"
    New-Item -ItemType Directory -Path $cache -Force | Out-Null
    $exe = Join-Path $cache $asset
    $url = "https://github.com/tailwindlabs/tailwindcss/releases/download/v$version/$asset"
    Write-Host "[1/4] Tailwind $version - $arch" -ForegroundColor Cyan
    if (Test-Path -LiteralPath $exe -PathType Leaf) {
        if ((Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash.ToLowerInvariant() -ne $expected) { throw "Cache invalido. Remova apenas este executavel e tente novamente: $exe" }
        Write-Host 'Compilador local verificado; sem novo download.'
    } else {
        $temporary = "$exe.download-$PID"
        $previousTls = [Net.ServicePointManager]::SecurityProtocol
        try {
            Write-Host "Baixando o compilador oficial autorizado: $url"
            [Net.ServicePointManager]::SecurityProtocol = $previousTls -bor [Net.SecurityProtocolType]::Tls12
            Invoke-WebRequest -Uri $url -OutFile $temporary -UseBasicParsing -TimeoutSec 180
            if ((Get-FileHash -LiteralPath $temporary -Algorithm SHA256).Hash.ToLowerInvariant() -ne $expected) { throw 'SHA-256 do download invalido. Nenhum executavel sera utilizado.' }
            Move-Item -LiteralPath $temporary -Destination $exe
        } finally {
            [Net.ServicePointManager]::SecurityProtocol = $previousTls
            if (Test-Path -LiteralPath $temporary) { Remove-Item -LiteralPath $temporary -Force }
        }
    }
    Write-Host 'Preparando Rawline local (OFL) ...' -ForegroundColor Cyan
    & $pyCommand @pyPrefix 'tools/windows/install_rawline.py'
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao obter ou verificar a Rawline. A distribuicao anterior permanece funcional.' }
    Write-Host '[2/4] Verificando versao, compilando HTML/CSS em area temporaria...' -ForegroundColor Cyan
    Write-Host '[3/4] Validando recursos, PWA e promovendo apenas o build aprovado...' -ForegroundColor Cyan
    & $pyCommand @pyPrefix 'tools/build_transaction.py' '--standalone' $exe
    if ($LASTEXITCODE -ne 0) { throw "Build falhou (codigo $LASTEXITCODE). Consulte a mensagem acima. Nao publique." }
    Write-Host '[4/4] Build canonico e teste de integridade concluidos.' -ForegroundColor Green
    Write-Host "Build: $((Get-Content -LiteralPath 'dist/sw-version.txt' -TotalCount 1))"
    Write-Host 'Renderizacao, acessibilidade e responsividade exigem testes separados.'
    if ($Abrir) {
        Write-Host "Abrindo em 127.0.0.1:$Porta. Ctrl+C encerra o servidor."
        & $pyCommand @pyPrefix 'server.py' '--port' $Porta '--open'
        if ($LASTEXITCODE -ne 0) { throw 'Servidor nao iniciou ou encerrou com erro; o build validado permanece instalado.' }
    } else { Write-Host 'Para abrir o site: ABRIR.cmd' }
} catch {
    Write-Host "ERRO: $($_.Exception.Message)" -ForegroundColor Red
    if ($_.InvocationInfo.PositionMessage) { Write-Host $_.InvocationInfo.PositionMessage }
    Write-Host "PowerShell: $($PSVersionTable.PSVersion)"
    $exitCode = 1
} finally { Pop-Location }
exit $exitCode
