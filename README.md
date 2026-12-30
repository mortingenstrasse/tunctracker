# Tunc Tracker · Android 0.2

[APK indir](https://github.com/mortingenstrasse/tunctracker/releases/download/v0.2/Tunc-Tracker.apk) · [Sürüm, demo ve SHA-256](https://github.com/mortingenstrasse/tunctracker/releases/tag/v0.2)

Galaxy M34 için geliştirilmiş çevrimdışı tracker. Android 10+, ARM64, dikey ekran. Bu bir **ön sürüm**. Fiziksel telefonda ses, gecikme ve mikrofon henüz doğrulanmadı.

## Kurulum ve ilk ses

1. 0.1 projen varsa güncellemeden önce FILE → PACK ile yedekle. 0.2 eski projeleri içe aktaramıyor. Eski sürümü kaldırmak kayıtları silebilir.
2. Tunc-Tracker.apk dosyasını indirip aç ve Güncelle seçeneğini kullan. Android isterse indirme yaptığın uygulamaya kurulum izni ver. Kurulumdan sonra bu izni geri alabilirsin.
3. Medya sesini düşük bir seviyeden başlat. FILE → AUDIO TEST ile ilk sample'ı dinle. FILE başlığı kullanılan ses çıkışını gösterir.
4. Açılışta 128 enstrüman yuvası boş. SMP → BANK içinde bir sample seç, PREVIEW ile dinle ve LOAD ile yuvaya ata. PATT → REC ile nota gir. OFF seçili satıra nota kesme komutu yazar. PLAY ile dinle.
5. FILE → DEMO · FAULT LINE → PLAY ile 2 dakika 3 saniyelik düzenlemeyi dinle. Proje değiştirirken önce FILE → SAVE ile kaydet. 16 yerel kayıt yuvası var. Otomatik kayıt yok.

## Ekranlar

- **PATT / FX** · 16 kanal, 16/32/64/128 satır. FX ON dört kanal ve hücre başına dört efekt, FX OFF sekiz kanal. Görünümü değiştirmek efektleri silmez.
- **SMP / SYNTH** · 309 sample, WAV içe aktarma, sampler, wavetable, FM, sanal analog, modal ve granular motorları.
- **MIC** · Mikrofon iznini ver, SAMPLE, WAVETABLE veya GRANULAR seç. START RECORDING ve STOP & EDIT ile kaydı seçili yuvada düzenle. Mevcut enstrümanın üzerine yazılabilir.
- **MIX / MSTR / SONG / PERF** · Kanal ayarları, master ve sidechain, pattern sırası ve performans kontrolleri. FILE menüsünden parça veya kanal WAV çıktısı alabilirsin.

## Native kaynak ve derleme

0.2 için bu dizindeki Main.java ve Panel.java Android Activity ve Canvas arayüzünü oluşturur. Bridge.java üzerinden Engine.cpp çalışır. Ses çıkışı 48 kHz AAudio düşük gecikme modunu ister. AAudio açılamazsa AudioTrack kullanılır. Kayıt AudioRecord kullanır. APK içinde HTML, JavaScript, WebView veya internet izni yok. Depodaki eski web dosyaları ve eski BUILD.md yalnızca 0.1 içindir. 0.2'de eski MIDI export, akor ve arpej araçları bulunmuyor.

macOS için Python 3, JDK 25, Android SDK 35, Build Tools 35, NDK r28c, OpenSSL ve zip gerekir. 0.1 APK'sından yalnızca PCM sample bankası alınır. Kendi imzanla derlediğin APK yayın imzalı uygulamayı güncelleyemez.

```sh
export ANDROID_HOME="$HOME/Library/Android/sdk"
export JAVA_HOME="$(/usr/libexec/java_home -v 25)"
export BUILD_TOOLS="$ANDROID_HOME/build-tools/35.0.0"
export ANDROID_JAR="$ANDROID_HOME/platforms/android-35/android.jar"
export NDK_BIN="$ANDROID_HOME/ndk/28.2.13676358/toolchains/llvm/prebuilt/darwin-x86_64/bin"
python3 prepare.py /path/to/v0.1/Tunc-Tracker.apk
bash test.sh
export TUNC_KEYS="$(mktemp -d)"
openssl req -x509 -newkey rsa:3072 -nodes -keyout "$TUNC_KEYS/release.pem" -outform DER -out "$TUNC_KEYS/certificate.der" -days 3650 -subj "/CN=Local Tracker/"
bash compile.sh
```

Özel anahtarı depoya ekleme. Yerel güncellemeler için anahtarı ve sertifikayı güvenli bir yerde sakla. Test.java ses motorunu ve demo render'ını, ScreenTest.java Türkçe dil ayarında arayüzü masaüstünde sınar. Android ses sürücüsü ve gerçek dokunma gecikmesi bu testlerin kapsamı dışındadır.
