param([switch]$VerifyOnly)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$folder = Join-Path $env:LOCALAPPDATA TethysGuard
[void][IO.Directory]::CreateDirectory($folder)
$icon = Join-Path $folder 'TethysGuard.ico'
$bitmap = New-Object Drawing.Bitmap 128,128
$graphics = [Drawing.Graphics]::FromImage($bitmap)
$graphics.SmoothingMode = 'AntiAlias'
$graphics.Clear([Drawing.Color]::FromArgb(8,15,25))
$pen = New-Object Drawing.Pen ([Drawing.Color]::FromArgb(85,213,229)),7
$graphics.DrawPolygon($pen,[Drawing.Point[]]@(
    [Drawing.Point]::new(64,10),[Drawing.Point]::new(108,27),
    [Drawing.Point]::new(105,76),[Drawing.Point]::new(89,98),
    [Drawing.Point]::new(64,116),[Drawing.Point]::new(39,98),
    [Drawing.Point]::new(23,76),[Drawing.Point]::new(20,27)))
foreach ($y in 44,63) {
    $graphics.DrawBezier($pen,34,$y,56,($y-19),72,($y+19),94,$y)
}
$graphics.DrawLine($pen,64,44,64,93)
$stream = [IO.MemoryStream]::new()
$bitmap.Save($stream,[Drawing.Imaging.ImageFormat]::Png)
$writer = [IO.BinaryWriter]::new([IO.File]::Create($icon))
try {
    $writer.Write([byte[]](0,0,1,0,1,0,128,128,0,0,1,0,32,0))
    $writer.Write([int]$stream.Length)
    $writer.Write([int]22)
    $writer.Write($stream.ToArray())
} finally {
    $writer.Dispose()
    $graphics.Dispose()
    $stream.Dispose()
    $bitmap.Dispose()
    $pen.Dispose()
}
$desktopFolder = [Environment]::GetFolderPath('DesktopDirectory')
if ($VerifyOnly) { $desktopFolder = $folder }
$link = Join-Path $desktopFolder 'TethysGuard.lnk'
$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($link)
$target = Join-Path $PSScriptRoot 'TethysGuard.cmd'
if ((Test-Path -LiteralPath $link) -and $shortcut.TargetPath -ne $target) {
    throw 'A different shortcut already uses this name. Rename it before installing.'
}
$shortcut.TargetPath = $target
$shortcut.WorkingDirectory = $PSScriptRoot
$shortcut.IconLocation = "$icon,0"
$shortcut.Save()
if ($shell.CreateShortcut($link).TargetPath -ne $target) { throw 'Shortcut verification failed.' }
Write-Output "Verified $link"
