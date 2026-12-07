# Elektrikli Araçlarda Karbon Ayak İzi

Bir elektrikli otomobilin hammaddeden geri kazanıma kadar çevresel etkilerini inceleyen Türkçe bir simülatör. 3B araçta gövdeyi, motoru, bataryayı, kabini, tekerlekleri ve şarj girişini keşfedebilir, yaşam döngüsü varsayımlarını değiştirerek karbon ayak izine etkilerini görebilirsin.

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
