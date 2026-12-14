@echo off
setlocal DisableDelayedExpansion
for /f "tokens=2 delims=:" %%C in ('chcp') do for /f %%D in ("%%C") do set "VIDLUMA_CODE_PAGE=%%D"
chcp 65001 >nul

set "VIDLUMA_EXIT=1"
set "VIDLUMA_CHECK="
if /i "%~1"=="--check" set "VIDLUMA_CHECK=1"
if not "%~2"=="" goto invalidUsage
if /i "%~1"=="--help" goto help
if not "%~1"=="" if not defined VIDLUMA_CHECK goto invalidUsage

echo Vidluma setup / Vidluma kurulumu
echo.
if not exist "%~dp0host.py" goto missingFiles
if not exist "%~dp0extension\manifest.json" goto missingFiles

set "VIDLUMA_PYTHON="
for /f "delims=" %%P in ('where.exe $PATH:python.exe 2^>nul') do (
    if not defined VIDLUMA_PYTHON if /i not "%%~dpP"=="%LOCALAPPDATA%\Microsoft\WindowsApps\" (
        set "VIDLUMA_CANDIDATE=%%P"
        call :checkPython
    )
)
if not defined VIDLUMA_PYTHON for /f "tokens=1,*" %%A in ('py -0p 2^>nul') do (
    if not defined VIDLUMA_PYTHON (
        set "VIDLUMA_CANDIDATE=%%B"
        for /f "tokens=1,*" %%M in ("%%B") do if "%%M"=="*" set "VIDLUMA_CANDIDATE=%%N"
        call :checkPython
    )
)
if not defined VIDLUMA_PYTHON (
    echo [Missing / Eksik] Python 3.13+
    echo Install Python 3.13 or later with Tcl/Tk support and add it to PATH.
    echo Python 3.13 veya üzerini Tcl/Tk desteğiyle kurun ve PATH'e ekleyin.
    goto finish
)
echo [OK] Python 3.13+

set "VIDLUMA_MISSING="
"%VIDLUMA_PYTHON%" -B -c "import tkinter; tkinter.Tcl().eval('info patchlevel')" >nul 2>&1
if errorlevel 1 (
    echo [Missing / Eksik] Tcl/Tk
    set "VIDLUMA_MISSING=1"
) else echo [OK] Tcl/Tk
for %%D in (node ffmpeg ffprobe) do (
    "%VIDLUMA_PYTHON%" -B -c "from shutil import which; import sys; sys.exit(which(sys.argv[1]) is None)" %%D
    if errorlevel 1 (
        echo [Missing / Eksik] %%D
        set "VIDLUMA_MISSING=1"
    ) else echo [OK] %%D
)

set "VIDLUMA_HAS_YTDLP="
"%VIDLUMA_PYTHON%" -B -c "import yt_dlp" >nul 2>&1
if errorlevel 1 (echo [Missing / Eksik] yt-dlp) else (
    echo [OK] yt-dlp
    set "VIDLUMA_HAS_YTDLP=1"
)
if defined VIDLUMA_MISSING (
    echo.
    echo Install the missing components and add Node.js, FFmpeg and ffprobe to PATH as needed.
    echo Eksik bileşenleri kurun ve gerekirse Node.js, FFmpeg ve ffprobe'u PATH'e ekleyin.
    goto finish
)
if defined VIDLUMA_CHECK (
    if defined VIDLUMA_HAS_YTDLP set "VIDLUMA_EXIT=0"
    goto finish
)
if defined VIDLUMA_HAS_YTDLP goto register

echo.
"%VIDLUMA_PYTHON%" -B -m pip --version >nul 2>&1
if errorlevel 1 (
    echo Enable pip in your Python installation and run install.cmd again.
    echo Python kurulumunda pip'i etkinleştirin ve install.cmd dosyasını yeniden çalıştırın.
    goto finish
)
choice /n /c YENH /m "Install yt-dlp with pip now? / yt-dlp şimdi pip ile kurulsun mu? [Y/E, N/H] "
if errorlevel 3 goto finish
if not errorlevel 1 goto finish
"%VIDLUMA_PYTHON%" -B -m pip install "yt-dlp[default]"
if errorlevel 1 goto finish

:register
echo.
"%VIDLUMA_PYTHON%" -B "%~dp0host.py" setup
if errorlevel 1 (
    echo Native helper setup failed. / Yerel yardımcı kurulamadı.
    goto finish
)
echo.
echo Native helper registered. / Yerel yardımcı kaydedildi.
echo In Chrome, open chrome://extensions, enable Developer mode and click Load unpacked.
echo Chrome'da chrome://extensions sayfasını açın, Geliştirici modu'nu açın ve Paketlenmemiş öğe yükle'ye tıklayın.
echo Select this folder. / Bu klasörü seçin.
set "VIDLUMA_EXTENSION=%~dp0extension"
"%VIDLUMA_PYTHON%" -B -c "import os; print(os.environ['VIDLUMA_EXTENSION'])"
set "VIDLUMA_EXIT=0"
goto finish

:missingFiles
echo Extract the entire Vidluma ZIP before running install.cmd.
echo install.cmd dosyasını çalıştırmadan önce Vidluma ZIP arşivinin tamamını çıkartın.
goto finish

:invalidUsage
set "VIDLUMA_CHECK=1"
echo Usage / Kullanım: install.cmd [--check ^| --help]
goto finish

:help
echo install.cmd          Set up Vidluma. / Vidluma'yı kurar.
echo install.cmd --check  Check requirements. / Gereksinimleri denetler.
set "VIDLUMA_CHECK=1"
set "VIDLUMA_EXIT=0"
goto finish

:checkPython
if not exist "%VIDLUMA_CANDIDATE%" exit /b
"%VIDLUMA_CANDIDATE%" -B -c "import sys; sys.exit(sys.version_info[:2] < (3, 13))" >nul 2>&1
if not errorlevel 1 set "VIDLUMA_PYTHON=%VIDLUMA_CANDIDATE%"
exit /b

:finish
if not defined VIDLUMA_CHECK (
    echo.
    echo Press any key to close. / Kapatmak için bir tuşa basın.
    pause >nul
)
if defined VIDLUMA_CODE_PAGE chcp %VIDLUMA_CODE_PAGE% >nul
exit /b %VIDLUMA_EXIT%
