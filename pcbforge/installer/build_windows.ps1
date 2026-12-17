# Builds the Windows installer locally (same steps as the GitHub workflow).
# Needs: Python 3.12, Inno Setup 6 (https://jrsoftware.org/isdl.php)
$ErrorActionPreference = "Stop"
Set-Location (Split-Path $PSScriptRoot -Parent)
python -m pip install -r requirements.txt pyinstaller pillow
python -m unittest tests.test_pipeline tests.test_describe tests.test_free
python installer\make_icon.py
pyinstaller --noconfirm --windowed --name PCBForge --icon installer\pcbforge.ico `
  --add-data "pcbforge\web;pcbforge\web" run_pcbforge.py
& "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe" installer\pcbforge.iss
Write-Host "Installer: dist\PCBForge-Setup-*.exe"
