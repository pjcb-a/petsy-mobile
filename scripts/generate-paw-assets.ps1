# Builds the native app assets from the same Ionicons paw used by BrandMark.
Add-Type -AssemblyName System.Drawing

$projectRoot = Split-Path -Parent $PSScriptRoot
$fontPath = Join-Path $projectRoot 'node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Ionicons.ttf'
$glyphMapPath = Join-Path $projectRoot 'node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Ionicons.json'
$outputDir = Join-Path $projectRoot 'assets/branding'
if (-not (Test-Path -LiteralPath $fontPath) -or -not (Test-Path -LiteralPath $glyphMapPath)) {
  throw 'Install the project dependencies before generating the paw assets.'
}
New-Item -ItemType Directory -Force -Path $outputDir | Out-Null

$glyphMap = Get-Content -LiteralPath $glyphMapPath -Raw | ConvertFrom-Json
$paw = [char]$glyphMap.paw
$fontCollection = [System.Drawing.Text.PrivateFontCollection]::new()
$fontCollection.AddFontFile($fontPath)
$fontFamily = $fontCollection.Families[0]
$teal = [System.Drawing.ColorTranslator]::FromHtml('#00788a')
$white = [System.Drawing.Color]::White

function New-Canvas([int]$size, [System.Drawing.Color]$background) {
  $bitmap = [System.Drawing.Bitmap]::new($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $graphics.Clear($background)
  return @{ Bitmap = $bitmap; Graphics = $graphics }
}

function Draw-Paw($graphics, [float]$center, [float]$targetSize, [System.Drawing.Color]$color) {
  $path = [System.Drawing.Drawing2D.GraphicsPath]::new()
  $path.AddString($paw, $fontFamily, [int][System.Drawing.FontStyle]::Regular, [float]700, [System.Drawing.PointF]::new(0, 0), [System.Drawing.StringFormat]::GenericDefault)
  $bounds = $path.GetBounds()
  $scale = [Math]::Min($targetSize / $bounds.Width, $targetSize / $bounds.Height)
  $offsetX = $center - ($bounds.X + $bounds.Width / 2) * $scale
  $offsetY = $center - ($bounds.Y + $bounds.Height / 2) * $scale
  $matrix = [System.Drawing.Drawing2D.Matrix]::new([float]$scale, 0, 0, [float]$scale, [float]$offsetX, [float]$offsetY)
  $path.Transform($matrix)
  $brush = [System.Drawing.SolidBrush]::new($color)
  $graphics.FillPath($brush, $path)
  $brush.Dispose()
  $matrix.Dispose()
  $path.Dispose()
}

function Add-RoundedSquare($graphics, [float]$x, [float]$y, [float]$size, [float]$radius, [System.Drawing.Color]$color) {
  $path = [System.Drawing.Drawing2D.GraphicsPath]::new()
  $diameter = $radius * 2
  $path.AddArc($x, $y, $diameter, $diameter, 180, 90)
  $path.AddArc($x + $size - $diameter, $y, $diameter, $diameter, 270, 90)
  $path.AddArc($x + $size - $diameter, $y + $size - $diameter, $diameter, $diameter, 0, 90)
  $path.AddArc($x, $y + $size - $diameter, $diameter, $diameter, 90, 90)
  $path.CloseFigure()
  $brush = [System.Drawing.SolidBrush]::new($color)
  $graphics.FillPath($brush, $path)
  $brush.Dispose()
  $path.Dispose()
}

$icon = New-Canvas 1024 $teal
Draw-Paw $icon.Graphics 512 540 $white
$icon.Bitmap.Save((Join-Path $outputDir 'petsy-paw-icon.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$icon.Graphics.Dispose()
$icon.Bitmap.Dispose()

$foreground = New-Canvas 1024 ([System.Drawing.Color]::Transparent)
Draw-Paw $foreground.Graphics 512 480 $white
$foreground.Bitmap.Save((Join-Path $outputDir 'petsy-paw-foreground.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$foreground.Graphics.Dispose()
$foreground.Bitmap.Dispose()

$splash = New-Canvas 512 ([System.Drawing.Color]::Transparent)
Add-RoundedSquare $splash.Graphics 83 83 346 112 $teal
Draw-Paw $splash.Graphics 256 216 $white
$splash.Bitmap.Save((Join-Path $outputDir 'petsy-paw-splash.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$splash.Graphics.Dispose()
$splash.Bitmap.Dispose()

$fontCollection.Dispose()
