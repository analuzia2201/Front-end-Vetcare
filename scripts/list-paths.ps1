$raw = Get-Content 'c:\Users\analu\Front-end Vetcare\swagger.json' -Raw
$json = $raw | ConvertFrom-Json
$paths = $json.paths
foreach ($prop in $paths.PSObject.Properties) {
  $k = $prop.Name
  if (-not $k) { $k = '(vazio)' }
  $methods = $prop.Value.PSObject.Properties.Name -join ', '
  Write-Output "$k => $methods"
}
Write-Output "--- SCHEMAS ---"
foreach ($s in $json.components.schemas.PSObject.Properties) {
  Write-Output ("SCHEMA: " + $s.Name)
  $req = $s.Value.required -join ','
  Write-Output ("  required: " + $req)
  if ($s.Value.properties) {
    foreach ($p in $s.Value.properties.PSObject.Properties) {
      $t = $p.Value.type
      if (-not $t -and $p.Value.allOf) { $t = '$ref(allOf)' }
      if (-not $t -and $p.Value.enum) { $t = 'enum:' + ($p.Value.enum -join '|') }
      Write-Output ("  - " + $p.Name + " : " + $t)
    }
  }
}
