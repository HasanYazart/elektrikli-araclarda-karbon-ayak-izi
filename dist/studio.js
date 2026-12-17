(() => {
  "use strict";

  const model = window.VehicleModel;
  const settings = { ...model.defaults };
  const initial = model.calculate(settings);
  let selected = "all";
  let result = initial;
  let viewer = null;
  const guide = window.ImpactGuide;
  let activeStage = guide[0];
  const activeControls = new Map();
  const get = (id) => document.getElementById(id);
  const number = (value, digits = 0) => value.toLocaleString("tr-TR", {
    minimumFractionDigits: digits, maximumFractionDigits: digits,
  });
  const kg = (value) => number(value, value < 100 ? 2 : 1) + " kg CO₂e";
  const amount = (value) => value >= 1000 ? number(value / 1000, 2) + " t CO₂e" : kg(value);
  const percent = (value) => "%" + number(value, 1);
  const partInfo = {
    all: { name: "Tüm araç", heading: "Hammaddeden geri kazanıma" },
    body: { name: "Gövde ve şasi", heading: "Gövdenin yaşam döngüsü", field: "materialsSaving", label: "Gövde ve diğer parça izinde azalma", unit: "%" },
    motor: { name: "Motor ve güç elektroniği", heading: "Motorun yaşam döngüsü", field: "motor", label: "Motor verimi", unit: "%" },
    battery: { name: "Çekiş bataryası", heading: "Bataryanın yaşam döngüsü", field: "battery", label: "Batarya kapasitesi", unit: "kWh" },
    cabin: { name: "Kabin", heading: "Kabinin yaşam döngüsü" },
    wheels: { name: "Tekerlekler ve frenler", heading: "Tekerleklerin yaşam döngüsü", field: "maintenanceKg", label: "Araç genelinde bakım izi", unit: "kg CO₂e" },
    charge: { name: "Şarj girişi ve bağlantılar", heading: "Şarj sisteminin yaşam döngüsü", field: "grid", label: "Şarj elektriğinin karbon yoğunluğu", unit: "g CO₂e/kWh" },
  };
  const stageColors = ["#648a76", "#49725f", "#ac926a", "#176247", "#899692"];
  const unitValue = (part, value) => part.unit === "%" ? "%" + number(value) : number(value) + " " + part.unit;
  const fullRange = () => number(result.rangeKm) + " km";

  function updateReadout() {
    const delta = result.totalKg - initial.totalKg;
    get("total").textContent = number(result.totalKg / 1000, 2);
    get("difference").textContent = Math.abs(delta) < 0.00001 ? "Başlangıç senaryosuyla aynı" :
      "Başlangıca göre " + kg(Math.abs(delta)) + (delta < 0 ? " daha az" : " daha fazla");
    get("reset").disabled = Object.keys(settings).every(key => settings[key] === model.defaults[key]);
    get("vehicle-spec").textContent = settings.battery + " kWh · 200.000 km ömür";
    const params = new URLSearchParams();
    for (const key of window.CycleModel.scenarioFields) {
      params.set(key, String(result.inputs[key]));
    }
    document.querySelector(".detail-link").href = "ayrintili-hesap.html?" + params;
    get("production-part-link").href = "uretim.html?part=" + encodeURIComponent(selected);
  }

  function updateOverview() {
    const distribution = get("distribution");
    distribution.replaceChildren();
    const sorted = guide.map((stage, index) => ({ ...stage, color: stageColors[index] }))
      .sort((a, b) => result.lifecycle[b.key] - result.lifecycle[a.key]);
    for (const phase of sorted) {
      const share = result.lifecycle[phase.key] * 100 / result.totalKg;
      const row = document.createElement("div");
      row.className = "distribution-item";
      row.style.setProperty("--bar", phase.color);
      row.style.setProperty("--share", share + "%");
      row.innerHTML = '<div class="distribution-label"><span></span><strong></strong></div><div class="track" aria-hidden="true"><i></i></div>';
      row.querySelector("span").textContent = phase.label;
      row.querySelector("strong").textContent = percent(share);
      distribution.append(row);
    }
    get("largest-note").textContent = sorted[0].key === "operation"
      ? "Şarj elektriğinin etkisi 200.000 km boyunca birikiyor. Elektriğin kaynağı ve sürüş için gereken enerji toplamı belirliyor."
      : "Bu senaryoda en büyük pay “" + sorted[0].label + "” aşamasında.";
  }

  function updateImpact() {
    const stageKg = result.lifecycle[activeStage.key];
    const delta = stageKg - initial.lifecycle[activeStage.key];
    get("impact-emission").textContent = amount(stageKg);
    get("impact-total").textContent = amount(result.totalKg);
    get("impact-delta").textContent = Math.abs(delta) < 0.00001 ? "Bu aşama başlangıç değerinde." :
      "Bu aşamada başlangıca göre " + kg(Math.abs(delta)) + (delta < 0 ? " daha az." : " daha fazla.");
    for (const [key, { slider, output, unit }] of activeControls) {
      const value = settings[key];
      if (slider.valueAsNumber !== value) slider.value = value;
      const label = unit === "%" ? "%" + number(value) : number(value) + " " + unit;
      slider.setAttribute("aria-valuetext", label);
      output.textContent = label;
    }
  }

  function selectStage(stage) {
    activeStage = stage;
    for (const button of get("impact-stages").children) {
      button.setAttribute("aria-pressed", String(button.dataset.stage === stage.key));
    }
    get("impact-title").textContent = stage.title;
    get("impact-cause").textContent = stage.cause;
    get("impact-environment").textContent = stage.environment;
    get("impact-action").textContent = stage.action;
    const source = get("impact-source");
    source.textContent = stage.source[0];
    source.href = stage.source[1];
    activeControls.clear();
    const rows = stage.controls.map(([key, name, unit, step, description]) => {
      const row = document.createElement("div");
      row.className = "impact-field";
      row.innerHTML = '<div class="adjust-heading"><label></label><output></output></div><input type="range"><p></p>';
      const slider = row.querySelector("input");
      slider.id = "impact-" + key;
      [slider.min, slider.max] = model.limits[key];
      slider.step = step;
      const label = row.querySelector("label");
      label.htmlFor = slider.id;
      label.textContent = name;
      const hint = row.querySelector("p");
      hint.id = slider.id + "-hint";
      hint.textContent = description;
      slider.setAttribute("aria-describedby", hint.id);
      const output = row.querySelector("output");
      output.htmlFor = slider.id;
      activeControls.set(key, { slider, output, unit });
      slider.addEventListener("input", () => {
        settings[key] = slider.valueAsNumber;
        render();
      });
      return row;
    });
    get("impact-controls").replaceChildren(...rows);
    updateImpact();
  }

  for (const stage of guide) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.stage = stage.key;
    button.textContent = stage.label;
    button.setAttribute("aria-controls", "impact-panel");
    button.addEventListener("click", () => selectStage(stage));
    get("impact-stages").append(button);
  }

  function updateControl() {
    const part = partInfo[selected];
    get("part-title").textContent = part.name;
    get("part-adjustment").hidden = !part.field;
    if (part.field) {
      const [min, max] = model.limits[part.field];
      const slider = get("adjust");
      slider.min = min;
      slider.max = max;
      slider.step = part.field === "maintenanceKg" ? 10 : 1;
      slider.value = settings[part.field];
      const formatted = unitValue(part, settings[part.field]);
      slider.setAttribute("aria-valuetext", formatted);
      get("value").textContent = formatted;
      get("adjust-label").textContent = part.label;
      get("minimum").textContent = unitValue(part, min);
      get("maximum").textContent = unitValue(part, max);
    }
    if (selected === "motor") {
      const motor = result.parts.motor;
      get("part-result").textContent = "Motor, kaputun altında görünen güç elektroniğinin altındadır. Üretimi ve sürüşteki enerji kaybı birlikte " + amount(motor.production + motor.use) + ".";
      get("performance").textContent = "Aynı sürüşte tüketim " + number(result.consumption, 2) + " kWh/100 km, tahmini menzil " + fullRange() + ". Verim arttıkça ısıya dönüşen enerji azalır.";
    } else if (selected === "battery") {
      get("part-result").textContent = "Bataryanın üretimi " + amount(result.parts.battery.production) + ". Seçili üretim katsayısı " + settings.batteryFactor + " kg CO₂e/kWh.";
      get("performance").textContent = "Tam şarjla tahmini menzil " + fullRange() + ". Daha küçük paket üretim izini ve iki şarj arasında gidilen mesafeyi azaltır.";
    } else if (selected === "body") {
      get("part-result").textContent = "Şasi yükleri taşır. Gövde, çarpışmada enerjiyi yönetir ve kabini korur.";
      get("performance").textContent = "Daha düşük karbonlu çelik, alüminyum ve plastik tedariki üretim izini azaltabilir. Gövde ve araç parçalarının örnek envanteri " + amount(result.lifecycle.materials) + ".";
    } else if (selected === "cabin") {
      get("part-result").textContent = "Koltuklar, kemerler, camlar, gösterge paneli ve havalandırma kabini oluşturur.";
      get("performance").textContent = "Kabin üretimi ortak parça envanterine dahil. Isıtma ve soğutma, aracın yardımcı elektrik tüketiminin bir parçası.";
    } else if (selected === "wheels") {
      get("part-result").textContent = "Lastikler yola tutunur, jant yükü taşır ve frenler aracın hızını düşürür.";
      get("performance").textContent = "Lastik ve fren değişimleri araç genelindeki bakım hesabına girer. Aşınma parçacıkları için ayrı ölçüm gerekir.";
    } else if (selected === "charge") {
      get("part-result").textContent = "Şarj bağlantısı elektrik ile kontrol sinyallerini araca taşır. Batarya yönetim sistemi dolumu izler.";
      get("performance").textContent = "İlk ve sonraki şarjların izi " + amount(result.cycle.first.kg + result.cycle.routine.kg) + ". Aynı enerji için daha düşük karbonlu şebeke toplamı düşürür.";
    }
  }

  // Satırlar sırayla aşamayı, özetini, varsa hesaplanan yükü ve açılan açıklamayı taşır.
  function stageRows() {
    const motor = result.parts.motor;
    if (selected === "motor") return [
      ["Malzeme ve üretim", "Çelik çekirdek, bakır sargı ve gövde", kg(motor.production), "Çeliğin hazırlanması, bakırın tel hâline getirilmesi ve alüminyum gövdenin üretimi enerji ister. Örnek envanter, bu üç malzemeyi ve motor fabrikasında kullanılan elektriği kapsar.", "Geri kazanılmış metal ve daha düşük karbonlu fabrika elektriği üretim payını azaltabilir."],
      ["Montaj ve teslimat", "Motorun araca takılması", "Araç hesabında", "Motor ön aksa bağlanır ve güç elektroniğiyle çalışacak şekilde araca takılır. Montaj ve teslimat tüm araç için birlikte hesaplanır.", "Fabrikanın enerji tüketimi ve aracın taşıma mesafesi bu aşamayı belirler."],
      ["Sürüşte enerji kaybı", "Elektriğin bir bölümü ısıya dönüşür", amount(motor.use), "Seçili verimde aynı hareketi üretirken kaybolan enerjiyi karşılayan şarjın ömür boyu izi " + amount(motor.use) + ". Bu değer aracın elektrik hesabına dahildir.", "Verimi artırınca aynı mekanik işi daha az elektrikle yaparsın. Model bu etkiyi tüketim ve menzil üzerinden gösterir. Hızlanmayı tahmin etmek için güç ve tork eğrileri gerekir."],
      ["Söküm ve geri kazanım", "Bakır ve çeliğin ayrılması", "Araç hesabında", "Sargılar, çelik çekirdek ve gövde sökülür. Ayırma ve işleme yükü araç düzeyindeki ömür sonu hesabındadır.", "Sargıya ve bağlantılara kolay erişim, farklı metalleri ayrı akışlarda geri kazanmayı kolaylaştırır."],
    ];
    if (selected === "battery") return [
      ["Malzeme ve hücre üretimi", "Elektrotlar, hücreler ve paket", amount(result.parts.battery.production), "Aktif malzemeler hazırlanır, hücreler üretilir ve paket hâline getirilir. Hesap " + settings.battery + " kWh kapasiteyi kWh başına " + settings.batteryFactor + " kg CO₂e ile çarpar.", "İhtiyaca uygun paket boyutu daha az hücre gerektirir. Kaydırıcıdan kapasiteyi azaltarak üretim kazancını görebilirsin."],
      ["Montaj ve ilk şarj", "Paketin aracın tabanına yerleşmesi", "Araç hesabında", "Paket araca takılır ve ilk kez doldurulur. İlk dolumda şebekeden çekilen elektrik kapasiteye ve şarj verimine bağlıdır.", "İlk dolumda daha düşük karbonlu elektrik kullanılması teslimat aşamasındaki emisyonu azaltabilir."],
      ["Kullanım ömrü", "İki şarj arasındaki mesafe", fullRange(), "Bu hesapta bataryanın kullanılabilir enerjisi " + settings.battery + " kWh, tüketim " + number(result.consumption, 2) + " kWh/100 km. Menzil bu iki değerden hesaplanır. Şarjın karbon izi araç toplamındadır.", "Günlük yol için yeterli kapasiteyi seçmek üretim izini azaltabilir. Küçülen paketle uzun bir yolculukta daha sık şarj gerekebilir."],
      ["Söküm ve geri kazanım", "Hücre malzemelerinin ayrılması", "Araç hesabında", "Ömrü dolan paket çıkarılır. Kullanılabilir parçalar değerlendirilir ve işlenecek hücreler geri kazanım sürecine gider.", "Sökülebilen ve onarılabilen paketler kullanılabilir hücrelerin korunmasını kolaylaştırır. Bu örnekte araç ömrü boyunca ilk paket kullanılır."],
    ];
    const rows = {
      body: [
        ["Sac, alüminyum ve polimerler", "Gövde iskeleti ve dış kaplamalar", "Ortak parça envanteri", "Saclar preslenip kaynaklanır. Dış kaplamalar şekillendirilir ve gövde yüzeyi boyanır. Boyama enerjisi fabrika montajına girer.", "Aynı güvenlik gereksinimlerini karşılayan daha düşük karbonlu malzemeler kullan. Çıkarım ve imalat verilerini tedarikçiden iste."],
        ["Kullanım ve onarım", "Güvenlik, ağırlık ve hava direnci", "Araç hesabında", "Kütle ve aerodinamik, sürüşte gereken enerjiyi etkiler. Bu simülatörde gövde ayarı tedarik emisyonunu değiştirir.", "Darbede hasar gören onarılabilir yüzeyleri değiştirmek yerine onarmak yeni parça ihtiyacını azaltabilir."],
        ["Ayırma ve geri kazanım", "Metaller, boya ve plastik bağlantılar", "Araç hesabında", "Sökümde çelik, alüminyum ve uygun plastikler ayrı malzeme akışlarına verilir.", "Parça ve malzemeleri işaretle. Farklı malzemelerin bağlantılarını ayırmayı kolaylaştır."],
      ],
      cabin: [
        ["Kabin üretimi", "Cam, koltuk, elektronik ve iç trim", "Ortak parça envanteri", "Cam şekillendirilir, koltuk iskeleti ve döşeme monte edilir. Gösterge ve kontrol birimleri kablo tesisatıyla bağlanır.", "Dayanıklı ve onarılabilir parçalar kullan. Döşemede teknik şartları sağlayan geri kazanılmış malzemeleri değerlendir."],
        ["Konfor ve enerji", "Isıtma, soğutma ve havalandırma", "Araç hesabında", "İklimlendirme bataryadan enerji kullanır. Daha fazla yardımcı tüketim, sürüş için kullanılabilecek enerjiyi azaltır.", "Aracı mümkünse şarjdayken önceden ısıt veya soğut. Isı yalıtımı ve verimli iklimlendirme enerji ihtiyacını düşürür."],
        ["Kabin sökümü", "Cam, kumaş ve elektroniklerin ayrılması", "Araç hesabında", "İç trim, cam ve elektronik bileşenlerin geri kazanımı farklı toplama ve ayırma işlemleri gerektirir.", "Yeniden kullanılabilen sağlam parçaları ayır. Sökülebilir bağlantılara öncelik ver."],
      ],
      wheels: [
        ["Tekerlek ve fren üretimi", "Kauçuk, jant, disk ve balata", "Ortak parça envanteri", "Lastikte kauçuk ve takviye malzemeleri kullanılır. Jant ve fren diskleri için metal üretilir ve işlenir.", "Uygun ebat ve dayanımı seç. Üretici envanteri varsa jant ve lastiğin ayak izini karşılaştır."],
        ["Sürüş ve aşınma", "Yuvarlanma direnci ve parçacıklar", "Araç hesabında", "Lastiğin yuvarlanma direnci tüketimi etkiler. Lastik, yol ve fren aşınması parçacık oluşturur. Geri kazanımlı frenleme uygun koşullarda sürtünme freninin kullanımını azaltır.", "Üreticinin önerdiği basıncı koru. Lastikleri aşınma durumuna göre değiştir."],
        ["Ömrünü dolduran parçalar", "Lastik ve metalin ayrı işlenmesi", "Araç hesabında", "Lastik, metal jant ve fren bileşenleri aynı işleme hattına girmez.", "Lastikleri toplama sistemine teslim et. Uygun jantlar yeniden kullanılabilir."],
      ],
      charge: [
        ["Bağlantı ve tesisat", "Fiş, bakır iletken ve yalıtım", "Ortak parça envanteri", "Girişte elektrik temasları, kontrol uçları ve bir kilit bulunur. Kablolar batarya ve güç elektroniğine bağlanır.", "Dayanıklı ve değiştirilebilir bağlantılar arıza durumunda bütün tesisatın değiştirilmesini önleyebilir."],
        ["Elektriğin bataryaya ulaşması", "Şebeke kaynağı ve dönüşüm kayıpları", amount(result.cycle.first.kg + result.cycle.routine.kg), "Sayaçtan çekilen elektriğin bir bölümü kablolarda ve dönüşüm sırasında kaybolur. Kayıpları karşılamak için daha fazla enerji üretilir.", "Şarj elektriğinin karbon yoğunluğunu ve şarj verimini Kullanım ve bakım bölümünde değiştirerek karşılaştır."],
        ["Söküm", "Bakır ve elektronik parçaların geri kazanımı", "Araç hesabında", "Bağlantı elemanları ve tesisat araçtan ayrılır. Bakır ve elektronikler uygun tesislerde işlenir.", "Tesisatın sökülebilmesi, bakırın karışık atığa gitmesini önlemeye yardımcı olur."],
      ],
    };
    return rows[selected];
  }

  function updateStory(selectionChanged) {
    const list = get("stage-list");
    const openRows = [...list.children].map(row => row.open);
    const rows = stageRows().map(([title, preview, cost, why, action], index) => {
      const details = document.createElement("details");
      details.className = "stage";
      details.open = selectionChanged ? selected !== "all" && index === 0 : Boolean(openRows[index]);
      details.style.setProperty("--bar", stageColors[index]);
      details.innerHTML = '<summary><i class="stage-dot" aria-hidden="true"></i><span class="stage-name"></span><span class="stage-preview"></span><span class="stage-cost"></span><span class="expand" aria-hidden="true">+</span></summary><div class="stage-content"><p></p><p><strong>Ne yapabiliriz? </strong></p></div>';
      details.querySelector(".stage-name").textContent = title;
      details.querySelector(".stage-preview").textContent = preview;
      details.querySelector(".stage-cost").textContent = cost;
      const paragraphs = details.querySelectorAll("p");
      paragraphs[0].textContent = why;
      paragraphs[1].append(action);
      return details;
    });
    list.replaceChildren(...rows);
    get("story-subject").textContent = partInfo[selected].name;
    get("story-heading").textContent = partInfo[selected].heading;
  }

  function render(selectionChanged = false) {
    result = model.calculate(settings);
    updateReadout();
    const all = selected === "all";
    get("overview").hidden = !all;
    get("control").hidden = all;
    get("part-story").hidden = all;
    if (all) updateOverview();
    else {
      updateControl();
      updateStory(selectionChanged);
    }
    updateImpact();
    const open = selected === "motor";
    get("hood-toggle").setAttribute("aria-pressed", String(open));
    get("hood-toggle").textContent = open ? "Kaputu kapat" : "Kaputu aç";
    for (const button of document.querySelectorAll("button[data-part]")) {
      button.setAttribute("aria-pressed", String(button.dataset.part === selected));
    }
    if (viewer) {
      viewer.configure(settings);
      if (selectionChanged) viewer.select(selected);
    }
  }

  function choose(part) {
    if (selected === part || !Object.hasOwn(partInfo, part)) return;
    selected = part;
    render(true);
    get("announcement").textContent = partInfo[selected].name + " seçildi.";
  }

  for (const button of document.querySelectorAll("button[data-part]")) {
    button.addEventListener("click", () => choose(button.dataset.part));
  }
  get("adjust").addEventListener("input", (event) => {
    const field = partInfo[selected].field;
    if (!field) return;
    settings[field] = event.target.valueAsNumber;
    render();
  });
  get("adjust").addEventListener("change", () => {
    get("announcement").textContent = get("difference").textContent + ". " + get("performance").textContent;
  });
  get("reset").addEventListener("click", () => {
    Object.assign(settings, model.defaults);
    selected = "all";
    render(true);
    document.querySelector('.part-strip [data-part="all"]').focus();
    get("announcement").textContent = "Tüm ayarlar başlangıç değerlerine döndü.";
  });
  for (const link of document.querySelectorAll('a[href="#yontem"]')) {
    link.addEventListener("click", () => { get("yontem").open = true; });
  }
  if (location.hash === "#yontem") get("yontem").open = true;

  const canvas = get("vehicle-canvas");

  function showWebGLNotice() {
    viewer?.destroy();
    viewer = null;
    canvas.hidden = true;
    get("viewer-tools").hidden = true;
    get("drag-hint").hidden = true;
    get("fallback-note").hidden = false;
    get("hood-toggle").hidden = true;
  }

  function startViewer() {
    canvas.hidden = false;
    viewer = window.CarViewer?.mount(canvas, {
      onPick: choose,
      onUnavailable: showWebGLNotice,
    });
    if (!viewer) {
      showWebGLNotice();
      return;
    }
    get("viewer-tools").hidden = false;
    get("drag-hint").hidden = false;
    get("hood-toggle").hidden = false;
    const paint = document.querySelector('[data-paint][aria-pressed="true"]');
    viewer.setPaint(paint.dataset.paint);
    viewer.setCutaway(get("cutaway").getAttribute("aria-pressed") === "true");
  }

  startViewer();
  if (viewer) {
    get("hood-toggle").addEventListener("click", () => choose(selected === "motor" ? "all" : "motor"));
    const cameraActions = {
      in: () => viewer.zoom(1.18), out: () => viewer.zoom(1 / 1.18),
      left: () => viewer.rotate(-1), right: () => viewer.rotate(1), home: () => viewer.home(),
    };
    for (const button of document.querySelectorAll("[data-camera]")) {
      button.addEventListener("click", () => cameraActions[button.dataset.camera]());
    }
    const colors = [...document.querySelectorAll("[data-paint]")];
    for (const button of colors) {
      button.style.setProperty("--paint", button.dataset.paint);
      button.addEventListener("click", () => {
        viewer.setPaint(button.dataset.paint);
        for (const color of colors) color.setAttribute("aria-pressed", String(color === button));
      });
    }
    const cutaway = get("cutaway");
    cutaway.addEventListener("click", () => {
      const enabled = cutaway.getAttribute("aria-pressed") !== "true";
      cutaway.setAttribute("aria-pressed", String(enabled));
      cutaway.textContent = enabled ? "Dış gövdeyi göster" : "İç yapıyı göster";
      viewer.setCutaway(enabled);
    });
    const options = get("view-options-toggle");
    options.addEventListener("click", () => {
      const panel = get("view-options");
      panel.hidden = !panel.hidden;
      options.setAttribute("aria-expanded", String(!panel.hidden));
    });
  }
  selectStage(activeStage);
  render(true);
})();
