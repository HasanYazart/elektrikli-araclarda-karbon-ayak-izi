(function (root) {
  "use strict";

  const sources = {
    volvoSpec: ["Volvo EX30 MY25.5 teknik verileri", "https://www.volvocars.com/images/cs/v3/assets/blt84e01a6904dbd2e8/bltdc4437137eec679e/681332dd924f57737f7a3d4b/EX30_Model_Year_25.5.pdf#page=9"],
    volvoLca: ["Volvo EX30 karbon ayak izi raporu, Tablo 9", "https://www.volvocars.com/images/v/-/media/Project/ContentPlatform/data/media/sustainability/volvo_ex30_carbonfootprintreport_A4.pdf"],
    toggSpec: ["Togg T10X RWD teknik bilgileri ve WLTP", "https://togg.eu/tr/t10x"],
    toggBattery: ["Togg kapasite bilgileri", "https://togg.eu/tr/faq"],
    polestar: ["Polestar 2 teknik özellikleri", "https://www.polestar.com/global/polestar-2/specifications"],
    polestarLca: ["Polestar 2 yaşam döngüsü raporu", "https://www.polestar.com/dato-assets/11286/1775745363-polestar-2_lca_report_my23-my27.pdf"],
    grid: ["ETKB Türkiye elektrik üretimi ve tüketim noktası faktörleri", "https://duyuru.enerji.gov.tr/evced-cevre-ve-iklim-elektrik-uretim-tuketim-emisyon-faktorleri"],
    germanGrid: ["UBA Almanya elektrik karışımı 1990–2025, Tablo 1", "https://www.umweltbundesamt.de/system/files/medien/11850/publikationen/2026-03/16_2026_CC.pdf#page=11"],
    ukGrid: ["DESNZ 2026 elektrik tüketimi faktörleri, Tablo 9", "https://assets.publishing.service.gov.uk/media/6a2940543b15d05a7ce3202e/2026-GHG-conversion-factors-methodology-report.pdf#page=35"],
    steel: ["worldsteel 2026, üretim rotalarına göre sera gazı yoğunluğu", "https://worldsteel.org/sustainable-steel/sustainability-indicators/"],
    aluminium: ["IAI 2023 birincil alüminyum, hammaddeden fabrika kapısına", "https://international-aluminium.org/landing/aluminium-carbon-footprint-faqs/"],
    materials: ["DESNZ malzeme kullanımı ve sera gazı faktörleri yöntemi", "https://www.gov.uk/government/publications/greenhouse-gas-reporting-conversion-factors-2025"],
    battery: ["IEA batarya tedarik zinciri", "https://www.iea.org/reports/ev-battery-supply-chain-sustainability"],
    lca: ["IEA araç yaşam döngüsü hesaplayıcısı", "https://www.iea.org/data-and-statistics/data-tools/ev-life-cycle-assessment-calculator"],
    charge: ["ADAC şarj kayıpları ölçüm çalışması", "https://www.adac.de/rund-ums-fahrzeug/elektromobilitaet/laden/ladeverluste-elektroauto-studie/"],
    transport: ["DESNZ taşımacılık faktörleri yöntemi", "https://www.gov.uk/government/publications/greenhouse-gas-reporting-conversion-factors-2025"],
  };

  // Teknik özellikler üretici beyanıdır. Eksik fabrika ve parça verileri aşağıdaki
  // düzenlenebilir eğitim envanterinden gelir; gerçek üretici reçetesi değildir.
  const vehicles = {
    example: { name: "Referans elektrikli araç", nominal: 60, usable: 60, weight: 1800, consumption: 18, measurement: "battery", packMass: 330, chemistry: "Örnek", range: null, sources: ["lca"], note: "Tamamen düzenlenebilir eğitim aracı." },
    ex30Lfp: { name: "Volvo EX30 Single Motor · LFP", nominal: 51, usable: 49, weight: 1765, consumption: 17.1, measurement: "meter", packMass: 330, chemistry: "LFP", range: 337, batteryKg: 3500, report: { materials: 10000, battery: 3500, assembly: 290, logistics: 860, europe: 23000 }, sources: ["volvoSpec", "volvoLca"], note: "MY25.5 teknik veri ve 2024 LCA raporu; batarya kütlesi varsayımdır." },
    ex30Nmc: { name: "Volvo EX30 Extended Range · NMC", nominal: 69, usable: 65, weight: 1775, consumption: 17, measurement: "meter", packMass: 380, chemistry: "NMC", range: 476, batteryKg: 7800, report: { materials: 10000, battery: 7800, assembly: 290, logistics: 860, europe: 28000 }, sources: ["volvoSpec", "volvoLca"], note: "MY25.5 teknik veri ve 2024 LCA raporu; batarya kütlesi varsayımdır." },
    togg: { name: "Togg T10X RWD Uzun Menzil", nominal: 88.5, usable: 84, weight: 2100, consumption: 19.1, measurement: "meter", packMass: 500, chemistry: "Li-ion", range: 523, sources: ["toggSpec", "toggBattery"], note: "Üretici kapasite, menzil ve WLTP tüketimi; kullanılabilir kapasite, kütle ve batarya envanteri varsayımdır." },
    polestar: { name: "Polestar 2 Standard Range Single Motor · MY25", nominal: 70, usable: 67, weight: 1949, consumption: 15.35, measurement: "meter", packMass: 410, chemistry: "Li-ion", range: 554, report: { materials: 15400, modules: 5000, moduleMass: 322, manufacturingLogistics: 1600, europe: 27900 }, sources: ["polestar", "polestarLca"], note: "70 kWh ve asgari boş kütle üretici verisi; 14,9–15,8 WLTP aralığının ortası kullanılır. Kullanılabilir kapasite ve komple paket kütlesi varsayımdır." },
  };

  // Düzenlenebilir kg CO2e/kg faktörleri. Kaynaklı endüstri örnekleri ve
  // varsayımsal tedarikçi faktörleri ayrı veri notlarıyla gösterilir.
  const materials = {
    steel: { label: "Çelik", virgin: 2.65, recycled: 0.76, source: "steel", note: "2025 BF-BOF ve hurda-EAF rota yoğunlukları; birincil/ikincil tedarik için yaklaşık vekil değerler." },
    electricalSteel: { label: "Elektrik çeliği", virgin: 2, recycled: 0.9 },
    aluminium: { label: "Alüminyum", virgin: 14.8, recycled: 1.2, source: "aluminium", note: "Birincil değer IAI 2023 küresel ortalaması; ikincil 1,2 örnek varsayım." },
    copper: { label: "Bakır", virgin: 4, recycled: 1.5 },
    plastic: { label: "Plastik / polimer", virgin: 2.5, recycled: 0.8 },
    rubber: { label: "Kauçuk ve takviye", virgin: 3, recycled: 1.5 },
    glass: { label: "Otomotiv camı", virgin: 1.4, recycled: 0.9 },
    textile: { label: "Tekstil ve döşeme", virgin: 4, recycled: 2 },
    electronics: { label: "Elektronik bileşenler", virgin: 24, recycled: 24 },
  };

  // Parça kütleleri referans gövde envanteri içindeki ağırlıklardır. Araç
  // seçildiğinde paket dışındaki bütün kütleye orantılı olarak ölçeklenir.
  const components = [
    { id: "body", label: "Gövde ve şasi", view: "body", process: "Presleme, kesme ve parça şekillendirme", electricity: 180, rows: [["steel", 590, 25], ["aluminium", 135, 25], ["plastic", 48, 10]] },
    { id: "motor", label: "Elektrik motoru", view: "motor", process: "Çekirdek, sargı ve gövde işleme", electricity: 40, rows: [["electricalSteel", 35, 10], ["copper", 8, 10], ["aluminium", 10, 15]] },
    { id: "electronics", label: "Güç elektroniği ve kontrol", view: "motor", process: "Devre kartı ve güç modülü montajı", electricity: 95, rows: [["electronics", 22, 0], ["aluminium", 12, 15], ["copper", 12, 10], ["plastic", 9, 10]] },
    { id: "interior", label: "Koltuklar ve iç trim", view: "cabin", process: "Kesim, kalıplama ve döşeme", electricity: 78, rows: [["steel", 45, 25], ["plastic", 85, 10], ["textile", 28, 10]] },
    { id: "glass", label: "Camlar", view: "cabin", process: "Şekillendirme ve laminasyon", electricity: 38, rows: [["glass", 42, 10]] },
    { id: "wheels", label: "Lastikler ve jantlar", view: "wheels", process: "Lastik vulkanizasyonu ve jant işleme", electricity: 88, rows: [["rubber", 44, 0], ["aluminium", 48, 25], ["steel", 12, 25]] },
    { id: "brakes", label: "Fren ve süspansiyon", view: "wheels", process: "Döküm, işleme ve montaj", electricity: 60, rows: [["steel", 98, 25], ["aluminium", 16, 25], ["rubber", 10, 0]] },
    { id: "charge", label: "Şarj girişi ve kablolar", view: "charge", process: "Kablo, konektör ve kontrol montajı", electricity: 30, rows: [["copper", 15, 10], ["plastic", 18, 10], ["electronics", 4, 0]] },
    { id: "other", label: "Diğer mekanik ve yardımcı parçalar", view: "body", process: "Soğutma, HVAC ve bağlantı parçaları", electricity: 60, rows: [["steel", 74, 25], ["aluminium", 23, 25], ["plastic", 24, 10], ["rubber", 8, 0]] },
  ];

  const factory = [
    { id: "press", label: "Presleme ve gövde birleştirme", electricity: 170, heat: 30, direct: 0 },
    { id: "weld", label: "Kaynak ve robotik hat", electricity: 220, heat: 20, direct: 0 },
    { id: "paint", label: "Yüzey hazırlama ve boyama", electricity: 320, heat: 450, direct: 15 },
    { id: "assembly", label: "Son montaj ve test", electricity: 180, heat: 50, direct: 0 },
  ];

  const grids = {
    tr2024: { label: "Türkiye dağıtım · 2024 (ETKB)", factor: 462, source: "grid", note: "Dağıtım tüketim noktası, yıllık ortalama." },
    tr2023: { label: "Türkiye dağıtım · 2023 (ETKB)", factor: 469, source: "grid", note: "Dağıtım tüketim noktası, yıllık ortalama." },
    germany: { label: "Almanya · 2024 (UBA)", factor: 361, source: "germanGrid", note: "Tüketim için üretim GHG faktörü, yakıt ön zinciri hariç; geçici veri." },
    uk: { label: "Birleşik Krallık · 2025 (DESNZ)", factor: 143.96, source: "ukGrid", note: "İthal elektrik ve şebeke kayıpları dahil tüketim, yakıt ön zinciri hariç." },
    solar: { label: "Güneş elektriği · örnek yaşam döngüsü", factor: 50, note: "Güneş yaşam döngüsü için öğretici varsayım." },
    low: { label: "Düşük karbonlu karışım · örnek", factor: 250, note: "Varsayımsal düşük karbonlu enerji karışımı." },
    high: { label: "Karbon yoğun karışım · örnek", factor: 750, note: "Varsayımsal karbon yoğun enerji karışımı." },
  };

  const chargeModes = {
    home: { label: "Evde AC", power: 7.4, efficiency: 90, grid: "tr2024" },
    public: { label: "İstasyonda DC", power: 50, efficiency: 92, grid: "tr2024" },
    solar: { label: "Güneş destekli AC", power: 7.4, efficiency: 90, grid: "solar" },
  };

  const transportModes = { road: { label: "Karayolu · örnek", factor: 90 }, rail: { label: "Demir yolu · örnek", factor: 25 }, ship: { label: "Deniz yolu · örnek", factor: 15 } };
  const api = { sources, vehicles, materials, components, factory, grids, chargeModes, transportModes };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ProductionData = api;
})(globalThis);
