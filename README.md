![Vidluma — Save YouTube and Instagram media locally](docs/banner-en.svg)

**English** · [Türkçe](README.tr.md)

<p align="center">
  <strong>Chrome · Windows · v0.5.0</strong> &nbsp; / &nbsp;
  <a href="#installation">Installation</a> &nbsp; · &nbsp;
  <a href="#privacy">Privacy</a> &nbsp; · &nbsp;
  <a href="LICENSE">MIT</a>
</p>

**Vidluma** shows the available video resolutions for the current tab. Save a video or just its audio, choose a filename and folder, and follow the progress on the toolbar. Downloads and conversions run on your Windows computer.

Vidluma supports YouTube videos and Shorts, plus public Instagram Reels and video posts. The popup follows Chrome’s language (Turkish or English, with English as the fallback). Use the language selector to override it.

> [!WARNING]
> **Account safety and disclaimer**
>
> Public visibility does not grant permission to download. Only download content you have the right to save, using methods the platform permits. Review the [YouTube Terms of Service](https://www.youtube.com/static?template=terms) and [Instagram Terms of Use](https://help.instagram.com/581066165581870) before use.
>
> Unauthorized automated access may lead to access restrictions or account suspension. Stop if the platform displays a warning. Do not try to bypass access restrictions.
>
> Vidluma is independent of YouTube, Google, Instagram and Meta. It does not read browser session cookies, but it cannot guarantee that your account will remain unrestricted. You are responsible for how you use it and the consequences of your use. See the [MIT license](LICENSE) for warranty and liability terms.

## Quick start

1. Open a supported video and click **Vidluma** on the Chrome toolbar.
2. Select **Video** or **Audio**. Choose a format and quality. The button shows an estimated file size when the source provides enough information.
3. Review the filename and destination, then click **Download**. Closing the popup keeps the download running. Reopen it and select **Cancel download** to stop an active transfer.

| Output | Options | Best for |
| --- | --- | --- |
| MP4 / MKV | Available MP4 video resolutions | Saving video with audio when available |
| MP3 | 128, 192, 256 or 320 kbps | Choosing an output bitrate |
| M4A | Automatic | Using the source M4A stream when available |
| WAV | PCM | Editing audio |

Suggested filenames use the platform, creator, title or date, quality and media ID. For example, `YT - Example Channel - Coastal Walk - 1080p - [Abc123Xyz89].mp4`. Edit the name or click **Automatic name** to restore the suggestion. Existing files are preserved by adding a suffix such as `(2)`.

The default folder is **Downloads**. Select **Choose a folder when downloading…** to open the Windows folder picker when you start the download. Vidluma remembers your last folder and format.

**Open folder** opens the selected destination in Windows File Explorer. If you have not picked a folder yet, it opens the last saved folder or Downloads.

### Download history

Use the history button in the popup header to see the last 30 successful downloads. Delete individual entries or clear the list. Removing a history entry leaves the file on disk.

## Installation

On Windows, install Chrome, Python 3.13 or later with Tk support, Node.js, FFmpeg and ffprobe. Make sure the command-line tools are available in PowerShell.

### 1. Get the project

[Download the ZIP](https://github.com/ardenws/vidluma/archive/refs/heads/main.zip) and extract it to a permanent folder, or clone the repository.

```powershell
git clone https://github.com/ardenws/vidluma.git
cd vidluma
```

### 2. Register the local helper

**Quick setup** — Double-click [install.cmd](install.cmd) in the extracted project folder. It checks the prerequisites and registers the helper for your Windows account. If yt-dlp is missing, the installer asks before installing it with pip. Install any other missing tools separately. Once it succeeds, skip to step 3. For a read-only check, run `./install.cmd --check` in PowerShell.

**Manual setup**

Run these commands in PowerShell from the project folder. The first installs yt-dlp and its default dependencies. The second registers the Native Messaging helper for your Windows user account.

```powershell
python -m pip install -U "yt-dlp[default]"
python host.py setup
```

### 3. Load the Chrome extension

Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked** and select the [extension](extension) folder. Pin Vidluma to the toolbar.

## Privacy

- Media lookup starts when you open the extension. Vidluma does not scan browsing history in the background.
- [Chrome permissions](extension/manifest.json) cover the active tab, communication with the local helper and local storage. Vidluma does not read browser session cookies.
- The extension extracts the media ID from the supported URL. The local Python helper reconstructs the media URL and yt-dlp contacts the platform and its media servers.
- Download history stays in this Chrome profile. It includes filenames, formats and timestamps. Filenames can contain creator names and media IDs. The history does not store full folder paths or source URLs.
- Vidluma sends no telemetry and opens no listening port on your network. It stores folder preferences in your Windows user profile and format preferences in extension storage.

## Limits and troubleshooting

- Live streams and content requiring sign-in are unsupported. Only the first item of an Instagram carousel is considered. Platforms may restrict access even to public content.
- **No audio** marks a video without audio. For separate video and audio streams, each stream accounts for half of the progress bar.
- If Chrome cannot find the native helper or you move the project folder, run `python host.py setup` again.
- If the quality list fails to load, update yt-dlp using the installation command above. After updating extension files, click **Reload** in `chrome://extensions`.

## Tests and removal

Run the offline tests from the project folder.

```powershell
node test.cjs
node test-history.cjs
node test-ui.cjs
python -m unittest test_host
```

To uninstall, run `python host.py remove` and remove the extension from Chrome. Previously downloaded files are preserved.

## License

Vidluma is available under the [MIT license](LICENSE). [yt-dlp](https://github.com/yt-dlp/yt-dlp) and [FFmpeg](https://ffmpeg.org/) are installed separately under their respective licenses.
