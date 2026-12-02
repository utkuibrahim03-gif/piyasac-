PİYASACI — WEB + WINDOWS
========================

PİYASACI, oyun içi araba ilanlarını oyuncu ID'si, marka, model ve oyun içi fiyat ile listeleyen bir topluluk pazarıdır.
Ücretsiz yayın adresi Render tarafından verilecek; örnek: https://piyasaci.onrender.com/tr

ÖZELLİKLER
- Oyuncu ID'sini kullanıcı kendisi girer.
- Araba markası, modeli ve oyun içi fiyatı girilir.
- İlanlar ortak listede görünür; marka, model veya oyuncu ID'siyle aranır.
- Fiyata göre sıralama yapılabilir.
- İlanı silmek için ilanı oluştururken belirlenen silme kodu gerekir.
- Yerel Windows denemesinde veriler arabalar.txt yerine data/listings.json içinde tutulur.
- İnternet sürümünde PostgreSQL kullanılır; böylece Render'ın geçici dosya sistemi ilanları silmez.
- HTTPS üzerinde Edge/Chrome ile uygulama gibi kurulabilir (PWA).

ÖNEMLİ
Bu bağımsız bir oyun topluluğu pazarıdır. Girilen oyuncu ID'si oyunun resmi hesabıyla doğrulanmaz ve bu uygulama oyun sunucusuna bağlanmaz. Oyun hesabı şifreni veya kişisel bilgilerini buraya yazma. Silme kodunu da başka kimseyle paylaşma.

WINDOWS'TA YEREL DENEME
1. ZIP dosyasını klasöre çıkar.
2. Node.js 20 veya üstünü kur: https://nodejs.org
3. windows/Piyasaci-Windows.bat dosyasına çift tıkla.
4. Tarayıcıda http://localhost:4173 açılır.
5. Komut penceresi açık kaldığı sürece yerel site çalışır.

Bu .exe değildir; Windows'ta Node.js ile çalışan bir web uygulamasıdır. Yerel denemede ilanlar bilgisayarındaki data/listings.json dosyasında saklanır.

İNTERNETTE ÜCRETSİZ TEST YAYINI (RENDER + NEON)
Bu paket henüz internete yüklenmiş değildir. Herkesin aynı ilanları görmesi için sunucuyu yayınlamak ve veritabanını bağlamak gerekir. Aşağıdaki adımlarla ücretsiz test yayını oluşturabilirsin. Ücretsiz hizmetlerin uyku/limit kuralları vardır; yoğun veya kalıcı bir topluluk için ücretli plan gerekebilir.

A) Neon veritabanı oluştur
1. https://neon.tech adresinde hesap aç ve yeni bir PostgreSQL projesi oluştur.
2. Proje panelinde Connect bölümünden Node.js bağlantı bilgisini al. Mümkünse pooled connection string'i seç.
3. Bağlantı metnini gizli tut; kimseyle paylaşma. Bu metin daha sonra Render'da DATABASE_URL alanına girilecek.

B) Projeyi GitHub'a yükle
1. https://github.com adresinde hesap aç.
2. New repository ile `piyasaci` adında bir repository oluştur.
3. ZIP'i bilgisayarında çıkar. İçindeki dosya ve klasörleri (public, windows, server.js, package.json, render.yaml vb.) repository'ye yükle. ZIP dosyasının kendisini değil, içeriğini yükle.

C) Render'da web sitesini yayınla
1. https://render.com adresinde hesap aç ve GitHub hesabını bağla.
2. Dashboard > New > Blueprint seçeneğini aç.
3. `piyasaci` repository'sini seç. Render, render.yaml dosyasını okuyarak web servisini hazırlar.
4. Kurulum sırasında DATABASE_URL istendiğinde Neon'dan aldığın PostgreSQL bağlantı metnini yapıştır.
5. Deploy işlemini başlat. Bittiğinde Render sana `https://...onrender.com` biçiminde geçici bir site adresi verir.

D) Ücretsiz adresi kullan
1. Render dağıtımı tamamlandığında Render sana `https://...onrender.com` biçiminde ücretsiz bir adres verir. Servis adı `piyasaci` olarak kalırsa adres `https://piyasaci.onrender.com` olabilir; kesin adresi Render panelinden kopyala.
2. Oyuncular bu adresin sonuna `/tr` ekleyerek siteye girer. Kök adres de otomatik olarak `/tr` yoluna yönlendirilir.
3. `www.piyasacilar.com` gibi özel `.com` adresi istersen ayrıca alan adı satın alman gerekir; ücretsiz sürüm için buna gerek yok.

E) Windows'a uygulama gibi kur
Site HTTPS adresinde açıldıktan sonra Microsoft Edge'de sağ üstteki ... > Uygulamalar > Bu siteyi uygulama olarak yükle adımlarını izleyebilirsin. Chrome'da da adres çubuğundaki yükle simgesi veya menüdeki uygulama yükleme seçeneği kullanılabilir.

ÜCRETSİZ PLAN NOTLARI
- Render ücretsiz web servisi 15 dakika trafik almazsa uykuya geçebilir; sonraki ilk açılış yaklaşık bir dakika sürebilir.
- Render ücretsiz web servisinin dosya sistemi kalıcı değildir; bu nedenle ilanlar Neon PostgreSQL veritabanında tutulur.
- Neon ücretsiz planında kullanım ve depolama limitleri vardır; düşük aktivitede veritabanı otomatik duraklatılabilir.
- Ücretsiz planlar deneme ve küçük topluluklar içindir; kesintisiz hizmet garantisi vermez.
- Google Search Console ücretsizdir; site yayına alındıktan ve sahiplik doğrulandıktan sonra Google'a bildirim yapılabilir. Google'da görünmesi hemen veya garanti değildir.

YARDIMCI AYARLAR
- Yerel çalışma: `node server.js` veya Windows başlatma dosyası.
- Hosting başlangıç komutu: `npm start`.
- Hosting build komutu: `npm install`.
- Sağlık kontrol adresi: `/api/health`.
- PostgreSQL ayarı: `DATABASE_URL` ortam değişkeni.
- Yerel modda `DATABASE_URL` ayarlama; JSON dosyası otomatik kullanılır.
