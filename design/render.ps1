# Turns art.html into the banners and concept screens. Run on Windows after changing the artwork:
#   pwsh design/render.ps1            (everything)
#   pwsh design/render.ps1 tuggle*    (only some)
param([string]$Only = '*')
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root = (Resolve-Path "$PSScriptRoot/..").Path
$edge = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
$page = ([Uri]"$PSScriptRoot/art.html").AbsoluteUri
$tmp = Join-Path ([IO.Path]::GetTempPath()) 'repo-art'
New-Item -ItemType Directory -Force $tmp, "$root/assets/banners", "$root/assets/concepts" | Out-Null
$jpeg = [Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object MimeType -eq 'image/jpeg'
$quality = [Drawing.Imaging.EncoderParameters]::new(1)
$quality.Param[0] = [Drawing.Imaging.EncoderParameter]::new([Drawing.Imaging.Encoder]::Quality, [long]90)

foreach ($tweak in 'tuggle', 'swallow', 'droplet') {
    foreach ($part in 'banner', 'featured', '1', '2', '3') {
        $name = "$tweak-$part"
        if ($name -notlike $Only) { continue }
        $wide = $part -in 'banner', 'featured'
        $png = "$tmp/$name.png"
        if (Test-Path $png) { Remove-Item $png }
        $size = $wide ? '1052,592' : '640,1280'
        $scale = $wide ? 1.5 : 1
        Start-Process $edge -Wait -WindowStyle Hidden -ArgumentList '--headless', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
            '--allow-file-access-from-files', "--user-data-dir=`"$tmp\profile`"", "--window-size=$size", "--force-device-scale-factor=$scale",
            '--virtual-time-budget=3000', "--screenshot=`"$png`"", "$page`?shot=$name"
        if (!(Test-Path $png)) { throw "Edge did not render $name" }
        $folder = $wide ? 'banners' : 'concepts'
        $image = [Drawing.Image]::FromFile($png)
        $image.Save("$root/assets/$folder/$name.jpg", $jpeg, $quality)
        $image.Dispose()
        "$folder/$name.jpg"
    }
}
