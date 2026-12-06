# Arma salas/descargar/SalasDeVoz.exe (usa el compilador de C# que ya trae Windows)
$ErrorActionPreference = 'Stop'
$aqui = Split-Path -Parent $MyInvocation.MyCommand.Path
$salas = Split-Path -Parent $aqui
Add-Type -AssemblyName System.Drawing

# ícono .ico con varios tamaños (cada uno guardado como PNG adentro), desde icon-512.png
$src = [System.Drawing.Image]::FromFile((Join-Path $salas 'icon-512.png'))
$tams = 256, 64, 48, 32, 16
$pngs = foreach ($t in $tams) {
  $bmp = New-Object System.Drawing.Bitmap $t, $t
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = 'HighQualityBicubic'; $g.SmoothingMode = 'HighQuality'; $g.PixelOffsetMode = 'HighQuality'
  $g.DrawImage($src, 0, 0, $t, $t); $g.Dispose()
  $ms = New-Object System.IO.MemoryStream
  $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose()
  , $ms.ToArray()
}
$src.Dispose()
$ico = Join-Path $aqui 'salas.ico'
$fs = [System.IO.File]::Create($ico)
$w = New-Object System.IO.BinaryWriter $fs
$w.Write([uint16]0); $w.Write([uint16]1); $w.Write([uint16]$tams.Count)
$off = 6 + 16 * $tams.Count
for ($i = 0; $i -lt $tams.Count; $i++) {
  $t = $tams[$i]; $b = if ($t -ge 256) { 0 } else { $t }
  $w.Write([byte]$b); $w.Write([byte]$b); $w.Write([byte]0); $w.Write([byte]0)
  $w.Write([uint16]1); $w.Write([uint16]32); $w.Write([uint32]$pngs[$i].Length); $w.Write([uint32]$off)
  $off += $pngs[$i].Length
}
foreach ($p in $pngs) { $w.Write($p) }
$w.Close()

$out = Join-Path $salas 'descargar'
New-Item -ItemType Directory -Force $out | Out-Null
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
& $csc /nologo /target:winexe /optimize+ /codepage:65001 "/win32icon:$ico" "/out:$(Join-Path $out 'SalasDeVoz.exe')" `
  /reference:System.Windows.Forms.dll /reference:Microsoft.CSharp.dll /reference:System.Core.dll (Join-Path $aqui 'SalasDeVoz.cs')
if ($LASTEXITCODE -ne 0) { throw 'no compiló' }
Get-Item (Join-Path $out 'SalasDeVoz.exe') | Select-Object Name, Length
