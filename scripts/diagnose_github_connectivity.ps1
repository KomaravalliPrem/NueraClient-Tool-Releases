Write-Output "--- Diagnose GitHub connectivity ---"
# Show GH_TOKEN presence (do not print full token)
$hasToken = -not [string]::IsNullOrEmpty($env:GH_TOKEN)
Write-Output "GH_TOKEN present: $hasToken"
if ($hasToken) {
    $masked = if ($env:GH_TOKEN.Length -gt 8) { $env:GH_TOKEN.Substring(0,4) + '...' + $env:GH_TOKEN.Substring($env:GH_TOKEN.Length-4) } else { '***' }
    Write-Output "GH_TOKEN (masked): $masked"
}

# Show proxy env vars
Write-Output "HTTP_PROXY: $env:HTTP_PROXY"
Write-Output "HTTPS_PROXY: $env:HTTPS_PROXY"

# Show system time
Write-Output "System time: $(Get-Date -Format o)"

# Test TCP connectivity to api.github.com:443
Write-Output "\nTesting TCP connection to api.github.com:443 (this tests firewall/proxy reachability)"
try {
    $t = Test-NetConnection -ComputerName api.github.com -Port 443 -WarningAction SilentlyContinue
    if ($t -ne $null) { Write-Output $t } else { Write-Output "Test-NetConnection returned no data" }
} catch {
    Write-Output "Test-NetConnection error: $_"
}

# Try a minimal HTTPS request via Invoke-WebRequest (no auth) to check TLS
Write-Output "\nTrying Invoke-WebRequest to https://api.github.com (no auth)"
try {
    $r = Invoke-WebRequest -Uri 'https://api.github.com' -UseBasicParsing -TimeoutSec 15 -ErrorAction Stop
    Write-Output "StatusCode: $($r.StatusCode)"
    Write-Output "Headers:"
    $r.Headers | Format-List | Out-String | Write-Output
} catch {
    Write-Output "Invoke-WebRequest failed: $($_.Exception.Message)"
    if ($_.Exception.Response -ne $null) {
        Write-Output "HTTP status: $($_.Exception.Response.StatusCode.Value__)"
        try { $body = (New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())).ReadToEnd(); if ($body) { Write-Output "Body:\n$body" } } catch { }
    }
}

# Try a GitHub API call with token (if token exists)
if ($hasToken) {
    Write-Output "\nTrying Invoke-RestMethod to GitHub Releases with token (minimal test)"
    $headers = @{ Authorization = "token $env:GH_TOKEN"; 'User-Agent' = 'nuera-diagnose' }
    try {
        $j = Invoke-RestMethod -Uri 'https://api.github.com/repos/KomaravalliPrem/NueraClient-Tool/releases?per_page=1' -Headers $headers -TimeoutSec 20 -ErrorAction Stop
        Write-Output "Releases API returned: $(if ($j -is [array]) { $j.Count } else { 'object' })"
    } catch {
        Write-Output "Invoke-RestMethod failed: $($_.Exception.Message)"
        if ($_.Exception.Response -ne $null) { Write-Output "HTTP status: $($_.Exception.Response.StatusCode.Value__)" }
    }
} else { Write-Output "Skipping token test (no GH_TOKEN)" }

Write-Output "--- End diagnostic ---"