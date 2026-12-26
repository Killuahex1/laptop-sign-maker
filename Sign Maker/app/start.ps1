# Started by "Sign Maker.cmd". Checks the internet, offers DeckCraft if there is no PowerPoint, gets today's
# Gain City prices, opens the sign maker, then opens the sign you save.
# Keep this file plain ASCII: Windows PowerShell 5.1 misreads other characters.
param([switch]$NoOpen, [switch]$PretendNoPowerPoint, [string]$TestUrl = 'http://www.msftconnecttest.com/connecttest.txt')
$ErrorActionPreference = 'Stop'
$curl = "$env:SystemRoot\System32\curl.exe"
$drive = Split-Path $PSScriptRoot
$inv = [cultureinfo]::InvariantCulture
$now = [DateTime]::UtcNow.AddHours(8)   # Singapore time, whatever the laptop is set to
$today = $now.ToString('yyyy-MM-dd', $inv)

function Read-YesNo([string]$Question) {
    while ($true) {
        $a = "$(Read-Host "$Question [Y/n]")".Trim()
        if ($a -match '^(y|yes)?$') { return $true }
        if ($a -match '^(n|no)$') { return $false }
        Write-Host 'Type Y or N, then press Enter.'
    }
}

# Windows' own connection test, 4 times. A shop Wi-Fi login page answers too, but with the wrong text.
function Get-Connection {
    $good = 0; $times = @()
    foreach ($i in 1..4) {
        $watch = [Diagnostics.Stopwatch]::StartNew()
        $text = & $curl -s -m 4 $TestUrl
        if ($LASTEXITCODE -eq 0 -and "$text" -eq 'Microsoft Connect Test') { $good++; $times += $watch.ElapsedMilliseconds }
        Start-Sleep -Milliseconds 300
    }
    if (-not $good) { return 'none' }
    if ($good -lt 4 -or ($times | Measure-Object -Average).Average -gt 2000) { return 'unstable' }
    'stable'
}

# A copy already installed on this laptop, or the portable one in this folder
function Get-DeckCraft {
    # Only folders that exist: for a missing one, Windows PowerShell searches everything around it
    $places = @("$env:ProgramFiles\DeckCraft", "$env:LOCALAPPDATA\Programs\DeckCraft", "$env:LOCALAPPDATA\ArtCraft Launcher\apps" | Where-Object { Test-Path $_ })
    if ($places) { $exe = Get-ChildItem $places -Filter deckcraft.exe -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1; if ($exe) { return $exe } }
    $own = Join-Path $drive 'DeckCraft'
    if (Test-Path $own) { Get-ChildItem $own -Filter deckcraft.exe -Recurse -ErrorAction SilentlyContinue | Where-Object { $_.FullName -match "windows-$arch-" } | Select-Object -First 1 }
}

# Puts the portable DeckCraft beside the app. Nothing is installed on the laptop.
function Install-DeckCraft {
    $name = "deckcraft-0.20.0-windows-$arch-portable"
    $sha = @{ x64 = '742230a2cc80460cac8346d91454e80bdde6b3d722055a517cf61ab8aa9e14b5'; arm64 = 'a4f4c7eeb41f7ea4262458579832d9f480efdaf8f53e1b30f8f2f3fd73411479' }[$arch]
    $zip = Join-Path ([IO.Path]::GetTempPath()) "$name.zip"
    $target = Join-Path $drive 'DeckCraft'; $part = Join-Path $drive 'DeckCraft-unfinished'
    try {
        if ((New-Object IO.DriveInfo ([IO.Path]::GetPathRoot($drive))).AvailableFreeSpace -lt 400MB) { throw 'The drive needs 400 MB of free space.' }
        Write-Host 'Downloading DeckCraft (about 110 MB)...'
        & $curl -fL --progress-bar --retry 3 --connect-timeout 15 -o $zip "https://github.com/storytold/deckcraft/releases/download/v0.20.0/$name.zip"
        if ($LASTEXITCODE) { throw 'The download did not finish.' }
        if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne $sha) { throw 'The downloaded file is damaged or not the official one, so it was not used.' }
        Write-Host 'Unpacking (this can take a minute on a thumb drive)...'
        if (Test-Path $part) { Remove-Item $part -Recurse -Force }
        [void](New-Item -ItemType Directory -Force $part, $target)
        & "$env:SystemRoot\System32\tar.exe" -xf $zip -C $part
        if ($LASTEXITCODE) { throw 'The file could not be unpacked.' }
        $final = Join-Path $target $name
        if (Test-Path $final) { Remove-Item $final -Recurse -Force }
        Move-Item (Join-Path $part $name) $final
        Write-Host 'DeckCraft is ready.' -ForegroundColor Green
    } catch {
        Write-Host "DeckCraft was not added. $($_.Exception.Message) You can still make signs and edit them on another PC." -ForegroundColor Yellow
    } finally {
        Remove-Item $zip, $part -Recurse -Force -ErrorAction SilentlyContinue
    }
}

