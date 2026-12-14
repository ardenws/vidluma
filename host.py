import base64
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import struct
import subprocess
import sys
import winreg

ROOT = Path(__file__).resolve().parent
NAME = "local.utube"
REG = r"Software\Google\Chrome\NativeMessagingHosts" + "\\" + NAME
KEY = json.loads((ROOT / "extension/manifest.json").read_text())["key"]
DIGEST = hashlib.sha256(base64.b64decode(KEY)).hexdigest()[:32]
ORIGIN = "chrome-extension://" + "".join(chr(97 + int(c, 16)) for c in DIGEST) + "/"


def setup():
    import yt_dlp
    paths = [Path(shutil.which(cmd)).parent for cmd in ("node", "ffmpeg", "ffprobe")]
    launcher = ROOT / "launch.cmd"
    launcher.write_text(
        '@echo off\nset "PATH=' + ";".join(map(str, paths)) + ';%PATH%"\n'
        + f'"{sys.executable}" "%~dp0host.py" %*\n', encoding="ascii")
    config = ROOT / "local.utube.json"
    config.write_text(json.dumps(dict(name=NAME, description="uTube", type="stdio",
        path=str(launcher), allowed_origins=[ORIGIN]), indent=2), encoding="utf8")
    with winreg.CreateKey(winreg.HKEY_CURRENT_USER, REG) as key:
        winreg.SetValueEx(key, "", 0, winreg.REG_SZ, str(config))
    print(ORIGIN, ROOT / "extension")


def downloads():
    with winreg.OpenKey(winreg.HKEY_CURRENT_USER,
            r"Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders") as key:
        path = winreg.QueryValueEx(key, "{374DE290-123F-4565-9164-39C4925E467B}")[0]
    return Path(os.path.expandvars(path))


def download(video, folder):
    if not re.fullmatch(r"[A-Za-z0-9_-]{11}", video):
        raise ValueError("Geçersiz video kimliği")
    result = subprocess.run([
        sys.executable, "-m", "yt_dlp", "--ignore-config", "--no-playlist",
        "--no-overwrites", "--js-runtimes", "node", "--no-progress",
        "--match-filter", "!is_live", "--windows-filenames",
        "-f", "bv[height<=1080][ext=mp4]+ba[ext=m4a]/b[ext=mp4]/bv[height<=1080]+ba/b",
        "--print", "after_move:filepath", "--encoding", "utf-8",
        "-P", str(folder), "-o", "%(title).120s [%(id)s].%(ext)s",
        "https://www.youtube.com/watch?v=" + video],
        capture_output=True, encoding="utf8", errors="replace",
        stdin=subprocess.DEVNULL, creationflags=subprocess.CREATE_NO_WINDOW)
    if result.returncode or not result.stdout.strip():
        raise RuntimeError((result.stderr.strip() or "Video indirilemedi").splitlines()[-1][:300])
    return result.stdout.strip().splitlines()[-1]


def serve():
    try:
        stream = sys.stdin.buffer
        size, = struct.unpack("<I", stream.read(4))
        if size > 512:
            raise ValueError("Invalid request")
        video = json.loads(stream.read(size))["id"]
        response = {"path": download(video, downloads())}
    except Exception as error:
        response = {"error": str(error)}
    data = json.dumps(response).encode()
    sys.stdout.buffer.write(struct.pack("<I", len(data)) + data)
    sys.stdout.buffer.flush()


if __name__ == "__main__":
    if sys.argv[1:2] == ["setup"]:
        setup()
    elif sys.argv[1:2] == ["remove"]:
        winreg.DeleteKey(winreg.HKEY_CURRENT_USER, REG)
    elif sys.argv[1:2] == [ORIGIN]:
        serve()
