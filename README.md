# Tunc Tracker

Android için 16 kanallı, çevrimdışı müzik tracker'ı. Galaxy M34 için tasarlanan ilk deneme sürümüdür. Android 10 ve üzeri ile güncel Android System WebView hedeflenir. Fiziksel M34 üzerinde kurulum, gecikme ve mikrofon testi henüz yapılmadı.

**[Tunc Tracker v0.1 APK indir](https://github.com/mortingenstrasse/tunctracker/releases/download/v0.1/Tunc-Tracker.apk)** · [Fault Line demosunu dinle](https://github.com/mortingenstrasse/tunctracker/releases/download/v0.1/Fault-Line.mp3)

## Galaxy M34'e kurulum

1. Telefonda bu sayfayı Chrome ile aç ve yukarıdaki APK bağlantısına dokun. Releases bölümünden de Tunc-Tracker.apk dosyasını seçebilirsin.
2. İndirme tamamlanınca dosyayı aç. İstersen Dosyalarım → İndirilenler içinden de açabilirsin.
3. Android izin isterse Ayarlar'a dokun. Yalnızca dosyayı açtığın uygulama için “Bu kaynaktan izin ver” seçeneğini aç. Geri dönüp Yükle'ye dokun. Kurulumdan sonra bu izni geri kapatabilirsin.
4. Tunc Tracker'ı aç. SONG modunda PLAY'e dokunarak 140 BPM, 2 dakika 5 saniyelik Fault Line demosunu dinle. Mikrofon iznini yalnızca ses kaydı yapacağında ver.

## Özellikler

- 16 kanal, 16 / 32 / 64 / 128 adım, her satırda dört FX alanı ve 76 komut
- 309 sample, beş synth motoru, 128 enstrüman yuvası
- Wavetable, FM, virtual analog, modal ve granular sentez
- Pad, piyano, davul, canlı nota kaydı, mikrofon ve resampling
- Sidechain, üç bantlı kompresör, EQ, delay, reverb ve performans efektleri
- Proje yedeği, WAV, tek kanal WAV ve MIDI aktarımı

[Kaynak kodun derlenmesi](BUILD.md) · [Sürüm dosyaları](https://github.com/mortingenstrasse/tunctracker/releases/tag/v0.1)

MIT lisansı kaynak koduna aittir. APK içindeki ses kütüphanesi ve demo bu lisansın kapsamı dışındadır.

## İlk dinleme

Açılışta Fault Line projesi yüklüdür. SONG ve PLAY ile 140 BPM'deki düzenlemeyi dinleyebilirsin. PATT görünümünde P04'ü seçip alttan PATT moduyla aynı bölümü döndürebilirsin. Yeni proje için FILE > NEW. FILE > SAVE isimle kaydeder. FILE > OPEN içinde son otomatik kayıt da görünür. FILE > PACK ile telefondan bağımsız bir .tunc yedeği al. Telefon verileri silindiğinde uygulama içindeki projeler silinebilir.

## Yazma ve kontrol

- FX ON dört kanal, FX OFF sekiz kanal gösterir. FX gizlense de çalışır. TR başlığı 16 kanal görünümünü açar. Üst satırdaki oklarla kanal grubunu değiştir.
- REC kapalıyken pad sesini dinle. REC ve STEP açıkken nota gir. STEP tuşuna dokunarak LIVE moduna geç, REC ve PLAY ile gerçek zamanlı çal. BPM menüsünde COUNT adım sayısıdır. 16 bir ölçüdür. FOLLOW çalınan satırı izler. Çalarken hücre seçmek izlemeyi durdurabilir.
- FX sayfası seçili satırın dört komutunu düzenler. Uzun bir nota gir, sonraki boş satırlarda RATE ve DEPTH kullan. RATE senkron hızdır. DEPTH sıfırlandığında modülasyon durur. Kompakt tabloda FX kısaltması ve onaltılık değer bulunur. Tam adı ve değeri FX ekranında görürsün.
- AREA ile başlangıcı belirle, bitiş hücresine dokun ve EDIT'i aç. RAMP ilk sütunun ilk ve son satırlarındaki FX1 değerleri arasında geçiş kurar. QUANT Micro Move değerlerini temizler.
- SYNTH altında OSC, FILTER, ENV, LFO, SOURCE, SEND, TABLE ve MAC bulunur. MAC sekmesinde M1–M8 hedeflerini eşle. TABLE satırları ana pattern'den ayrı, nota tetiklenince ilerler.
- MIX menüsünde hedef kanalı ve KEY kaynağını seç. DUCK miktarını arttır. MSTR sayfasında SIDE açık olmalı. AUDIO giriş seviyesini, TRIGGER nota tetiklemesini kullanır.
- SONG > LINK aynı pattern'i tekrar kullanır. CLONE yeni bir kopya üretir. RESTART baştan çalar. STOP ile durdur.
- PERFORM ekranındaki dokunuşlar tüm sese uygulanır. REC açıkken uygun boş FX alanı varsa seçili kanala komut yazılır.

## Mikrofon ve wavetable

1. Üstte MIC'e dokun. MIC IN telefon mikrofonudur. RESAMPLE dahili sesi mono alır. Mikrofon kaydı hoparlöre geri verilmez.
2. SAMPLE, WAVETABLE veya GRANULAR seç. START RECORDING ile başlat, Android izin sorduğunda mikrofon erişimini ver. STOP & EDIT ile bitir. Kayıt 120 saniye ile sınırlıdır.
3. Yeni kayıt boş enstrüman yuvasına atanır. Üst dalga üzerinde sürükleyerek kaynak bölgesini seç. Alt kısımda turuncu eğri seçilen wavetable çevrimidir. Çerçeve boyutunu 256, 512, 1024 veya 2048 örnek olarak ayarla. Yatay sürükleme POSITION'ı değiştirir. PLAY WAVE ile duy, KEYS ile çal.
4. Aynı kaydı GRAIN ve DESIGN üzerinden SIZE, DENS, SPEED ve SPRAY ile değiştir. TRIM, REVERSE ve NORM yeni kaynak oluşturur. SAVE WAV seçili kaynak dosyasını yazar. Seçimi ayrı almak için önce TRIM kullan.
5. PATT sayfasında istediğin kanalı seçip yeni enstrüman numarasını seç. Dosya tarayıcısında sample'a dokunmak ön dinleme yapar. LOAD seçili yuvayı değiştirir.

## Sınırlar ve test

Ses motoru JavaScript AudioWorklet. Android katmanı yerel WebView, dosya seçimi, mikrofon izni ve Downloads'a yazma sağlar. Oboe veya Plaits kullanılmadı. Motorlar bu proje için yazıldı. Masaüstü sürümü tek HTML dosyasıdır. Mikrofon ve AudioWorklet tarayıcı güvenli bağlam desteğine bağlıdır.

Demo 16 kanalı da tetikler. Masaüstü testleri Android donanım testi yerine geçmez. Gerçek gecikme, dokunma, WebView uyumu, mikrofon, indirme ve yoğun projelerde kesintisiz çalma telefonda doğrulanmadı. BASE yalnızca ses bağlamının bildirdiği tampon gecikmesidir. Gerçek giriş-çıkış gecikmesini göstermez.

Uygulama içi WAV ve tek tek kanal export 48 kHz, 16 bit stereo ve en fazla 10 dakikadır. Stem master işlemesinden geçer. MIDI export temel nota, velocity, micro move ve gate bilgisini taşır. Tam FX ve synth durumunu saklamak için PACK kullan. Bir kanalda satır başına tek nota yazılır. Canlı akor ve arpej performansı tam çok sesli olarak kaydedilmez. Uzun ses için time stretch temel bindirme yöntemini kullanır. Hassas vokal düzenleme, eksiksiz otomasyon, otomatik kanal dondurma ve LUFS ölçer bulunmuyor.
