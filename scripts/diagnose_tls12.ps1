Write-Output "--- TLS 1.2 test ---"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
Write-Output "SecurityProtocol set to: $([Net.ServicePointManager]::SecurityProtocol)"
try {
    $r = Invoke-RestMethod -Uri 'https://api.github.com/repos/KomaravalliPrem/NueraClient-Tool/releases?per_page=1' -Headers @{ 'User-Agent'='nuera-tls-test' } -TimeoutSec 20 -ErrorAction Stop
    Write-Output "Invoke-RestMethod succeeded. Releases returned: $(if ($r -is [array]) { $r.Count } else { 'object' })"
} catch {
    Write-Output "Invoke-RestMethod failed after forcing TLS12: $($_.Exception.Message)"
    if ($_.Exception.Response -ne $null) { Write-Output "HTTP status: $($_.Exception.Response.StatusCode.Value__)" }
}
Write-Output "--- End TLS 1.2 test ---"