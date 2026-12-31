# Turns art.html into the banners, concept screens and phones. Run on Windows after changing the artwork:
#   pwsh design/render.ps1            (everything)
#   pwsh design/render.ps1 tuggle*    (only some)
param([string]$Only = '*')
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root = (Resolve-Path "$PSScriptRoot/..").Path
$edge = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
$page = ([Uri]"$PSScriptRoot/art.html").AbsoluteUri
$tmp = Join-Path ([IO.Path]::GetTempPath()) 'repo-art'
New-Item -ItemType Directory -Force $tmp, "$root/assets/banners", "$root/assets/concepts", "$root/assets/phones" | Out-Null
$jpeg = [Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object MimeType -eq 'image/jpeg'
$quality = [Drawing.Imaging.EncoderParameters]::new(1)
$quality.Param[0] = [Drawing.Imaging.EncoderParameter]::new([Drawing.Imaging.Encoder]::Quality, [long]90)

$shots = foreach ($tweak in 'tuggle', 'swallow', 'droplet', 'unsaid') {
    foreach ($part in 'banner', 'featured', 'phone', '1', '2', '3') {
        $kind = switch ($part) { 'phone' { 'phones', '824,1732', 1 } { $_ -in 'banner', 'featured' } { 'banners', '1052,592', 1.5 } default { 'concepts', '640,1280', 1 } }
        [pscustomobject]@{ Name = "$tweak-$part"; Folder = $kind[0]; Size = $kind[1]; Scale = $kind[2] }
    }
}
$shots = @([pscustomobject]@{ Name = 'share'; Folder = 'banners'; Size = '1200,630'; Scale = 1 }) + $shots
$shots = @($shots | Where-Object Name -like $Only)

# Four at a time, each with its own browser profile.
for ($i = 0; $i -lt $shots.Count; $i += 4) {
    $batch = $shots[$i..([Math]::Min($i + 3, $shots.Count - 1))]
    $slot = 0
    $jobs = foreach ($s in $batch) {
        $png = "$tmp/$($s.Name).png"
        if (Test-Path $png) { Remove-Item $png }
        Start-Process $edge -PassThru -WindowStyle Hidden -ArgumentList '--headless', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
            '--allow-file-access-from-files', "--user-data-dir=`"$tmp\profile-$slot`"", "--window-size=$($s.Size)", "--force-device-scale-factor=$($s.Scale)",
            '--virtual-time-budget=3000', "--screenshot=`"$png`"", "$page`?shot=$($s.Name)"
        $slot++
    }
    $jobs | Wait-Process -Timeout 40
    foreach ($s in $batch) {
        $png = "$tmp/$($s.Name).png"
        if (!(Test-Path $png)) { throw "Edge did not render $($s.Name)" }
        $image = [Drawing.Image]::FromFile($png)
        $image.Save("$root/assets/$($s.Folder)/$($s.Name).jpg", $jpeg, $quality)
        $image.Dispose()
        "$($s.Folder)/$($s.Name).jpg"
    }
}
