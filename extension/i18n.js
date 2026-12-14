(() => {
  const strings = {
    tr: {
      language: 'Dil',
      lookingForVideo: 'Video aranıyor…',
      noVideo: 'Bir YouTube videosu veya herkese açık Instagram videosu açın.',
      video: 'Video',
      audio: 'Ses',
      format: 'Format',
      quality: 'Kalite',
      filename: 'Dosya adı',
      automaticName: 'Otomatik ad',
      folder: 'Kayıt klasörü',
      openFolder: 'Klasörü aç',
      downloads: 'İndirilenler',
      pickFolder: 'İndirirken klasör seç…',
      download: 'İndir',
      downloading: 'İndiriliyor…',
      progress: 'İndirme ilerlemesi',
      cancelDownload: 'İndirmeyi iptal et',
      cancelling: 'İptal ediliyor…',
      retry: 'Yeniden dene',
      autoQuality: 'Otomatik',
      loadingQualities: 'Kaliteler alınıyor…',
      anotherDownload: 'Başka bir indirme sürüyor.'
    },
    en: {
      language: 'Language',
      lookingForVideo: 'Looking for a video…',
      noVideo: 'Open a YouTube video or a public Instagram video.',
      video: 'Video',
      audio: 'Audio',
      format: 'Format',
      quality: 'Quality',
      filename: 'File name',
      automaticName: 'Automatic name',
      folder: 'Save folder',
      openFolder: 'Open folder',
      downloads: 'Downloads',
      pickFolder: 'Choose a folder when downloading…',
      download: 'Download',
      downloading: 'Downloading…',
      progress: 'Download progress',
      cancelDownload: 'Cancel download',
      cancelling: 'Canceling…',
      retry: 'Retry',
      autoQuality: 'Automatic',
      loadingQualities: 'Loading available qualities…',
      anotherDownload: 'Another download is in progress.'
    }
  };

  // The native host and service worker can return Turkish text from earlier releases.
  const messages = new Map([
    ['Klasör seçimi bekleniyor…', 'Waiting for folder selection…'],
    ['İndirme başlatılıyor…', 'Starting download…'],
    ['İndiriliyor…', 'Downloading…'],
    ['Bağlantı kesildi.', 'Connection lost.'],
    ['Klasör seçimi iptal edildi.', 'Folder selection was canceled.'],
    ['İndirme iptal ediliyor…', 'Canceling download…'],
    ['İndirme iptal edildi.', 'Download canceled.'],
    ['Geçersiz bağlantı', 'Invalid link'],
    ['Canlı yayın desteklenmiyor.', 'Live streams are unsupported.'],
    ['Uygun ses veya video bulunamadı.', 'No suitable audio or video was found.'],
    ['Medya bilgisi alınamadı. Bağlantıyı ve videonun herkese açık olduğunu kontrol edin.',
      'Could not load media information. Check the link and make sure the video is public.'],
    ['Kayıt klasörünü yeniden seçin.', 'Choose the save folder again.'],
    ['Klasör açılamadı.', 'Could not open the folder.'],
    ['Kayıt klasörü bulunamadı. Başka bir klasör seçin.', 'The save folder was not found. Choose another folder.'],
    ['1 ile 150 karakter arasında bir dosya adı girin.', 'Enter a file name between 1 and 150 characters.'],
    ['Başka bir dosya adı seçin.', 'Choose a different file name.'],
    ['Geçersiz MP3 kalitesi.', 'Invalid MP3 quality.'],
    ['Geçersiz kalite veya dosya türü', 'Invalid quality or file type'],
    ['Dosya seçilen biçime dönüştürülemedi.', 'Could not convert the file to the selected format.'],
    ['Dosya hazırlanıyor…', 'Preparing file…'],
    ['İndirme tamamlanamadı. Kalite listesini yenileyip tekrar deneyin.',
      'The download could not be completed. Refresh the quality list and try again.'],
    ['Bağlantı zaman aşımına uğradı.', 'The connection timed out.']
  ]);

  const turkishErrors = new Map([
    ['Invalid request', 'Geçersiz istek'],
    ['Specified native messaging host not found.', 'Vidluma yardımcı uygulaması bulunamadı.'],
    ['Native host has exited.', 'Vidluma yardımcı uygulaması kapandı.'],
    ['Error when communicating with the native messaging host.', 'Vidluma yardımcı uygulamasıyla iletişim kurulamadı.'],
    ['Access to the specified native messaging host is forbidden.', 'Vidluma yardımcı uygulamasına erişim engellendi.']
  ]);
  const englishErrors = new Map([
    ['Specified native messaging host not found.', 'The Vidluma companion app could not be found.'],
    ['Native host has exited.', 'The Vidluma companion app closed.'],
    ['Error when communicating with the native messaging host.', 'Could not communicate with the Vidluma companion app.'],
    ['Access to the specified native messaging host is forbidden.', 'Access to the Vidluma companion app was blocked.']
  ]);

  function browserLanguage() {
    const locale = globalThis.chrome?.i18n?.getUILanguage() || globalThis.navigator?.language || 'en';
    return locale.toLowerCase().split(/[-_]/)[0] === 'tr' ? 'tr' : 'en';
  }

  function t(language, key) {
    return (language === 'tr' ? strings.tr : strings.en)[key] ?? key;
  }

  function message(language, value) {
    const text = value || '';
    if (language === 'tr') return turkishErrors.get(text) ?? text;
    const progress = text.match(/^İndiriliyor · %(\d+)$/);
    if (progress) return `Downloading · ${progress[1]}%`;
    if (text.startsWith('Kaydedildi · ')) return 'Saved · ' + text.slice('Kaydedildi · '.length);
    return messages.get(text) ?? englishErrors.get(text) ?? text;
  }

  function qualityLabel(language, label) {
    if (language === 'tr') return label;
    return label.split(' · ').map(part => ({Orijinal:'Original', Sessiz:'No audio'})[part] ?? part).join(' · ');
  }

  globalThis.VidlumaI18n = {browserLanguage, t, message, qualityLabel};
})();
