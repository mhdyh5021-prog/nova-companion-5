from pathlib import Path
import unittest

SITE = Path(__file__).resolve().parents[1]


class SpatialSiteTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.html = (SITE / "index.html").read_text(encoding="utf-8")
        cls.css = (SITE / "nova-world.css").read_text(encoding="utf-8")
        cls.js = (SITE / "nova-world.js").read_text(encoding="utf-8")
        cls.sw = (SITE / "sw.js").read_text(encoding="utf-8")

    def test_assets_are_linked_from_homepage(self):
        self.assertIn("./nova-world.css", self.html)
        self.assertIn("./nova-world.js", self.html)
        self.assertIn("./avatar3d.js", self.html)

    def test_spatial_hero_and_real_workspace_anchors_exist(self):
        self.assertIn("nova-world-hero", self.html)
        for anchor in ("#ecosystem", "#tasks", "#notes", "#ai"):
            self.assertIn(f'href="{anchor}"', self.html)

    def test_scene_is_decorative_and_has_graceful_fallback(self):
        self.assertIn("setAttribute('aria-hidden', 'true')", self.js)
        self.assertIn("host.dataset.world = 'fallback'", self.js)
        self.assertIn("prefers-reduced-motion", self.js)

    def test_animation_pauses_when_not_visible_or_page_hidden(self):
        self.assertIn("IntersectionObserver", self.js)
        self.assertIn("document.hidden", self.js)
        self.assertIn("visibilitychange", self.js)

    def test_service_worker_caches_new_local_assets(self):
        self.assertIn("nova-shell-v4", self.sw)
        self.assertIn("./nova-world.css", self.sw)
        self.assertIn("./nova-world.js", self.sw)

    def test_editorial_layout_replaces_dashboard_card_stack(self):
        self.assertIn("height: 78px", self.css)
        self.assertIn("min-height: min(760px", self.css)
        self.assertIn("nova-world-journey { display: none !important; }", self.css)
        self.assertIn("یک ذهن دیجیتال؛", self.html)

    def test_scene_uses_a_single_sculptural_core(self):
        self.assertIn("SphereGeometry(0.92", self.js)
        self.assertIn("TorusKnotGeometry", self.js)
        self.assertIn("particleCount", self.js)

    def test_no_secrets_or_external_model_assets_in_spatial_script(self):
        forbidden = ("sk-", "OPENAI_API_KEY", "SUPABASE_SERVICE_ROLE_KEY", ".glb", ".gltf")
        for marker in forbidden:
            self.assertNotIn(marker, self.js)


if __name__ == "__main__":
    unittest.main()
