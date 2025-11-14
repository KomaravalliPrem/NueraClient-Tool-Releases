Write-Output "--- TLS + Token test ---"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
Write-Output "SecurityProtocol set to: $([Net.ServicePointManager]::SecurityProtocol)"
if (-not $env:GH_TOKEN) { Write-Output "GH_TOKEN not set in this session"; exit 1 }
$headers = @{ Authorization = "token $env:GH_TOKEN"; 'User-Agent'='nuera-tls-test' }
try {
    $r = Invoke-RestMethod -Uri 'https://api.github.com/repos/KomaravalliPrem/NueraClient-Tool/releases?per_page=1' -Headers $headers -TimeoutSec 20 -ErrorAction Stop
    if ($r -is [array]) { Write-Output "Releases found: $($r.Count)" } else { Write-Output "Releases returned object" }
} catch {
    Write-Output "Invoke-RestMethod failed with token: $($_.Exception.Message)"
    if ($_.Exception.Response -ne $null) { Write-Output "HTTP status: $($_.Exception.Response.StatusCode.Value__)" }
}
Write-Output "--- End TLS + Token test ---"