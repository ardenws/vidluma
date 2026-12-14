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
import tempfile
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
    config.write_text(json.dumps(dict(name=NAME, description="Vidluma", type="stdio",
        path=str(launcher), allowed_origins=[ORIGIN]), indent=2), encoding="utf8")
    with winreg.CreateKey(winreg.HKEY_CURRENT_USER, REG) as key:
        winreg.SetValueEx(key, "", 0, winreg.REG_SZ, str(config))
    print(ORIGIN, ROOT / "extension")


def downloads():
    with winreg.OpenKey(winreg.HKEY_CURRENT_USER,
            r"Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders") as key:
        path = winreg.QueryValueEx(key, "{374DE290-123F-4565-9164-39C4925E467B}")[0]
    return Path(os.path.expandvars(path))


def source(key):
    if re.fullmatch(r"[A-Za-z0-9_-]{11}", key):
        return "https://www.youtube.com/watch?v=" + key
    if re.fullmatch(r"(reel|p|tv)/[A-Za-z0-9_-]{3,32}", key):
        return "https://www.instagram.com/" + key + "/"
    raise ValueError("Geçersiz bağlantı")


def command(key, *args):
    return [sys.executable, "-m", "yt_dlp", "--ignore-config", "--no-playlist",
            "--playlist-items", "1", "--js-runtimes", "node", "--encoding", "utf-8",
            "--no-warnings", "--no-color", "--socket-timeout", "12", *args, source(key)]


PROCESS = dict(encoding="utf8", errors="replace", stdin=subprocess.DEVNULL,
               creationflags=subprocess.CREATE_NO_WINDOW)
FORMAT = r"[a-zA-Z0-9_.-]{1,64}"


def size(f, seconds):
    return f.get("filesize") or f.get("filesize_approx") or int((f.get("tbr") or 0) * seconds * 125)


def catalog(info):
    if info.get("is_live"):
        raise ValueError("Canlı yayın desteklenmiyor.")
    seconds = info.get("duration") or 0
    formats = [f for f in info.get("formats", []) if not f.get("has_drm")
               and re.fullmatch(FORMAT, f.get("format_id", ""))]
    audio = next((f for f in reversed(formats) if f.get("ext") == "m4a"
                  and f.get("vcodec") == "none" and f.get("acodec") != "none"), None)
    resolutions = {}
    for f in formats:
        if f.get("ext") != "mp4" or f.get("vcodec") == "none":
            continue
        width, height = f.get("width"), f.get("height")
        resolution = min(width, height) if width and height else height or width or 0
        code, total = f["format_id"], size(f, seconds)
        silent = f.get("acodec") == "none" and not audio
        if f.get("acodec") == "none" and audio:
            code += "+" + audio["format_id"]
            extra = size(audio, seconds)
            total = total + extra if total and extra else 0
        label = f"{resolution}p" if resolution else "Orijinal"
        if silent:
            label += " · Sessiz"
        resolutions[resolution] = dict(value=code, label=label,
                                       bytes=total, resolution=resolution)
    if len(resolutions) > 1:
        resolutions.pop(0, None)
    video = [resolutions[r] for r in sorted(resolutions, reverse=True)]
    sound = [dict(value=str(rate), label=f"{rate} kbps", bytes=int(seconds * rate * 125))
             for rate in (320, 256, 192, 128)] if any(
                 f.get("acodec") != "none" and f.get("ext") != "mhtml" for f in formats) else []
    if not video and not sound:
        raise ValueError("Uygun ses veya video bulunamadı.")
    return dict(video=video, audio=sound, duration=int(seconds), title=(info.get("title") or "")[:180],
                author=(info.get("uploader") or info.get("channel") or "")[:80],
                date=info.get("upload_date") or "")


def inspect_media(key):
    result = subprocess.run(command(key, "--dump-json"), capture_output=True, timeout=60, **PROCESS)
    if result.returncode or not result.stdout.strip():
        raise ValueError("Medya bilgisi alınamadı. Bağlantıyı ve videonun herkese açık olduğunu kontrol edin.")
    return catalog(json.loads(result.stdout.splitlines()[0]))


def emit(message):
    data = json.dumps(message).encode()
    sys.stdout.buffer.write(struct.pack("<I", len(data)) + data)
    sys.stdout.buffer.flush()


PREF = Path(os.environ["LOCALAPPDATA"]) / "uTube" / "folder.txt"


def saved_folder():
    return PREF.read_text(encoding="utf8").strip() if PREF.exists() else ""


def destination(choice):
    if choice == "pick":
        import tkinter as tk
        from tkinter.filedialog import askdirectory
        root = tk.Tk()
        root.withdraw()
        root.attributes("-topmost", True)
        try:
            path = askdirectory(parent=root, title="Vidluma · Kayıt klasörünü seçin",
                                initialdir=saved_folder() or str(downloads()), mustexist=True)
        finally:
            root.destroy()
        if not path:
            return None
        folder = Path(path)
    elif choice == "saved" and saved_folder():
        folder = Path(saved_folder())
    elif choice == "downloads":
        folder = downloads()
    else:
        raise ValueError("Kayıt klasörünü yeniden seçin.")
    if not folder.is_absolute() or not folder.is_dir():
        raise ValueError("Kayıt klasörü bulunamadı. Başka bir klasör seçin.")
    if choice == "pick":
        PREF.parent.mkdir(parents=True, exist_ok=True)
        PREF.write_text(str(folder), encoding="utf8")
    return folder


