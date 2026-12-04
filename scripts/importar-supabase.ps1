# Envia os cadastros do guia (e a varredura, se houver) para o Supabase.
# Pede a URL e a chave service_role na hora: nada fica salvo em arquivo.
# Uso (PowerShell, na pasta prospeccao):  & .\scripts\importar-supabase.ps1
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')

$url = Read-Host 'URL do projeto (ex.: https://xxxx.supabase.co)'
$url = $url.Trim() -replace '/rest/v1/?$', '' -replace '/$', ''
$segura = Read-Host 'Chave service_role / secret (Project Settings > API Keys)' -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($segura)
try {
  $env:SUPABASE_URL = $url
  $env:SUPABASE_SERVICE_ROLE_KEY = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
  node scripts/importar-supabase.mjs
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
  Remove-Item Env:SUPABASE_SERVICE_ROLE_KEY -ErrorAction SilentlyContinue
  Remove-Item Env:SUPABASE_URL -ErrorAction SilentlyContinue
}
