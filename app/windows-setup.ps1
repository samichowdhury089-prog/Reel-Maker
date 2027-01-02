# Used by "Start on Windows.bat" and the Reel Maker icon.
# Started from an extracted ZIP, it copies the app to %LOCALAPPDATA%\ReelMaker\app and adds the icons.
# Models and tools live in %LOCALAPPDATA%\ReelMaker\data, so a new ZIP never downloads them again.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$app = $PSScriptRoot
$data = $PSScriptRoot

function Has($name) { [bool](Get-Command $name -ErrorAction SilentlyContinue) }
function NodeOk { if (-not (Has 'node')) { return $false }; $v = (& node --version) -replace '^v(\d+).*', '$1'; return [int]$v -ge 22 }
# Programs installed a moment ago are only visible after the PATH is read again.
function RefreshPath {
  $sep = [IO.Path]::PathSeparator
  $env:Path = (@($env:Path, [Environment]::GetEnvironmentVariable('Path', 'Machine'), [Environment]::GetEnvironmentVariable('Path', 'User'), (Join-Path $env:LOCALAPPDATA 'Microsoft/WinGet/Links'), (Join-Path $data 'bin/whisper')) | Where-Object { $_ }) -join $sep
}
function Install($id) {
  Write-Host "Installing $id ..."
  & winget install --id $id --exact --source winget --accept-package-agreements --accept-source-agreements | Out-Host
  RefreshPath
}
# Moves one earlier download. It only gets its real name once complete, so an interrupted move is never used.
function MoveDownload($from, $to) {
  if ((Test-Path -LiteralPath $to) -or -not (Test-Path -LiteralPath $from)) { return }
  try {
    New-Item -ItemType Directory -Force (Split-Path $to) | Out-Null
    Move-Item -LiteralPath $from "$to.moving" -Force
    Move-Item -LiteralPath "$to.moving" $to
    Write-Host "Reusing an earlier download: $(Split-Path $to -Leaf)"
  } catch { Write-Host "Could not reuse $from" }
}
# Older versions kept the models and tools inside each extracted folder.
function ReuseDownloads {
  $models = 'Qwen3-4B-Q4_K_M.gguf', 'ggml-large-v3-turbo-q5_0.bin'
  if (-not ($models | Where-Object { -not (Test-Path -LiteralPath (Join-Path $data "models/$_")) })) { return }
  $places = @((Join-Path $HOME 'Downloads'), [Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('MyDocuments')) | Where-Object { $_ }
  $old = @($PSScriptRoot) + @(foreach ($p in $places) {
    Get-ChildItem -Path "$p/Reel-Maker*/app", "$p/Reel-Maker*/Reel-Maker*/app" -Directory -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName }
  })
  foreach ($o in $old) {
    if (-not (Test-Path -LiteralPath (Join-Path $o 'windows-setup.ps1'))) { continue }
    foreach ($m in $models) { MoveDownload (Join-Path $o "models/$m") (Join-Path $data "models/$m") }
    foreach ($b in 'yt-dlp.exe', 'whisper') { MoveDownload (Join-Path $o "bin/$b") (Join-Path $data "bin/$b") }
  }
}
function AppVersion($dir) { try { [version](Get-Content -Raw -LiteralPath (Join-Path $dir 'package.json') | ConvertFrom-Json).version } catch { [version]'0.0' } }
function AddIcon($folder, $target) {
  try {
    $link = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path $folder 'Reel Maker.lnk'))
    $link.TargetPath = $target
    $link.WorkingDirectory = Split-Path $target
    $link.IconLocation = Join-Path $app 'reel-maker.ico'
    $link.Save()
    return $true
  } catch { Write-Host "Could not add an icon to $folder"; return $false }
}
function InstallApp {
  # Started from the icon: this is the installed copy already.
  $here = Split-Path $PSScriptRoot
  if ((Split-Path $here -Leaf) -eq 'ReelMaker' -and (Test-Path -LiteralPath (Join-Path $here 'data'))) { $script:data = Join-Path $here 'data'; return }
  $root = Join-Path $env:LOCALAPPDATA 'ReelMaker'
  $target = Join-Path $root 'app'
  $script:data = Join-Path $root 'data'
  New-Item -ItemType Directory -Force $target, $data | Out-Null
  # An old ZIP must not replace a newer installed version.
  if ((AppVersion $PSScriptRoot) -ge (AppVersion $target)) {
    Write-Host 'Installing Reel Maker on this computer ...'
    Get-ChildItem -LiteralPath $PSScriptRoot | Where-Object { 'models', 'bin', 'node_modules' -notcontains $_.Name } | Copy-Item -Destination $target -Recurse -Force
    foreach ($f in 'Start on Windows.bat', 'How to use.html') { Copy-Item -LiteralPath (Join-Path (Split-Path $PSScriptRoot) $f) $root -Force }
    # Without this Windows would show its "downloaded file" warning at every start.
    Get-ChildItem -LiteralPath $root -File | Unblock-File
    Get-ChildItem -LiteralPath $target -File -Recurse | Unblock-File
  }
  $script:app = $target
  ReuseDownloads
  $start = Join-Path $root 'Start on Windows.bat'
  $onDesktop = AddIcon ([Environment]::GetFolderPath('Desktop')) $start
  $inMenu = AddIcon ([Environment]::GetFolderPath('Programs')) $start
  if ($onDesktop -or $inMenu) {
    Write-Host ''
    Write-Host "Reel Maker is installed. Next time, use the Reel Maker icon $(if ($onDesktop) { 'on your Desktop' } else { 'in the Start menu' })." -ForegroundColor Green
    Write-Host 'You do not need the ZIP file or this folder again.'
    Write-Host ''
  }
}
function InstallWhisper {
  Write-Host 'Installing whisper.cpp ...'
  $zip = Join-Path $data 'bin/whisper.zip'
  New-Item -ItemType Directory -Force (Split-Path $zip) | Out-Null
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  Invoke-WebRequest -UseBasicParsing 'https://github.com/ggml-org/whisper.cpp/releases/download/b5907/whisper-bin-x64.zip' -OutFile $zip
  if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne 'ecca07b277d943e9b9f4712856a144b857271a6b333104e511e1988e80db582b') { Remove-Item $zip; throw 'The whisper.cpp download was damaged.' }
  $tmp = Join-Path $data 'bin/whisper-unpacked'
  Expand-Archive $zip $tmp -Force
  $exe = Get-ChildItem $tmp -Recurse -Filter 'whisper-cli.exe' | Select-Object -First 1
  $whisperDir = Join-Path $data 'bin/whisper'
  New-Item -ItemType Directory -Force $whisperDir | Out-Null
  Copy-Item (Join-Path $exe.DirectoryName '*') $whisperDir -Recurse -Force
  Remove-Item $zip
  Remove-Item $tmp -Recurse
}

