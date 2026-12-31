# Used by "Start on Windows.bat".
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
Set-Location $PSScriptRoot
$whisperDir = Join-Path $PSScriptRoot 'bin/whisper'

function Has($name) { [bool](Get-Command $name -ErrorAction SilentlyContinue) }
function NodeOk { if (-not (Has 'node')) { return $false }; $v = (& node --version) -replace '^v(\d+).*', '$1'; return [int]$v -ge 22 }
# Programs installed a moment ago are only visible after the PATH is read again.
function RefreshPath {
  $sep = [IO.Path]::PathSeparator
  $env:Path = (@($env:Path, [Environment]::GetEnvironmentVariable('Path', 'Machine'), [Environment]::GetEnvironmentVariable('Path', 'User'), $whisperDir) | Where-Object { $_ }) -join $sep
}
function Install($id) {
  Write-Host "Installing $id ..."
  & winget install --id $id --exact --source winget --accept-package-agreements --accept-source-agreements | Out-Host
  RefreshPath
}
function InstallWhisper {
  Write-Host 'Installing whisper.cpp ...'
  $zip = Join-Path $PSScriptRoot 'bin/whisper.zip'
  New-Item -ItemType Directory -Force (Split-Path $zip) | Out-Null
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  Invoke-WebRequest -UseBasicParsing 'https://github.com/ggml-org/whisper.cpp/releases/download/b5907/whisper-bin-x64.zip' -OutFile $zip
  if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne 'ecca07b277d943e9b9f4712856a144b857271a6b333104e511e1988e80db582b') { Remove-Item $zip; throw 'The whisper.cpp download was damaged.' }
  $tmp = Join-Path $PSScriptRoot 'bin/whisper-unpacked'
  Expand-Archive $zip $tmp -Force
  $exe = Get-ChildItem $tmp -Recurse -Filter 'whisper-cli.exe' | Select-Object -First 1
  New-Item -ItemType Directory -Force $whisperDir | Out-Null
  Copy-Item (Join-Path $exe.DirectoryName '*') $whisperDir -Recurse -Force
  Remove-Item $zip
  Remove-Item $tmp -Recurse
}

try {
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
    if ((Read-Host 'Install them now? This can take several minutes. [Y/n]') -match '^[nN]') { exit 1 }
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
  & node server.js
  exit $LASTEXITCODE
} catch {
  Write-Host $_.Exception.Message
  exit 1
}
