# ARABA 4D+ — WebAR Projesi

**MindAR.js + A-Frame** kullanılarak geliştirilmiş, uygulama indirmeden doğrudan telefon tarayıcısında çalışan artırılmış gerçeklik (AR) kart projesi.

## Proje Dosyaları

- `index.html` — Ana WebAR uygulaması (gerçek 3D `.glb` araba, kamera takibi, etkileşimli butonlar)
- `preview.html` — Kamerasız 3D Önizleme sayfası
- `app.js` — Renk değiştirme, Web Audio API korna sesi, sürüş/dönüş animasyonu ve otomatik model hizalama
- `styles.css` — Mobil uyumlu arayüz stilleri
- `araba-kart.jpg` — Yüksek kontrastlı, AR takibine uygun araba flashcard görseli
- `targets.mind` — `araba-kart.jpg` için derlenmiş MindAR takip dosyası
- `car.glb` — 3D spor araba modeli
- `compiler.html` — Yeni kart görsellerini tek tıkla `targets.mind` dosyasına çeviren araç

---

## Arzu Hoca & Miray İçin Kurulum ve Netlify Rehberi

### 1. Projeyi Bilgisayara Çekme (Clone)
```bash
git clone https://github.com/coskun2mus/AR.git
cd AR
```

### 2. Yerel Bilgisayarda Test Etme
```bash
python -m http.server 8000
```
Tarayıcıda açın:
- Ana AR Uygulaması: `http://localhost:8000`
- 3D Önizleme: `http://localhost:8000/preview.html`

### 3. Netlify'da Yayınlama (Telefonda Arka Kamera İçin HTTPS)
**Yöntem A (En Hızlı — Netlify Drop):**
1. https://app.netlify.com/drop adresini açın.
2. Proje klasörünü sürükleyip bırakın.
3. Oluşan `https://...netlify.app` linkini **yeni sekmede** veya doğrudan **telefonunuzda** açın.

**Yöntem B (GitHub'dan Otomatik Yayın):**
1. Netlify hesabınıza girip **Add new site → Import an existing project → GitHub** seçin.
2. Bu repoyu seçin (Build command boş, Publish directory `.` olarak bırakın) ve **Deploy** deyin.
3. Her `git push` yaptığınızda site otomatik güncellenir!

> **Not:** Telefonda açıp arka kamerayı `araba-kart.jpg` görseline (ekrandan veya çıktıdan) tuttuğunuzda 3D araba kartın üzerinde canlanacaktır.