try {
  try { InstallApp } catch {
    Write-Host "Could not install Reel Maker on this computer, so it runs from this folder: $($_.Exception.Message)"
    $app = $data = $PSScriptRoot
  }
  Set-Location -LiteralPath $app
  RefreshPath
  $missing = @()
  if (-not (NodeOk)) { $missing += 'Node.js' }
  if (-not (Has 'ffmpeg')) { $missing += 'ffmpeg' }
  if (-not (Has 'llama-server')) { $missing += 'llama.cpp' }
  if (-not (Has 'whisper-cli')) { $missing += 'whisper.cpp' }
  if ($missing.Count) {
    Write-Host "Reel Maker needs these free tools: $($missing -join ', ')"
    Write-Host ''
    Write-Host 'BEFORE YOU CONTINUE' -ForegroundColor Yellow
    Write-Host ' - Free disk space: about 6 GB (including 3 GB of AI models, downloaded when you first use AI mode)'
    Write-Host ' - Memory: 16 GB recommended for AI mode'
    Write-Host ' - Browser: Chrome or Edge'
    Write-Host ''
    $needed = ($missing -contains 'Node.js') -or ($missing -contains 'ffmpeg')
    if ((Read-Host 'Install them now? This can take several minutes. [Y/n]') -match '^[nN]') {
      if ($needed) { exit 1 }
      $missing = @() # only AI tools are missing, and Custom mode works without them
    }
    if (($missing -join ' ') -match 'Node|ffmpeg|llama' -and -not (Has 'winget')) { throw 'winget is missing. Install "App Installer" from the Microsoft Store, then try again.' }
    if ($missing -contains 'Node.js') { Install 'OpenJS.NodeJS.LTS' }
    if ($missing -contains 'ffmpeg') { Install 'Gyan.FFmpeg' }
    if ($missing -contains 'llama.cpp') { Install 'ggml.llamacpp' }
    if ($missing -contains 'whisper.cpp') {
      try { InstallWhisper } catch { Write-Host "Could not install whisper.cpp: $($_.Exception.Message)" }
    }
    if (-not (NodeOk)) { throw 'Node.js 22 or newer is still missing. Restart the computer and try again, or install it from https://nodejs.org.' }
    if (-not (Has 'ffmpeg')) { throw 'ffmpeg is still missing. Restart the computer and try again.' }
    if (-not (Has 'llama-server') -or -not (Has 'whisper-cli')) { Write-Host 'Some AI tools are missing. Custom mode works; AI mode may not.' }
  }
  Write-Host ''
  Write-Host 'Starting Reel Maker. Keep this window open while you use it; close it to stop.'
  $env:OPEN_BROWSER = '1'
  $env:REEL_MAKER_DATA = $data
  & node server.js
  exit $LASTEXITCODE
} catch {
  Write-Host $_.Exception.Message
  exit 1
}