def filename(name, ext):
    name = re.sub(r'[<>:"/\\|?*\x00-\x1f\u202a-\u202e\u2066-\u2069]', "_", name).strip(" .")
    name = re.sub(r"\." + re.escape(ext) + "$", "", name, flags=re.I).strip(" .")
    if not name or len(name) > 150:
        raise ValueError("1 ile 150 karakter arasında bir dosya adı girin.")
    if (os.path.isreserved(name) if hasattr(os.path, "isreserved") else Path(name).is_reserved()):
        name = "_" + name
    return name


def save_file(path, folder, stem, ext):
    # Windows rename refuses to replace an existing file, including in a race.
    for count in range(1, 10000):
        suffix = "" if count == 1 else f" ({count})"
        target = folder / f"{stem}{suffix}.{ext}"
        try:
            if not target.exists():
                return str(path.rename(target))
        except FileExistsError:
            continue
    raise ValueError("Başka bir dosya adı seçin.")


def download(video, folder, mode, quality, report=emit, *, ext, name):
    if mode == "audio" and ext in ("mp3", "m4a", "wav"):
        args = ["-f", "ba[ext=m4a]/ba/b" if ext == "m4a" else "ba/b", "-x", "--audio-format", ext]
        if ext == "mp3":
            if quality not in ("128", "192", "256", "320"):
                raise ValueError("Geçersiz MP3 kalitesi.")
            args.extend(["--audio-quality", quality + "K"])
        quality = "audio"
    elif mode == "video" and ext in ("mp4", "mkv") and re.fullmatch(FORMAT + r"(?:\+" + FORMAT + ")?", quality):
        args = ["-f", quality, "--merge-output-format", ext, "--remux-video", ext]
    else:
        raise ValueError("Geçersiz kalite veya dosya türü")
    stem = filename(name, ext)
    with tempfile.TemporaryDirectory(dir=folder, prefix=".utube-") as temp:
        path = Path(transfer(video, temp, args, quality, report))
        if path.parent.resolve() != Path(temp).resolve() or path.suffix.lower() != "." + ext:
            raise RuntimeError("Dosya seçilen biçime dönüştürülemedi.")
        return save_file(path, folder, stem, ext)


def transfer(video, folder, args, quality, report):
    cmd = command(video, "--no-overwrites", "--match-filter", "!is_live", "--windows-filenames",
                  *args, "--progress", "--newline", "--progress-delta", "0.4",
                  "--progress-template", "download:PROG %(info.format_id)s %(progress.status)s %(progress._percent_str)s",
                  "--print", "after_move:FILE %(filepath)s", "-P", str(folder),
                  "-o", "media.%(ext)s")
    path = None
    parts = quality.split("+")
    with subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, **PROCESS) as proc:
        for line in proc.stdout:
            if line.startswith("FILE "):
                path = line[5:].strip()
            elif line.startswith("PROG "):
                fields = line.split()
                if len(fields) < 4:
                    continue
                _, code, phase, number = fields[:4]
                part = parts.index(code) if code in parts else 0
                if phase == "finished" and part == len(parts)-1:
                    report(dict(progress=99, info="Dosya hazırlanıyor…"))
                elif re.fullmatch(r"[0-9.]+%", number):
                    pct = min(98, int((part * 100 + float(number[:-1])) / len(parts)))
                    report(dict(progress=pct, info=f"İndiriliyor · %{pct}"))
    if proc.returncode or not path or not Path(path).is_file():
        raise RuntimeError("İndirme tamamlanamadı. Kalite listesini yenileyip tekrar deneyin.")
    return path


def serve():
    try:
        stream = sys.stdin.buffer
        size, = struct.unpack("<I", stream.read(4))
        if size > 4096:
            raise ValueError("Invalid request")
        request = json.loads(stream.read(size))
        if request.get("type") == "inspect":
            response = inspect_media(request["id"])
            response["folder"] = saved_folder()
        else:
            folder = destination(request["folder"])
            if folder is None:
                response = {"cancelled": True}
            else:
                response = {"path": download(request["id"], folder, request["mode"], request["quality"],
                                             ext=request["ext"], name=request["name"])}
    except subprocess.TimeoutExpired:
        response = {"error": "Bağlantı zaman aşımına uğradı."}
    except Exception as error:
        response = {"error": str(error)[:250]}
    emit(response)


if __name__ == "__main__":
    if sys.argv[1:2] == ["setup"]:
        setup()
    elif sys.argv[1:2] == ["remove"]:
        winreg.DeleteKey(winreg.HKEY_CURRENT_USER, REG)
    elif sys.argv[1:2] == [ORIGIN]:
        serve()
