(() => {
  "use strict";

  const model = window.CarbonModel;
  const field = (id) => document.getElementById(id);
  const setText = (id, value) => { field(id).textContent = value; };
  const form = field("scenario-form");
  const canvas = field("chart");
  const preset = field("preset");
  const chartStyle = getComputedStyle(document.documentElement);
  const chartColor = (name) => chartStyle.getPropertyValue(name).trim();
  const formatters = new Map();
  const presetKeys = Object.keys(model.presets.turkey);
  const distanceInputs = ["distance", "annualKm"];
  let current;
  let selectedStage = "";

  function number(value, digits = 1, minimum = 0) {
    const key = `${digits}:${minimum}`;
    if (!formatters.has(key)) {
      formatters.set(key, new Intl.NumberFormat("tr-TR", {
        maximumFractionDigits: digits, minimumFractionDigits: minimum,
      }));
    }
    return formatters.get(key).format(value);
  }

  function result(id, value, unit = "") {
    const target = field(id);
    target.textContent = value;
    if (unit) {
      const suffix = document.createElement("small");
      suffix.textContent = unit;
      target.append(suffix);
    }
  }

  function conditionalField(id, visible) {
    field(id).disabled = !visible;
    field(id).closest("label").hidden = !visible;
  }

  function readInputs() {
    const usesBattery = field("measurement").value === "battery";
    const customGrid = field("grid").value === "custom";
    const customBattery = field("chemistry").value === "custom";
    conditionalField("efficiency", usesBattery);
    conditionalField("customGrid", customGrid);
    conditionalField("region", !customBattery);
    conditionalField("batteryFactor", customBattery);

    let firstError;
    const inputs = {};
    for (const key of presetKeys) {
      const control = form.elements.namedItem(key);
      const range = model.limits[key];
      if (!range) {
        inputs[key] = key === "replacement" ? Number(control.value) : control.value;
        continue;
      }
      const value = model.readNumber(control.value, distanceInputs.includes(key));
      const invalid = !control.disabled && !(value >= range[0] && value <= range[1]);
      if (invalid) {
        control.setAttribute("aria-invalid", "true");
        control.setAttribute("aria-describedby", "form-error");
        firstError ??= `${control.closest("label").firstElementChild.textContent} için ${number(range[0])} ile ${number(range[1])} arasında bir değer girin.`;
      } else {
        control.removeAttribute("aria-invalid");
        control.removeAttribute("aria-describedby");
      }
      inputs[key] = value;
    }
    if (!firstError && inputs.annualKm > inputs.distance) {
      field("annualKm").setAttribute("aria-invalid", "true");
      field("annualKm").setAttribute("aria-describedby", "form-error");
      firstError = "Yıllık mesafe, ömür mesafesini aşamaz.";
    }
    setText("grid-note", model.grids[inputs.grid].note);
    setText("battery-note", customBattery
      ? "Kendi üretim faktörünüzü girin. Başlangıç değeri rapordaki örnek varsayımdır."
      : `${model.batteryFactors[inputs.chemistry][inputs.region]} kg CO₂e/kWh · ICCT 2025, batarya ömür sonu dahil`);
    setText("retirement-note", customBattery
      ? "Değişen paket dahil tüm toplama, söküm ve geri dönüşüm işlemlerini girin. İkame kredisi düşülmez."
      : "Araç gövdesi ve diğer parçaların işlemlerini girin. ICCT faktörü bataryanın ömür sonunu zaten kapsar.");
    field("form-error").hidden = !firstError;
    setText("form-error", firstError || "");
    return firstError ? null : inputs;
  }

  function displayMetrics(inputs, data) {
    result("total", number(data.total, 2, 2), "t CO₂e");
    result("intensity", number(data.intensity, 1, 1), "g CO₂e/km");
    result("annual", number(data.chargeAnnual.kilograms, 1), "kg CO₂e");
    setText("life-caption", `${number(inputs.distance, 1)} km ömür mesafesi`);
    setText("annual-caption", `${number(data.chargeAnnual.energy)} kWh/yıl sayaç enerjisi`);
    if (data.percentSaving === null) {
      result("difference", "—");
      setText("difference-caption", "Benzinli toplamı sıfır");
      return;
    }
    result("difference", `%${number(Math.abs(data.percentSaving), 1)}`);
    setText("difference-caption", Math.abs(data.percentSaving) < .05 ? "Yaklaşık eşit" :
      `${data.percentSaving > 0 ? "Daha düşük" : "Daha yüksek"} · ${number(Math.abs(data.petrolTotal - data.total), 2)} t CO₂e`);
  }

  function displayStages(data) {
    const donut = document.querySelector(".donut");
    const list = data.stages.filter((stage, index) => index !== 5 || stage.amount > 0);
    if (!list.some((stage) => stage.label === selectedStage && stage.amount > 0)) selectedStage = "";
    const shareOf = (stage) => data.total ? 100 * stage.amount / data.total : 0;
    const buttons = new Map();

    function refreshRing() {
      let cumulative = 0;
      const segments = [];
      const selected = list.find((stage) => stage.label === selectedStage);
      for (const stage of list) {
        const next = Math.min(100, cumulative + shareOf(stage));
        if (next > cumulative) {
          const color = !selected || selected === stage ? stage.color : "#e2e8f2";
          segments.push(`${color} ${cumulative}% ${next}%`);
        }
        cumulative = next;
        buttons.get(stage.label).setAttribute("aria-pressed", String(selected === stage));
      }
      donut.style.setProperty("--segments", segments.join(", ") || "#e2e8f2 0% 100%");
      setText("donut-label", selected?.label ?? "Toplam");
      setText("donut-total", number(selected?.amount ?? data.total, 2, 2));
    }

    const rows = list.map((stage) => {
      const share = shareOf(stage);
      const row = document.createElement("li");
      row.className = "stage";
      const control = document.createElement("button");
      control.type = "button";
      control.className = "stage-control";
      control.style.setProperty("--stage-color", stage.color);
      control.style.setProperty("--stage-share", `${share}%`);
      const swatch = document.createElement("i");
      swatch.setAttribute("aria-hidden", "true");
      const label = document.createElement("span");
      label.textContent = stage.label;
      const amount = document.createElement("strong");
      amount.textContent = number(stage.amount, 2, 2);
      const fraction = document.createElement("small");
      fraction.textContent = `%${number(share, 1)}`;
      const scale = document.createElement("span");
      scale.className = "stage-scale";
      scale.setAttribute("aria-hidden", "true");
      control.setAttribute("aria-label", `${stage.label}, ${amount.textContent} t CO₂e, toplamın yüzde ${number(share, 1)}’i`);
      control.addEventListener("click", () => {
        selectedStage = selectedStage === stage.label ? "" : stage.label;
        refreshRing();
      });
      control.append(swatch, label, amount, fraction, scale);
      row.append(control);
      buttons.set(stage.label, control);
      return row;
    });
    field("stages").replaceChildren(...rows);
    refreshRing();
    const largest = list.reduce((best, item) => item.amount > best.amount ? item : best);
    setText("driver-title", data.total ? largest.label : "Toplam emisyon sıfır");
    setText("driver-note", data.total
      ? `${number(largest.amount, 2)} t CO₂e ile toplamın %${number(100 * largest.amount / data.total, 1)}’ini oluşturan en büyük kalem.`
      : "Bu senaryonun tüm emisyon girdileri sıfır.");
  }

  function displayComparison(inputs, data) {
    const { kind, km } = data.breakeven;
    let heading;
    let note;
    if (kind === "equal") {
      heading = "Her mesafede eşit";
      note = "Üretim ve kullanım değerleri aynı.";
    } else if (kind === "no-crossing") {
      heading = "Oluşmaz";
      note = "Kullanımdaki fark, elektriklinin başlangıç emisyonunu dengelemiyor.";
    } else if (kind === "electric-start") {
      heading = "Başlangıçtan düşük";
      note = "Elektrikli aracın başlangıç emisyonu daha düşük ve avantajı sürüyor.";
    } else {
      heading = `${number(km, 0)} km`;
      const winner = kind === "electric" ? "Elektrikli" : "Benzinli";
      const years = km / inputs.annualKm;
      if (km > inputs.distance) {
        note = `${winner} araç, seçilen ömür mesafesi aşıldığında öne geçer.`;
      } else if (km === 0) {
        note = `İki araç başlangıçta eşit. Sürüş başladığında ${winner.toLocaleLowerCase("tr")} araç öne geçer.`;
      } else {
        note = `Yaklaşık ${number(years, 2)} yıl sonra ${winner.toLocaleLowerCase("tr")} araç öne geçer.`;
      }
    }
    setText("breakeven", heading);
    setText("breakeven-note", note);
    setText("petrol-total", `${number(data.petrolTotal, 2, 2)} t CO₂e`);

    let scopeNote = "Yakıt ve elektrik tedarik sınırları eşleştiğinde iki araç doğrudan karşılaştırılabilir.";
    if (inputs.grid.startsWith("tr")) {
      scopeNote = "Türkiye dağıtım faktörü tüketim noktasını, benzinli girdi ise kuyudan tekerleğe (WTW) yakıt zincirini temsil eder. Bu karşılaştırma senaryoya özgüdür.";
    } else if (inputs.grid === "sample") {
      scopeNote = "Bu senaryoda 500 g CO₂e/kWh, tüm elektrik tedarik zinciri için rapordaki varsayımsal WTW değeridir.";
    }
    setText("scope-note", scopeNote);
    const comparisonNote = "Grafikte başlangıç üretimi ve enerji kullanımı yer alır. Yaşam döngüsü toplamlarına bakım, varsa batarya değişimi ve ömür sonu da eklenir.";
    setText("comparison-note", data.batteryIncludesRetirement
      ? `${comparisonNote} Bu senaryoda ilk bataryanın ömür sonu, ICCT faktörüyle başlangıç değerinde yer alır.`
      : comparisonNote);
    canvas.setAttribute("aria-label", `Üretim ve enerji grafiği. Başabaş: ${heading}. Ömür mesafesinde elektrikli ${number(data.evProduction + data.charge.kilograms / 1000, 2)}, benzinli ${number(inputs.petrolProduction + data.petrolEnergy, 2)} ton CO₂e.`);
  }

  function displaySensitivity(inputs, data) {
    const scenarios = [
      ["Düşük yoğunluk (örnek)", 100],
      ["Düşük karbon (örnek)", 250],
      ["Türkiye dağıtım (2024)", 462],
      ["Türkiye dağıtım (2023)", 469],
      ["Yoğun karbon (örnek)", 750],
    ];
    if (!scenarios.some(([, factor]) => factor === data.factor)) {
      scenarios.push(["Seçili senaryo", data.factor]);
      scenarios.sort((first, second) => first[1] - second[1]);
    }
    const rows = scenarios.map(([label, factor]) => {
      const charge = model.charging(data.meterConsumption, factor, inputs.annualKm);
      const row = document.createElement("tr");
      const title = document.createElement("th");
      title.scope = "row";
      const isCurrent = factor === data.factor;
      if (isCurrent) row.className = "current-factor";
      title.textContent = isCurrent && label !== "Seçili senaryo" ? label + " · seçili" : label;
      row.append(title);
      for (const value of [number(factor, 3), number(charge.gramsPerKm, 1, 1), number(charge.kilograms, 1, 1)]) {
        const item = document.createElement("td");
        item.textContent = value;
        row.append(item);
      }
      return row;
    });
    field("sensitivity").replaceChildren(...rows);
  }

  function drawChart() {
    if (!current) return;
    const { inputs, data } = current;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const scale = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.font = "13px Bahnschrift, Segoe UI, sans-serif";
    ctx.fillStyle = chartColor("--muted");

    const evEnd = data.evProduction + data.charge.kilograms / 1000;
    const petrolEnd = inputs.petrolProduction + data.petrolEnergy;
    const maximum = Math.max(evEnd, petrolEnd, 1);
    const order = Math.pow(10, Math.floor(Math.log10(maximum / 4)));
    const base = maximum / (4 * order);
    const interval = [1, 2, 2.5, 5, 10].find((candidate) => candidate >= base) * order;
    const ceiling = Math.ceil(maximum / interval) * interval;
    const left = Math.max(52, ctx.measureText(number(ceiling, 2)).width + 16);
    const right = Math.max(28, ctx.measureText(number(inputs.distance, 0)).width / 2 + 5);
    const top = 27;
    const bottom = height - 25;
    const x = (km) => left + (width - left - right) * km / inputs.distance;
    const y = (amount) => bottom - (bottom - top) * amount / ceiling;

    ctx.textAlign = "left";
    ctx.fillText("t CO₂e", 2, 14);
    ctx.textAlign = "right";
    ctx.strokeStyle = chartColor("--chart-grid");
    ctx.lineWidth = 1;
    for (let step = 0; step <= Math.round(ceiling / interval); step += 1) {
      const value = step * interval;
      ctx.beginPath();
      ctx.moveTo(left, y(value));
      ctx.lineTo(width - right, y(value));
      ctx.stroke();
      ctx.fillText(number(value, 2), left - 9, y(value) + 4);
    }
    ctx.textAlign = "center";
    const steps = width < 390 ? 2 : 4;
    for (let step = 0; step <= steps; step += 1) {
      const km = inputs.distance * step / steps;
      ctx.fillText(number(km, inputs.distance < 20 ? 2 : 0), x(km), height - 5);
    }

    const crossing = data.breakeven.km;
    if (Number.isFinite(crossing) && crossing >= 0 && crossing <= inputs.distance) {
      ctx.strokeStyle = chartColor("--chart-marker");
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(x(crossing), top);
      ctx.lineTo(x(crossing), bottom);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    for (const [start, end, color] of [
      [data.evProduction, evEnd, chartColor("--series-ev")], [inputs.petrolProduction, petrolEnd, chartColor("--series-ice")],
    ]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x(0), y(start));
      ctx.lineTo(x(inputs.distance), y(end));
      ctx.stroke();
    }
    if (Number.isFinite(crossing) && crossing >= 0 && crossing <= inputs.distance) {
      const amount = data.evProduction + data.charge.gramsPerKm * crossing / 1000000;
      ctx.beginPath();
      ctx.arc(x(crossing), y(amount), 5, 0, 2 * Math.PI);
      ctx.fillStyle = "#fff";
      ctx.fill();
      ctx.strokeStyle = chartColor("--accent-dark");
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  function update() {
    const inputs = readInputs();
    field("export").disabled = !inputs;
    field("transfer-lab").disabled = !inputs;
    if (!inputs) {
      if (current) field("form-error").append(" Ekranda son geçerli hesap gösteriliyor.");
      return;
    }
    const data = model.calculate(inputs);
    current = { inputs, data };
    displayMetrics(inputs, data);
    displayStages(data);
    displayComparison(inputs, data);
    displaySensitivity(inputs, data);
    drawChart();
  }

  function loadPreset(key) {
    const inputs = model.presets[key];
    if (!inputs) return;
    preset.value = key;
    for (const [name, value] of Object.entries(inputs)) {
      form.elements.namedItem(name).value = typeof value === "number" ? String(value).replace(".", ",") : value;
    }
    update();
  }

  function download() {
    if (!current || field("export").disabled) return;
    const { inputs, data } = current;
    const rows = [
      ["Kalem", "Değer", "Birim / kapsam"],
      ["Senaryo", preset.selectedOptions[0].textContent],
      ["Ömür mesafesi", inputs.distance, "km"],
      ["Yıllık mesafe", inputs.annualKm, "km/yıl"],
      ["Tüketim ölçüm noktası", field("measurement").selectedOptions[0].textContent],
      ["Girilen tüketim", inputs.consumption, "kWh/100 km"],
      ["Şarj verimi", inputs.measurement === "battery" ? inputs.efficiency : "", "%"],
      ["Sayaç tüketimi", data.meterConsumption, "kWh/100 km"],
      ["Elektrik kaynağı", model.grids[inputs.grid].label],
      ["Elektrik faktörü", data.factor, "g CO₂e/kWh"],
      ["Elektrik ve yakıt karşılaştırma kapsamı", field("scope-note").textContent],
      ["Batarya kapasitesi", inputs.capacity, "kWh"],
      ["Batarya kimyası", field("chemistry").selectedOptions[0].textContent],
      ["Batarya üretim bölgesi", inputs.chemistry !== "custom" ? field("region").selectedOptions[0].textContent : ""],
      ["Batarya faktörü", data.batteryFactor, "kg CO₂e/kWh"],
      ...data.stages.map((stage) => [stage.label, stage.amount, "t CO₂e"]),
      ["Elektrikli yaşam döngüsü", data.total, "t CO₂e"],
      ["Elektrikli yaşam döngüsü yoğunluğu", data.intensity, "g CO₂e/km"],
      ["Yıllık şarj enerjisi", data.chargeAnnual.energy, "kWh"],
      ["Yıllık şarj emisyonu", data.chargeAnnual.kilograms, "kg CO₂e"],
      ["Benzinli üretimi", inputs.petrolProduction, "t CO₂e"],
      ["Benzinli yakıt faktörü", inputs.petrolUse, "g CO₂e/km, WTW"],
      ["Benzinli enerji kullanımı", data.petrolEnergy, "t CO₂e"],
      ["Benzinli bakım", inputs.petrolMaintenance, "t CO₂e"],
      ["Benzinli ömür sonu", inputs.petrolRetirement, "t CO₂e"],
      ["Benzinli yaşam döngüsü", data.petrolTotal, "t CO₂e"],
      ["Benzinliye göre azalma", data.percentSaving ?? "", "%"],
      ["Başabaş", data.breakeven.km ?? field("breakeven").textContent, data.breakeven.km !== undefined ? "km" : ""],
      ["Başabaş açıklaması", field("breakeven-note").textContent],
    ];
    const csv = rows.map((row) => row.map((cell) => {
      if (typeof cell === "number") return cell.toLocaleString("tr-TR", { useGrouping: false, maximumFractionDigits: 8 });
      return `"${cell.replace(/"/g, '""')}"`;
    }).join(";")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "karbon-dongusu-senaryosu.csv";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  form.addEventListener("submit", (event) => event.preventDefault());
  form.addEventListener("input", (event) => {
    if (event.target === preset) return;
    preset.value = "custom";
    update();
  });
  preset.addEventListener("change", () => loadPreset(preset.value));
  field("reset").addEventListener("click", () => loadPreset("turkey"));
  field("export").addEventListener("click", download);
  field("transfer-lab").addEventListener("click", () => {
    if (!current || field("transfer-lab").disabled) return;
    const { inputs, data } = current;
    const scope = inputs.grid === "sample" ? "wtw" : inputs.grid.startsWith("tr") ? "meter" : "custom";
    const payload = {
      ...inputs, meter: data.meterConsumption, factor: data.factor, batteryFactor: data.batteryFactor,
      includesRetirement: data.batteryIncludesRetirement, scope,
    };
    window.location.href = "laboratuvar.html#aktar=" + encodeURIComponent(JSON.stringify(payload));
  });
  function revealSettings(hash) {
    const group = field(hash.slice(1));
    if (group?.matches(".input-group")) group.open = true;
  }
  document.querySelectorAll(".scope-map nav a").forEach((link) => {
    link.addEventListener("click", () => revealSettings(link.hash));
  });
  window.addEventListener("hashchange", () => revealSettings(window.location.hash));
  revealSettings(window.location.hash);
  if ("ResizeObserver" in window) new ResizeObserver(drawChart).observe(canvas.parentElement);
  else window.addEventListener("resize", drawChart);
  loadPreset("turkey");
})();
