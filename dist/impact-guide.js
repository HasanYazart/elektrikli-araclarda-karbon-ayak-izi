window.ImpactGuide = [
  {
    key: "materials", label: "Hammadde", title: "Hammaddenin çıkarılması ve işlenmesi",
    cause: "Çelik, alüminyum ve bakır için cevher çıkarılır, zenginleştirilir ve işlenir. Plastik parçalar için fosil hammaddeler polimere dönüştürülür. Bu adımların ısı ve elektrik ihtiyacı, malzeme başına düşen karbonu belirler.",
    environment: "Maden sahaları toprak ve habitatları değiştirebilir. Su çekimi ve proses atıkları, özellikle su stresi olan bölgelerde önemlidir. Batarya minerallerinin yükü, modelde hücre üretim katsayısına dahildir.",
    action: "Aynı teknik özellikleri sağlayan düşük karbonlu çelik ve alüminyum seç. Uygun plastiklerde geri kazanılmış polimer kullan. Tedarikçinin gerçek ayak izi, su ve atık verilerini karşılaştır.",
    source: ["IEA · Maden tedarik zincirleri", "https://www.iea.org/reports/sustainable-and-responsible-critical-mineral-supply-chains"],
    controls: [
      ["materialsSaving", "Diğer gövde ve parça izinde azalma", "%", 1, "Örnek senaryo, motor ve tampon hariç gövde malzemeleri ve parçalarının üretim izini azaltır. Geri dönüştürülmüş malzemenin oranını ifade etmez."],
      ["plastic", "Tamponda geri dönüştürülmüş plastik", "%", 1, "Aynı kütledeki 5 kg tampon kaplamasında yeni ve geri kazanılmış polipropilen karşılaştırılır."],
    ],
  },
  {
    key: "factory", label: "Fabrika", title: "Batarya üretimi ve aracın montajı",
    cause: "Batarya hücreleri için elektrotlar hazırlanır, kaplanır ve kurutulur. Nihai araç fabrikasında gövde kaynaklanır, boyanır ve parçalar birleştirilir. Hücre başına kullanılan enerji ve paket kapasitesi üretim payını büyütür.",
    environment: "Tesisin elektrik ve ısı kaynağı iklim etkisini belirler. Yüzey hazırlama, boyama ve hücre üretimi su, kimyasal ve atık yönetimi de gerektirir.",
    action: "Günlük kullanım için yeterli kapasiteyi seç. Hücre üreticisinin kWh başına ayak izini ve fabrikanın araç başına montaj verisini iste. Küçük batarya üretim izini azaltırken tek şarjda gidilen mesafeyi kısaltır.",
    source: ["IEA · Araç yaşam döngüsü hesaplayıcısı", "https://www.iea.org/data-and-statistics/data-tools/ev-life-cycle-assessment-calculator"],
    controls: [
      ["battery", "Batarya kapasitesi", "kWh", 1, "Paket üretimi için kapasite, aşağıdaki üretim katsayısıyla çarpılır."],
      ["batteryFactor", "Batarya üretim katsayısı", "kg CO₂e/kWh", 1, "Maden ve malzeme işleme, hücre üretimi ve paketleme için örnek tedarikçi katsayısı."],
      ["assemblyKg", "Fabrika montajının ayak izi", "kg CO₂e", 10, "Boyama, kaynak ve son montaj için araç başına örnek değer."],
    ],
  },
  {
    key: "delivery", label: "Taşıma", title: "Fabrikadan teslimata",
    cause: "Aracı taşıyan kamyonun yakıtı mesafe ve taşınan yükle ilişkilidir. Bu örnekte araç 1,8 ton ve taşıma katsayısı ton-kilometre başına 90 g CO₂e.",
    environment: "Karayolu taşımacılığındaki yakıt tüketimi iklimi, araçlardan gelen kirleticiler de güzergâhtaki hava kalitesini etkiler.",
    action: "Teslimat mesafesini kısaltmayı ve taşıyıcıyı daha dolu kullanmayı değerlendir. Demir yolu veya başka taşıma türlerini karşılaştırırken her güzergâhın gerçek ton-kilometre katsayısını kullan.",
    source: ["EEA · Ulaşım ve hava kirliliği", "https://www.eea.europa.eu/en/analysis/publications/sustainability-of-europes-mobility-systems-2026/air-pollution"],
    controls: [["deliveryKm", "Teslimat mesafesi", "km", 10, "Araç kütlesi ve kamyonun taşıma katsayısı sabit kalır."]],
  },
  {
    key: "operation", label: "Kullanım ve bakım", title: "Sürüş, şarj ve bakım",
    cause: "200.000 km boyunca sürüş için harcanan enerji tekrar şarjla sağlanır. Elektriğin karbon yoğunluğu, motor verimi ve şarj kayıpları etkiyi büyütür. Lastik ve bakım parçalarının yenilenmesi ek üretim gerektirir.",
    environment: "Elektrik üretiminin etkisi enerji kaynağına bağlıdır. Lastik, fren ve yol aşınmasıyla oluşan parçacıklar havaya, toprağa ve suya ulaşabilir.",
    action: "Daha düşük karbonlu elektrikle şarj et, şarj kayıplarını azalt ve motoru verimli çalıştır. Doğru lastik basıncı ve zamanında bakım enerji tüketimini ve aşınmayı azaltmaya yardımcı olur.",
    source: ["EEA · Elektrikli aracın çevresel etkileri", "https://www.eea.europa.eu/en/analysis/publications/electric-vehicles-from-life-cycle"],
    controls: [
      ["grid", "Şarj elektriğinin karbon yoğunluğu", "g CO₂e/kWh", 1, "Başlangıç değeri Türkiye’nin 2023 dağıtım hattı faktörü. Bu ayar ilk ve sonraki şarjlar için kullanılır."],
      ["motor", "Motor verimi", "%", 1, "Verim arttıkça aynı sürüş için daha az elektrik gerekir."],
      ["efficiency", "Şarj verimi", "%", 1, "Sayaçtan çekilen elektriğin bataryada depolanan payı."],
      ["maintenanceKg", "Ömür boyu bakım ve parça değişimleri", "kg CO₂e", 10, "Örnek toplam, lastikler ve bakım parçaları gibi değişimleri temsil eder."],
    ],
  },
  {
    key: "recovery", label: "Ömür sonu", title: "Söküm, yeniden kullanım ve geri kazanım",
    cause: "Araç toplama merkezine taşınır. Batarya güvenle çıkarılır. Metal, plastik ve batarya malzemeleri ayrıştırılır. Söküm ve işleme enerji kullanır.",
    environment: "Doğru toplama ve işleme, atıkların çevreye karışma riskini ve yeni hammadde ihtiyacını azaltabilir. Geri kazanım verimi malzemeye, tesise ve uygulanan işleme bağlıdır.",
    action: "Sağlam parçaları yeniden kullan. Bataryayı yetkili tesise teslim et. Tasarımda sökülebilir bağlantılar ve malzeme işaretleri kullanarak ayırmayı kolaylaştır.",
    source: ["EEA · Elektrikli araç ve döngüsel ekonomi", "https://www.eea.europa.eu/en/analysis/publications/electric-vehicles-from-life-cycle"],
    controls: [["processingKg", "Söküm ve işleme ayak izi", "kg CO₂e", 10, "Toplama, taşıma, söküm ve işleme yüküdür. Geri kazanılan malzemenin gelecekteki ikame kazancı ayrıca değerlendirilir."]],
  },
];
