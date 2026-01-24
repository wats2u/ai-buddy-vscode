$certName = "AI Buddy Self Signed"
$certPassword = ConvertTo-SecureString -String "password" -Force -AsPlainText
$certFile = "$PSScriptRoot\..\certs\cert.pfx"

# Create directory if it doesn't exist
$certDir = Split-Path $certFile
if (!(Test-Path $certDir)) {
    New-Item -ItemType Directory -Force -Path $certDir
}

# Generate Certificate
$cert = New-SelfSignedCertificate -CertStoreLocation "Cert:\CurrentUser\My" -Type CodeSigningCert -Subject "CN=$certName"

# Export to PFX
$param = @{
    Cert     = $cert
    FilePath = $certFile
    Password = $certPassword
}
Export-PfxCertificate @param

# Clean up from store (optional, keeping it clean for dev)
# Remove-Item -Path "Cert:\CurrentUser\My\$($cert.Thumbprint)"

Write-Host "Certificate generated at $certFile"
