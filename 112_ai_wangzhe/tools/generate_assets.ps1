$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing
$source = Join-Path $PSScriptRoot "AssetGenerator.cs"
Add-Type -Path $source -ReferencedAssemblies "System.Drawing"
$root = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot "..\resource"))
[WZ.AssetGenerator]::Generate($root)
Write-Output "Assets generated at $root"
