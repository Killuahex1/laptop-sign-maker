# Started by "Sign Maker.cmd". Checks the internet, offers DeckCraft if there is no PowerPoint, gets today's
# Challenger and Gain City prices, opens the sign maker, then opens the sign you save.
# Keep this file plain ASCII: Windows PowerShell 5.1 misreads other characters.
param([switch]$NoOpen, [switch]$PretendNoPowerPoint, [string]$TestUrl = 'http://www.msftconnecttest.com/connecttest.txt')
$ErrorActionPreference = 'Stop'
$curl = "$env:SystemRoot\System32\curl.exe"
$drive = Split-Path $PSScriptRoot
$inv = [cultureinfo]::InvariantCulture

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

function Get-DeckCraft { Get-ChildItem (Join-Path $drive 'DeckCraft') -Filter deckcraft.exe -Recurse -ErrorAction SilentlyContinue | Where-Object { $_.FullName -match "windows-$arch-" } | Select-Object -First 1 }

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
            $Found[$code] = @([double]::Parse($price, $inv), [double]::Parse($usual, $inv), $url)
        }
    }
}

# Laptops are kept by model code, everything else by its web address name
function Read-Challenger([string]$Json, $Found) {
    foreach ($p in ($Json | ConvertFrom-Json).products) {
        $v = @($p.variants)[0]
        $price = [double]::Parse($v.price, $inv)
        $usual = if ($v.compare_at_price) { [double]::Parse($v.compare_at_price, $inv) } else { $price }
        $model = [regex]::Match($p.title, '(?i)\b\d\d-[a-z]{2}\d{4}[a-z]{1,2}\b').Value.ToUpper()
        $key = if ($model) { $model } else { $p.handle }
        $Found[$key] = @($price, [math]::Max($usual, $price), [bool]$v.available, $p.handle)
    }
}

# Reads both shops' ordinary product pages, a few requests each. Challenger allows very few, so
# its laptops come first (one page has them all) and its add-ons are tried once at the end.
# If a shop stops answering, the prices it already gave are kept; the app marks the rest as saved ones.
function Get-ShopPrices {
    $shops = @{
        gaincity = @{ name = 'Gain City'; base = 'https://www.gaincity.com/'; found = @{}; ok = $true
            pages = 'brands/hp', 'brands/hp?p=2', 'brands/hp?p=3', 'brands/hp?p=4', 'computers-and-accessories/microsoft-software', 'computers-and-accessories/mouse' }
        challenger = @{ name = 'Challenger'; base = 'https://online.challenger.sg/collections/'; found = @{}; ok = $true
            pages = 'hp', 'norton', 'microsoft', 'logitech' | ForEach-Object { "$_/products.json?limit=250" } }
    }
    $temp = [IO.Path]::GetTempFileName(); $total = $shops.gaincity.pages.Count + $shops.challenger.pages.Count; $n = 0
    foreach ($step in 'challenger 0', 'gaincity 0', 'gaincity 1', 'gaincity 2', 'gaincity 3', 'gaincity 4', 'gaincity 5', 'challenger again', 'challenger wait', 'challenger 1', 'challenger 2', 'challenger 3') {
        $k, $i = $step -split ' '; $shop = $shops[$k]
        if ($i -in 'again', 'wait') {   # the laptop page gets two more chances
            if ($shop.found.Count) { continue }
            if ($i -eq 'wait') { Write-Host 'Challenger asked for a pause. Waiting 1 minute...'; Start-Sleep 61 }
            $shop.ok = $true; $i = 0; $n--
        }
        if (-not $shop.ok) { continue }
        $i = [int]$i
        $n++; Write-Host "Checking prices ($n of $total): $($shop.name)"
        try {
            # Windows' own curl: Gain City refuses PowerShell's web client
            $status = & $curl -sSL -m 40 -A 'SignMaker/1.0' -o $temp -w '%{http_code}' ($shop.base + $shop.pages[$i])
            if ($status -ne '200') { throw "answer $status" }
            $text = [IO.File]::ReadAllText($temp)
            if ($k -eq 'gaincity') { Read-GainCity $text $shop.found } else { Read-Challenger $text $shop.found }
        } catch {
            $shop.ok = $false
            if ($shop.found.Count) { Write-Host "$($shop.name) is busy, so some of its prices will be the saved ones." }
            else { Write-Host "$($shop.name) did not answer ($($_.Exception.Message))." -ForegroundColor Yellow }
        }
        Start-Sleep -Milliseconds 1500
    }
    Remove-Item $temp -ErrorAction SilentlyContinue
    foreach ($k in 'challenger', 'gaincity') {
        if ($shops[$k].found.Count) { Write-Host "$($shops[$k].name): $($shops[$k].found.Count) prices found." -ForegroundColor Green }
        else { Write-Host "$($shops[$k].name): no prices today. The app will use the ones saved on 25 Dec 2026." -ForegroundColor Yellow }
    }
    @{ full = $shops.gaincity.ok -and $shops.challenger.found.Count -gt 0; gaincity = $shops.gaincity.found; challenger = $shops.challenger.found }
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
if ($net -eq 'none') { Write-Host 'Continuing offline. Prices will be the saved ones from 25 Dec 2026.' }

$office = -not $PretendNoPowerPoint -and [bool]('HKLM:', 'HKCU:' | Where-Object { Test-Path "$_\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\powerpnt.exe" })
if (-not $office -and -not (Get-DeckCraft)) {
    Write-Host "`nThis laptop has no PowerPoint. DeckCraft is a free app that can edit the signs."
    if ($net -eq 'none') { Write-Host 'It needs the internet to download, so it is skipped for now.' }
    elseif (Read-YesNo 'Add DeckCraft to this folder?') { Install-DeckCraft }
}

$live = @{ part = '' }
# Prices this folder got in the last 3 hours are used again, so going from laptop to laptop is quick
$old = $null
try {
    $old = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'live.js')) -replace '^window\.LIVE=' -replace ';\s*$' | ConvertFrom-Json
    $age = (Get-Date) - [datetime]::ParseExact("$($old.date) $($old.time)", 'yyyy-MM-dd h:mm tt', $inv)
    if (-not $old.full -or $age.TotalHours -ge 3 -or $age.TotalMinutes -lt -1 -or $old.date -ne (Get-Date).ToString('yyyy-MM-dd', $inv)) { $old = $null }
} catch { $old = $null }
if ($old) {
    Write-Host "Using the shop prices checked at $($old.time)." -ForegroundColor Green
    foreach ($k in 'full', 'date', 'time', 'challenger', 'gaincity') { $live[$k] = $old.$k }
} elseif ($net -ne 'none') {
    Write-Host 'Getting today''s prices. This takes 1 to 2 minutes.'
    $prices = Get-ShopPrices; $now = Get-Date
    $live.full = $prices.full
    foreach ($k in 'challenger', 'gaincity') { if ($prices[$k].Count) { $live[$k] = $prices[$k]; $live.date = $now.ToString('yyyy-MM-dd', $inv); $live.time = $now.ToString('h:mm tt', $inv) } }
}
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
