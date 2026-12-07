(() => {
  "use strict";

  const model = window.CycleModel;
  const readNumber = window.CarbonModel.readNumber;
  const by = (id) => document.getElementById(id);
  const form = by("cycle-form");
  const controls = new Map();
  const formatters = new Map();
  const electricityUnit = "g CO₂e/kWh";
  const tonnes = "t CO₂e";
  const percentage = "%";
  const distanceFields = ["deliveryKm", "tripKm", "lifetime", "gridSwitchKm"];
  const selectFields = {
    replacement: ["Değişim yok", "Bir tam paket"],
    gridMode: ["Sabit faktör", "İki dönem"],
  };
  const phases = [
    ["production", "Üretim", ["materials", "battery", "assembly"], "#25867a"],
    ["delivery", "Teslimat ve ilk şarj", ["delivery", "first"], "#687eaf"],
    ["use", "Kullanım ve bakım", ["routine", "maintenance", "replacement"], "#3157e2"],
    ["end", "Ömür sonu", ["end"], "#9b602f"],
  ];
  let current;

  const groups = [
    { id: "rota-girdileri", title: "Yolculuk ve ömür", open: true, fields: [
      ["tripKm", "Yolculuk mesafesi", "km"],
      ["startSoc", "Yola çıkış doluluğu", percentage],
      ["consumption", "Bataryadan çekilen net enerji", "kWh/100 km"],
      ["lifetime", "Aracın ömür mesafesi", "km"],
    ] },
    { id: "uretim-girdileri", title: "Hammadde ve araç üretimi", fields: [
      ["materials", "Gövde hammaddesi ve parçalar", tonnes],
      ["assembly", "Fabrika montajı", tonnes],
      ["nominal", "Nominal batarya kapasitesi", "kWh"],
      ["usable", "Kullanılabilir batarya kapasitesi", "kWh"],
      ["batteryFactor", "Batarya üretim faktörü", "kg CO₂e/kWh"],
    ], note: "Üretim faktörü fabrika kapısına kadar olan batarya yükünü kapsar. Doluluk için kullanılabilir kapasite esas alınır." },
    { id: "teslimat-girdileri", title: "Teslimat ve ilk şarj", fields: [
      ["deliveryKm", "Teslimat mesafesi", "km"],
      ["deliveryMass", "Taşınan araç kütlesi", "t"],
      ["deliveryFactor", "Teslimat taşıma faktörü", "g CO₂e/t-km"],
      ["firstEfficiency", "İlk dolum verimi", percentage],
      ["firstGrid", "İlk dolum elektrik faktörü", electricityUnit],
    ], note: "Başlangıç doluluğu, üretimden ayrı kaydedilen ilk dolumla sağlanır. Teslimat taşıma faktörü örnek bir girdidir." },
    { id: "sarj-girdileri", title: "Şarj ve şebeke", fields: [
      ["reserve", "Şarja girme sınırı", percentage],
      ["targetSoc", "Şarj hedefi", percentage],
      ["efficiency", "Şarj verimi", percentage],
      ["chargePower", "Ortalama sayaç gücü", "kW"],
      ["grid", "Yolculuk ve ilk dönem elektrik faktörü", electricityUnit],
      ["gridMode", "Ömür boyu elektrik senaryosu", ""],
      ["gridSwitchKm", "Faktörün değiştiği kilometre", "km", "gridMode"],
      ["laterGrid", "İkinci dönem elektrik faktörü", electricityUnit, "gridMode"],
    ], note: "Şarj verimi, sayaçtan çekilen elektriğin ne kadarının bataryaya ulaştığını gösterir." },
    { id: "omur-girdileri", title: "Bakım ve ömür sonu", fields: [
      ["finalSoc", "Aracın ömür sonu doluluğu", percentage],
      ["maintenance", "Ömür boyu bakım", tonnes],
      ["replacement", "Batarya yenilemesi", ""],
      ["replacementFactor", "Yeni paketin üretim faktörü", "kg CO₂e/kWh", "replacement"],
      ["removedSoc", "Sökülen ilk paketin doluluğu", percentage, "replacement"],
      ["endProcessing", "Toplama, söküm ve geri dönüşüm", tonnes],
    ], note: "Bir yenileme seçildiğinde yeni paket aynı kapasiteyle ve kullanılabilir enerjisi sıfır kabul edilerek modele girer." },
  ];

  function element(tag, content, className) {
    const node = document.createElement(tag);
    if (content !== undefined) node.textContent = content;
    if (className) node.className = className;
    return node;
  }

  function number(value, digits = 2) {
    if (!formatters.has(digits)) formatters.set(digits, new Intl.NumberFormat("tr-TR", { maximumFractionDigits: digits }));
    return formatters.get(digits).format(value);
  }

  function figure(id, value, unit, digits = 2) {
    by(id).replaceChildren(document.createTextNode(number(value, digits)), element("small", unit));
  }

  function buildInputs() {
    for (const group of groups) {
      const section = element("details", undefined, "input-group");
      section.id = group.id;
      section.open = Boolean(group.open);
      section.append(element("summary", group.title));
      const fields = element("div", undefined, "fields");
      for (const [key, name, unit, dependsOn] of group.fields) {
        const label = element("label", undefined, "field");
        const options = selectFields[key];
        const input = element(options ? "select" : "input");
        input.id = "cycle-in-" + key;
        input.name = key;
        input.required = true;
        label.htmlFor = input.id;
        label.append(element("span", name));
        if (options) {
          for (const [value, content] of options.entries()) {
            const option = element("option", content);
            option.value = String(value);
            input.append(option);
          }
          label.append(input);
        } else {
          input.inputMode = "decimal";
          const unitInput = element("span", undefined, "unit-input");
          unitInput.append(input, element("span", unit));
          label.append(unitInput);
        }
        if (name.length > 23 || unit.length > 7 || options) label.classList.add("full");
        fields.append(label);
        controls.set(key, { input, label, name, unit, dependsOn });
      }
      if (group.note) fields.append(element("p", group.note, "field-help full"));
      section.append(fields);
      form.append(section);
    }
  }

  function readInputs() {
    const inputs = {};
    for (const key of Object.keys(selectFields)) inputs[key] = Number(controls.get(key).input.value === "1");
    for (const [key, { input, label, dependsOn }] of controls) {
      const hide = Boolean(dependsOn && !inputs[dependsOn]);
      label.hidden = hide;
      input.disabled = hide;
      input.removeAttribute("aria-invalid");
      input.removeAttribute("aria-describedby");
      if (!selectFields[key]) inputs[key] = hide ? model.defaults[key] : readNumber(input.value, distanceFields.includes(key));
    }
    return inputs;
  }

  function showError(error) {
    const paragraph = by("cycle-error");
    paragraph.hidden = !error;
    by("cycle-export").disabled = Boolean(error);
    if (!error) return;
    const { input, name } = controls.get(error.key);
    input.setAttribute("aria-invalid", "true");
    input.setAttribute("aria-describedby", paragraph.id);
    const message = error.message || `${name} için ${number(error.min)} ile ${number(error.max)} arasında bir değer gir.`;
    paragraph.textContent = message + (current ? " Son geçerli hesap gösteriliyor." : "");
  }

  function levelCard(label, soc, note) {
    const card = element("li");
    const level = element("span", undefined, "battery-level");
    level.setAttribute("aria-hidden", "true");
    level.style.setProperty("--level", soc + "%");
    card.append(element("span", label), element("strong", "%" + number(soc, 1)), level, element("small", note));
    return card;
  }

  function metric(label, value, unit, digits = 2) {
    const tile = element("div");
    tile.append(element("dt", label), element("dd", `${number(value, digits)} ${unit}`));
    return tile;
  }

  function duration(hours) {
    const minutes = Math.round(hours * 60);
    return [minutes >= 60 ? Math.floor(minutes / 60) + " sa" : "", minutes % 60 || minutes === 0 ? minutes % 60 + " dk" : ""]
      .filter(Boolean).join(" ");
  }

  function renderTrip(inputs, data) {
    const { journey, first } = data;
    by("trip-distance").textContent = number(inputs.tripKm) + " km planlanan";
    by("trip-soc").replaceChildren(
      levelCard("Yola çıkış", inputs.startSoc, number(first.stored) + " kWh depolanan"),
      levelCard(journey.completed ? "Varışta" : "Alt sınırda", journey.arrivalSoc, number(journey.consumed) + " kWh harcanan"),
      levelCard("Son dolumdan sonra", journey.departureSoc, number(journey.refill.stored) + " kWh eklenen"),
    );
    const status = by("trip-status");
    status.dataset.incomplete = String(!journey.completed);
    if (!journey.completed) {
      status.textContent = `Araç ${number(journey.drivenKm, 1)} km’de batarya alt sınırına ulaşıyor. Devam etmek için şarj hedefini bu sınırın üzerine çıkar.`;
    } else if (journey.stops) {
      status.textContent = `${number(journey.drivenKm, 1)} km için ${number(journey.stops, 0)} ara şarj gerekiyor. İlk şarjla ${number(journey.rangeKm, 1)} km gidilebiliyor.`;
    } else {
      status.textContent = `${number(journey.drivenKm, 1)} km’lik rota tek şarjla tamamlanıyor. Batarya alt sınırına kadar tahmini menzil ${number(journey.rangeKm, 1)} km.`;
    }
    const time = element("div");
    time.append(element("dt", "Toplam dolum süresi"), element("dd", duration(journey.hours)));
    by("trip-energy").replaceChildren(
      metric("Bataryaya eklenen", journey.enroute.stored + journey.refill.stored, "kWh"),
      metric("Sayaçtan çekilen", journey.totalMeter, "kWh"),
      metric("Şarjda kaybolan", journey.enroute.losses + journey.refill.losses, "kWh"),
      metric("Doğrudan egzoz", 0, "kg CO₂"),
      time,
      metric("Dolumlardan gelen emisyon", journey.totalKg, "kg CO₂e"),
    );
    const detail = by("trip-stop-detail");
    detail.hidden = journey.stops === 0;
    detail.textContent = `Ara duraklarda ${number(journey.enroute.meter)} kWh, varıştaki dolumda ${number(journey.refill.meter)} kWh sayaç enerjisi kullanılıyor.`;
    by("trip-note").textContent = `Teslimattaki ilk şarj ${number(first.kg)} kg CO₂e. İlk şarjın emisyonu teslimat aşamasına, buradaki dolumların emisyonu kullanım aşamasına yazılır.`;
  }

  function renderPhases(data) {
    const segments = [];
    let largest = { label: "", share: 0 };
    for (const [id, label, keys, color] of phases) {
      const emission = data.stages.reduce((sum, stage) => keys.includes(stage.key) ? sum + stage.tonnes : sum, 0);
      const share = data.total ? 100 * emission / data.total : 0;
      const output = by("phase-" + id);
      output.textContent = `${number(emission, 3)} t · %${number(share, 1)}`;
      output.parentElement.style.setProperty("--phase-color", color);
      const segment = element("span");
      segment.style.backgroundColor = color;
      segment.style.width = share + "%";
      segments.push(segment);
      if (share > largest.share) largest = { label, share };
    }
    by("phase-bar").replaceChildren(...segments);
    by("phase-summary").textContent = data.total
      ? `En büyük pay ${largest.label.toLocaleLowerCase("tr-TR")} aşamasında (%${number(largest.share, 1)}).`
      : "Bu senaryoda emisyon girdilerinin toplamı sıfır.";
  }

  function renderInventory(inputs, data) {
    const rows = data.stages.map((stage) => {
      const share = data.total ? 100 * stage.tonnes / data.total : 0;
      const tr = element("tr");
      const title = element("th");
      title.scope = "row";
      const bar = element("span", undefined, "inventory-bar");
      bar.style.setProperty("--share", share + "%");
      bar.style.setProperty("--stage", stage.color);
      bar.setAttribute("aria-hidden", "true");
      title.append(element("span", stage.label, "inventory-label"), bar);
      tr.append(title, element("td", number(stage.tonnes, 3)), element("td", "%" + number(share, 1)));
      return tr;
    });
    by("cycle-stages").replaceChildren(...rows);
    by("cycle-table-total").textContent = number(data.total, 3);
    by("lifetime-energy").replaceChildren(
      metric("İlk dolum · bataryaya", data.first.stored, "kWh"),
      metric("İlk dolum · sayaçtan", data.first.meter, "kWh"),
      metric("Sürüşte bataryadan", data.energy.driving, "kWh"),
      metric("Dolumlar · sayaçtan", data.routine.meter, "kWh"),
      metric("Kullanım sonunda kalan", data.energy.final + data.energy.removed, "kWh"),
      metric("Ömür boyu toplam sayaç", data.energy.totalMeter, "kWh"),
    );
    const notes = [
      "İlk dolum ayrı yazılır ve içerdiği enerji, tekrar dolum gereksiniminden düşülür.",
      `Aracın ömrü sonunda bataryada ${number(data.energy.final)} kWh kaldığı varsayılır.`,
    ];
    if (inputs.replacement) notes.push(`Sökülen ilk bataryada kalan ${number(data.energy.removed)} kWh ayrıca hesaba katılır.`);
    if (data.energy.unusedFirst > 0) notes.push(`Bu kısa kullanım varsayımında ilk dolumdan ${number(data.energy.unusedFirst)} kWh kullanılmadan kalır.`);
    by("balance-note").textContent = notes.join(" ");

    const twoPeriods = data.periods.length > 1;
    by("period-table").hidden = !twoPeriods;
    by("period-effect").hidden = !twoPeriods;
    const difference = (data.routine.meter * inputs.grid / 1000 - data.routine.kg) / 1000;
    by("period-effect").textContent = Math.abs(difference) < .0005
      ? "İki dönemli ve sabit şebeke seçeneklerinin bu senaryodaki şarj emisyonları yaklaşık eşit."
      : `Şebeke faktörü ilk dönemdeki değerinde kalsaydı ömür boyu şarj emisyonu ${number(Math.abs(difference), 3)} t CO₂e daha ${difference > 0 ? "yüksek" : "düşük"} olurdu.`;
    by("period-rows").replaceChildren(...data.periods.map((period, index) => {
      const tr = element("tr");
      const label = element("th", (index === 0 ? "İlk " : "Son ") + number(period.distance, 0) + " km");
      label.scope = "row";
      tr.append(label, ...[number(period.meter), number(period.factor), number(period.kg / 1000, 3)].map((value) => element("td", value)));
      return tr;
    }));
  }

  function update() {
    const inputs = readInputs();
    const error = model.validate(inputs);
    showError(error);
    if (error) return;
    const data = model.calculate(inputs);
    current = { inputs, data };
    figure("cycle-total", data.total, tonnes);
    figure("cycle-ready", data.readyTonnes, tonnes, 3);
    figure("cycle-intensity", data.gramsPerKm, "g CO₂e/km", 1);
    by("cycle-total-note").textContent = number(inputs.lifetime, 0) + " km ömür mesafesi";
    renderPhases(data);
    renderTrip(inputs, data);
    renderInventory(inputs, data);
  }

  function fillInputs(values) {
    for (const [key, { input }] of controls) input.value = String(values[key]).replace(".", ",");
    update();
  }

  function entryInputs() {
    const values = { ...model.defaults };
    const params = new URLSearchParams(location.search);
    for (const key of model.scenarioFields) {
      if (!params.has(key)) continue;
      const raw = params.get(key).trim();
      if (!raw) return model.defaults;
      values[key] = Number(raw);
    }
    return model.validate(values) ? model.defaults : values;
  }

  function download() {
    if (!current || by("cycle-export").disabled) return;
    const { inputs, data } = current;
    const { journey } = data;
    const rows = [["Bölüm", "Kalem", "Değer", "Birim"],
      ...Array.from(controls, ([key, { name, unit }]) => ["Girdi", name, inputs[key], unit]),
      ...data.stages.map((stage) => ["Envanter", stage.label, stage.tonnes, tonnes]),
      ["Özet", "Yola çıkışa kadar emisyon", data.readyTonnes, tonnes],
      ["Özet", "Ömür toplamı", data.total, tonnes],
      ["Özet", "Kilometre başına ayak izi", data.gramsPerKm, "g CO₂e/km"],
      ["Yolculuk", "Karşılanan mesafe", journey.drivenKm, "km"],
      ["Yolculuk", "Batarya alt sınırına kadar menzil", journey.rangeKm, "km"],
      ["Yolculuk", "Rota durumu", journey.completed ? "Tamamlanır" : "Şarj hedefi yetersiz", ""],
      ["Yolculuk", "Ara şarj sayısı", journey.stops, ""],
      ["Yolculuk", "Bataryadan harcanan", journey.consumed, "kWh"],
      ["Yolculuk", "Sürüş sonrası doluluk", journey.arrivalSoc, "%"],
      ["Yolculuk", "Dolum sonu doluluk", journey.departureSoc, "%"],
      ["Yolculuk", "Ara şarjda sayaçtan çekilen", journey.enroute.meter, "kWh"],
      ["Yolculuk", "Varış dolumunda sayaçtan çekilen", journey.refill.meter, "kWh"],
      ["Yolculuk", "Sayaçtan çekilen toplam", journey.totalMeter, "kWh"],
      ["Yolculuk", "Toplam şarj kaybı", journey.enroute.losses + journey.refill.losses, "kWh"],
      ["Yolculuk", "Toplam şarj emisyonu", journey.totalKg, "kg CO₂e"],
      ["Yolculuk", "Dolum süresi", journey.hours, "saat"],
      ["Enerji dengesi", "İlk dolum sayaç", data.first.meter, "kWh"],
      ["Enerji dengesi", "Sonraki dolumlar sayaç", data.routine.meter, "kWh"],
      ["Enerji dengesi", "Ömür boyu sayaç", data.energy.totalMeter, "kWh"],
      ["Enerji dengesi", "Sürüşte harcanan", data.energy.driving, "kWh"],
      ["Enerji dengesi", "Ömür sonunda bataryada kalan", data.energy.final, "kWh"],
      ["Enerji dengesi", "Sökülen pakette kalan", data.energy.removed, "kWh"],
      ...data.periods.flatMap((period, index) => [
        ["Kullanım dönemi", "Dönem " + (index + 1) + " mesafe", period.distance, "km"],
        ["Kullanım dönemi", "Dönem " + (index + 1) + " sayaç", period.meter, "kWh"],
        ["Kullanım dönemi", "Dönem " + (index + 1) + " faktör", period.factor, electricityUnit],
        ["Kullanım dönemi", "Dönem " + (index + 1) + " emisyon", period.kg / 1000, tonnes],
      ]),
    ];
    const csvNumber = new Intl.NumberFormat("tr-TR", { useGrouping: false, maximumFractionDigits: 8 });
    const cell = (value) => typeof value === "number" ? csvNumber.format(value) : '"' + String(value).replace(/"/g, '""') + '"';
    const url = URL.createObjectURL(new Blob(["\ufeff", rows.map((row) => row.map(cell).join(";")).join("\r\n")],
      { type: "text/csv;charset=utf-8" }));
    const link = element("a");
    link.download = "elektrikli-arac-yasam-dongusu.csv";
    link.href = url;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function reveal(hash) {
    const target = by(hash.slice(1));
    if (target?.matches(".cycle-editor details")) target.open = true;
  }

  buildInputs();
  form.addEventListener("submit", (event) => event.preventDefault());
  form.addEventListener("input", update);
  by("cycle-reset").addEventListener("click", () => fillInputs(model.defaults));
  by("cycle-export").addEventListener("click", download);
  document.querySelectorAll(".cycle-flow a").forEach((link) => link.addEventListener("click", () => reveal(link.hash)));
  window.addEventListener("hashchange", () => reveal(window.location.hash));
  reveal(window.location.hash);
  fillInputs(entryInputs());
})();
