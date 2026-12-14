import unittest
import tempfile
from pathlib import Path
import host


class MediaTests(unittest.TestCase):
    def test_names(self):
        self.assertEqual(host.filename('Örnek.mp4', 'mp4'), 'Örnek')
        self.assertEqual(host.filename('CON', 'mp4'), '_CON')
        self.assertNotIn('/', host.filename('../test', 'mp4'))
        with self.assertRaises(ValueError):
            host.filename(' ... ', 'mp4')
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp)
            existing = folder / 'Örnek.mp4'
            existing.write_bytes(b'old')
            src = folder / 'media.mp4'
            src.write_bytes(b'new')
            saved = host.save_file(src, folder, 'Örnek', 'mp4')
            self.assertEqual(Path(saved).name, 'Örnek (2).mp4')
            self.assertEqual(existing.read_bytes(), b'old')

    def test_vertical(self):
        video = dict(format_id="398", ext="mp4", width=720, height=1280,
                     acodec="none", filesize=9000)
        audio = dict(format_id="140", ext="m4a", vcodec="none", filesize=1000)
        info = host.catalog(dict(duration=10, formats=[video, audio]))
        self.assertEqual(info["video"], [dict(value="398+140", bytes=10000,
                                             label="720p", resolution=720)])
        self.assertEqual(info["audio"][2]["bytes"], 240000)
        silent = host.catalog(dict(formats=[video]))
        self.assertFalse(silent["audio"])
        self.assertIn("Sessiz", silent["video"][0]["label"])

    def test_link(self):
        self.assertEqual(host.source("reel/ABC123"), "https://www.instagram.com/reel/ABC123/")
        for key in ("https://example.org", "p/abc?x=y", "../abc", "watch"):
            with self.assertRaises(ValueError):
                host.source(key)


if __name__ == "__main__":
    unittest.main()
