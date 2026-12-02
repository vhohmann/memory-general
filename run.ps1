param(
    [switch]$InstallModels
)

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    throw "Node.js 22.13 or newer is required. Install the current LTS release from https://nodejs.org/."
}
$nodeVersion = [version]((node --version).TrimStart("v"))
if ($nodeVersion -lt [version]"22.13.0") {
    throw "Node.js 22.13 or newer is required; found $($nodeVersion)."
}

$llm = if ($env:MEMORY_BOY_LLM_MODEL) { $env:MEMORY_BOY_LLM_MODEL } else { "qwen2.5:7b" }
$embed = if ($env:MEMORY_BOY_EMBED_MODEL) { $env:MEMORY_BOY_EMBED_MODEL } else { "bge-m3" }

if ($InstallModels) {
    if (-not (Get-Command ollama -ErrorAction SilentlyContinue)) {
        throw "Ollama was not found. Install it from https://ollama.com/download and try again."
    }
    try {
        Invoke-RestMethod -Uri "http://127.0.0.1:11434/api/tags" -TimeoutSec 2 | Out-Null
    }
    catch {
        Write-Host "Starting Ollama..."
        Start-Process ollama -ArgumentList "serve" -WindowStyle Hidden
        Start-Sleep -Seconds 3
    }
    Write-Host "Downloading/updating $llm (large download on first run)..."
    & ollama pull $llm
    Write-Host "Downloading/updating $embed..."
    & ollama pull $embed
}

Write-Host ""
Write-Host "Memory Boy: http://127.0.0.1:8000" -ForegroundColor Green
Write-Host "Generator/judge: $llm | Embeddings: $embed"
Write-Host "No npm/Python dependency installation is needed."
Write-Host "Press Ctrl+C to stop. Use .\run.ps1 -InstallModels to download configured models."
Write-Host ""
& node server/index.js
