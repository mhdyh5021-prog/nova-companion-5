#!/usr/bin/env python3
"""Static packaging/integrity checks for Nova Companion Android source.

This is not a Dart analyzer and does not replace `flutter analyze` or `flutter test`.
"""
from __future__ import annotations

import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

PROJECT = Path(__file__).resolve().parents[1]
ROOT = PROJECT.parent
failures: list[str] = []
checks: list[str] = []


def check(condition: bool, message: str) -> None:
    (checks if condition else failures).append(message)


pubspec = (PROJECT / "pubspec.yaml").read_text(encoding="utf-8")
check("flutter_localizations:" in pubspec, "flutter_localizations dependency declared")
check("flutter_secure_storage: ^11.2.0" in pubspec, "secure storage dependency pinned")
check("sqflite: ^2.4.6" in pubspec, "SQLite dependency pinned")
db_store = (PROJECT / "lib/data/encrypted_chat_store.dart").read_text(encoding="utf-8")
check("encoded.length > 64 * 1024" in db_store, "encrypted record length is bounded before decoding")
check("flutter: '>=3.50.0'" in pubspec, "Flutter SDK floor declared")
check("sdk: '>=3.12.0 <4.0.0'" in pubspec, "Dart SDK range declared")

# Every relative Dart import must resolve to an actual source file.
relative_imports = 0
for dart_file in (PROJECT / "lib").rglob("*.dart"):
    text = dart_file.read_text(encoding="utf-8")
    for raw in re.findall(r"import\s+'([^']+)'", text):
        if raw.startswith(("dart:", "package:")):
            continue
        relative_imports += 1
        resolved = (dart_file.parent / raw).resolve()
        check(resolved.is_file(), f"relative Dart import exists: {dart_file.relative_to(PROJECT)} -> {raw}")
check(relative_imports > 0, "Dart source contains relative imports")
raw_collection_checks = re.findall(r"\bis!?\s+(?:Map|List)\b(?!<)", "\n".join(p.read_text(encoding="utf-8") for p in (PROJECT / "lib").rglob("*.dart")))
check(not raw_collection_checks, "Dart dynamic JSON collections avoid raw Map/List types")

# Privacy: saved personal memory must not be sent to cloud providers unless opt-in.
prefs = (PROJECT / "lib/services/preferences_store.dart").read_text(encoding="utf-8")
controller = (PROJECT / "lib/app/nova_controller.dart").read_text(encoding="utf-8")
settings = (PROJECT / "lib/ui/screens/settings_sheet.dart").read_text(encoding="utf-8")
check("this.shareMemoryWithCloud = false" in prefs, "cloud memory sharing defaults to off")
check("provider == AiProvider.ollama || shareMemoryWithCloud" in prefs, "local memory policy and explicit cloud opt-in implemented")
check("memory: requestMemory" in controller, "primary request uses consent-filtered memory")
check("memory: memory" in controller, "local fallback can use on-device memory")
check("ارسال حافظه به سرویس ابری" in settings, "cloud memory consent switch visible in settings")

# Ensure the Ollama token is actually supplied on both catalog and inference calls.
gateway = (PROJECT / "lib/ai/ai_gateway.dart").read_text(encoding="utf-8")
check(gateway.count("'Authorization': 'Bearer $key'") >= 3, "Bearer token sent for Ollama and Cloud auth")
check("validateOllamaBaseUrl" in gateway and "https" in gateway, "Ollama HTTPS validation present")
check(gateway.count("'Content-Type': 'application/json'") == 4, "HTTP JSON content headers are not duplicated")
check("for (final message in bounded.reversed)" in gateway, "chat context budget preserves newest messages")
check("Map<dynamic, dynamic>" in gateway and "List<dynamic>" in gateway, "dynamic JSON collections use explicit generic types")
home = (PROJECT / "lib/ui/screens/home_screen.dart").read_text(encoding="utf-8")
check("models/chat_message.dart" not in home, "unused chat model import removed from home screen")
check("onPressed: controller.busy ? null : () async" in home, "conversation delete disabled while request is active")

# Android build security and SDK compatibility checks.
build_ps = (PROJECT / "tools/build_android.ps1").read_text(encoding="utf-8")
check("minSdk = 24" in build_ps and "minSdkVersion 24" in build_ps, "Android minSdk 24 enforced for both Gradle formats")
check('android:allowBackup="false"' in build_ps, "Android Auto Backup disabled")
check('android:usesCleartextTraffic="false"' in build_ps, "cleartext HTTP disabled in manifest")
check("android.permission.INTERNET" in build_ps, "Internet permission added")
check("android-arm64" in build_ps, "ARM64 APK build configured")
check("verify_mobile_project.py" in build_ps, "Android build runs mobile static preflight when Python is available")

# Parse all Android resource XML files bundled as templates.
xml_files = list((PROJECT / "android_template").rglob("*.xml"))
for xml_file in xml_files:
    try:
        ET.parse(xml_file)
        check(True, f"XML parses: {xml_file.relative_to(PROJECT)}")
    except ET.ParseError as exc:
        check(False, f"XML parse failed: {xml_file.relative_to(PROJECT)}: {exc}")
check(bool(xml_files), "Android XML template assets found")

# Test count and output scripts/docs.
test_file = PROJECT / "test/provider_catalog_test.dart"
test_count = len(re.findall(r"^\s*test\s*\(", test_file.read_text(encoding="utf-8"), flags=re.M))
check(test_count == 13, f"13 Dart unit test cases present (found {test_count})")
mobile_readme = (ROOT / "README_MOBILE_FA.md").read_text(encoding="utf-8")
build_guide = (PROJECT / "ANDROID_BUILD_GUIDE_FA.md").read_text(encoding="utf-8")
check("API 24" in mobile_readme and "API را روی 24" in mobile_readme, "mobile README documents Android API 24 consistently")
check("API 24" in build_guide, "Android build guide documents API 24")
check((ROOT / "MOBILE_TEST_REPORT_FA.md").is_file(), "mobile test report present")
for rel in ["BUILD_ANDROID.bat", "tools/build_android.ps1", "ANDROID_BUILD_GUIDE_FA.md"]:
    check((PROJECT / rel).is_file(), f"mobile build asset present: {rel}")
workflow = ROOT / ".github/workflows/android-apk.yml"
workflow_doc = ROOT / "BUILD_ANDROID_ON_GITHUB_FA.md"
check(workflow.is_file(), "GitHub Actions Android APK workflow present")
check(workflow_doc.is_file(), "Persian GitHub Actions build guide present")
if workflow.is_file():
    workflow_text = workflow.read_text(encoding="utf-8")
    for token, label in [
        ("windows-latest", "Windows hosted runner configured"),
        ("setup-java@v4", "Java setup action configured"),
        ("flutter-action@v2", "Flutter setup action configured"),
        ("tools/build_android.ps1", "existing secure Android build pipeline reused"),
        ("upload-artifact@v4", "APK artifact upload configured"),
        ("workflow_dispatch", "manual workflow trigger configured"),
    ]:
        check(token in workflow_text, label)

print("NOVA MOBILE STATIC VERIFICATION")
print(f"Checks passed: {len(checks)}")
print(f"Checks failed: {len(failures)}")
for item in checks:
    print(f"PASS  {item}")
for item in failures:
    print(f"FAIL  {item}")
if failures:
    sys.exit(1)
