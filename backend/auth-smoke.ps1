$ErrorActionPreference = 'Stop'
$base = 'http://localhost:3000/api'
$user = "auth_$(Get-Random -Maximum 99999)"
$pass = 'SupaAuth!123'
$email = "$user@example.com"

Write-Host "=== REGISTER (Supabase Auth) $user / $email ==="
try {
  $reg = Invoke-RestMethod -Uri "$base/auth/register" -Method Post -ContentType 'application/json' -Body (@{ username=$user; email=$email; password=$pass; passwordConfirm=$pass } | ConvertTo-Json)
  Write-Host "REGISTER_OK id=$($reg.user.id) token_len=$($reg.token.Length)"
} catch {
  Write-Host "REGISTER_FAIL: $($_.Exception.Message)"
  if ($_.ErrorDetails) { Write-Host $_.ErrorDetails.Message }
  exit 1
}

Write-Host "`n=== LOGIN by username ==="
try {
  $login = Invoke-RestMethod -Uri "$base/auth/login" -Method Post -ContentType 'application/json' -Body (@{ username=$user; password=$pass } | ConvertTo-Json)
  Write-Host "LOGIN_OK id=$($login.user.id) username=$($login.user.username)"
  $token = $login.token
} catch {
  Write-Host "LOGIN_FAIL: $($_.Exception.Message)"
  if ($_.ErrorDetails) { Write-Host $_.ErrorDetails.Message }
  exit 1
}

Write-Host "`n=== LOGIN wrong password (expect 401) ==="
try {
  Invoke-RestMethod -Uri "$base/auth/login" -Method Post -ContentType 'application/json' -Body (@{ username=$user; password='wrong-password' } | ConvertTo-Json) | Out-Null
  Write-Host "WRONG_PASS_UNEXPECTED_OK"
} catch {
  Write-Host "WRONG_PASS_STATUS=$($_.Exception.Response.StatusCode.value__)"
  if ($_.ErrorDetails) { Write-Host $_.ErrorDetails.Message }
}

Write-Host "`n=== ME ==="
$me = Invoke-RestMethod -Uri "$base/auth/me" -Method Get -Headers @{ Authorization = "Bearer $token" }
Write-Host "ME_OK $($me.username) $($me.email)"

Write-Host "`n=== LOGOUT ==="
$out = Invoke-RestMethod -Uri "$base/auth/logout" -Method Post -Headers @{ Authorization = "Bearer $token" }
Write-Host "LOGOUT_OK $($out | ConvertTo-Json -Compress)"

Write-Host "`n=== DUPLICATE EMAIL (expect 409) ==="
try {
  Invoke-RestMethod -Uri "$base/auth/register" -Method Post -ContentType 'application/json' -Body (@{ username="${user}_b"; email=$email; password=$pass } | ConvertTo-Json) | Out-Null
  Write-Host "DUP_EMAIL_UNEXPECTED_OK"
} catch {
  Write-Host "DUP_EMAIL_STATUS=$($_.Exception.Response.StatusCode.value__)"
  if ($_.ErrorDetails) { Write-Host $_.ErrorDetails.Message }
}

Write-Host "`n=== DONE user=$user ==="
