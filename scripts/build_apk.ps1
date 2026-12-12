$ErrorActionPreference = 'Stop'

$root = (Get-Location).Path
$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } elseif ($env:ANDROID_SDK_ROOT) { $env:ANDROID_SDK_ROOT } else { Join-Path $env:LOCALAPPDATA "Android\sdk" }
if (-not (Test-Path $sdk)) { throw "Android SDK not found at $sdk" }

$platformDir = Get-ChildItem (Join-Path $sdk "platforms") -Directory | Sort-Object Name -Descending | Select-Object -First 1
if (-not $platformDir) { throw "No Android SDK platform found under $sdk\platforms" }
$androidJar = Join-Path $platformDir.FullName "android.jar"

$buildToolsDir = Get-ChildItem (Join-Path $sdk "build-tools") -Directory | Sort-Object Name -Descending | Select-Object -First 1
if (-not $buildToolsDir) { throw "No Android build-tools found under $sdk\build-tools" }
$bt = $buildToolsDir.FullName

$javac = Get-Command javac -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source
if (-not $javac) {
    $jbrJavac = "C:\Program Files\Android\Android Studio\jbr\bin\javac.exe"
    if (Test-Path $jbrJavac) { $javac = $jbrJavac }
}
if (-not $javac) { throw "javac not found in PATH or Android Studio JBR" }

$javaBinDir = Split-Path $javac -Parent
$env:PATH = "$javaBinDir;$env:PATH"
$env:JAVA_HOME = Split-Path $javaBinDir -Parent

$aapt2    = Join-Path $bt "aapt2.exe"
$d8       = Join-Path $bt "d8.bat"
$zipalign = Join-Path $bt "zipalign.exe"
$apksign  = Join-Path $bt "apksigner.bat"

$tmp = Join-Path $env:TEMP "kanyon_apk_build"
if (Test-Path $tmp) { Remove-Item -Recurse -Force $tmp }
New-Item -ItemType Directory -Force (Join-Path $tmp "classes") | Out-Null
New-Item -ItemType Directory -Force (Join-Path $tmp "dex") | Out-Null

$resZip     = Join-Path $tmp "res.zip"
$baseApk    = Join-Path $tmp "base.apk"
$alignedApk = Join-Path $tmp "aligned.apk"
$outDir     = Join-Path $root "releases\2.0.0"
$outApk     = Join-Path $outDir "Kanyon-Izi-2.0.0.apk"
New-Item -ItemType Directory -Force $outDir | Out-Null

# 1. Compile Android resources
& $aapt2 compile --dir (Join-Path $root "app\src\main\res") -o $resZip
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile failed" }

# 2. Link manifest (inject package attribute into temp copy for aapt2), resources and game assets
$tmpManifest = Join-Path $tmp "AndroidManifest.xml"
$manifestXml = Get-Content (Join-Path $root "app\src\main\AndroidManifest.xml") -Raw
if ($manifestXml -notmatch '\bpackage=') {
    $manifestXml = $manifestXml -replace '<manifest\b', '<manifest package="tr.samurkas.kanyonizi"'
}
Set-Content -Path $tmpManifest -Value $manifestXml -Encoding UTF8

& $aapt2 link -o $baseApk -I $androidJar `
    --manifest $tmpManifest `
    -A (Join-Path $root "app\src\main\assets") `
    --min-sdk-version 26 --target-sdk-version 36 `
    --version-code 8 --version-name "2.0.0" `
    $resZip
if ($LASTEXITCODE -ne 0) { throw "aapt2 link failed" }

# 3. Compile Java sources targeting Java 17 bytecode
& $javac --release 17 -cp $androidJar -d (Join-Path $tmp "classes") `
    (Join-Path $root "app\src\main\java\tr\samurkas\kanyonizi\TrailActivity.java")
if ($LASTEXITCODE -ne 0) { throw "javac failed" }

# 4. Convert all compiled .class files (including inner classes) to classes.dex
$classFiles = Get-ChildItem (Join-Path $tmp "classes") -Recurse -Filter "*.class" | ForEach-Object { $_.FullName }
& $d8 --release --min-api 26 --lib $androidJar --output (Join-Path $tmp "dex") @classFiles
if ($LASTEXITCODE -ne 0) { throw "d8 failed" }

# 5. Add classes.dex into base.apk
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::Open($baseApk, [System.IO.Compression.ZipArchiveMode]::Update)
try {
    $dexPath = Join-Path $tmp "dex\classes.dex"
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $dexPath, "classes.dex", [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
} finally {
    $zip.Dispose()
}

# 6. Zipalign on 4-byte boundary
& $zipalign -f -p 4 $baseApk $alignedApk
if ($LASTEXITCODE -ne 0) { throw "zipalign failed" }

# 7. Sign APK with debug keystore (or ANDROID_KEYSTORE if provided)
$ks = if ($env:ANDROID_KEYSTORE) { $env:ANDROID_KEYSTORE } else { Join-Path $env:USERPROFILE ".android\debug.keystore" }
$ksAlias = if ($env:ANDROID_KEY_ALIAS) { $env:ANDROID_KEY_ALIAS } else { "androiddebugkey" }
$ksPass  = if ($env:ANDROID_KEYSTORE_PASS) { $env:ANDROID_KEYSTORE_PASS } else { "pass:android" }
$keyPass = if ($env:ANDROID_KEY_PASS) { $env:ANDROID_KEY_PASS } else { "pass:android" }
if (-not (Test-Path $ks)) { throw "Keystore not found at $ks" }

& $apksign sign --ks $ks --ks-key-alias $ksAlias --ks-pass $ksPass --key-pass $keyPass --out $outApk $alignedApk
if ($LASTEXITCODE -ne 0) { throw "apksigner sign failed" }
Remove-Item -Force "$outApk.idsig" -ErrorAction SilentlyContinue

# 8. Verify signature and dump badging
& $apksign verify --verbose $outApk
if ($LASTEXITCODE -ne 0) { throw "apksigner verify failed" }

$badging = & $aapt2 dump badging $outApk | Select-Object -First 4
$kb = [Math]::Round((Get-Item $outApk).Length / 1024.0, 2)
Write-Output "Built releases\2.0.0\Kanyon-Izi-2.0.0.apk ($kb KB)"
$badging
