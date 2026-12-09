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
        self.assertIn("واردِ جهان", source)
        self.assertIn("NOVA / THE INNER WORLD", source)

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
        self.assertIn("showFallback", scene)
        self.assertIn("IntersectionObserver", scene)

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
        self.assertIn(".world-fallback-orb", css)
        self.assertIn(":focus-visible", css)


    def test_security_policy_and_safe_browser_surface(self):
        html = (ROOT / "index.html").read_text(encoding="utf-8")
        app = (ROOT / "app.js").read_text(encoding="utf-8")
        scene = (ROOT / "scene.js").read_text(encoding="utf-8")
        self.assertIn("Content-Security-Policy", html)
        self.assertIn("default-src 'self'", html)
        self.assertIn("object-src 'none'", html)
        self.assertIn("base-uri 'self'", html)
        self.assertIn('name="referrer" content="strict-origin-when-cross-origin"', html)
        script_tags = re.findall(r"<script[^>]*>", html, re.IGNORECASE)
        self.assertTrue(script_tags, "No script elements were found")
        self.assertTrue(all(" src=" in tag.lower() for tag in script_tags), "Every script tag must load an external local file")
        self.assertNotRegex(html, r"\son[a-z]+\s*=")
        for marker in ("eval(", "new Function", "innerHTML", "document.write"):
            self.assertNotIn(marker, app + scene)

    def test_scene_is_a_spatial_sci_fi_environment(self):
        scene = (ROOT / "scene.js").read_text(encoding="utf-8")
        for token in ("PerspectiveCamera", "TorusGeometry", "PointLight",
                      "MeshPhysicalMaterial", "iridescence: 1", "CylinderGeometry",
                      "stationNames", "camera.lookAt", "BufferGeometry",
                      "prefers-reduced-motion", "webglcontextlost", "webglcontextrestored",
                      "ResizeObserver", "IntersectionObserver"):
            self.assertIn(token, scene)

    def test_css_delimiters(self):
        css = (ROOT / "styles.css").read_text(encoding="utf-8")
        self.assertEqual(css.count("{"), css.count("}"))

if __name__ == "__main__":
    unittest.main()