function Read-GainCity([string]$Html, $Found) {
    foreach ($block in ($Html -split 'class="product-item-link"' | Select-Object -Skip 1)) {
        $code = [regex]::Match($block, 'product-model-number" title="([^"]+)"').Groups[1].Value.Trim().ToUpper()
        $price = [regex]::Match($block, 'data-price-amount="([\d.]+)"').Groups[1].Value
        $usual = [regex]::Match($block, 'gc-up-price">U\.P\. <span class="price">SGD([\d,.]+)').Groups[1].Value -replace ','
        $url = [regex]::Match($block, 'href="(https://www\.gaincity\.com/[a-z0-9\-]+)"').Groups[1].Value
        if ($code -and $price -and $url) {
            if (-not $usual) { $usual = $price }
            $Found[$code] = @([double]::Parse($price, $inv), [double]::Parse($usual, $inv), $url, ($block -match 'cart-rule-product-title">\s*12% Off'), $today)
        }
    }
}

# Challenger is not here: the page itself loads those prices.
function Get-GainCityPrices {
    $found = @{}; $full = $true; $temp = [IO.Path]::GetTempFileName(); $i = 0
    # The shop's rules (robots.txt) keep tools off its search page, so this reads its ordinary category pages
    $pages = 'brands/hp', 'brands/hp?p=2', 'brands/hp?p=3', 'brands/hp?p=4', 'computers-and-accessories/microsoft-software', 'computers-and-accessories/mouse'
    foreach ($page in $pages) {
        $i++; Write-Host "Checking Gain City prices ($i of $($pages.Count))..."
        # Windows' own curl: the shop refuses PowerShell's web client
        & $curl -sSfL -m 25 -A 'SignMaker/1.0' -o $temp "https://www.gaincity.com/$page"
        if ($LASTEXITCODE) { $full = $false; Write-Host "Gain City stopped answering (error $LASTEXITCODE). The app will use saved prices for the rest." -ForegroundColor Yellow; break }
        Read-GainCity ([IO.File]::ReadAllText($temp)) $found
        Start-Sleep -Milliseconds 1500   # the shop refuses quick repeat requests
    }
    Remove-Item $temp -ErrorAction SilentlyContinue
    Write-Host "Found $($found.Count) Gain City prices."
    @{ full = $full; found = $found }
}

