#requires -Version 7.4
param([switch]$Schedule)
$ErrorActionPreference = 'Stop'
$config = Join-Path $env:LOCALAPPDATA 'SoftyenBackup/config.json'
$c = Get-Content -LiteralPath $config -Raw | ConvertFrom-Json
foreach ($key in 'PGHOST','PGUSER','PGDATABASE','PGSSLROOTCERT','PGPASSFILE','OneDriveRoot','Recipient') {
    if ([string]::IsNullOrWhiteSpace($c.$key)) { throw "Missing $key" }
    if ($key.StartsWith('PG')) { Set-Item "Env:$key" $c.$key }
}
if ($c.Recipient -cnotmatch '^age1[a-z0-9]{58}$') { throw 'Expected an age public recipient' }
if (!(Test-Path -LiteralPath $c.OneDriveRoot -PathType Container)) { throw 'Check OneDrive root' }
if ($Schedule) {
    if (!$IsWindows -or (Get-TimeZone).Id -ne 'India Standard Time') { throw 'Set Windows to India Standard Time first' }
    $action = New-ScheduledTaskAction -Execute "$PSHOME\pwsh.exe" -Argument ('-NoProfile -NonInteractive -File "' + $PSCommandPath + '"')
    $trigger = New-ScheduledTaskTrigger -Daily -At '22:25'
    $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -WakeToRun -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 30)
    Register-ScheduledTask -TaskName 'Softyen encrypted snapshot' -Action $action -Trigger $trigger -Settings $settings
    return
}
$env:PGSSLMODE='verify-full'
$env:PGCONNECT_TIMEOUT='30'
$dir = Join-Path $c.OneDriveRoot 'Softyen Backups'
[IO.Directory]::CreateDirectory($dir) | Out-Null
$tmp = Join-Path $dir ("." + [guid]::NewGuid() + ".age")
$final = Join-Path $dir ("softyen-" + [datetime]::UtcNow.ToString("yyyyMMddTHHmmssfffZ") + ".dump.age")
$dump = [Diagnostics.Process]::new()
$age = [Diagnostics.Process]::new()
try {
    $dump.StartInfo.FileName = (Get-Command pg_dump -CommandType Application).Source
    $dump.StartInfo.Arguments = '--no-password --format=custom --data-only --no-owner --no-privileges --strict-names --table=softyen.orders --table=softyen.order_activity --table=softyen.menu_versions --table=softyen.order_policy --table=softyen.daily_numbers --table=public.softyen_gallery'
    $dump.StartInfo.UseShellExecute = $false
    $dump.StartInfo.RedirectStandardOutput = $true
    $age.StartInfo.FileName = (Get-Command age -CommandType Application).Source
    $age.StartInfo.UseShellExecute = $false
    $age.StartInfo.RedirectStandardInput = $true
    foreach ($arg in '--encrypt','--recipient',$c.Recipient,'--output',$tmp) { $age.StartInfo.ArgumentList.Add($arg) }
    $ageStarted = $age.Start()
    $dumpStarted = $dump.Start()
    if (!$ageStarted -or !$dumpStarted) { throw 'Cannot start backup tools' }
    try { $dump.StandardOutput.BaseStream.CopyTo($age.StandardInput.BaseStream) }
    finally { $age.StandardInput.Close() }
    $dump.WaitForExit()
    $age.WaitForExit()
    if ($dump.ExitCode -or $age.ExitCode -or !(Get-Item -Force -LiteralPath $tmp).Length) { throw 'Backup failed' }
    [IO.File]::Move($tmp,$final)
    Write-Output "Encrypted locally. Verify OneDrive sync for $final"
} finally {
    foreach ($p in $dump,$age) {
        if (((($p -eq $age) -and $ageStarted) -or (($p -eq $dump) -and $dumpStarted)) -and !$p.HasExited) { $p.Kill(); $p.WaitForExit() }
        $p.Dispose()
    }
    if (Test-Path -LiteralPath $tmp) { Remove-Item -Force -LiteralPath $tmp }
}
