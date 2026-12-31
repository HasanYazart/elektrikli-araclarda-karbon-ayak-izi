(() => {
  "use strict";

  const panel = document.getElementById("kaynaklar");
  if (!panel) return;
  panel.innerHTML = `<details id="sources-disclosure" class="sources-disclosure">
  <summary>Kaynaklar</summary>
  <div class="sources-body" id="kaynak-katalogu">
    <div class="sources-tools">
      <label>Kaynak ara <input id="source-search" type="search" placeholder="Örn. Türkiye veya geri dönüşüm"></label>
      <label>Konu <select id="source-filter"><option value="">Tüm konular</option></select></label>
    </div>
    <p id="source-count" aria-live="polite"></p>
    <p id="catalog-empty" role="status" hidden>Bu filtreyle eşleşen kaynak yok.</p>
    <div id="catalog" class="sources-catalog"></div>
    <button id="catalog-more" type="button" aria-controls="catalog" hidden>Daha fazla kaynak göster</button>
    <details class="sources-note">
      <summary>Yayımlanmış karşılaştırma örnekleri</summary>
      <div class="sources-note-content">
        <p>Değerler g CO₂e/araç-km cinsindedir. Her çifti kendi çalışmasının kapsamıyla yorumla.</p>
        <div id="benchmarks"></div>
      </div>
    </details>
    <details class="sources-note" id="kaynak-yontem"><summary>Karşılaştırmanın hesap yöntemi</summary><div class="sources-note-content">

      <h3>Amaç, karşılaştırma birimi ve sınır</h3>
      <p>Model, binek araçların iklim etkisini araç başına ton CO₂e, araç-km ve yolcu-km başına gram CO₂e olarak verir. Aynı ulaşım hizmeti için araç sınıfı, yük ve doluluk eşleştirilir. Enerji tedariki ve kullanım WTW sınırıdır. Yaşam döngüsü, buna araç üretimi, bakım ve ömür sonunu ekler.</p>
      <h3>Envanter denklemleri</h3>
      <ul>
        <li><strong>Üretim.</strong> Araç hammaddesi ve parçaları + montaj ve lojistik + batarya kapasitesi × batarya faktörü ÷ 1.000. Aşama envanterinde madencilik, rafinasyon ve aktif malzeme, hücre, paket ve lojistik faktörleri toplanır.</li>
        <li><strong>Şarj.</strong> Sayaç dışındaki tüketim şarj verimine bölünür. Soğuk dönem ağırlığı, soğukta gidilen mesafe payı × tüketim artışıdır. PHEV’de elektrikli kilometre payı şarj enerjisini, kalan mesafe yakıt tüketimini belirler.</li>
        <li><strong>Değişen şebeke.</strong> Başlangıç ve bitiş elektrik faktörü, ömür mesafesi boyunca doğrusal değişir. İki kilometre arasındaki enerji, o aralığın ortalama faktörüyle çarpılır. Bu geçiş bir araştırma varsayımıdır. Yıl etiketleri sabit yıllık kilometre kabulüyle hesaplanır.</li>
        <li><strong>Benzin.</strong> Litre bazında yakıt tedariki (WTT) ve egzoz (TTW) ayrı hesaplanır. Başlangıçtaki 2.350 g/L, ABD EPA benzin CO₂ faktörünün yaklaşık dönüşümüdür. 650 g/L tedarik girdisi ile birlikte 6 L/100 km için rapordaki 180 g/km örneğini kurar. İkili, Türkiye yakıt envanteri olarak kullanılmaz.</li>
        <li><strong>Bakım ve ömür sonu.</strong> Bakım kilometreye orantılı, batarya yenilemesi girilen kilometrede, nihai ömür sonu işlemleri son kilometrede yazılır. ICCT’nin ilk pakete ait ömür sonu etkisi başlangıç değerine gömülüdür. ICCT kullanırken ilk bataryanın ilgili işleme yükünü ayrıca eklemeyin.</li>
        <li><strong>Geri kazanım.</strong> Kesme yönteminde ikame kredisi verilmez. İkame seçilirse geri kazanılan kg × birincil ürünü ikame eden pay × kg başına ikame faktörü hesaplanıp brüt toplamdan düşülür. Aynı üretim avantajı, hem geri dönüştürülmüş girdi hem de ömür sonu kredisi olarak iki kez yazılmaz.</li>
        <li><strong>İkinci kullanım.</strong> Aynı sabit depolama hizmetini sağlayan yeni sistem karşı olgu olarak alınır. Yenileme ve taşıma emisyonları ile iki sistemin çevrim veriminden doğan elektrik farkı eklenir. İkame edilen yeni depolama kapasitesinin üretim yükü düşülür. Model bu farkların tümünü aracın ömür sonu noktasına yazar ve malzeme ikamesiyle aynı anda kullanmaz. Nihai işlem yükü varsa ömür sonu envanterine dahil edilir.</li>
      </ul>
      <h3>Başabaş, şarj planı ve belirsizlik</h3>
      <ul>
        <li>Başabaş, ortak mesafe boyunca birikimli eğrilerin eşitlendiği noktadır. Batarya yenilemesi veya ömür sonu adımı sıralamayı bir anda değiştirebilir. Grafik bu olayları ayrı gösterir.</li>
        <li>Saatlik şarj planı sabit enerjiyi, uygun saatlerde önce en düşük faktörlü saatlere yükler. Bir saatlik enerji sınırı kW × 1 saattir. Araç kapasitesi, tarife ve elektrik şebekesinin yük değişimine tepkisi ayrıca modellenmez.</li>
        <li>Monte Carlo simülasyonu, üç girdide alt ve üst sapma ile merkez değer çevresinde üçgen örnekleme yapar. Örnekleme tohumu aynı kaldıkça sonuç tekrar oluşur. P05, P50 ve P95 değerleri model varsayımlarına bağlıdır.</li>
      </ul>
      <h3>Doğrulama örnekleri</h3>
      <ul>
        <li>Türkiye 2023 dağıtım faktörüyle 18 kWh/100 km × 469 g CO₂e/kWh ÷ 100 = 84,42 g CO₂e/km. Yılda 15.000 km’de 1.266,3 kg CO₂e olur.</li>
        <li>Raporun eş kapsamlı örneğinde elektrikli araç, 9 t başlangıç üretimi ve 90 g/km enerjiyle 200.000 km’de 27 t CO₂e’ye ulaşır. Benzinli araç 6 t ve 180 g/km ile 42 t CO₂e’ye ulaşır. Başabaş yaklaşık 33.333 km’dir.</li>
        <li>18 kWh/100 km sayaç tüketiminde, 469’dan 250 g CO₂e/kWh’ye doğrusal düşüş elektrik kullanımına 12,942 t, 469’da sabit kalması 16,884 t CO₂e yazdırır (200.000 km). Fark 3,942 t CO₂e’dir.</li>
      </ul>
      <p class="small-note">Bu uygulama iklim etkisini senaryo düzeyinde inceler. Su kullanımı, toksisite, maden etkileri, lastik ve fren parçacıkları ve altyapı yatırımı için ayrıca envanter gerekir. İkinci kullanımda kapasite, teslim edilen enerji ve verim bilgileri aynı depolama hizmeti için girilmelidir.</p>
    </div></details>
    <details class="sources-note" id="saha-calismasi"><summary>Saha çalışması</summary><div class="sources-note-content">

      <ol>
        <li><strong>Araştırma sorusu.</strong> Benzer sınıftaki araçlarda Türkiye’deki şarj yoğunluğu ve batarya kapasitesi, kullanıma bağlı tasarrufu hangi koşullarda dengeler?</li>
        <li><strong>Örneklem.</strong> Eş görev, araç sınıfı ve güzergâha sahip araç çiftleri seçin. Aynı kayıt döneminde sayaç kWh’si, km, benzin litresi, dış sıcaklık ve doluluğu toplayın. Eksik kayıtları ve ölçüm kapsamını belgeleyin.</li>
        <li><strong>Karşılaştırma.</strong> Bir referans senaryosu, bir düşük karbonlu şarj seçeneği ve bir batarya yenileme senaryosu oluşturun. Yalnızca araştırılan girdiyi değiştirerek etkisini izole edin.</li>
        <li><strong>Yeniden üretim.</strong> CSV envanterini ve JSON girdilerini saklayın. Kullanılan kaynak sürümlerini ve veri aylığını rapora ekleyin. Örnek varsayımları kendi ölçümlerinizle açıkça ayırt edin.</li>
        <li><strong>Yorum.</strong> Sonuçları araç-km ve yolcu-km ile verin. Belirsizlik aralığı en yüksek girdiyi ve sebebini tartışın. Bulguları yalnızca aynı örneklem, coğrafya ve hesap sınırı için genelleyin.</li>
      </ol>
    </div></details>
  </div>
</details>`;

  const sources = [
    { id: "etkb", topic: "Şebeke ve yakıt", year: 2026, place: "Türkiye", type: "Resmî veri", title: "ETKB · Elektrik üretimi ve tüketim noktası faktörleri",
      finding: "2024 için üretim 427, iletim tüketim noktası 433, dağıtım tüketim noktası 462 g CO₂e/kWh. 2023 dağıtım faktörü 469, 2022 dağıtım faktörü 478 g CO₂e/kWh.",
      scope: "Faktörün kapsamı sayaç bağlantısına göre seçilir. Yıllık ortalamalar saatlik veri veya geleceğe ait tahmin değildir.",
      url: "https://duyuru.enerji.gov.tr/evced-cevre-ve-iklim-elektrik-uretim-tuketim-emisyon-faktorleri" },
    { id: "ozdemir", topic: "Türkiye araştırmaları", year: 2020, place: "İstanbul", type: "Hakemli makale", title: "Özdemir, Koç ve Sümer · İstanbul’da WTW karşılaştırması",
      finding: "Elektrikli araç 73,9, içten yanmalı araç 183,4 g CO₂e/km. Araçlar, İstanbul trafik verisinden geliştirilen bir çevrimle dinamometrede karşılaştırıldı.",
      scope: "Enerji tedariki ve sürüş. Sonuç test edilen araç ve çevrime aittir.", url: "https://research.hacettepe.edu.tr/en/publications/comparative-study-on-well-to-wheels-emissions-between-fully-elect-3/",
      benchmark: { label: "İstanbul · 2020 WTW", electric: 73.9, petrol: 183.4, refLabel: "Özdemir ve ark." } },
    { id: "sahin", topic: "Türkiye araştırmaları", year: 2024, place: "Türkiye", type: "Hakemli makale · özet", title: "Şahin ve Esen · Türkiye’de WTW ve yenilenebilir elektrik",
      finding: "Yayımlanan özette elektrikli araç için 89,1 ve geleneksel araç için 172,2 g CO₂e/km bildirildi.",
      scope: "Kullanım ve enerji zinciri. Araç üretimine ilişkin Türkiye ortalaması çıkarılmaz.", url: "https://doi.org/10.1016/j.renene.2024.121344",
      benchmark: { label: "Türkiye · 2024 WTW", electric: 89.1, petrol: 172.2, refLabel: "Şahin ve Esen" } },
    { id: "uctug", topic: "Türkiye araştırmaları", year: 2022, place: "Türkiye", type: "Hakemli makale", title: "Üçtuğ · Türkiye’de üretilen araçların yaşam döngüsü",
      finding: "Elektrikli araç ve benzinli araç farklı çevresel göstergelerde karşılaştırıldı. İklim etkisi ile diğer göstergeleri eşit ağırlıklı birleştiren sonuç aynı anlamı taşımaz.",
      scope: "Birden fazla çevresel gösterge ve belirli üretim envanterleri. Karbon sonucu toplam çevresel performansla karıştırılmamalı.",
      url: "https://dergipark.org.tr/en/pub/dubited/article/1001818" },
    { id: "alkan", topic: "Türkiye araştırmaları", year: 2025, place: "Türkiye", type: "Hakemli makale", title: "Alkan ve Pauliuk · Araç stoku, malzeme verimliliği ve talep",
      finding: "Düşük enerji talebi senaryosunda 2020–2053 dönemi için kümülatif emisyon azaltımı %42’ye kadar çıkıyor.",
      scope: "Ulusal araç stoku modeli. Sonuç tek bir otomobilin yeni elektrikli araçla değiştirilmesine uygulanmaz.",
      url: "https://www.sciencedirect.com/science/article/pii/S0921344925002630" },
    { id: "icct", topic: "Araç yaşam döngüsü", year: 2025, place: "Avrupa Birliği", type: "Araştırma raporu", title: "Negri ve Bieker · AB’de binek araçların yaşam döngüsü",
      finding: "2025 satışları ve 2025–2044 AB elektrik karışımı varsayımıyla elektrikli araç 63, benzinli araç 235 g CO₂e/km. Üretim farkı yaklaşık 17.000 km sonra dengeleniyor.",
      scope: "Orta sınıf araçlar ve AB senaryosu. Tablo 2’deki bölgesel batarya faktörleri GREET modeline dayanır.",
      url: "https://theicct.org/publication/electric-cars-life-cycle-analysis-emissions-europe-jul25/",
      benchmark: { label: "AB · 2025 LCA", electric: 63, petrol: 235, refLabel: "ICCT 2025" } },
    { id: "iea2026", topic: "Araç yaşam döngüsü", year: 2026, place: "Küresel ve bölgeler", type: "Araştırma raporu", title: "IEA · Global EV Outlook 2026 yaşam döngüsü karşılaştırması",
      finding: "2025 araç kohortunda orta sınıf ve SUV araçlar, benzinli, şarj edilebilir hibrit ve tam elektrikli seçeneklerle inceleniyor. Yüksek kilometre ve daha düşük şebeke yoğunluğu elektrikliye geçişin etkisini büyütüyor.",
      scope: "STEPS politika senaryosu. Sonuçlar araç boyutu, ülke ve yıllık sürüş varsayımlarına bağlı.",
      url: "https://www.iea.org/files/26adc87c-daee-4de2-954e-f3f0fa9adfee/Doelectriccarsreduceemissionsoverall.pdf" },
    { id: "ieamodel", topic: "Yöntem", year: 2024, place: "Küresel", type: "Model yöntem belgesi", title: "IEA · Araç yaşam döngüsü hesaplayıcısı",
      finding: "Araç ve batarya üretimini, yakıt üretimini ve araç kullanımını farklı kalemlerde ele alır. Araç sınıfı, sürüş mesafesi, şebeke ve batarya senaryoları değiştirilebilir.",
      scope: "Başka bir modelden veri aktarılırken bakım, batarya bertarafı ve geri dönüşüm tahsisinin kapsamı kontrol edilmeli.",
      url: "https://www.iea.org/data-and-statistics/data-tools/ev-life-cycle-assessment-calculator" },
    { id: "knobloch", topic: "Araç yaşam döngüsü", year: 2020, place: "59 dünya bölgesi", type: "Hakemli makale", title: "Knobloch ve ark. · Bölgelere göre elektrifikasyon",
      finding: "Çalışmanın tarihsel elektrik koşullarında, 59 bölgenin 53’ünde elektrikli seçeneklerin emisyon yoğunluğu fosil yakıtlı seçeneklerden daha düşük modelledi.",
      scope: "Araçlar ve ısı pompalarını ayrı kullanım alanları olarak inceleyen bölgesel çalışma. Başlangıç yılı ve bölgesel elektrik varsayımları önem taşır.",
      url: "https://www.nature.com/articles/s41893-020-0488-7" },
    { id: "plos", topic: "Araç yaşam döngüsü", year: 2025, place: "ABD", type: "Hakemli makale", title: "Sadavarte, Shindell ve Loughlin · ABD’de sistem tepkileri",
      finding: "ABD senaryolarında elektrikli araçların ilk iki yıllık birikimli CO₂ yükü daha yüksek, ikinci yıldan sonraki birikimli sonuç ise daha düşük modellendi.",
      scope: "Enerji sistemi tepkilerini içeren CO₂ araştırması. Batarya ömür sonu işlemlerinin sonuçları için ayrı envanter gerekir.",
      url: "https://journals.plos.org/climate/article?id=10.1371%2Fjournal.pclm.0000714" },
    { id: "temporal", topic: "Şebeke ve yakıt", year: 2026, place: "Beş şebeke bölgesi", type: "Hakemli makale", title: "Koroma ve ark. · Zamanla değişen şebekeler",
      finding: "2022–2035 elektrik geçişleriyle BEV, hibrit ve içten yanmalı araçların yaşam döngüsü modellendi. Şarj elektriğinin izlediği yol, sonuçları bölgeler arasında değiştiriyor.",
      scope: "Bölgesel LCA ve model projeksiyonu. Uygulamanın doğrusal yolu kendi kontrollü senaryo varsayımıdır.",
      url: "https://www.nature.com/articles/s44333-025-00076-y.pdf" },
    { id: "china", topic: "Şarj ve kullanım", year: 2026, place: "Çin", type: "Hakemli makale", title: "Ma ve ark. · Bölgesel şebekeler ve soğuk iklim",
      finding: "Altı şebeke bölgesi için mevsimsel tüketim ve elektrik karışımı farklılıklarını kullanarak elektrikli ve benzinli otomobilleri modelledi.",
      scope: "Soğuk koşulların etkisi yerel elektrik ve sürüş verisi gerektirir. Çin katsayıları Türkiye varsayılanı yapılmadı.",
      url: "https://www.nature.com/articles/s41598-026-38471-1" },
    { id: "argonne", topic: "Şarj ve kullanım", year: 2025, place: "ABD", type: "Laboratuvar ölçümü", title: "Argonne · Aşırı sıcak ve soğuk koşullarda menzil",
      finding: "Yaklaşık 22 °C referansına göre ortalama menzil, 35 °C’de %14, −7 °C’de %41 ve −18 °C’de %54 daha düşüktü.",
      scope: "Menzil değişimi doğrudan tüketim veya emisyon artışı olarak kullanılamaz. Yıllık analiz için hava koşuluna göre kWh ve km ölçümü gerekir.",
      url: "https://vms.taps.anl.gov/research-highlights/vehicle-technologies/bev-xtreme-weather/" },
    { id: "commission", topic: "Şarj ve kullanım", year: 2024, place: "Avrupa Birliği", type: "Resmî saha verisi", title: "Avrupa Komisyonu · PHEV gerçek kullanım emisyonları",
      finding: "2021’de ilk tescil edilen şarj edilebilir hibritlerin izlenen örnekleminde gerçek egzoz CO₂ ortalaması WLTP tip onayı değerinin yaklaşık 3,5 katıydı.",
      scope: "Yerleşik yakıt izleme verisi. Yaşam döngüsü değildir. Uygulamada PHEV şarj payı kişisel kullanım verisinden girilir.",
      url: "https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A52024DC0122" },
    { id: "adac", topic: "Şarj ve kullanım", year: 2026, place: "Almanya", type: "Ölçüm çalışması", title: "ADAC · Şarj kayıp ölçümleri",
      finding: "VW ID.7’de prizde %15,3 ve 11 kW duvar tipi ünitede %6,9 kayıp ölçüldü.",
      scope: "Araca ve şarj donanımına ait ölçüm. Sayaçtan alınan kWh verisine aynı kayıp tekrar eklenmez.",
      url: "https://www.adac.de/rund-ums-fahrzeug/elektromobilitaet/laden/ladeverluste-elektroauto-studie/" },
    { id: "miller", topic: "Şarj ve kullanım", year: 2020, place: "ABD", type: "Hakemli makale", title: "Miller, Arbabzadeh ve Gençer · Saatlik şebeke ve şarj",
      finding: "Elektrik bileşimi ve şarj saati birlikte modellendi. Aynı saat seçiminin emisyona etkisi şebekeye göre farklılık gösterdi.",
      scope: "Saatlik bölgesel hesap. Türkiye için gerçek şarj veya şebeke serisi yerine kullanılamaz.",
      url: "https://doi.org/10.1021/acs.est.0c02312" },
    { id: "maarouf", topic: "Şarj ve kullanım", year: 2020, place: "Türkiye", type: "Yüksek lisans tezi", title: "Maarouf · Türkiye’de marjinal şebeke faktörleri",
      finding: "2019 için mevsim ve gün dilimine göre 100–332 kg CO₂/MWh arasında marjinal faktör tahmin edildi.",
      scope: "Marjinal CO₂, geçmiş veri ve model tahmini. ETKB yıllık tüketim noktası CO₂e ortalamasıyla aynı ölçü değil.",
      url: "https://research.sabanciuniv.edu/id/eprint/41206/" },
    { id: "epias", topic: "Şebeke ve yakıt", year: 2022, place: "Türkiye", type: "Resmî veri tanımı", title: "EPİAŞ · Saatlik gerçekleşen elektrik üretimi",
      finding: "Şeffaflık Platformu veri listesi kaynak ve santral bazında saatlik gerçekleşen üretimi tanımlar.",
      scope: "Üretim verisinden emisyon faktörü türetmek için teknoloji faktörleri ve sistem kapsamı ayrıca gerekir. Uygulama canlı EPİAŞ verisi çekmez.",
      url: "https://www.epias.com.tr/wp-content/uploads/2023/05/seffaflik-platformunda-yayimlanacak-veri-listesi.pdf#page=3" },
    { id: "epa", topic: "Şebeke ve yakıt", year: 2014, place: "ABD", type: "Resmî faktör", title: "EPA · Tipik binek aracın egzoz CO₂ faktörü",
      finding: "ABD galonu başına 8.887 g CO₂, litre başına yaklaşık 2.348 g CO₂ eder.",
      scope: "Yakıt yanması; çıkarım, rafinasyon, dağıtım ve Türkiye yakıt bileşimi ayrı girdilerdir.",
      url: "https://www.epa.gov/greenvehicles/greenhouse-gas-emissions-typical-passenger-vehicle" },
    { id: "batteryiea", topic: "Batarya üretimi", year: 2024, place: "Küresel", type: "Araştırma raporu", title: "IEA · Batarya tedarik zincirinin sürdürülebilirliği",
      finding: "Batarya emisyonlarının mineral işleme, aktif malzeme ve hücre üretimi aşamaları arasında değiştiğini gösterir. Kimya ve üretim elektriği sonucu etkiler.",
      scope: "Sektör ve tedarik zinciri düzeyinde. Marka veya tesise özgü bir ürün beyanı değildir.",
      url: "https://www.iea.org/reports/ev-battery-supply-chain-sustainability" },
    { id: "rsc", topic: "Batarya üretimi", year: 2026, place: "Küresel literatür", type: "Hakemli makale", title: "Shukla ve ark. · Batarya LCA envanterleri ve GREET karşılaştırması",
      finding: "Literatürdeki batarya envanterlerini GREET 2024 ile karşılaştırarak adlandırma ve envanter kapsamındaki değişkenliğe dikkat çekiyor.",
      scope: "Farklı batarya çalışmalarından anlamlı bir ortak değer türetmek için veri ve sınırların uyumlu olması gerekir.",
      url: "https://pubs.rsc.org/en/content/articlepdf/2026/va/d5va00190k" },
    { id: "togg", topic: "Üretici envanterleri", year: 2026, place: "Avrupa etiketleri", type: "Üretici beyanı · erişim yılı", title: "Togg · T10F ve T10X WLTP elektrik tüketimi",
      finding: "V2 RWD için yayımlanan birleşik değerler T10F’te 17,4, T10X’te 19,1 kWh/100 km.",
      scope: "Test çevrimi verisi. Şarj bileşeni için senaryo girdisi olarak kullanılabilir. Gerçek sürüş ve üretim için ayrı veri gerekir.",
      url: "https://togg.eu/co2-energy-label" },
    { id: "volvo", topic: "Üretici envanterleri", year: 2024, place: "Avrupa elektrik senaryosu", type: "Üretici LCA", title: "Volvo Cars · EX30 karbon ayak izi",
      finding: "200.000 km Avrupa elektriği varsayımında 51 kWh LFP versiyonu 23 t, 69 kWh NMC versiyonu 28 t CO₂e.",
      scope: "Üreticinin iki araç versiyonuna ait envanteri. Kapasite, kimya ve tüketim birlikte değiştiğinden 5 tonluk fark yalnızca kimyaya yüklenmez.",
      url: "https://www.volvocars.com/files/cs/v3/assets/blt066aeed1a18c768c/blt9ada77d5d48e5607/66ea7f0a44ba33333f7f5992/volvo_ex30_carbonfootprintreport1.pdf#page=30" },
    { id: "polestar", topic: "Üretici envanterleri", year: 2024, place: "Küresel / Avrupa / rüzgâr", type: "Üretici LCA", title: "Polestar · Polestar 2 model yılı ve şarj kaynağı",
      finding: "MY24 Long range Dual motor için fabrika kapısına kadar 23,1 t CO₂e. Aynı rapor, kullanım elektriğine göre yaşam döngüsü sonuçlarını ayrı veriyor.",
      scope: "Fabrika kapısına kadarki 23,1 t; şarjı ve ömür sonunu içeren toplamla doğrudan kıyaslanmamalı.",
      url: "https://www.polestar.com/dato-assets/11286/1732276748-polestar-2_lca_report_my23-my25_final_2024-11-19.pdf#page=12" },
    { id: "longevity", topic: "Şarj ve kullanım", year: 2025, place: "Büyük Britanya", type: "Hakemli makale", title: "Nguyen-Tien ve ark. · Elektrikli ve içten yanmalı araç ömrü",
      finding: "Muayene kayıtlarından sağkalım analizi yapılarak elektrikli otomobillerin tahmini ömrü yaklaşık 18,4 yıl olarak hesaplandı.",
      scope: "Gözlem birimi araçtır. Bir batarya paketinin yenilemesiz ömrü ya da Türkiye araç filosunun ortalaması çıkarılamaz.",
      url: "https://www.nature.com/articles/s41560-024-01698-1" },
    { id: "durability", topic: "Batarya üretimi", year: 2026, place: "İklim senaryoları", type: "Hakemli makale", title: "Nature Climate Change · İklim ve batarya dayanıklılığı",
      finding: "Sıcaklığın araç tüketimini ve batarya yaşlanmasını etkilediğini, gelecekteki batarya teknolojilerinin bu etkinin bir bölümünü dengeleyebileceğini modelledi.",
      scope: "Geleceğe dönük batarya ömrü modelidir. Uygulamada yenileme zamanı doğrudan senaryo girdisi olarak seçilir.",
      url: "https://www.nature.com/articles/s41558-026-02579-z" },
    { id: "machala", topic: "Geri dönüşüm ve ikinci kullanım", year: 2025, place: "Endüstriyel tesis verisi", type: "Hakemli makale", title: "Machala ve ark. · Batarya geri dönüşümü ve madencilik zinciri",
      finding: "Karışık lityum iyon atıktan batarya sınıfı malzeme üretiminde incelenen çevresel etkilerde en az %58 azalma bulundu.",
      scope: "İşlevsel birim batarya sınıfı malzemedir. Yüzde, otomobil yaşam döngüsünün tamamına uygulanmaz.",
      url: "https://www.nature.com/articles/s41467-025-56063-x" },
    { id: "wess", topic: "Geri dönüşüm ve ikinci kullanım", year: 2025, place: "Kaliforniya", type: "Hakemli makale", title: "Wesselkämper ve ark. · Geri dönüşüm veya ikinci kullanım",
      finding: "İkinci kullanımın yeni sabit depolamayı ikame etmesi ile geri dönüşüm hammaddesini geciktirmesi aynı modelde incelendi.",
      scope: "Sonuç, kalan kapasite, kullanılabilir batarya miktarı ve ikame edilen depolama hizmetine bağlı.",
      url: "https://doi.org/10.1021/acs.est.5c01823" },
    { id: "circular", topic: "Geri dönüşüm ve ikinci kullanım", year: 2026, place: "Küresel", type: "Araştırma raporu", title: "IEA · Batarya döngüselliği",
      finding: "Batarya toplama, ayırma ve kritik metal geri kazanma teknolojilerinin gelişimini ve bunların ikincil hammadde arzıyla ilişkisini inceliyor.",
      scope: "Sektör düzeyinde teknoloji ve politika analizi. Tek bir aracın geri dönüşüm kredisi sahadan ölçülmelidir.",
      url: "https://www.iea.org/reports/battery-circularity" },
    { id: "iso40", topic: "Yöntem", year: 2006, place: "Uluslararası", type: "Standart", title: "ISO 14040 · Yaşam döngüsü ilkeleri ve çerçevesi",
      finding: "Amaç ve kapsam, envanter, etki değerlendirmesi, yorum ve raporlama arasındaki bağları tanımlar.",
      scope: "Proje metodolojisinin çerçevesi. Uygulama çıktısı tek başına bağımsız doğrulamadan geçmiş bir LCA belgesi değildir.",
      url: "https://www.iso.org/standard/37456.html" },
    { id: "iso44", topic: "Yöntem", year: 2006, place: "Uluslararası", type: "Standart", title: "ISO 14044 · LCA gereklilikleri ve rehberlik",
      finding: "Yaşam döngüsü değerlendirmesinin envanter, yorumlama, raporlama ve kritik gözden geçirme gerekliliklerini açıklar.",
      scope: "İşlevsel birim, veri kalitesi ve kullanılacak tahsis yöntemini çalışmanın amacıyla uyumlu tanımlayın.",
      url: "https://www.iso.org/standard/38498.html" },
  ];

  const by = (id) => document.getElementById(id);
  function make(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function link(source, text) {
    const node = make("a", text, "source-link");
    node.href = source.url;
    node.target = "_blank";
    node.rel = "noopener";
    return node;
  }
  const number = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 });
  const lowercase = (value) => value.toLocaleLowerCase("tr");
  const pageSize = 8;
  const more = by("catalog-more");
  let matched = [];
  let visibleCount = pageSize;

  function card(source) {
    const article = make("article", undefined, "source-item");
    article.id = "kaynak-" + source.id;
    const metadata = make("div", undefined, "source-meta");
    for (const item of [source.year, source.place, source.type, source.topic]) metadata.append(make("span", item));
    const detail = make("p", undefined, "scope-inline");
    detail.append(make("strong", "Kapsam. "), source.scope);
    article.append(metadata, make("h3", source.title), make("p", source.finding), detail, link(source, "Kaynağı aç"));
    return article;
  }

  function syncCatalog() {
    const shown = Math.min(visibleCount, matched.length);
    matched.forEach((node, index) => { node.hidden = index >= shown; });
    by("source-count").textContent = shown < matched.length
      ? `${shown} / ${matched.length} gösteriliyor`
      : `${matched.length} / ${sources.length} kaynak`;
    more.hidden = shown === matched.length;
  }

  function drawCatalog() {
    const query = lowercase(by("source-search").value).trim().split(/\s+/).filter(Boolean);
    const topic = by("source-filter").value;
    const visible = sources.filter((source) => {
      const record = lowercase([source.title, source.year, source.type, source.place, source.topic, source.finding, source.scope].join(" "));
      return (!topic || source.topic === topic) && query.every((word) => record.includes(word));
    });
    visibleCount = pageSize;
    matched = visible.map(card);
    by("catalog-empty").hidden = visible.length > 0;
    by("catalog").replaceChildren(...matched);
    syncCatalog();
  }

  for (const topic of [...new Set(sources.map((source) => source.topic))].sort((a, b) => a.localeCompare(b, "tr"))) {
    const option = make("option", topic);
    option.value = topic;
    by("source-filter").append(option);
  }

  function drawBenchmarks() {
    const fixtures = sources.filter((source) => source.benchmark);
    for (const source of fixtures) {
      const { label, electric, petrol, refLabel } = source.benchmark;
      const fig = make("figure", undefined, "benchmark");
      fig.append(make("figcaption", label));
      for (const [kind, amount, css] of [["Elektrikli", electric, ""], ["Benzinli*", petrol, " petrol"]]) {
        const row = make("div", undefined, "meter-bar" + css);
        const track = make("i");
        const fill = make("b");
        fill.style.width = (amount / 250 * 100) + "%";
        track.append(fill);
        track.setAttribute("aria-hidden", "true");
        row.append(make("span", kind), track, make("strong", number.format(amount)));
        fig.append(row);
      }
      fig.append(make("p", "Çalışma içinde %" + number.format(100 * (petrol - electric) / petrol) + " daha düşük. "), link(source, refLabel));
      by("benchmarks").append(fig);
    }
    by("benchmarks").append(make("p", "* Türkiye örneklerinde çalışmanın konvansiyonel aracı.", "small-note"));
  }

  by("source-search").addEventListener("input", drawCatalog);
  by("source-filter").addEventListener("change", drawCatalog);
  more.addEventListener("click", () => {
    const next = matched[visibleCount];
    visibleCount += pageSize;
    syncCatalog();
    if (next) {
      next.tabIndex = -1;
      next.focus();
    }
  });
  drawCatalog();
  drawBenchmarks();

  function revealSources(hash) {
    const id = hash.slice(1);
    const target = by(id);
    if (!target || !panel.contains(target)) return;
    by("sources-disclosure").open = true;
    if (target.matches(".sources-note")) target.open = true;
    if (target.hidden) {
      const index = matched.indexOf(target);
      if (index !== -1) {
        visibleCount = Math.max(visibleCount, index + 1);
        syncCatalog();
      }
    }
    requestAnimationFrame(() => target.scrollIntoView({ block: "start" }));
  }

  document.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#kaynak"], a[href="#saha-calismasi"]');
    if (link) revealSources(link.hash);
  });
  window.addEventListener("hashchange", () => revealSources(location.hash));
  revealSources(location.hash);
})();
