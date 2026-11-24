name: Nova Companion Android APK

on:
  workflow_dispatch:

jobs:
  build:
    runs-on: windows-latest
    steps:
      - name: Checkout Code
        uses: actions/checkout@v4

      - name: Extract ZIP and Setup Root
        shell: pwsh
        run: |
          Write-Host "Searching for ZIP file..."
          $zip = Get-ChildItem -Path $env:GITHUB_WORKSPACE -Recurse -Filter "Nova_Companion_5.0_Android_Source.zip" | Select-Object -First 1
          if (-not $zip) { throw "ZIP file not found!" }
          
          Write-Host "Extracting..."
          $tempExtract = Join-Path $env:GITHUB_WORKSPACE "_temp_extract"
          Expand-Archive -Path $zip.FullName -DestinationPath $tempExtract -Force
          
          # Find the root folder containing START_HERE_FA.txt
          $startFile = Get-ChildItem -Path $tempExtract -Recurse -Filter "START_HERE_FA.txt" | Select-Object -First 1
          if (-not $startFile) { throw "START_HERE_FA.txt not found inside ZIP!" }
          
          $sourceRoot = $startFile.Directory.FullName
          Write-Host "Project root found at: $sourceRoot"
          
          # Copy everything to the workspace root
          Copy-Item -Path (Join-Path $sourceRoot "*") -Destination $env:GITHUB_WORKSPACE -Recurse -Force
          Write-Host "Files successfully moved to GitHub root."

      - name: Setup Java
        uses: actions/setup-java@v4
        with:
          distribution: 'zulu'
          java-version: '17'

      - name: Setup Flutter
        uses: subosito/flutter-action@v2
        with:
          channel: stable
          cache: true

      - name: Build APK
        shell: pwsh
        run: |
          Write-Host "Navigating to mobile folder..."
          cd mobile
          
          if (Test-Path "tools/build_android.ps1") {
              Write-Host "Running official project build script..."
              .\tools\build_android.ps1
          } else {
              Write-Host "Official script not found. Running manual Flutter build..."
              flutter pub get
              flutter build apk --debug --target-platform android-arm64
          }

      - name: Upload APK Artifact
        uses: actions/upload-artifact@v4
        with:
          name: Nova_Companion_5.0_Android_ARM64_Debug
          path: |
            NOVA_ANDROID_OUTPUT/*.apk
            mobile/build/app/outputs/flutter-apk/*.apk
          if-no-files-found: error
