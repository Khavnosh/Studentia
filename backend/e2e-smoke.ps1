$ErrorActionPreference = 'Stop'
$base = 'http://localhost:3000/api'
$user = "e2e_$(Get-Random -Maximum 99999)"
$pass = 'E2ePass!123'
$email = "$user@test.local"

Write-Host "=== 1. REGISTER $user ==="
try {
  $reg = Invoke-RestMethod -Uri "$base/auth/register" -Method Post -ContentType 'application/json' -Body (@{ username=$user; email=$email; password=$pass; passwordConfirm=$pass } | ConvertTo-Json)
  Write-Host "REGISTER_OK: $($reg | ConvertTo-Json -Depth 6)"
} catch {
  Write-Host "REGISTER_FAIL: $($_.Exception.Message)"
  if ($_.ErrorDetails) { Write-Host $_.ErrorDetails.Message }
  exit 1
}

Write-Host ""
Write-Host "=== 2. LOGIN ==="
try {
  $login = Invoke-RestMethod -Uri "$base/auth/login" -Method Post -ContentType 'application/json' -Body (@{ username=$user; password=$pass } | ConvertTo-Json)
  Write-Host "LOGIN_OK: $($login | ConvertTo-Json -Depth 6)"
  $token = $null
  if ($login.token) { $token = $login.token }
  elseif ($login.accessToken) { $token = $login.accessToken }
  elseif ($login.data -and $login.data.token) { $token = $login.data.token }
  if (-not $token) { Write-Host "NO_TOKEN in login response"; exit 1 }
} catch {
  Write-Host "LOGIN_FAIL: $($_.Exception.Message)"
  if ($_.ErrorDetails) { Write-Host $_.ErrorDetails.Message }
  exit 1
}
Write-Host "TOKEN_LEN=$($token.Length)"
$headers = @{ Authorization = "Bearer $token"; 'Content-Type' = 'application/json' }

Write-Host ""
Write-Host "=== 3. CREATE NOTES ==="
$notes = @(
  @{ title = 'Photosynthesis'; content = 'Photosynthesis converts sunlight, water, and carbon dioxide into glucose and oxygen. It happens in the chloroplasts of plant cells.' },
  @{ title = 'French Revolution'; content = 'The French Revolution began in 1789 with the storming of the Bastille. Key causes included financial crisis, social inequality, and Enlightenment ideas.' },
  @{ title = 'My grocery list'; content = 'Buy milk, eggs, bread, and bananas this weekend.' }
)
$noteIds = @()
foreach ($n in $notes) {
  try {
    $r = Invoke-RestMethod -Uri "$base/notes" -Method Post -Headers $headers -Body ($n | ConvertTo-Json)
    $noteIds += $r.id
    Write-Host "NOTE_OK: $($r.id) | $($r.title)"
  } catch {
    Write-Host "NOTE_FAIL: $($_.Exception.Message)"
    if ($_.ErrorDetails) { Write-Host $_.ErrorDetails.Message }
    exit 1
  }
}
Start-Sleep -Seconds 2

Write-Host ""
Write-Host "=== 4. CHAT RAG ==="
try {
  $chat = Invoke-RestMethod -Uri "$base/chat" -Method Post -Headers $headers -Body (@{ message = 'What does photosynthesis produce?' } | ConvertTo-Json)
  Write-Host "CHAT_OK: $($chat | ConvertTo-Json -Depth 6)"
} catch {
  Write-Host "CHAT_FAIL: $($_.Exception.Message)"
  if ($_.ErrorDetails) { Write-Host $_.ErrorDetails.Message }
}

Write-Host ""
Write-Host "=== 5. LIST NOTES ==="
try {
  $list = Invoke-RestMethod -Uri "$base/notes" -Method Get -Headers $headers
  $titles = @($list | ForEach-Object { $_.title }) -join ', '
  Write-Host "LIST_OK count=$(@($list).Length) titles=$titles"
} catch {
  Write-Host "LIST_FAIL: $($_.Exception.Message)"
  if ($_.ErrorDetails) { Write-Host $_.ErrorDetails.Message }
}

Write-Host ""
Write-Host "=== 6. AUTH ME ==="
try {
  $me = Invoke-RestMethod -Uri "$base/auth/me" -Method Get -Headers $headers
  Write-Host "ME_OK: $($me | ConvertTo-Json -Depth 6)"
} catch {
  Write-Host "ME_FAIL: $($_.Exception.Message)"
  if ($_.ErrorDetails) { Write-Host $_.ErrorDetails.Message }
}

Write-Host ""
Write-Host "=== DONE user=$user ==="
