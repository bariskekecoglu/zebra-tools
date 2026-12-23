# Eklentiyi test edip .vsix olarak paketler. Node.js gerekir.
$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    node test.js; if ($LASTEXITCODE) { throw 'test' }
    npx --yes '@vscode/vsce' package --allow-missing-repository; if ($LASTEXITCODE) { throw 'vsce' }
} finally { Pop-Location }
