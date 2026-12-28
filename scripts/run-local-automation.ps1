[CmdletBinding()]
param(
  [switch]$HealthCheckOnly
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$workspace = Split-Path -Parent $PSScriptRoot
$dataRoot = "E:\AI\Codex\FrontierRadar"
$logRoot = Join-Path $dataRoot "logs"
$statusRoot = Join-Path $dataRoot "status"
$statusPath = Join-Path $statusRoot "latest.json"
$singaporeOffset = [TimeSpan]::FromHours(8)
$null = New-Item -ItemType Directory -Path $logRoot -Force
$null = New-Item -ItemType Directory -Path $statusRoot -Force

Get-ChildItem -LiteralPath $logRoot -File -Filter "*.log" -ErrorAction SilentlyContinue |
  Where-Object LastWriteTime -lt (Get-Date).AddDays(-30) |
  ForEach-Object { Remove-Item -LiteralPath $_.FullName -Force }

$logPath = Join-Path $logRoot ("daily-{0:yyyyMMdd-HHmmss}.log" -f [DateTimeOffset]::UtcNow.ToOffset($singaporeOffset))
$runMode = if ($HealthCheckOnly) { "health_check" } else { "production" }
$mutex = [Threading.Mutex]::new($false, "Local\FrontierRadarDailyAutomation")
$hasLock = $false
$transcriptStarted = $false
$exitCode = 0

function Write-RunStatus {
  param(
    [Parameter(Mandatory = $true)][string]$Status,
    [Parameter(Mandatory = $true)][string]$Detail
  )

  $payload = [ordered]@{
    status = $Status
    detail = $Detail
    mode = $runMode
    updatedAt = [DateTimeOffset]::UtcNow.ToOffset($singaporeOffset).ToString("o")
    logPath = $logPath
    machine = $env:COMPUTERNAME
    processId = $PID
  }
  $temporaryPath = "$statusPath.$PID.tmp"
  $payload | ConvertTo-Json | Set-Content -LiteralPath $temporaryPath -Encoding UTF8
  Move-Item -LiteralPath $temporaryPath -Destination $statusPath -Force
}

function Write-Phase {
  param([Parameter(Mandatory = $true)][string]$Message)
  Write-Host ("[{0:yyyy-MM-dd HH:mm:ss zzz}] {1}" -f [DateTimeOffset]::UtcNow.ToOffset($singaporeOffset), $Message)
}

function Invoke-NpmPhase {
  param([Parameter(Mandatory = $true)][string]$Script)
  # Windows PowerShell 5 treats native stderr as an error record. Preserve it in
  # the transcript without letting ErrorActionPreference hide the real output.
  $previousPreference = $ErrorActionPreference
  try {
    $ErrorActionPreference = "Continue"
    & $npm run $Script 2>&1 | ForEach-Object { Write-Host "$_" }
    $code = $LASTEXITCODE
  } finally {
    $ErrorActionPreference = $previousPreference
  }
  if ($code -ne 0) { throw "$Script failed with exit code $code; see the preceding output." }
}

try {
  $hasLock = $mutex.WaitOne(0)
  if (-not $hasLock) {
    Write-Host "Frontier Radar automation is already running."
    exit 0
  }

  Write-RunStatus -Status "running" -Detail "Automation process started."
  Start-Transcript -LiteralPath $logPath -Force
  $transcriptStarted = $true
  Write-Phase "Frontier Radar $runMode started."

  Push-Location -LiteralPath $workspace
  try {
    $knownNpm = "C:\Program Files\nodejs\npm.cmd"
    $npm = if (Test-Path -LiteralPath $knownNpm) {
      $knownNpm
    } else {
      (Get-Command npm.cmd -ErrorAction Stop).Source
    }
    Write-Phase "Using npm at $npm."

    $maxAttempts = if ($HealthCheckOnly) { 1 } else { 4 }
    $sourcesComplete = $false
    $productionComplete = $false
    for ($attempt = 1; $attempt -le $maxAttempts; $attempt++) {
      try {
        Write-Phase "Starting attempt $attempt of $maxAttempts."
        if ($HealthCheckOnly) {
          Write-Phase "Checking automation environment."
          Invoke-NpmPhase "automation:check"

          Write-Phase "Checking Supabase connectivity without treating the API key as a JWT."
          Invoke-NpmPhase "supabase:check"
        } else {
          if (-not $sourcesComplete) {
            Write-Phase "Synchronizing the source registry."
            Invoke-NpmPhase "sources:sync"
            $sourcesComplete = $true
          }

          if (-not $productionComplete) {
            Write-Phase "Running daily card automation."
            Invoke-NpmPhase "automate:combined"
            $productionComplete = $true
          }
        }

        Write-Phase "Auditing platform capacity."
        Invoke-NpmPhase "capacity:audit"
        break
      } catch {
        if ($attempt -ge $maxAttempts) { throw }
        $retryDetail = "Attempt $attempt failed: $($_.Exception.Message). Retrying in 10 minutes."
        Write-RunStatus -Status "retrying" -Detail $retryDetail
        Write-Phase $retryDetail
        Start-Sleep -Seconds 600
      }
    }
  } finally {
    Pop-Location
  }

  Write-RunStatus -Status "succeeded" -Detail "All $runMode phases completed successfully."
  Write-Phase "Frontier Radar $runMode completed successfully."
} catch {
  $exitCode = 1
  Write-RunStatus -Status "failed" -Detail $_.Exception.Message
  Write-Error $_
} finally {
  if ($transcriptStarted) {
    try { Stop-Transcript | Out-Null } catch {}
  }
  if ($hasLock) { $mutex.ReleaseMutex() }
  $mutex.Dispose()
}

exit $exitCode
