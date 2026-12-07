(() => {
  "use strict";

  const M = window.LabModel;
  const carbon = window.CarbonModel;
  const regional = carbon.batteryFactors;
  const by = (id) => document.getElementById(id);
  const editor = by("lab-config");
  const uncertaintyForm = by("uncertainty-form");
  const chargeForm = by("charge-form");
  const chartStyle = getComputedStyle(document.documentElement);
  const chartColor = (name) => chartStyle.getPropertyValue(name).trim();
  const colors = { A: chartColor("--series-ev"), B: chartColor("--series-ice") };
  const keys = ["A", "B"];
  const storageKey = "karbon-dongusu-lab-v1";
  const battery = (p) => p.powertrain !== "ice";
  const inventory = (p) => battery(p) && p.batteryMode === "inventory";
  const icct = (p) => battery(p) && p.batteryMode === "icct";
  const fuel = (p) => p.powertrain !== "bev";
  const reuse = (p) => battery(p) && p.allocation === "secondUse";
  const copy = (p) => ({ ...p });
  const choices = (values) => Object.entries(values);
  const make = (tag, content, className) => {
    const node = document.createElement(tag);
    if (content !== undefined) node.textContent = content;
    if (className) node.className = className;
    return node;
  };
  const formatters = new Map();
  const format = (value, digits = 2) => {
    if (!formatters.has(digits)) formatters.set(digits, new Intl.NumberFormat("tr-TR", { maximumFractionDigits: digits }));
    return formatters.get(digits).format(value);
  };
  const stagesUnits = "t CO₂e";
  const gridUnit = "g CO₂e/kWh";
  const batteryUnit = "kg CO₂e/kWh";
  const formatCsv = new Intl.NumberFormat("tr-TR", { useGrouping: false, maximumFractionDigits: 8 });
  const fieldNames = {};
  const fields = new Map();
  let active = "A";
  let state = { A: copy(M.examples.transition), B: copy(M.examples.petrol) };
  let latest;
  let charge;
  let uncertaintyResult;

  const groups = [
    ["Araç ve ulaşım hizmeti", [
      ["name", "Senaryo adı", "text"], ["powertrain", "Güç aktarma sistemi", choices(M.powertrains)],
      ["year", "İlk kullanım yılı"], ["fleet", "Filo büyüklüğü", "araç"],
      ["distance", "Ömür mesafesi", "km"], ["annualKm", "Yıllık mesafe", "km"],
      ["occupancy", "Ortalama doluluk", "kişi"],
    ], "Aynı sınıf ve ulaşım hizmetine ait araçları karşılaştırın. Başlangıç profillerindeki araç ve filo girdileri düzenlenebilir örneklerdir."],
    ["Hammadde, lojistik ve ilk batarya", [
      ["materials", "Hammadde ve araç parçaları", stagesUnits], ["assembly", "Montaj ve lojistik", stagesUnits],
      ["capacity", "Batarya kapasitesi", "kWh", battery],
      ["batteryMode", "Batarya veri kaynağı", choices({ factor: "Özel toplam faktör", icct: "ICCT 2025 bölgesel faktörleri", inventory: "Aşama bazlı özel envanter" }), battery],
      ["chemistry", "Kimya", choices({ lfp: "LFP", nmc622: "NMC622", nmc811: "NMC811" }), icct],
      ["region", "Bölge", choices({ eu: "Avrupa", us: "ABD", kr: "Güney Kore", jp: "Japonya", cn: "Çin" }), icct],
      ["batteryFactor", "Özel batarya faktörü", batteryUnit, (p) => battery(p) && p.batteryMode === "factor"],
      ["extraction", "Madencilik ve çıkarım", batteryUnit, inventory], ["refining", "Rafinasyon ve aktif malzeme", batteryUnit, inventory],
      ["cells", "Hücre üretimi", batteryUnit, inventory], ["pack", "Paket ve batarya lojistiği", batteryUnit, inventory],
    ], "Araç gövdesi, montaj ve lojistik değerlerine batarya kalemlerini eklemeyin. Envanter örneğindeki dört batarya faktörü temsili dağılımdır."],
    ["Sürüş, şarj ve değişen şebeke", [
      ["consumption", "Elektrik tüketimi", "kWh/100 km", battery],
      ["measurement", "Tüketim ölçüm noktası", choices({ meter: "Şarj sayacı", battery: "Araç göstergesi / batarya" }), battery],
      ["efficiency", "Şarj verimi", "%", (p) => battery(p) && p.measurement === "battery"],
      ["winterShare", "Soğuk koşulda elektrikli km", "%", battery], ["winterIncrease", "Soğukta tüketim artışı", "%", battery],
      ["electricShare", "Elektrikle kat edilen mesafe", "%", (p) => p.powertrain === "phev"],
      ["gridStart", "İlk elektrik faktörü", gridUnit, battery], ["gridEnd", "Son elektrik faktörü", gridUnit, battery],
      ["gridScope", "Elektrik faktörünün kapsamı", choices(M.gridScopes), battery],
      ["fuelConsumption", "Benzinli sürüş tüketimi", "L/100 km", fuel],
      ["tailpipe", "Egzoz faktörü (TTW)", "g CO₂e/L", fuel],
      ["upstream", "Yakıt tedariki faktörü (WTT)", "g CO₂e/L", fuel],
    ], "A senaryosundaki 469, ETKB 2023 dağıtım ortalamasıdır. 250, örnek gelecek değeridir. Soğuk hava ve hibrit kullanım oranları ölçümle güncellenebilir."],
    ["Bakım, yenileme ve geri dönüşüm", [
      ["maintenance", "Ömür boyu bakım", stagesUnits],
      ["replacementKm", "Batarya yenileme mesafesi", "km", battery],
      ["replacementFactor", "Yeni paketin üretim faktörü", batteryUnit, (p) => battery(p) && p.replacementKm > 0],
      ["retirement", "Toplama, söküm ve işleme", stagesUnits],
      ["allocation", "Ömür sonu tahsisi", choices({ cutoff: "Kesme yöntemi · ikame kredisi yok", substitution: "İkame · malzeme kredisi", secondUse: "İkinci kullanım · sabit depolama ikamesi" })],
      ["recoveredMass", "Geri kazanılan toplam malzeme", "kg", (p) => p.allocation === "substitution"],
      ["displacedShare", "Birincil malzemeyi ikame eden pay", "%", (p) => p.allocation === "substitution"],
      ["netMaterialFactor", "İkame edilen üretim faktörü", "kg CO₂e/kg", (p) => p.allocation === "substitution"],
      ["reuseRefurbishment", "Depolamaya hazırlık ve taşıma", stagesUnits, reuse],
      ["reuseCapacity", "Kalan kullanılabilir kapasite", "kWh", reuse],
      ["reuseDisplacement", "Yeni depolamayı ikame eden pay", "%", reuse],
      ["newStorageFactor", "Yeni depolamanın üretim faktörü", batteryUnit, reuse],
      ["storageThroughput", "İkinci ömürde teslim edilen enerji", "kWh", reuse],
      ["reusedStorageEfficiency", "İkinci kullanım çevrim verimi", "%", reuse],
      ["newStorageEfficiency", "Yeni depolama çevrim verimi", "%", reuse],
      ["storageGrid", "Depolama şebeke faktörü", gridUnit, reuse],
    ], "Yenileme yoksa 0 km girin. İkinci kullanım değerleri başlangıçta varsayımsaldır. İşleme yükü, malzeme kredisi ve depolama ikamesini aynı sınırlarda belgeleyin."],
    ["Veri notu", [
      ["dataNote", "Kaynak ve ölçüm notu (isteğe bağlı)", "notes"],
    ], "Girdi kaynağını, araç sınıfını, veri yılını veya ölçüm kapsamını yazın. Not deney CSV ve JSON yedeğine eklenir."],
  ];

  function buildEditor() {
    for (const [index, [title, definitions, help]] of groups.entries()) {
      const details = make("details", undefined, "input-group");
      details.open = index === 0;
      details.append(make("summary", title));
      const grid = make("div", undefined, "fields");
      for (const [key, label, type, when] of definitions) {
        fieldNames[key] = label;
        const row = make("label", undefined, "field configured-field");
        row.htmlFor = "lab-" + key;
        row.append(make("span", label));
        const control = make(Array.isArray(type) ? "select" : type === "notes" ? "textarea" : "input");
        control.name = key;
        control.id = row.htmlFor;
        control.required = type !== "notes";
        if (Array.isArray(type)) {
          for (const [value, optionLabel] of type) {
            const option = make("option", optionLabel);
            option.value = value;
            control.append(option);
          }
        } else if (type === "notes") {
          control.maxLength = 400;
          control.rows = 3;
        } else {
          control.type = "text";
          if (type === "text") control.maxLength = 75;
          else control.inputMode = "decimal";
        }
        if (typeof type === "string" && type !== "text" && type !== "notes") {
          const unitControl = make("span", undefined, "unit-input");
          unitControl.append(control, make("span", type));
          row.append(unitControl);
        } else {
          row.append(control);
        }
        if (Array.isArray(type) || type === "text" || label.length > 23 || (type?.length ?? 0) > 6) row.classList.add("full");
        grid.append(row);
        fields.set(key, { control, row, when });
      }
      grid.append(make("p", help, "field-help full"));
      details.append(grid);
      editor.append(details);
    }
  }

  function toggleFields(profile) {
    const secondUse = [...fields.get("allocation").control.options].find((option) => option.value === "secondUse");
    secondUse.disabled = !battery(profile);
    for (const [key, { control, row, when }] of fields) {
      const visible = !when || when(profile);
      row.hidden = !visible;
      control.disabled = !visible;
      if (!visible) control.value = String(state[active][key]).replace(/^(-?\d+)\.(\d+)$/, "$1,$2");
    }
  }

  function fillEditor() {
    const p = state[active];
    for (const [key, { control }] of fields) {
      control.value = typeof p[key] === "number" ? String(p[key]).replace(".", ",") : p[key];
      control.removeAttribute("aria-invalid");
    }
    toggleFields(p);
    document.querySelectorAll("[data-edit]").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.edit === active));
    });
    by("lab-preset").value = "";
    by("lab-error").hidden = true;
  }

  function draft() {
    const profile = {};
    for (const [key, { control }] of fields) {
      profile[key] = M.ranges[key] ? carbon.readNumber(control.value, ["distance", "annualKm", "replacementKm"].includes(key)) : control.value.trim();
    }
    toggleFields(profile);
    if (profile.powertrain === "ice" && profile.allocation === "secondUse") {
      profile.allocation = "cutoff";
      fields.get("allocation").control.value = "cutoff";
    }
    for (const [key, { control }] of fields) {
      if (control.disabled) profile[key] = state[active][key];
    }
    return profile;
  }

  function displayValidation(message) {
    const controlKey = message.match(/: (\w+)/)?.[1];
    const help = by("lab-error");
    help.hidden = !message;
    if (controlKey && fieldNames[controlKey]) {
      message = message.replace(controlKey, fieldNames[controlKey]);
      fields.get(controlKey).control.setAttribute("aria-invalid", "true");
    }
    help.textContent = message ? message + " Son geçerli hesap gösteriliyor." : "";
  }

  function storeState() {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ version: 1, scenarios: state }));
      by("save-status").textContent = "Geçerli senaryolar bu tarayıcıya kaydedildi.";
    } catch {
      by("save-status").textContent = "Bu tarayıcı yerel kayda izin vermiyor. JSON yedeğiyle girdileri saklayabilirsiniz.";
    }
  }

  function restoreProject(payload) {
    if (payload?.version !== 1 || !payload.scenarios) throw new Error("Dosya, desteklenen bir Karbon Döngüsü yedeği değil.");
    const restored = {};
    for (const key of keys) {
      if (!payload.scenarios[key] || typeof payload.scenarios[key] !== "object" || Array.isArray(payload.scenarios[key])) {
        throw new Error(`Senaryo ${key} eksik veya geçersiz.`);
      }
      const profile = { ...M.examples.transition, ...payload.scenarios[key] };
      const error = M.validate(profile);
      if (error) throw new Error(`Senaryo ${key}: ${error}`);
      restored[key] = Object.fromEntries(Object.keys(M.examples.transition).map((name) => [name, profile[name]]));
    }
    state = restored;
  }

  function loadTransfer() {
    if (!location.hash.startsWith("#aktar=")) return;
    try {
      const quick = JSON.parse(decodeURIComponent(location.hash.slice(7)));
      const a = {
        ...M.examples.transition,
        name: "Hızlı analizden aktarılan BEV",
        distance: quick.distance, annualKm: quick.annualKm, materials: quick.materials, assembly: quick.assembly,
        capacity: quick.capacity, batteryFactor: quick.batteryFactor, batteryMode: quick.includesRetirement ? "icct" : "factor",
        chemistry: quick.chemistry === "custom" ? "lfp" : quick.chemistry, region: quick.region,
        consumption: quick.meter, gridStart: quick.factor, gridEnd: quick.factor, gridScope: quick.scope,
        maintenance: quick.maintenance, retirement: quick.retirement, replacementKm: quick.replacement ? quick.distance / 2 : 0,
        replacementFactor: quick.batteryFactor,
        dataNote: "Hızlı analizden aktarıldı. Varsa batarya yenileme mesafesi ömrün yarısı olarak yerleştirildi.",
      };
      const b = {
        ...M.examples.petrol, distance: quick.distance, annualKm: quick.annualKm, materials: quick.petrolProduction,
        assembly: 0, tailpipe: Math.min(2350, quick.petrolUse * 100 / 6), maintenance: quick.petrolMaintenance,
        retirement: quick.petrolRetirement,
      };
      b.upstream = quick.petrolUse * 100 / 6 - b.tailpipe;
      b.dataNote = "Hızlı analiz WTW girdisi, 6 L/100 km varsayılarak egzoz ve tedarik kalemlerine ayrıldı.";
      restoreProject({ version: 1, scenarios: { A: a, B: b } });
      by("export-status").textContent = "Hızlı analizden iki senaryo aktarıldı. Yenileme seçildiyse başlangıç zamanı olarak ömür mesafesinin yarısı alındı.";
    } catch (error) {
      by("export-status").textContent = "Hızlı analiz verisi aktarılamadı. " + error.message;
    }
    try { history.replaceState(null, "", "#ayarlar"); } catch { /* Dosya URL’si geçmiş değişikliğini kısıtlayabilir. */ }
  }

  function stat(label, value, note) {
    const tile = make("div", undefined, "lab-stat");
    tile.append(make("span", label), make("strong", value), make("small", note));
    return tile;
  }

  function tableRow(label, values, color) {
    const row = make("tr");
    const heading = make("th");
    heading.scope = "row";
    if (color) {
      const caption = make("span", undefined, "stage-label");
      const swatch = make("i");
      swatch.style.backgroundColor = color;
      swatch.setAttribute("aria-hidden", "true");
      caption.append(swatch, make("span", label));
      heading.append(caption);
    } else {
      heading.textContent = label;
    }
    row.append(heading, ...values.map((value) => make("td", value)));
    return row;
  }

  function scopeNotes(a, b) {
    const notes = [];
    const electric = [a.profile, b.profile].filter(battery);
    const usesFuel = [a.profile, b.profile].some(fuel);
    if (electric.some((p) => p.gridScope !== "wtw") && usesFuel) {
      notes.push("Elektrik ve benzin hesaplarının kapsamı farklı olabilir. Eş koşullarda kıyaslamak için her iki senaryoda da enerji üretimini ve tedarikini hesaba kat.");
    }
    if (new Set(electric.map((p) => p.gridScope)).size > 1) notes.push("A ve B’nin elektrik faktörü kapsamları farklı.");
    if (a.profile.distance !== b.profile.distance || a.profile.occupancy !== b.profile.occupancy) {
      notes.push("Ömür mesafesi veya doluluk farklı. Ulaşım hizmeti için araç-km ve yolcu-km birimlerini inceleyin.");
    }
    if (a.profile.year !== b.profile.year || a.profile.annualKm !== b.profile.annualKm) {
      notes.push("Aynı sürüş mesafesi iki senaryoda farklı takvim tarihlerine karşılık gelebilir.");
    }
    if (electric.some(icct)) notes.push("ICCT faktörü ilk bataryanın ömür sonunu içerir. Bu kalem başlangıç noktasına gömülüdür.");
    if (a.profile.allocation !== b.profile.allocation) notes.push("Geri dönüşüm tahsis yöntemleri farklı. Brüt ve net toplamları birlikte inceleyin.");
    if ([a.profile, b.profile].some(reuse)) notes.push("İkinci kullanım sistemi araç ömrü sonuna yeni depolama karşı olgusunu ekler. Yalnız araç sınırındaki senaryoyla kapsamı farklıdır.");
    return notes.join(" ") || "Sonuçlar seçilen araçlara, mesafeye ve enerji varsayımlarına göre hesaplanır.";
  }

  function showResults() {
    const a = M.simulate(state.A, regional);
    const b = M.simulate(state.B, regional);
    const crossing = M.crossings(a, b);
    const yearly = { A: M.timeline(a), B: M.timeline(b) };
    latest = { a, b, crossing, yearly };
    const difference = b.gKm - a.gKm;
    by("compare-difference").textContent = Math.abs(difference) < 0.05
      ? "İki senaryonun kilometre başına emisyonu yaklaşık eşit."
      : `Senaryo ${difference > 0 ? "A" : "B"}, kilometre başına ${format(Math.abs(difference), 1)} g CO₂e daha düşük.`;
    by("lab-metrics").replaceChildren(
      stat("A · " + a.profile.name, format(a.total) + " t CO₂e", format(a.gKm, 1) + " g CO₂e/km"),
      stat("B · " + b.profile.name, format(b.total) + " t CO₂e", format(b.gKm, 1) + " g CO₂e/km"),
    );
    by("lab-scope").textContent = scopeNotes(a, b);
    const details = M.stages.filter(([key]) => !key.startsWith("reuse") || [a.profile, b.profile].some(reuse))
      .map(([key, label, color]) => tableRow(label, [format(a.values[key]), format(b.values[key])], color));
    if ([a.profile, b.profile].some(inventory)) {
      const batteryStages = [
        ["extraction", "Batarya · çıkarım"], ["refining", "Batarya · rafinasyon"], ["cells", "Batarya · hücre"], ["pack", "Batarya · paket ve lojistik"],
      ].map(([key, label]) => {
        const subtotals = [a.profile, b.profile].map((p) => inventory(p) ? format(p[key] * p.capacity / 1000) : "—");
        return tableRow(label + " (alt kalem)", subtotals);
      });
      details.splice(3, 0, ...batteryStages);
    }
    const measures = [
      ["Brüt toplam (t CO₂e/araç)", a.gross, b.gross],
      ["Net toplam (t CO₂e/araç)", a.total, b.total],
      ["Yaşam döngüsü (g CO₂e/yolcu-km)", a.passengerKm, b.passengerKm],
      ["Filo net toplamı (t CO₂e)", a.fleetTonnes, b.fleetTonnes],
      ["Ömür boyu şarj (kWh)", a.values.power, b.values.power],
      ["Ömür boyu benzin (L)", a.values.litres, b.values.litres],
    ];
    by("lab-stages").replaceChildren(...details, ...measures.map(([label, first, second]) => tableRow(label, [format(first), format(second)])));
    const rows = keys.flatMap((key) => {
      const first = make("tr", undefined, "group-row");
      const heading = make("th", key + " · " + state[key].name);
      heading.colSpan = 4;
      first.append(heading);
      return [first, ...yearly[key].map((p) => tableRow(p.event, [format(p.year, 3), format(p.km, 1), format(p.total)]))];
    });
    by("lab-years").replaceChildren(...rows);

    const highlights = [];
    if (crossing.equal) highlights.push("İki aracın birikimli emisyonu karşılaştırılan mesafe boyunca eşit.");
    else if (!crossing.events.length) highlights.push("Karşılaştırılan mesafe boyunca emisyon sıralaması değişmiyor.");
    for (const event of crossing.events) {
      const after = event.next === -1 ? " Sonrasında A’nın emisyonu daha düşük." : event.next === 1 ? " Sonrasında B’nin emisyonu daha düşük." : "";
      const type = event.type === "step" ? "Yenileme veya ömür sonu adımında sıralama değişir." : "Birikimli emisyonlar eşitlenir.";
      highlights.push(format(event.km, 0) + " km · " + type + after);
    }
    by("crossing-note").replaceChildren(...highlights.map((line) => make("p", line)));
    const chart = by("lab-chart");
    chart.setAttribute("aria-label", `A ${format(a.total)} ton, B ${format(b.total)} ton. ${highlights.join(" ")}`);
    drawTimeline();
    showUncertainty();
  }

  function drawTimeline() {
    if (!latest) return;
    const canvas = by("lab-chart");
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width < 110 || height < 60) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.font = "13px Bahnschrift, Segoe UI, sans-serif";
    const outcomes = [...latest.yearly.A, ...latest.yearly.B].map((p) => p.total);
    const min = Math.min(0, ...outcomes);
    const max = Math.max(min + 1, ...outcomes);
    const distance = Math.max(state.A.distance, state.B.distance);
    const right = Math.max(27, context.measureText(format(distance, 0)).width / 2 + 5);
    const left = Math.max(45, context.measureText(format(max, 1)).width + 15, context.measureText(format(min, 1)).width + 15);
    const x = (value) => left + value / distance * (width - left - right);
    const y = (value) => height - 22 - (value - min) / (max - min) * (height - 45);
    context.fillStyle = chartColor("--muted");
    context.fillText("t CO₂e", 2, 13);
    for (let i = 0; i <= 5; i++) {
      const value = min + (max - min) * i / 5;
      context.strokeStyle = chartColor("--chart-grid");
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(left, y(value));
      context.lineTo(width - right, y(value));
      context.stroke();
      context.textAlign = "right";
      context.fillText(format(value, 1), left - 7, y(value) + 4);
    }
    const steps = width < 440 ? 2 : 4;
    for (let i = 0; i <= steps; i++) {
      const value = distance * i / steps;
      context.textAlign = "center";
      context.fillText(format(value, 0), x(value), height - 4);
    }
    for (const [key, series] of [["A", latest.a], ["B", latest.b]]) {
      const limit = series.profile.distance;
      const checkpoints = latest.yearly[key];
      const interpolate = Array.from({ length: 50 }, (_, index) => {
        const km = limit * (index + 1) / 51;
        return { km, total: series.cumulative(km) };
      });
      const points = [...checkpoints, ...interpolate.filter((p) => !checkpoints.some((q) => p.km === q.km))]
        .sort((a, b) => a.km - b.km);
      context.beginPath();
      points.forEach((point, index) => context[index ? "lineTo" : "moveTo"](x(point.km), y(point.total)));
      context.strokeStyle = colors[key];
      context.lineWidth = 2.7;
      context.stroke();
      context.fillStyle = colors[key];
      const end = points.at(-1);
      context.fillRect(x(end.km) - 3, y(end.total) - 3, 6, 6);
    }
    context.setLineDash([4, 4]);
    context.strokeStyle = chartColor("--chart-marker");
    context.lineWidth = 1;
    for (const item of latest.crossing.events) {
      context.beginPath();
      context.moveTo(x(item.km), 22);
      context.lineTo(x(item.km), height - 22);
      context.stroke();
    }
    context.setLineDash([]);
  }

  function updateEditor() {
    const profile = draft();
    for (const { control } of fields.values()) control.removeAttribute("aria-invalid");
    const error = M.validate(profile);
    displayValidation(error);
    if (error) return;
    state[active] = profile;
    storeState();
    showResults();
  }

  function histogram(outputs) {
    const min = outputs[0];
    const max = outputs.at(-1);
    const bins = Array.from({ length: min === max ? 1 : 18 }, () => 0);
    for (const value of outputs) {
      const index = min === max ? 0 : Math.min(bins.length - 1, Math.floor(bins.length * (value - min) / (max - min)));
      bins[index]++;
    }
    const tallest = Math.max(...bins);
    const body = make("div", undefined, "histogram-bars");
    body.setAttribute("aria-hidden", "true");
    for (const value of bins) {
      const bin = make("span");
      bin.style.height = value / tallest * 100 + "%";
      bin.title = value + " örnek";
      body.append(bin);
    }
    const axis = make("div", undefined, "histogram-axis");
    axis.append(make("span", format(min) + " t CO₂e"), make("span", format(max) + " t CO₂e"));
    return [body, axis];
  }

  function showUncertainty() {
    if (!latest) return;
    const data = new FormData(uncertaintyForm);
    const warning = by("uncertainty-status");
    if (!uncertaintyForm.checkValidity()) {
      warning.textContent = "Yüzdeler 0–100, tohum 0–4.294.967.295 olmalı. Son geçerli simülasyon gösteriliyor.";
      return;
    }
    warning.textContent = "";
    const spreads = { grid: Number(data.get("grid")), consumption: Number(data.get("consumption")), battery: Number(data.get("battery")) };
    const seed = Number(data.get("seed"));
    const scenario = data.get("scenario");
    const output = M.uncertainty(state[scenario], regional, spreads, seed);
    uncertaintyResult = { scenario, seed, spreads, ...output };
    by("percentiles").replaceChildren(
      stat("P05", format(output.p05) + " t", "Alt yüzdelik"),
      stat("P50", format(output.p50) + " t", "Medyan"),
      stat("P95", format(output.p95) + " t", "Üst yüzdelik"),
    );
    by("histogram").replaceChildren(...histogram(output.outputs));
    const names = { grid: "Şebeke yoğunluğu", consumption: "Şarj tüketimi", battery: "Batarya faktörü" };
    by("sensitivity-lab").replaceChildren(...output.sensitivity.map((row) =>
      tableRow(names[row.key], [row.low, row.high, row.impact].map((value) => format(value) + " t"))));
  }

  const demoCharge = `saat;kWh;gCO2e/kWh;uygun
0;0;350;1
1;0;330;1
2;0;310;1
3;0;320;1
4;0;365;1
5;0;390;1
6;0;425;0
17;0;575;0
18;7;610;1
19;7;580;1
20;7;540;1
21;7;490;1
22;0;460;1
23;0;420;1`;

  function parseCharge(input) {
    const seen = new Set();
    const lines = input.trim().split(/\r?\n/).filter((row) => row.trim());
    if (/^saat\s*;/i.test(lines[0] || "")) lines.shift();
    if (!lines.length || lines.length > 24) throw new Error("Bir günlük 1–24 saatlik kayıt girin.");
    return lines.map((line, index) => {
      const parts = line.split(";").map((item) => item.trim());
      const [rawHour, rawEnergy, rawFactor, available] = parts;
      const hour = Number(rawHour);
      const energy = carbon.readNumber(rawEnergy || "");
      const factor = carbon.readNumber(rawFactor || "");
      if (parts.length !== 4 || !/^\d{1,2}$/.test(rawHour) || hour > 23 || seen.has(hour)
        || !(energy >= 0 && energy <= 1000) || !(factor >= 0 && factor <= 3000) || !["0", "1"].includes(available)) {
        throw new Error(`Veri satırı ${index + 1} geçersiz. Saatler benzersiz, enerji 0–1.000 ve faktör 0–3.000 olmalı.`);
      }
      seen.add(hour);
      return { hour, energy, factor, available: available === "1" };
    });
  }

  function showCharge() {
    const data = new FormData(chargeForm);
    const error = by("charge-error");
    try {
      if (!chargeForm.checkValidity()) throw new Error("0,1–1.000 kW arasında güç sınırı ve saatlik veri girin.");
      const power = Number(data.get("power"));
      const factorType = data.get("factorType");
      charge = { ...M.chargePlan(parseCharge(data.get("rows")), power), power, factorType };
      by("charge-results").hidden = false;
      error.hidden = true;
    } catch (reason) {
      charge = null;
      by("charge-results").hidden = true;
      error.hidden = false;
      error.textContent = reason.message;
      return;
    }
    by("charge-metrics").replaceChildren(
      stat("Mevcut plan", format(charge.before, 3) + " kg", format(charge.meanBefore, 1) + " g CO₂e/kWh"),
      stat("Optimize plan", format(charge.after, 3) + " kg", format(charge.meanAfter, 1) + " g CO₂e/kWh"),
      stat("Hesaplanan fark", format(charge.before - charge.after, 3) + " kg", format(charge.energy, 2) + " kWh iki planda da sabit"),
    );
    by("charge-scope").textContent = charge.factorType === "average"
      ? "Ortalama saatlik faktörlerle atfedilen potansiyel fark. Sistemce fiilen önlenen emisyon için uygun marjinal veriye ihtiyaç vardır."
      : "Marjinal faktörlerle koşullu tahmin. Sonuç verilen veriye ve ek yükün üretimi nasıl etkilediği varsayımına bağlıdır.";
    by("charge-rows").replaceChildren(...charge.rows.map((row) =>
      tableRow(String(row.hour).padStart(2, "0") + ":00" + (row.available ? "" : " · uygun değil"), [format(row.factor), format(row.energy), format(row.planned)])));
  }

  function csvCell(value) {
    if (typeof value === "number") return formatCsv.format(value);
    const str = String(value ?? "");
    const safe = /^[\s\uFEFF]*[=+@-]/.test(str) ? "'" + str : str;
    return '"' + safe.replace(/"/g, '""') + '"';
  }

  function download(name, body, type) {
    const link = make("a");
    const url = URL.createObjectURL(new Blob([body], { type }));
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function downloadCsv(name, rows) {
    download(name, "\ufeff" + rows.map((row) => row.map(csvCell).join(";")).join("\r\n"), "text/csv;charset=utf-8");
  }

  function saveCsv() {
    if (!latest) return;
    const rows = [["Bölüm", "Senaryo", "Kalem", "Değer", "Birim / not"]];
    for (const key of keys) {
      const result = key === "A" ? latest.a : latest.b;
      for (const [field, value] of Object.entries(result.profile)) rows.push(["Girdi", key, fieldNames[field], value, field]);
      for (const [name, label] of M.stages) rows.push(["Envanter", key, label, result.values[name], stagesUnits]);
      rows.push(["Özet", key, "Brüt toplam", result.gross, stagesUnits],
        ["Özet", key, "Net toplam", result.total, stagesUnits],
        ["Özet", key, "Filo net toplamı", result.fleetTonnes, stagesUnits],
        ["Özet", key, "Yaşam döngüsü", result.gKm, "g CO₂e/araç-km"],
        ["Özet", key, "Yolcu başına", result.passengerKm, "g CO₂e/yolcu-km"],
        ["Özet", key, "Kullanılan batarya faktörü", result.factor, batteryUnit]);
      for (const row of latest.yearly[key]) {
        const group = "Zaman çizelgesi " + row.event;
        rows.push([group, key, "Yıl", row.year, ""], [group, key, "Mesafe", row.km, "km"],
          [group, key, "Birikimli ayak izi", row.total, stagesUnits],
          [group, key, "Şebeke faktörü", row.factor, gridUnit],
          [group, key, "Birikimli sayaç enerjisi", row.power, "kWh"]);
      }
    }
    rows.push(["Kapsam", "", by("lab-scope").textContent, "", ""]);
    for (const event of latest.crossing.events) rows.push(["Başabaş", "", event.type, event.km, "km"]);
    if (uncertaintyResult) {
      const { scenario, seed, p05, p50, p95, spreads } = uncertaintyResult;
      rows.push(["Belirsizlik", scenario, "Tohum", seed, ""], ["Belirsizlik", scenario, "Örnek sayısı", 1500, ""],
        ["Belirsizlik", scenario, "P05", p05, stagesUnits], ["Belirsizlik", scenario, "P50", p50, stagesUnits],
        ["Belirsizlik", scenario, "P95", p95, stagesUnits]);
      for (const [name, value] of Object.entries(spreads)) rows.push(["Belirsizlik", scenario, "Göreli aralık ± " + name, value, "%"]);
    }
    downloadCsv("karbon-dongusu-deney.csv", rows);
  }

  function saveCharge() {
    if (!charge) return;
    const metadata = [
      ["Güç sınırı (kW)", charge.power], ["Faktör türü", charge.factorType === "average" ? "Ortalama" : "Marjinal"],
      ["Toplam sayaç enerjisi (kWh)", charge.energy], ["Önce (kg CO₂e)", charge.before], ["Sonra (kg CO₂e)", charge.after],
    ];
    downloadCsv("karbon-dongusu-saatlik-plan.csv", [
      ...metadata, [], ["Saat", "Faktör (g CO₂e/kWh)", "Uygun", "Önce (kWh)", "Sonra (kWh)"],
      ...charge.rows.map((row) => [row.hour, row.factor, row.available ? 1 : 0, row.energy, row.planned]),
    ]);
  }

  editor.addEventListener("submit", (event) => event.preventDefault());
  editor.addEventListener("input", updateEditor);
  document.querySelectorAll("[data-edit]").forEach((button) => button.addEventListener("click", () => {
    active = button.dataset.edit;
    fillEditor();
  }));
  by("lab-preset").addEventListener("change", (event) => {
    const example = M.examples[event.target.value];
    if (!example) return;
    state[active] = copy(example);
    fillEditor();
    storeState();
    showResults();
  });
  uncertaintyForm.addEventListener("submit", (e) => e.preventDefault());
  uncertaintyForm.addEventListener("input", showUncertainty);
  chargeForm.addEventListener("submit", (e) => { e.preventDefault(); showCharge(); });
  by("charge-example").addEventListener("click", () => {
    chargeForm.elements.rows.value = demoCharge;
    chargeForm.elements.power.value = 7.4;
    chargeForm.elements.factorType.value = "average";
    showCharge();
  });
  by("charge-export").addEventListener("click", saveCharge);
  by("lab-csv").addEventListener("click", saveCsv);
  by("lab-json").addEventListener("click", () => download("karbon-dongusu-senaryolar.json",
    JSON.stringify({ version: 1, scenarios: state }, null, 2), "application/json;charset=utf-8"));
  by("lab-import").addEventListener("click", () => by("import-file").click());
  by("import-file").addEventListener("change", async (event) => {
    const input = event.target;
    const file = input.files[0];
    if (!file) return;
    const status = by("export-status");
    try {
      if (file.size > 100000) throw new Error("Yedek 100 KB sınırını aşıyor.");
      restoreProject(JSON.parse(await file.text()));
      status.textContent = "A ve B senaryoları yedekten yüklendi.";
      fillEditor();
      storeState();
      showResults();
    } catch (error) {
      status.textContent = "Yedek açılamadı. " + error.message;
    }
    input.value = "";
  });
  by("print-lab").addEventListener("click", () => window.print());
  function revealSection(hash) {
    const section = document.getElementById(hash.slice(1));
    const drawer = section?.closest(".compare-drawer");
    if (!drawer) return;
    drawer.open = true;
    if (section !== drawer) requestAnimationFrame(() => section.scrollIntoView());
  }
  window.addEventListener("hashchange", () => revealSection(location.hash));
  document.querySelector('.compare-chart-heading a[href="#ayarlar"]').addEventListener("click", () => revealSection("#ayarlar"));
  revealSection(location.hash);
  if ("ResizeObserver" in window) new ResizeObserver(drawTimeline).observe(by("timeline-chart-wrap"));
  else window.addEventListener("resize", drawTimeline);
  buildEditor();
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) restoreProject(JSON.parse(saved));
  } catch { /* Yedek okunamazsa yerel örneklerle başlanır. */ }
  loadTransfer();
  fillEditor();
  storeState();
  showResults();
  chargeForm.elements.rows.value = demoCharge;
  showCharge();
})();
