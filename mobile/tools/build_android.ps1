$ErrorActionPreference = 'Stop'
$Project = Split-Path -Parent $PSScriptRoot
$Output = Join-Path $Project 'NOVA_ANDROID_OUTPUT'
$Report = Join-Path $Project 'BUILD_ANDROID_REPORT.txt'
$Log = New-Object System.Collections.Generic.List[string]

function Add-Log([string]$Message) {
    $script:Log.Add("[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $Message")
    Write-Host $Message
}
function Invoke-Checked([string]$File, [string[]]$Arguments, [string]$Label) {
    Add-Log "RUN: $Label"
    & $File @Arguments 2>&1 | Tee-Object -Variable commandOutput | ForEach-Object { Write-Host $_ }
    if ($LASTEXITCODE -ne 0) {
        throw "$Label failed with exit code $LASTEXITCODE"
    }
    $script:Log.Add(($commandOutput | Out-String))
}

try {
    Set-Location $Project
    Add-Log 'Nova Companion Android build started.'

    $Flutter = Get-Command flutter -ErrorAction SilentlyContinue
    if (-not $Flutter) { throw 'Flutter SDK not found. Install Flutter 3.50+ and add flutter\bin to PATH.' }
    $Dart = Get-Command dart -ErrorAction SilentlyContinue
    if (-not $Dart) { throw 'Dart SDK not found. It should be included with Flutter.' }

    Invoke-Checked $Flutter.Source @('--version') 'Flutter version check'
    Invoke-Checked $Dart.Source @('--version') 'Dart version check'
    Invoke-Checked $Flutter.Source @('doctor', '-v') 'Flutter doctor / Android toolchain check'

    $Python = Get-Command python -ErrorAction SilentlyContinue
    if ($Python) {
        Invoke-Checked $Python.Source @('tools/verify_mobile_project.py') 'Mobile source static verification'
    } else {
        Add-Log 'Python not found; optional source static verification skipped.'
    }

    if (-not (Test-Path (Join-Path $Project 'android'))) {
        Add-Log 'Android platform folder missing; generating standard Flutter Android host project.'
        $TempRoot = Join-Path $env:TEMP ("NovaAndroidHost_" + [guid]::NewGuid().ToString('N'))
        $TempApp = Join-Path $TempRoot 'nova'
        New-Item -ItemType Directory -Path $TempRoot -Force | Out-Null
        try {
            Invoke-Checked $Flutter.Source @('create', '--platforms=android', '--org', 'com.mootiflame', '--project-name', 'nova', $TempApp) 'Generate Android host project'
            Copy-Item -LiteralPath (Join-Path $TempApp 'android') -Destination (Join-Path $Project 'android') -Recurse -Force
        }
        finally {
            if (Test-Path $TempRoot) { Remove-Item -LiteralPath $TempRoot -Recurse -Force }
        }
    }

    $ManifestPath = Join-Path $Project 'android\app\src\main\AndroidManifest.xml'
    if (-not (Test-Path $ManifestPath)) { throw 'Generated AndroidManifest.xml was not found.' }
    $Manifest = Get-Content -LiteralPath $ManifestPath -Raw
    if ($Manifest -notmatch 'android.permission.INTERNET') {
        $Manifest = $Manifest -replace '(<manifest[^>]*>)', ('$1' + "`r`n    <uses-permission android:name=`"android.permission.INTERNET`" />")
    }
    # Enforce secure defaults even when a generated or pre-existing manifest has permissive values.
    if ($Manifest -match 'android:allowBackup=') {
        $Manifest = $Manifest -replace 'android:allowBackup="[^"]*"', 'android:allowBackup="false"'
    } else {
        $Manifest = $Manifest -replace '<application', '<application android:allowBackup="false"'
    }
    if ($Manifest -match 'android:usesCleartextTraffic=') {
        $Manifest = $Manifest -replace 'android:usesCleartextTraffic="[^"]*"', 'android:usesCleartextTraffic="false"'
    } else {
        $Manifest = $Manifest -replace '<application', '<application android:usesCleartextTraffic="false"'
    }
    if ($Manifest -notmatch 'android:icon=') {
        $Manifest = $Manifest -replace '<application', '<application android:icon="@mipmap/ic_launcher"'
    }
    $Manifest = $Manifest -replace 'android:label="[^"]*"', 'android:label="Nova Companion"'
    Set-Content -LiteralPath $ManifestPath -Value $Manifest -Encoding UTF8

    # Copy the Nova adaptive launcher icon into the generated Android host project.
    $IconSource = Join-Path $Project 'android_template\app\src\main\res'
    $IconDestination = Join-Path $Project 'android\app\src\main\res'
    if (Test-Path $IconSource) {
        New-Item -ItemType Directory -Path $IconDestination -Force | Out-Null
        Copy-Item -Path (Join-Path $IconSource '*') -Destination $IconDestination -Recurse -Force
    }

    $GradleKts = Join-Path $Project 'android\app\build.gradle.kts'
    $GradleGroovy = Join-Path $Project 'android\app\build.gradle'
    if (Test-Path $GradleKts) {
        $Gradle = Get-Content -LiteralPath $GradleKts -Raw
        $Gradle = $Gradle -replace 'minSdk\s*=\s*flutter\.minSdkVersion', 'minSdk = 24'
        if ($Gradle -notmatch 'minSdk\s*=\s*24') { throw 'Could not enforce Android minSdk 24 in build.gradle.kts.' }
        Set-Content -LiteralPath $GradleKts -Value $Gradle -Encoding UTF8
    } elseif (Test-Path $GradleGroovy) {
        $Gradle = Get-Content -LiteralPath $GradleGroovy -Raw
        $Gradle = $Gradle -replace 'minSdkVersion\s+flutter\.minSdkVersion', 'minSdkVersion 24'
        if ($Gradle -notmatch 'minSdkVersion\s+24') { throw 'Could not enforce Android minSdk 24 in build.gradle.' }
        Set-Content -LiteralPath $GradleGroovy -Value $Gradle -Encoding UTF8
    } else {
        throw 'Android app Gradle build file was not found.'
    }
    if ($Manifest -notmatch 'android:allowBackup="false"' -or $Manifest -notmatch 'android:usesCleartextTraffic="false"' -or $Manifest -notmatch 'android.permission.INTERNET') {
        throw 'Android manifest security/network configuration verification failed.'
    }

    New-Item -ItemType Directory -Path $Output -Force | Out-Null
    Invoke-Checked $Flutter.Source @('pub', 'get') 'Resolve Flutter packages'
    Invoke-Checked $Flutter.Source @('analyze', '--no-fatal-infos') 'Dart static analysis'
    Invoke-Checked $Flutter.Source @('test', '--reporter', 'expanded') 'Flutter unit tests'
    Invoke-Checked $Flutter.Source @('build', 'apk', '--debug', '--target-platform', 'android-arm64') 'Build Android ARM64 debug APK'

    $ApkPath = Join-Path $Project 'build\app\outputs\flutter-apk\app-debug.apk'
    if (-not (Test-Path $ApkPath)) { throw 'Flutter reported success but the APK file was not found.' }
    $FinalApk = Join-Path $Output 'Nova_Companion_5.0_Android_arm64_Debug.apk'
    Copy-Item -LiteralPath $ApkPath -Destination $FinalApk -Force
    $Hash = (Get-FileHash -LiteralPath $FinalApk -Algorithm SHA256).Hash
    Set-Content -LiteralPath (Join-Path $Output 'SHA256SUMS.txt') -Value "$Hash  $([IO.Path]::GetFileName($FinalApk))" -Encoding ASCII

    Add-Log "APK created: $FinalApk"
    Add-Log "SHA-256: $Hash"
    Add-Log 'NOTE: This is a debug-signed ARM64 APK for testing/sideloading, not a Play Store release.'
    Add-Log 'Release signing requires a private keystore; do not place keystores or passwords in the source ZIP.'
    $Log | Set-Content -LiteralPath $Report -Encoding UTF8
    $Log | Set-Content -LiteralPath (Join-Path $Output 'BUILD_REPORT.txt') -Encoding UTF8
    Write-Host "`nBUILD SUCCESS: $FinalApk" -ForegroundColor Green
    exit 0
}
catch {
    Add-Log "BUILD FAILED: $($_.Exception.Message)"
    $Log | Set-Content -LiteralPath $Report -Encoding UTF8
    Write-Error $_
    exit 1
}
