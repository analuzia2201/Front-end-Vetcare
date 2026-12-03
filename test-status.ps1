$base = "https://vetcare-zcak.onrender.com"
$r = Invoke-WebRequest -Uri "$base/auth/login" -Method Post -ContentType "application/json" -Body '{"email":"fulano@email.com","password":"123456"}' -UseBasicParsing
$token = ($r.Content | ConvertFrom-Json).accessToken
$headers = @{ Authorization = "Bearer $token" }

# Cria registro de teste
$postBody = @{ name = "Teste Status QA"; cpf = "11122233344"; phone = "11988887777"; email = "status.qa@test.com" } | ConvertTo-Json
$rp = Invoke-WebRequest -Uri "$base/guardians" -Method Post -ContentType "application/json" -Headers $headers -Body $postBody -UseBasicParsing
$gid = ($rp.Content | ConvertFrom-Json).id
Write-Output "Criado: $gid"

# PATCH com status
$patchBody = @{ status = "INACTIVE" } | ConvertTo-Json
try {
  $rp2 = Invoke-WebRequest -Uri "$base/guardians/$gid" -Method Patch -ContentType "application/json" -Headers $headers -Body $patchBody -UseBasicParsing
  Write-Output "PATCH status OK:"
  Write-Output $rp2.Content
} catch {
  Write-Output "PATCH status erro: $($_.Exception.Response.StatusCode.value__)"
  $sr = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
  Write-Output $sr.ReadToEnd()
}

# Reativar
$patchBody2 = @{ status = "ACTIVE" } | ConvertTo-Json
try {
  $rp3 = Invoke-WebRequest -Uri "$base/guardians/$gid" -Method Patch -ContentType "application/json" -Headers $headers -Body $patchBody2 -UseBasicParsing
  Write-Output "Reativar OK: $($rp3.StatusCode)"
} catch {
  Write-Output "Reativar erro: $($_.Exception.Response.StatusCode.value__)"
}
