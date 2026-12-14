![Vidluma — YouTube ve Instagram için video ve ses indirici](docs/banner.svg)

[English](README.md) · **Türkçe**

<p align="center">
  <strong>Chrome · Windows · v0.5.0</strong> &nbsp; / &nbsp;
  <a href="#kurulum">Kurulum</a> &nbsp; · &nbsp;
  <a href="#gizlilik">Gizlilik</a> &nbsp; · &nbsp;
  <a href="LICENSE">MIT</a>
</p>

**Vidluma** açık sekmedeki videonun mevcut çözünürlüklerini gösterir. Videoyu veya yalnızca sesini seçip dosyanın adını ve nereye kaydedileceğini belirleyebilirsiniz. İndirme ve dönüştürme Windows bilgisayarınızda gerçekleşir.

YouTube videoları, Shorts ve herkese açık Instagram Reels ile video gönderileri desteklenir. Arayüz Chrome diline göre Türkçe veya İngilizce açılır. Diğer dillerde İngilizce kullanılır. Dil seçicisinden tercihinizi değiştirebilirsiniz.

> [!WARNING]
> **Hesap güvenliği ve sorumluluk reddi**
>
> Bir videonun herkese açık olması indirme izni vermez. Yalnızca platformun izin verdiği yöntemlerle ve içerik üzerinde gerekli haklara sahipseniz indirin. Önce [YouTube](https://www.youtube.com/static?template=terms) ve [Instagram](https://help.instagram.com/581066165581870) kullanım koşullarını inceleyin.
>
> İzinsiz otomatik erişim, erişiminizin kısıtlanmasına veya hesabınızın askıya alınmasına yol açabilir. Platform bir uyarı gösterirse işlemi durdurun. Erişim kısıtlamalarını aşmaya çalışmayın.
>
> Vidluma bağımsız bir projedir. YouTube, Google, Instagram veya Meta ile bağlantısı yoktur. Tarayıcı oturum çerezlerini okumaz ancak hesabınızın kısıtlanmayacağını garanti etmez. Kullanım kararları ve sonuçları sizin sorumluluğunuzdadır. Garanti ve sorumluluk sınırları için [MIT lisansına](LICENSE) bakın.

## Kullanım

1. Video sayfasındayken araç çubuğundaki **Vidluma** simgesine tıklayın.
2. **Video** veya **Ses** sekmesinden formatı seçin. Kaynak yeterli bilgi sunuyorsa düğmede tahmini dosya boyutunu görürsünüz.
3. Dosya adını ve klasörü kontrol edip **İndir** düğmesine basın. Pencereyi kapatabilirsiniz. Simge üzerindeki rozet ilerlemeyi gösterir. Sürmekte olan indirmeyi durdurmak için pencereyi tekrar açıp **İndirmeyi iptal et** düğmesine basın.

| Çıktı | Seçenekler | Ne zaman kullanılır? |
| --- | --- | --- |
| MP4 / MKV | Kaynakta bulunan MP4 video çözünürlükleri | Görüntü ve sesi birlikte kaydetmek için |
| MP3 | 128, 192, 256 veya 320 kbps | Çıktı bit hızını seçmek için |
| M4A | Otomatik | Kaynakta varsa M4A ses akışını kullanmak için |
| WAV | PCM | Ses düzenleme için |

Dosya adı platform, hesap, başlık veya tarih, kalite ve içerik kimliğinden oluşturulur. Örneğin `YT - Örnek Kanal - Kıyı Yürüyüşü - 1080p - [Abc123Xyz89].mp4`. Adı düzenleyebilir veya **Otomatik ad** ile geri yükleyebilirsiniz. Aynı isim varsa yeni dosyaya `(2)` gibi bir sıra numarası eklenir.

İlk kayıt konumu **İndirilenler** klasörüdür. **İndirirken klasör seç…** seçeneği Windows klasör penceresini açar. Vidluma son seçtiğiniz klasörü ve formatı hatırlar.

**Klasörü aç** düğmesi seçili klasörü Windows Gezgini’nde açar. Henüz klasör seçmediyseniz son kayıt klasörü veya İndirilenler açılır.

### İndirme geçmişi

Pencerenin üstündeki geçmiş düğmesi son 30 başarılı indirmeyi gösterir. Kayıtları tek tek silebilir veya listeyi temizleyebilirsiniz. Geçmişi temizlemek dosyaları bilgisayarınızdan silmez.

## Kurulum

Windows üzerinde Chrome, Python 3.13 veya üzeri (Tk desteğiyle), Node.js, FFmpeg ve ffprobe gerekir. Python, Node.js ve FFmpeg araçlarına terminalden erişilebilmelidir.

### 1. Projeyi edinin

[ZIP indir](https://github.com/ardenws/vidluma/archive/refs/heads/main.zip) ve arşivi kalıcı bir klasöre çıkarın. Git kullanıyorsanız PowerShell'de aşağıdaki komutları çalıştırın.

```powershell
git clone https://github.com/ardenws/vidluma.git
cd vidluma
```

### 2. Yerel yardımcıyı kaydedin

**Hızlı kurulum** için arşivden çıkardığınız proje klasöründeki [install.cmd](install.cmd) dosyasına çift tıklayın. Araç bağımlılıkları kontrol eder ve yardımcıyı Windows kullanıcı hesabınıza kaydeder. yt-dlp eksikse pip ile kurmadan önce onay ister. Diğer eksik araçları ayrıca kurmanız gerekir. Kurulum başarılıysa doğrudan 3. adıma geçin. Yalnızca ön koşulları denetlemek için PowerShell'de `./install.cmd --check` çalıştırın.

**Elle kurulum**

Proje klasöründe PowerShell açın. İlk komut yt-dlp ve varsayılan bileşenlerini yükler. İkinci komut Chrome'un yerel yardımcıyı çalıştırabilmesi için geçerli Windows kullanıcısına bir Native Messaging kaydı ekler.

```powershell
python -m pip install -U "yt-dlp[default]"
python host.py setup
```

### 3. Chrome'a ekleyin

`chrome://extensions` sayfasında **Geliştirici modu** seçeneğini açın. **Paketlenmemiş öğe yükle** düğmesiyle yalnızca [extension](extension) klasörünü seçin. Vidluma'yı araç çubuğuna sabitleyin.

## Gizlilik

- Medya sorgusu eklentiyi açtığınızda başlar. Arka planda sekme geçmişi taranmaz.
- [Chrome izinleri](extension/manifest.json) aktif sekmeyi, yerel yardımcıyla iletişimi ve yerel depolamayı kapsar. Tarayıcı oturum çerezleri okunmaz.
- Eklenti desteklenen bağlantıdan içerik kimliğini çıkarır. Yerel Python yardımcısı bu kimlikten medya adresini oluşturur. yt-dlp ilgili platforma ve medya sunucularına bağlanır.
- İndirme geçmişi Chrome profilinizde kalır. Dosya adı, format ve zaman bilgisi saklanır. Dosya adında hesap adı veya içerik kimliği bulunabilir. Geçmişe tam klasör yolu veya kaynak bağlantısı kaydedilmez.
- Vidluma telemetri göndermez ve yerel ağda dinleme portu açmaz. Klasör tercihi Windows kullanıcı profilinde, format tercihleri uzantının yerel depolamasında tutulur.

## Sınırlar ve sorun giderme

- Oturum gerektiren içerikler ve canlı yayınlar desteklenmez. Instagram çoklu gönderilerinde yalnızca ilk öğe değerlendirilir. Platformlar herkese açık içeriklerde de erişimi kısıtlayabilir.
- Ses yoksa seçenek **Sessiz** olarak işaretlenebilir. Ayrı video ve ses akışlarında her biri ilerleme çubuğunun yarısını temsil eder.
- **Yardımcı bulunamadı** hatasında veya proje klasörünü taşıdıktan sonra `python host.py setup` komutunu tekrar çalıştırın.
- Kalite listesi açılmıyorsa yt-dlp'yi kurulumdaki komutla güncelleyin. Eklenti dosyalarını güncelledikten sonra `chrome://extensions` üzerinden **Yenile** simgesine tıklayın.

## Geliştirme ve kaldırma

Çevrimdışı testler için proje klasöründe aşağıdaki komutları çalıştırın.

```powershell
node test.cjs
node test-history.cjs
node test-ui.cjs
python -m unittest test_host
```

Kaldırmak için `python host.py remove` komutunu çalıştırın ve uzantıyı Chrome'dan kaldırın. Daha önce indirdiğiniz dosyalar korunur.

## Lisans

Vidluma [MIT lisansıyla](LICENSE) dağıtılır. [yt-dlp](https://github.com/yt-dlp/yt-dlp) ve [FFmpeg](https://ffmpeg.org/) ayrı kurulur ve kendi lisanslarına tabidir. Yalnızca indirme izniniz bulunan içerikleri kaydedin.
