$token = $env:GH_TOKEN
Write-Output "GH_TOKEN present: $([bool]($token))"
if (-not $token) {
    Write-Output "GH_TOKEN not set"
    exit 1
}
$headers = @{ Authorization = "token $token"; "User-Agent" = "nuera-check" }
try {
    $resp = Invoke-RestMethod -Uri "https://api.github.com/repos/KomaravalliPrem/NueraClient-Tool/releases?per_page=1" -Headers $headers -ErrorAction Stop
    $resp | ConvertTo-Json -Depth 4
} catch {
    if ($_.Exception.Response -ne $null) {
        Write-Output "HTTP Status: $($_.Exception.Response.StatusCode.Value__)"
        try {
            $stream = $_.Exception.Response.GetResponseStream()
            $reader = New-Object System.IO.StreamReader($stream)
            $body = $reader.ReadToEnd()
            if ($body) { Write-Output "Body:\n$body" }
        } catch {
            # ignore body read errors
        }
    } else {
        Write-Output "Error: $($_.Exception.Message)"
    }
}