# ---------- Start ----------
$arch = if ((Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager\Environment').PROCESSOR_ARCHITECTURE -eq 'ARM64') { 'arm64' } else { 'x64' }

Write-Host 'Checking the internet connection...'
while ($true) {
    $net = Get-Connection
    if ($net -eq 'stable') { Write-Host 'Internet: OK' -ForegroundColor Green; break }
    if ($net -eq 'unstable') { Write-Host 'Internet: slow or dropping out. Live prices may not load.' -ForegroundColor Yellow }
    else { Write-Host 'Internet: not connected. If this Wi-Fi has a login page, sign in to it first.' -ForegroundColor Yellow }
    if (-not (Read-YesNo 'Check again? (N continues with what there is)')) { break }
}
if ($net -eq 'none') { Write-Host 'Continuing offline. Prices will be the last saved ones.' }

$office = -not $PretendNoPowerPoint -and [bool]('HKLM:', 'HKCU:' | Where-Object { Test-Path "$_\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\powerpnt.exe" })
$deck = Get-DeckCraft
if ($office) { Write-Host 'PowerPoint: found' -ForegroundColor Green }
elseif ($deck) { Write-Host 'DeckCraft: found' -ForegroundColor Green }
else {
    Write-Host "`nThis laptop has no PowerPoint. DeckCraft is a free app that can edit the signs."
    if ($net -eq 'none') { Write-Host 'It needs the internet to download, so it is skipped for now.' }
    elseif (Read-YesNo 'Add DeckCraft to this folder?') { Install-DeckCraft }
}

$live = @{ part = '' }
# One full Gain City lookup per Singapore day, saved in this folder for every laptop.
# Older finds are kept with their date, for days when the shop cannot be reached.
$saved = @{}
try {
    $old = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'live.js')) -replace '^window\.LIVE=' -replace ';\s*$' | ConvertFrom-Json
    if ($old.gaincity) {
        # price, usual price, page, in the 12% sale (added 26 Dec 2026, so older files lack it), date seen
        foreach ($p in $old.gaincity.PSObject.Properties) { $saved[$p.Name] = @($p.Value | ForEach-Object { $_ }); if ($p.Value.Count -lt 4) { $saved[$p.Name] += $old.date } }
        foreach ($k in 'full', 'date', 'time') { $live[$k] = $old.$k }
    }
} catch { $saved = @{} }
if ($saved.Count -and $live.full -and $live.date -eq $today) {
    Write-Host "Gain City prices were already looked up today at $($live.time). Using those." -ForegroundColor Green
} elseif ($net -ne 'none') {
    $prices = Get-GainCityPrices
    if ($prices.found.Count) {
        foreach ($k in $prices.found.Keys) { $saved[$k] = $prices.found[$k] }
        $live.full = $prices.full; $live.date = $today; $live.time = $now.ToString('h:mm tt', $inv)
    }
}
if ($saved.Count) { $live.gaincity = $saved }
try { $live.part = ("$((Get-CimInstance Win32_ComputerSystem).SystemSKUNumber)" -split '#')[0].Trim().ToUpper() } catch { }
try { [IO.File]::WriteAllText((Join-Path $PSScriptRoot 'live.js'), 'window.LIVE=' + ($live | ConvertTo-Json -Depth 4 -Compress) + ';') }
catch { Write-Host 'Could not save the live prices here (is the thumb drive read-only?). The app will use its saved prices.' -ForegroundColor Yellow }

if ($NoOpen) { exit 0 }
$started = Get-Date
Invoke-Item (Join-Path $PSScriptRoot 'index.html')

# ---------- Open the saved sign ----------
$downloads = (New-Object -ComObject Shell.Application).NameSpace('shell:Downloads').Self.Path
Write-Host "`nThe sign maker is open in your browser. Keep this window open."
while ($true) {
    $a = "$(Read-Host 'After you press Save PowerPoint, press Enter here to edit the sign (or type Q to finish)')".Trim()
    if ($a -match '^q') { break }
    $sign = Get-ChildItem $downloads -Filter *.pptx | Where-Object { $_.LastWriteTime -ge $started -and $_.Name -match '^(Challenger|Harvey Norman|Gain City) ' } | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    $deck = Get-DeckCraft
    if (-not $sign) { Write-Host "No new sign in $downloads yet." -ForegroundColor Yellow }
    elseif ($office) { Invoke-Item -LiteralPath $sign.FullName; Write-Host "Opened $($sign.Name)" }
    elseif ($deck) { Start-Process $deck.FullName -ArgumentList "`"$($sign.FullName)`""; Write-Host "Opened $($sign.Name) in DeckCraft" }
    else { Write-Host "Nothing here can edit it. Copy this file to a PC with PowerPoint: $($sign.FullName)" -ForegroundColor Yellow }
}
