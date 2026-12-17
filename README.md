# Elektrikli Araçlarda Karbon Ayak İzi

Bir elektrikli otomobilin hammaddeden geri kazanıma kadar çevresel etkilerini inceleyen Türkçe bir simülatör. 3B araçta gövdeyi, motoru, bataryayı, kabini, tekerlekleri ve şarj girişini keşfedebilir, yaşam döngüsü varsayımlarını değiştirerek karbon ayak izine etkilerini görebilirsin.

## Üretim ve şarj simülasyonu

[Üretim ve şarj simülatörü](dist/uretim.html), beş aşamada kapsamlı bir araç envanteri kurar. Gerçek araç profilleri (Volvo EX30 LFP/NMC, Togg T10X ve Polestar 2) üreticinin yayınladığı teknik verileri ve açıkça işaretlenmiş örnek varsayımları birleştirir.

- Malzeme kütlesi, birincil/ikincil üretim faktörü ve geri dönüştürülmüş pay, parça bazında düzenlenir.
- Batarya için aşamalı envanter veya toplam üretim faktörü; nihai fabrika montajı için elektrik, ısı ve doğrudan emisyonlar girilebilir.
- Teslimat, ilk şarj, AC/DC/güneş destekli örnek şarj ve ömür boyu sürüş ayrı hesaplanır.
- 3B modelden parça seçilebilir, Volvo ve Polestar raporlarındaki yayınlanmış kalemler görülebilir, araç profilleri ortak kullanım koşullarında karşılaştırılabilir. Sonuçlar CSV olarak dışa aktarılabilir veya ayrıntılı yaşam döngüsü hesabına taşınabilir.

Teknik özelliklerin dışındaki örnek parça kütleleri, malzeme faktörleri ve fabrika süreçleri gerçek üretici envanteri olarak kullanılmamalıdır. Uygulama ilgili girdileri ve kaynakları gösterir. Türkiye için ETKB 2024 dağıtım faktörü (462 g CO₂e/kWh) yeni simülatörde seçili başlatılır; eski 2023 senaryosu da kullanılabilir.

## Çalıştırma

Tarayıcıda [dist/index.html](dist/index.html) dosyasını aç. Yerel sunucuyla çalıştırmak için depo klasöründe aşağıdaki komutu kullan ve [simülatörü aç](http://127.0.0.1:8765/).

```sh
python -m http.server 8765 --bind 127.0.0.1 --directory dist
```

Hesap tarayıcıda çalışır. 3B model için WebGL gerekir. Three.js ve lisansı [dist/vendor/three](dist/vendor/three) klasöründedir.

## Test

```sh
node --test
```

Karbon sonuçları örnek envanter ve senaryo varsayımlarına dayanır. Hesap yöntemi ve kaynaklar site içinde yer alır.
