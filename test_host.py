import io
import json
import struct
import subprocess
import sys
import unittest
import tempfile
from pathlib import Path
from threading import Event
from unittest.mock import patch
import host


class MediaTests(unittest.TestCase):
    def test_open_folder(self):
        with tempfile.TemporaryDirectory() as temp, patch.object(host.os, "startfile") as launch:
            default = Path(temp)
            saved = default / "Özel"
            saved.mkdir()
            with patch.object(host, "downloads", return_value=default), patch.object(host, "PREF", default / "preference"):
                host.open_folder("preferred")
                launch.assert_called_once_with(default, "explore")
                host.PREF.write_text(str(saved), encoding="utf8")
                host.open_folder("preferred")
                launch.assert_called_with(saved, "explore")
                host.open_folder("downloads")
                launch.assert_called_with(default, "explore")
                launch.reset_mock()
                host.PREF.write_text(str(default / "missing"), encoding="utf8")
                for choice in ("saved", "pick", str(default), "https://example.test"):
                    with self.assertRaises(ValueError):
                        host.open_folder(choice)
                launch.assert_not_called()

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

    def test_cancellation_frames(self):
        class ShortReads(io.BytesIO):
            def read(self, count):
                return super().read(min(count, 2))

        body = b'{"type":"cancel"}'
        framed = struct.pack("<I", len(body)) + body
        self.assertEqual(host.read_native_message(ShortReads(framed)), {"type": "cancel"})
        for data in (framed, b"", framed[:-1]):
            with self.subTest(data=data):
                cancelled = Event()
                host.watch_cancellation(ShortReads(data), cancelled)
                self.assertTrue(cancelled.is_set())

    def test_cancel_terminates_descendants_and_removes_staging(self):
        # Simulate a conversion child holding a partial file open while producing no more output.
        child = (
            "import sys, time\n"
            "with open(sys.argv[1], 'wb') as partial:\n"
            "    partial.write(b'partial')\n"
            "    print('PROG 398 downloading 42%', flush=True)\n"
            "    time.sleep(20)\n"
        )
        launcher = (
            "import subprocess, sys\n"
            "subprocess.run([sys.executable, '-c', sys.argv[1], sys.argv[2]],\n"
            "               stdin=subprocess.DEVNULL, stdout=sys.stdout, stderr=sys.stderr,\n"
            "               creationflags=subprocess.CREATE_NO_WINDOW, check=True)\n"
        )
        cancelled = Event()

        def report(message):
            self.assertEqual(message["progress"], 42)
            cancelled.set()

        def command(*args):
            partial = Path(args[args.index("-P") + 1]) / "media.mp4.part"
            return [sys.executable, "-c", launcher, child, str(partial)]

        with tempfile.TemporaryDirectory() as temp, patch.object(host, "command", command):
            folder = Path(temp)
            existing = folder / "Test.mp4"
            existing.write_bytes(b"existing")
            with self.assertRaises(host.DownloadCancelled):
                host.download("jNQXAC9IVRw", folder, "video", "398", report,
                              ext="mp4", name="Test", cancelled=cancelled)
            self.assertEqual(list(folder.iterdir()), [existing])
            self.assertEqual(existing.read_bytes(), b"existing")

    def test_host_finishes_with_control_pipe_still_open(self):
        transfer = (
            "from pathlib import Path\n"
            "import sys\n"
            "path = Path(sys.argv[1]) / 'media.mp4'\n"
            "path.write_bytes(b'completed')\n"
            "print('FILE ' + str(path))\n"
        )
        native = (
            "import host, sys\n"
            "from pathlib import Path\n"
            "host.destination = lambda *_: Path(sys.argv[1])\n"
            "host.command = lambda *args: [sys.executable, '-X', 'utf8', '-c', sys.argv[2],\n"
            "                              args[args.index('-P') + 1]]\n"
            "host.serve()\n"
        )
        request = dict(id="jNQXAC9IVRw", mode="video", quality="398",
                       ext="mp4", name="Test", folder="downloads")
        body = json.dumps(request).encode()
        with tempfile.TemporaryDirectory() as temp, subprocess.Popen(
            [sys.executable, "-B", "-c", native, temp, transfer],
            stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
            creationflags=subprocess.CREATE_NO_WINDOW,
        ) as proc:
            proc.stdin.write(struct.pack("<I", len(body)) + body)
            proc.stdin.flush()
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                proc.kill()
                raise
            self.assertEqual(proc.returncode, 0, proc.stderr.read().decode(errors="replace"))
            self.assertEqual(host.read_native_message(proc.stdout), {"phase": "transfer"})
            result = Path(host.read_native_message(proc.stdout)["path"])
            self.assertEqual(result, Path(temp) / "Test.mp4")
            self.assertEqual(result.read_bytes(), b"completed")


if __name__ == "__main__":
    unittest.main()
