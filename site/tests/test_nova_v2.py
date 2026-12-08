from html.parser import HTMLParser
from pathlib import Path
import json
import re
import unittest

ROOT = Path(__file__).resolve().parents[1] / "nova-v2"

class MarkupCheck(HTMLParser):
    def error(self, message):
        raise AssertionError(message)

class NovaExperienceTests(unittest.TestCase):
    def test_required_files_exist(self):
        for name in ("index.html", "styles.css", "app.js", "scene.js", "manifest.webmanifest", "README_FA.md"):
            self.assertTrue((ROOT / name).is_file(), name)

    def test_html_structure_and_content(self):
        source = (ROOT / "index.html").read_text(encoding="utf-8")
        parser = MarkupCheck()
        parser.feed(source)
        parser.close()
        for token in ("NOVA AI FACTORY", "AI Router", "Nova Memory", "Code Intelligence", "Model Registry", "Dataset Manager", "Training Engine", "Evaluation Engine", "Deployment Manager"):
            self.assertIn(token, source)
        self.assertIn('lang="fa" dir="rtl"', source)
        self.assertIn('name="viewport"', source)
        self.assertIn('id="novaScene"', source)

    def test_local_references_resolve(self):
        source = (ROOT / "index.html").read_text(encoding="utf-8")
        references = re.findall(r'(?:src|href)="(\./[^"]+)"', source)
        for ref in references:
            target = ROOT / ref[2:]
            self.assertTrue(target.is_file(), f"Missing local reference: {ref}")

    def test_manifest_is_valid_and_scoped(self):
        manifest = json.loads((ROOT / "manifest.webmanifest").read_text(encoding="utf-8"))
        self.assertEqual(manifest["lang"], "fa")
        self.assertEqual(manifest["dir"], "rtl")
        self.assertEqual(manifest["scope"], "./")
        self.assertEqual(manifest["display"], "standalone")

    def test_accessibility_and_motion_fallback(self):
        html = (ROOT / "index.html").read_text(encoding="utf-8")
        css = (ROOT / "styles.css").read_text(encoding="utf-8")
        scene = (ROOT / "scene.js").read_text(encoding="utf-8")
        self.assertIn('aria-expanded="false"', html)
        self.assertIn('prefers-reduced-motion:reduce', css)
        self.assertIn("prefers-reduced-motion", scene)
        self.assertIn("IntersectionObserver", scene)
        self.assertIn("stage.dataset.sceneState = reducedMotion.matches ? 'reduced' : 'fallback'", scene)
        self.assertIn("stage.dataset.sceneState = reducedMotion.matches ? 'reduced' : 'fallback'", scene)

    def test_truthful_statuses_and_existing_workspace_link(self):
        html = (ROOT / "index.html").read_text(encoding="utf-8")
        self.assertIn("NOT IMPLEMENTED", html)
        self.assertIn("PARTIALLY COMPLETE", html)
        self.assertIn('href="../index.html"', html)


    def test_keyboard_navigation_and_scene_fallback(self):
        html = (ROOT / "index.html").read_text(encoding="utf-8")
        css = (ROOT / "styles.css").read_text(encoding="utf-8")
        self.assertIn('class="skip-link"', html)
        self.assertIn('aria-controls="navigation"', html)
        self.assertIn('id="main-content"', html)
        self.assertIn('class="world-fallback"', html)
        self.assertIn('.world-stage[data-scene-state="ready"] .world-fallback', css)
        self.assertIn(':focus-visible', css)

    def test_scene_has_adaptive_quality_and_safe_lifecycle(self):
        scene = (ROOT / "scene.js").read_text(encoding="utf-8")
        for token in ("particleCount = compact ? 360 : 1050", "pixelRatioCap = compact ? 1.15 : 1.5",
                      "clock.getDelta()", "webglcontextlost", "AbortController", "event.persisted",
                      "IntersectionObserver", "canvas.hidden = true"):
            self.assertIn(token, scene)


    def test_full_page_3d_world_is_global_and_sections_are_anchored(self):
        html = (ROOT / "index.html").read_text(encoding="utf-8")
        scene = (ROOT / "scene.js").read_text(encoding="utf-8")
        for token in ('id="worldStage"', 'id="novaScene"', 'data-world-stop="home"',
                      'data-world-stop="vision"', 'data-world-stop="systems"',
                      'data-world-stop="factory"', 'data-world-stop="architecture"',
                      'data-world-stop="platforms"', 'data-world-stop="privacy"',
                      'data-world-stop="status"', 'data-world-stop="closing"'):
            self.assertIn(token, html)
        self.assertIn("WORLD_LENGTH = 58", scene)
        self.assertIn("camera.lookAt", scene)
        self.assertIn("updateScrollTarget", scene)
        self.assertIn("currentX += (targetX - currentX)", scene)
        self.assertIn("new THREE.TorusKnotGeometry", scene)
        self.assertIn("new THREE.IcosahedronGeometry", scene)

    def test_immersive_world_has_fallback_and_adaptive_rendering(self):
        html = (ROOT / "index.html").read_text(encoding="utf-8")
        css = (ROOT / "styles.css").read_text(encoding="utf-8")
        scene = (ROOT / "scene.js").read_text(encoding="utf-8")
        self.assertIn('class="world-fallback"', html)
        self.assertIn('.world-stage[data-scene-state="ready"] canvas', css)
        self.assertIn("particleCount = compact ? 360 : 1050", scene)
        self.assertIn("pixelRatioCap = compact ? 1.15 : 1.5", scene)
        self.assertIn("powerPreference: 'low-power'", scene)

    def test_css_delimiters(self):
        css = (ROOT / "styles.css").read_text(encoding="utf-8")
        self.assertEqual(css.count("{"), css.count("}"))

if __name__ == "__main__":
    unittest.main()
