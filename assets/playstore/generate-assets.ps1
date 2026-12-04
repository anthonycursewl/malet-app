# Genera los assets de la ficha de Google Play.
#
# Uso (Windows, PowerShell 5.1+):
#   powershell -ExecutionPolicy Bypass -File assets/playstore/generate-assets.ps1
#
# Requiere System.Drawing (viene con Windows) y la fuente Segoe UI.
# El icono de origen y el branding son los mismos que usa la app.

param(
    [string]$SourceIcon = (Join-Path $PSScriptRoot '..\images\malet\malet_app_icon.png'),
    [string]$OutDir = $PSScriptRoot
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

function Get-AlphaBounds {
    param([System.Drawing.Bitmap]$Bitmap)

    $minX = $Bitmap.Width
    $minY = $Bitmap.Height
    $maxX = 0
    $maxY = 0

    for ($y = 0; $y -lt $Bitmap.Height; $y++) {
        for ($x = 0; $x -lt $Bitmap.Width; $x++) {
            if ($Bitmap.GetPixel($x, $y).A -gt 8) {
                if ($x -lt $minX) { $minX = $x }
                if ($y -lt $minY) { $minY = $y }
                if ($x -gt $maxX) { $maxX = $x }
                if ($y -gt $maxY) { $maxY = $y }
            }
        }
    }

    if ($maxX -le $minX -or $maxY -le $minY) {
        throw "El icono de origen no tiene píxeles visibles: $SourceIcon"
    }

    return [System.Drawing.Rectangle]::new($minX, $minY, $maxX - $minX + 1, $maxY - $minY + 1)
}

function New-RoundedPath {
    param(
        [single]$X,
        [single]$Y,
        [single]$Width,
        [single]$Height,
        [single]$Radius
    )

    $path = [System.Drawing.Drawing2D.GraphicsPath]::new()
    $diameter = $Radius * 2
    $path.AddArc($X, $Y, $diameter, $diameter, 180, 90)
    $path.AddArc($X + $Width - $diameter, $Y, $diameter, $diameter, 270, 90)
    $path.AddArc($X + $Width - $diameter, $Y + $Height - $diameter, $diameter, $diameter, 0, 90)
    $path.AddArc($X, $Y + $Height - $diameter, $diameter, $diameter, 90, 90)
    $path.CloseFigure()
    return $path
}

function New-HighQualityGraphics {
    param([System.Drawing.Bitmap]$Bitmap)

    $graphics = [System.Drawing.Graphics]::FromImage($Bitmap)
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
    $graphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
    return $graphics
}

function Save-Png {
    param(
        [System.Drawing.Bitmap]$Bitmap,
        [string]$Path
    )

    $Bitmap.Save($Path, [System.Drawing.Imaging.ImageFormat]::Png)
    Write-Host "OK -> $Path"
}

if (-not (Test-Path $OutDir)) {
    New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
}

$source = [System.Drawing.Bitmap]::new((Resolve-Path $SourceIcon).Path)
$glyphBounds = Get-AlphaBounds -Bitmap $source

$light = [System.Drawing.ColorTranslator]::FromHtml('#f4f4f5')
$ink = [System.Drawing.ColorTranslator]::FromHtml('#101014')
$muted = [System.Drawing.ColorTranslator]::FromHtml('#3f3f46')
$accent = [System.Drawing.ColorTranslator]::FromHtml('#5baafa')

# ---------------------------------------------------------------------------
# Icono 512x512 (sin esquinas redondeadas: Google Play aplica su propia máscara)
# ---------------------------------------------------------------------------
$icon = [System.Drawing.Bitmap]::new(512, 512, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$iconGraphics = New-HighQualityGraphics -Bitmap $icon
$iconGraphics.Clear($light)

$iconGlyphSize = 320
$iconGlyphRect = [System.Drawing.Rectangle]::new(
    [int]((512 - $iconGlyphSize) / 2),
    [int]((512 - $iconGlyphSize) / 2),
    $iconGlyphSize,
    $iconGlyphSize
)
$iconGraphics.DrawImage(
    $source,
    $iconGlyphRect,
    $glyphBounds,
    [System.Drawing.GraphicsUnit]::Pixel
)

$iconPath = Join-Path $OutDir 'icon-512.png'
Save-Png -Bitmap $icon -Path $iconPath
$iconGraphics.Dispose()
$icon.Dispose()

# ---------------------------------------------------------------------------
# Feature graphic 1024x500
# ---------------------------------------------------------------------------
$feature = [System.Drawing.Bitmap]::new(1024, 500, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
$featureGraphics = New-HighQualityGraphics -Bitmap $feature
$featureGraphics.Clear($light)

# Formas decorativas suaves (no compiten con el texto).
$softBlue = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(26, 91, 170, 250))
$featureGraphics.FillEllipse($softBlue, -140, -180, 540, 540)
$featureGraphics.FillEllipse($softBlue, 820, -120, 360, 360)
$softBlue.Dispose()

# Tarjeta del logo.
$tilePath = New-RoundedPath -X 72 -Y 100 -Width 280 -Height 300 -Radius 56
$tileBrush = [System.Drawing.SolidBrush]::new($ink)
$featureGraphics.FillPath($tileBrush, $tilePath)
$tileBrush.Dispose()

# Glifo "M" en blanco usando la transparencia del icono original.
$whiteGlyphSize = 190
$whiteGlyphRect = [System.Drawing.Rectangle]::new(
    [int](72 + (280 - $whiteGlyphSize) / 2),
    [int](100 + (300 - $whiteGlyphSize) / 2),
    $whiteGlyphSize,
    $whiteGlyphSize
)

$whiteMatrix = [System.Drawing.Imaging.ColorMatrix]::new()
$whiteMatrix.Matrix00 = 0
$whiteMatrix.Matrix10 = 0
$whiteMatrix.Matrix20 = 0
$whiteMatrix.Matrix30 = 1
$whiteMatrix.Matrix01 = 0
$whiteMatrix.Matrix11 = 0
$whiteMatrix.Matrix21 = 0
$whiteMatrix.Matrix31 = 1
$whiteMatrix.Matrix02 = 0
$whiteMatrix.Matrix12 = 0
$whiteMatrix.Matrix22 = 0
$whiteMatrix.Matrix32 = 1
$whiteMatrix.Matrix03 = 0
$whiteMatrix.Matrix13 = 0
$whiteMatrix.Matrix23 = 0
$whiteMatrix.Matrix33 = 1

$whiteAttributes = [System.Drawing.Imaging.ImageAttributes]::new()
$whiteAttributes.SetColorMatrix($whiteMatrix)

$featureGraphics.DrawImage(
    $source,
    $whiteGlyphRect,
    $glyphBounds.X,
    $glyphBounds.Y,
    $glyphBounds.Width,
    $glyphBounds.Height,
    [System.Drawing.GraphicsUnit]::Pixel,
    $whiteAttributes
)

$whiteAttributes.Dispose()

# Texto: "Malet" + "Finanzas, ventas y notas".
$titleFont = [System.Drawing.Font]::new('Segoe UI', 82, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
$subtitleFont = [System.Drawing.Font]::new('Segoe UI', 34, [System.Drawing.FontStyle]::Regular, [System.Drawing.GraphicsUnit]::Pixel)
$titleBrush = [System.Drawing.SolidBrush]::new($ink)
$subtitleBrush = [System.Drawing.SolidBrush]::new($muted)
$accentBrush = [System.Drawing.SolidBrush]::new($accent)

$featureGraphics.DrawString('Malet', $titleFont, $titleBrush, 430, 138)
$featureGraphics.FillRectangle($accentBrush, 434, 258, 96, 7)
$featureGraphics.DrawString('Finanzas, ventas y notas', $subtitleFont, $subtitleBrush, 432, 292)

$titleFont.Dispose()
$subtitleFont.Dispose()
$titleBrush.Dispose()
$subtitleBrush.Dispose()
$accentBrush.Dispose()
$tilePath.Dispose()
$featureGraphics.Dispose()

$featurePath = Join-Path $OutDir 'feature-graphic-1024x500.png'
Save-Png -Bitmap $feature -Path $featurePath
$feature.Dispose()

$source.Dispose()

Write-Host ''
Write-Host 'Assets generados:'
Write-Host '  assets/playstore/icon-512.png               (512x512)'
Write-Host '  assets/playstore/feature-graphic-1024x500.png (1024x500)'
