(() => {
  "use strict";

  const D = window.ProductionData;
  const M = window.ProductionModel;
  const by = id => document.getElementById(id);
  const number = (value, digits = 2) => value.toLocaleString("tr-TR", { maximumFractionDigits: digits });
  const kg = value => number(value) + " kg CO₂e";
  const tonnes = value => number(value / 1000) + " t CO₂e";
  const amount = value => value >= 1000 ? tonnes(value) : kg(value);
  const stageInfo = {
    raw: ["Hammadde", "Maden ve malzemeler", "Çelik, alüminyum, bakır, polimer ve diğer malzemelerin tedarik emisyonlarını kütle ve geri dönüştürülmüş payla hesapla.", ["steel", "aluminium", "materials", "battery"]],
    parts: ["Parça üretimi", "Parçalar ve batarya", "Malzemelerin nihai parçaya dönüşümü, tedarikçi elektriği ve batarya hücre/paket üretimi bu aşamaya girer.", ["battery", "lca"]],
    factory: ["Fabrika", "Nihai araç montajı", "Gövde birleştirme, kaynak, boya ve son montaj için elektrik, ısı ve doğrudan proses emisyonlarını ayrı hesapla.", ["lca", "volvoLca"]],
    delivery: ["Teslimat", "Fabrikadan kullanıcıya", "Araç kütlesi, taşıma mesafesi ve seçilen taşıma faktörünü çarparak lojistik emisyonunu bul.", ["transport"]],
    charge: ["Şarj ve kullanım", "İlk dolumdan ömür boyu şarja", "İlk şarj ile rutin şarj ayrı hesaplanır. Tek şarjı doluluk, verim, kaynak ve ortalama güç üzerinden simüle et.", ["grid", "charge"]],
  };
  const groups = { all: "Tüm araç", body: "Gövde ve şasi", motor: "Motor ve elektronik", battery: "Batarya", cabin: "Kabin ve camlar", wheels: "Tekerlek ve frenler", charge: "Şarj girişi" };
  const colors = ["#668b70", "#557c70", "#b48245", "#799bad", "#1e6c4b", "#9b7960", "#9ea9a3"];
  let state = M.scenario();
  let stage = "raw";
  let selected = "all";
  let result;
  let viewer;
  let bindings = [];

  function el(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function sourceLink(key) {
    const [label, url] = D.sources[key];
    const link = el("a", label);
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    return link;
  }

  function options(select, entries, value) {
    select.replaceChildren(...entries.map(([key, name]) => {
      const option = el("option", name);
      option.value = key;
      return option;
    }));
    select.value = value;
  }

  function selectField(label, entries, value, callback) {
    const field = el("label", undefined, "prod-field");
    const control = el("select");
    options(control, entries, value);
    control.addEventListener("change", () => callback(control.value));
    field.append(el("span", label), control);
    return field;
  }

  function numberInput(object, key, range, label, step = "any") {
    const input = el("input");
    input.type = "number";
    input.min = range[0]; input.max = range[1]; input.step = step;
    input.required = true;
    input.value = Number(object[key].toFixed(4));
    input.setAttribute("aria-label", label);
    input.addEventListener("input", () => {
      object[key] = input.valueAsNumber;
      render();
    });
    return input;
  }

  function field(label, key, unit = "", object = state, range = M.limits[key], note = "") {
    const wrapper = el("label", undefined, "prod-field");
    wrapper.append(el("span", label + (unit ? ` (${unit})` : "")), numberInput(object, key, range, label));
    if (note) wrapper.append(el("small", note));
    return wrapper;
  }

  function fields(...nodes) {
    const grid = el("div", undefined, "prod-fields");
    grid.append(...nodes);
    return grid;
  }

  function output(format, tag = "strong") {
    const node = el(tag, "—");
    bindings.push(() => { node.textContent = format(result); });
    return node;
  }

  function table(headers, rows) {
    const wrap = el("div", undefined, "prod-table-scroll");
    const table = el("table", undefined, "prod-table");
    const head = el("thead");
    const heading = el("tr");
    for (const title of headers) { const th = el("th", title); th.scope = "col"; heading.append(th); }
    head.append(heading);
    const body = el("tbody");
    for (const row of rows) {
      const tr = el("tr");
      row.forEach((item, index) => {
        const cell = el(index === 0 ? "th" : "td");
        if (index === 0) cell.scope = "row";
        cell.append(item instanceof Node ? item : document.createTextNode(item));
        tr.append(cell);
      });
      body.append(tr);
    }
    table.append(head, body); wrap.append(table);
    return wrap;
  }

  function gridFields(label, key) {
    const entry = Object.entries(D.grids).find(([, grid]) => grid.factor === state[key]);
    const select = selectField(label, [...Object.entries(D.grids).map(([id, grid]) => [id, grid.label]), ["custom", "Özel faktör"]], entry?.[0] || "custom", value => {
      if (value !== "custom") { state[key] = D.grids[value].factor; buildPanel(); }
    });
    const intensity = field("Elektrik faktörü", key, "g CO₂e/kWh");
    const note = el("small", entry?.[1].note || "Özel senaryo faktörü; kapsamını kullanılan kaynağa göre değerlendirin.");
    if (entry?.[1].source) note.append(" ", sourceLink(entry[1].source));
    intensity.append(note);
    intensity.querySelector("input").addEventListener("input", () => { select.querySelector("select").value = "custom"; note.textContent = "Özel senaryo faktörü; kapsamını kullanılan kaynağa göre değerlendirin."; });
    return [select, intensity];
  }

  function metric(label, value) {
    const box = el("div");
    box.append(el("span", label), typeof value === "string" ? el("strong", value) : value);
    return box;
  }

  function measures(...items) {
    const row = el("div", undefined, "session-metrics");
    row.append(...items);
    return row;
  }

  function rawPanel(panel) {
    panel.append(el("h3", "Malzeme envanteri"), el("p", "Birincil ve geri dönüştürülmüş malzemelerin kg başına kaynaklı veya örnek faktörlerini düzenleyebilirsin. Bileşenlerin kütleleri ve geri dönüştürülmüş payları Parça üretimi aşamasındadır."));
    const rows = Object.entries(D.materials).map(([key, material]) => [material.label,
      output(r => number(r.components.flatMap(part => part.rows).filter(row => row.material === key).reduce((sum, row) => sum + row.mass, 0)) + " kg"),
      numberInput(state.materials[key], "virgin", M.rowLimits.virgin, material.label + " birincil faktör"),
      numberInput(state.materials[key], "secondary", M.rowLimits.secondary, material.label + " ikincil faktör"),
      output(r => kg(r.components.flatMap(part => part.rows).filter(row => row.material === key).reduce((sum, row) => sum + row.kg, 0))),
      material.source ? sourceLink(material.source) : "Örnek varsayım",
    ]);
    panel.append(table(["Malzeme", "Kütle", "Birincil kg CO₂e/kg", "İkincil kg CO₂e/kg", "Emisyon", "Başlangıç verisi"], rows));
    for (const material of Object.values(D.materials)) if (material.note) panel.append(el("p", material.label + " · " + material.note, "field-note"));
    panel.append(el("h4", "Batarya hammaddesi"));
    if (state.batteryMode === "inventory") {
      panel.append(fields(field("Madencilik ve çıkarım", "extraction", "kg CO₂e/kWh"), field("Rafinasyon ve aktif malzeme", "refining", "kg CO₂e/kWh")), measures(metric("Batarya hammaddesi", output(r => kg(r.batteryRaw)))));
    } else {
      panel.append(el("p", "Seçili üretici/toplam faktöründe batarya hammadde ve hücre üretimi birlikte Parça üretimi aşamasına dahildir. Batarya envanteri seçerek ayrıştırabilirsin."));
    }
  }

  function batteryPanel(panel) {
    panel.append(el("h4", "Çekiş bataryası"), fields(
      field("Nominal kapasite", "nominal", "kWh"), field("Kullanılabilir kapasite", "usable", "kWh"), field("Paket kütlesi", "packMass", "kg"),
      selectField("Batarya veri yöntemi", [["inventory", "Aşamalı envanter"], ["reported", "Toplam üretim faktörü"]], state.batteryMode, value => { state.batteryMode = value; buildPanel(); }),
    ));
    if (state.batteryMode === "inventory") {
      panel.append(fields(...gridFields("Hücre fabrikası elektrik kaynağı", "batteryGrid"),
        field("Hücre elektriği", "cellElectricity", "kWh/kWh batarya"), field("Diğer hücre işlemleri", "cellOther", "kg CO₂e/kWh"),
        field("Paketleme", "packFactor", "kg CO₂e/kWh"), field("Madencilik ve çıkarım", "extraction", "kg CO₂e/kWh"), field("Rafinasyon", "refining", "kg CO₂e/kWh")));
      panel.append(measures(metric("Hammadde", output(r => kg(r.batteryRaw))), metric("Hücre üretimi", output(r => kg(r.batteryCell))), metric("Paketleme", output(r => kg(r.batteryPack)))));
    } else {
      panel.append(fields(field("Toplam batarya üretim faktörü", "batteryReportedFactor", "kg CO₂e/kWh", state, M.limits.batteryReportedFactor, "EX30 profillerinde üretici raporundan türetilir; diğer profillerde örnek girdi.")));
    }
    panel.append(measures(metric("Batarya toplamı", output(r => amount(r.batteryTotal))), metric("Nominal kWh başına", output(r => number(r.batteryTotal / state.nominal) + " kg CO₂e/kWh")), metric("Kullanılabilir menzil", output(r => number(r.fullRangeKm, 1) + " km"))));
  }

  function partsPanel(panel) {
    panel.append(el("h3", "Parça ve batarya üretimi"), el("p", "Parça kütlesi ve malzeme oranı, hammadde emisyonunu; işlem elektriği ise nihai parça imalatını değiştirir."));
    panel.append(fields(selectField("Parça seç", Object.entries(groups), selected, value => choosePart(value)), ...gridFields("Parça tedarikçisi elektriği", "partGrid")));
    const parts = state.components.filter(part => selected === "all" || D.components.find(t => t.id === part.id).view === selected);
    for (const part of parts) {
      const template = D.components.find(t => t.id === part.id);
      panel.append(el("h4", template.label), el("p", template.process, "field-note"));
      panel.append(table(["Malzeme", "Kütle (kg)", "Geri dönüştürülmüş (%)", "Hammadde emisyonu"], part.rows.map((row, index) => [D.materials[row.material].label,
        numberInput(row, "mass", M.rowLimits.mass, template.label + " " + D.materials[row.material].label + " kg"),
        numberInput(row, "recycled", M.rowLimits.recycled, template.label + " geri dönüştürülmüş pay"),
        output(r => kg(r.components.find(item => item.id === part.id).rows[index].kg)),
      ])));
      panel.append(fields(field("Tedarikçi işlem elektriği", "electricity", "kWh", part, M.rowLimits.electricity)), measures(
        metric("İşlem emisyonu", output(r => kg(r.components.find(item => item.id === part.id).processKg))),
        metric("Parça üretim toplamı", output(r => kg(r.components.find(item => item.id === part.id).total))),
      ));
    }
    if (selected === "all" || selected === "battery") batteryPanel(panel);
  }

  function factoryPanel(panel) {
    panel.append(el("h3", "Fabrika enerji envanteri"), el("p", "Tedarikçi parça ve batarya üretimi ayrı hesaplanır. Bu süreçler nihai araç fabrikasındaki örnek elektrik, ısı ve doğrudan işlem yükleridir."));
    panel.append(fields(...gridFields("Montaj tesisi elektrik kaynağı", "factoryGrid"), field("Isı kaynağı faktörü", "heatFactor", "kg CO₂e/kWh ısı")));
    panel.append(table(["İşlem", "Elektrik (kWh)", "Isı (kWh)", "Doğrudan kg CO₂e", "Toplam"], state.factory.map(process => [process.label,
      numberInput(process, "electricity", M.rowLimits.electricity, process.label + " elektrik"),
      numberInput(process, "heat", M.rowLimits.heat, process.label + " ısı"),
      numberInput(process, "direct", M.rowLimits.direct, process.label + " doğrudan emisyon"),
      output(r => kg(r.factory.find(item => item.id === process.id).total)),
    ])), measures(metric("Fabrika elektriği", output(r => kg(r.factory.reduce((sum, row) => sum + row.electricityKg, 0)))), metric("Isı enerjisi", output(r => kg(r.factory.reduce((sum, row) => sum + row.heatKg, 0)))), metric("Montaj toplamı", output(r => kg(r.assemblyKg)))));
  }

  function deliveryPanel(panel) {
    const mode = Object.entries(D.transportModes).find(([, info]) => info.factor === state.deliveryFactor);
    panel.append(el("h3", "Teslimat lojistiği"), el("p", "Mesafe × araç kütlesi (ton) × taşıma faktörü (g CO₂e/t-km). Bu örnekte yalnızca tamamlanmış aracın teslimatı hesaba katılır; hammadde tedarik lojistiği malzeme faktörünün kapsamına göre girilmelidir."));
    const select = selectField("Taşımacılık senaryosu", [...Object.entries(D.transportModes).map(([key, info]) => [key, info.label]), ["custom", "Özel faktör"]], mode?.[0] || "custom", value => {
      if (value !== "custom") { state.deliveryFactor = D.transportModes[value].factor; buildPanel(); }
    });
    const factor = field("Taşıma faktörü", "deliveryFactor", "g CO₂e/t-km");
    factor.querySelector("input").addEventListener("input", () => { select.querySelector("select").value = "custom"; });
    panel.append(fields(select, field("Teslimat mesafesi", "deliveryKm", "km"), factor), measures(metric("Hesaplanan araç kütlesi", output(r => number(r.mass, 1) + " kg")), metric("Teslimat izi", output(r => kg(r.delivery))), metric("İlk şarj öncesi", output(r => amount(r.beforeCharge)))));
  }

  function chargePanel(panel) {
    panel.append(el("h3", "İlk şarj ve sürüş ömrü"), el("p", "İlk dolum, boş kullanılabilir bataryadan teslimat doluluğuna kadar hesaplanır. Sayaç tüketimi ve net batarya tüketimi ayrılır."));
    panel.append(fields(...gridFields("İlk dolum enerji kaynağı", "firstGrid"), field("Teslimat doluluğu", "firstSoc", "%"), field("İlk dolum verimi", "firstEfficiency", "%"),
      field("Ömür mesafesi", "distance", "km"), field("Tüketim", "consumption", "kWh/100 km"),
      selectField("Tüketim ölçüm noktası", [["meter", "Sayaç / yayınlanmış WLTP"], ["battery", "Bataryadan net çekilen enerji"]], state.measurement, value => { state.measurement = value; buildPanel(); }),
      ...(state.measurement === "meter" ? [field("Referans şarj verimi", "referenceEfficiency", "%", state, M.limits.referenceEfficiency, "Yayınlanmış sayaç tüketimini batarya enerjisine çevirme varsayımı.")] : []),
      field("Ömür sonu doluluğu", "finalSoc", "%"), field("Bakım", "maintenanceKg", "kg CO₂e"), field("Söküm ve geri dönüşüm", "processingKg", "kg CO₂e"),
    ), measures(metric("İlk dolum enerjisi", output(r => number(r.cycle.first.meter) + " kWh")), metric("İlk dolum emisyonu", output(r => kg(r.cycle.first.kg))), metric("Yola çıkışa kadar", output(r => amount(r.ready)))));
    panel.append(el("h4", "Etkileşimli tek şarj hesabı"), el("p", "AC/DC seçenekleri örnek ortalama güç ve verim getirir. Elektrik kaynağı, güç ve verimi düzenleyebilirsin. Bu örnek oturum ömür toplamına ayrıca eklenmez."));
    const mode = Object.entries(D.chargeModes).find(([, info]) => info.power === state.power && info.efficiency === state.efficiency && D.grids[info.grid].factor === state.useGrid);
    panel.append(fields(selectField("Şarj senaryosu", [...Object.entries(D.chargeModes).map(([key, info]) => [key, info.label]), ["custom", "Özel ayar"]], mode?.[0] || "custom", value => {
      if (value !== "custom") { const preset = D.chargeModes[value]; state.power = preset.power; state.efficiency = preset.efficiency; state.useGrid = D.grids[preset.grid].factor; buildPanel(); }
    }), ...gridFields("Kullanım ve şarj elektrik kaynağı", "useGrid"), field("Ortalama sayaç gücü", "power", "kW"), field("Şarj verimi", "efficiency", "%"),
      field("Başlangıç doluluğu", "sessionStart", "%"), field("Hedef doluluk", "sessionEnd", "%")));
    const fill = el("div", undefined, "session-fill"); const bar = el("i"); fill.append(bar); fill.setAttribute("aria-hidden", "true");
    bindings.push(() => bar.style.setProperty("--share", state.sessionEnd + "%"));
    panel.append(fill, measures(metric("Bataryaya eklenen", output(r => number(r.session.stored) + " kWh")), metric("Sayaç enerjisi", output(r => number(r.session.meter) + " kWh")), metric("Şarj kaybı", output(r => number(r.session.losses) + " kWh")), metric("Bir şarjın izi", output(r => kg(r.session.kg))), metric("Tahmini süre", output(r => number(r.session.hours * 60, 1) + " dk")), metric("Ömür boyu şarj", output(r => amount(r.electricity)))));
  }

  const panels = { raw: rawPanel, parts: partsPanel, factory: factoryPanel, delivery: deliveryPanel, charge: chargePanel };

  function buildPanel() {
    bindings = [];
    const panel = by("stage-editor");
    panel.replaceChildren();
    panels[stage](panel);
    const [label, title, description, sources] = stageInfo[stage];
    by("stage-visual").dataset.stage = stage;
    by("stage-kicker").textContent = label;
    by("stage-name").textContent = title;
    by("stage-description").textContent = description;
    by("stage-sources").replaceChildren(...sources.map(sourceLink));
    render();
  }

  function chooseStage(key) {
    stage = key;
    if (key === "parts" && selected !== "all") viewer?.select(selected);
    else viewer?.select({ raw: "body", factory: "all", delivery: "all", charge: "charge" }[key] || "all");
    buildPanel();
  }

  function choosePart(key) {
    if (!Object.hasOwn(groups, key)) return;
    selected = key;
    viewer?.select(key);
    stage = "parts";
    buildPanel();
  }

  function barRow(label, value, max, color) {
    const row = el("div", undefined, "bar-row");
    const title = el("div"); title.append(el("span", label), el("strong", amount(value)));
    const bar = el("div", undefined, "prod-bar"); const fill = el("i");
    fill.style.setProperty("--share", (max ? value / max * 100 : 0) + "%");
    fill.style.setProperty("--bar-color", color); bar.append(fill); row.append(title, bar); return row;
  }

  function renderSelected() {
    const all = selected === "all";
    const isBattery = selected === "battery";
    const parts = result.components.filter(part => all || part.view === selected);
    const carbon = parts.reduce((sum, part) => sum + part.total, all || isBattery ? result.batteryTotal : 0) + (all ? result.assemblyKg : 0);
    const mass = parts.reduce((sum, part) => sum + part.mass, all || isBattery ? state.packMass : 0);
    by("selected-name").textContent = groups[selected];
    by("selected-carbon").textContent = amount(carbon);
    by("selected-description").textContent = all ? "Fabrika çıkışına kadar bütün araç üretimi." : isBattery ? "Nominal kapasiteye göre hesaplanan tek batarya paketinin üretim izi." : "Seçili bileşenlerin malzeme ve tedarikçi imalat emisyonları.";
    by("selected-metrics").replaceChildren(metric("Kütle", number(mass, 1) + " kg"), metric("Üretim içindeki pay", number(result.production ? carbon / result.production * 100 : 0, 1) + "%"));
    const entries = parts.map(part => [part.label, part.total]);
    if (all || isBattery) entries.push(["Batarya", result.batteryTotal]);
    if (all) entries.push(["Nihai montaj", result.assemblyKg]);
    entries.sort((a, b) => b[1] - a[1]);
    by("part-distribution").replaceChildren(...entries.map(([label, value], index) => barRow(label, value, carbon, colors[index % colors.length])));
    for (const button of by("prod-parts").children) button.setAttribute("aria-pressed", String(button.dataset.part === selected));
  }

  function renderBenchmark() {
    const vehicle = D.vehicles[state.profile];
    const box = by("benchmark");
    box.replaceChildren();
    if (!vehicle.report) {
      box.append(el("p", "Bu araç için ayrıntılı, eş kapsamlı üretici envanteri bu katalogda yok. Hesap, teknik araç verileri ve düzenlenebilir örnek envanter üzerine kuruludur."), ...vehicle.sources.map(sourceLink));
      return;
    }
    if (vehicle.report.modules !== undefined) {
      box.append(el("p", "Polestar MY25 üretici raporunda batarya modülleri 322 kg olarak bildirilir. Komple paket, montaj ve lojistik kalemlerinin sistem sınırları farklıdır."));
      box.append(table(["Kalem", "Bu senaryo", "Üretici raporu"], [
        ["Malzeme ve parçalar", amount(result.rawNonBattery + result.processNonBattery), amount(vehicle.report.materials)],
        ["Batarya (paket / modüller)", amount(result.batteryTotal), amount(vehicle.report.modules)],
        ["Montaj ve teslimat", amount(result.assemblyKg + result.delivery), amount(vehicle.report.manufacturingLogistics)],
        ["Ömür toplamı (farklı varsayımlar)", amount(result.lifetimeKg), amount(vehicle.report.europe)],
      ]), sourceLink("polestarLca"));
      return;
    }
    box.append(el("p", "Volvo 2024 üretici LCA raporunun yayınlanmış kalemleriyle senaryo değerlerini incele. Üretici lojistiği giriş ve çıkış taşımalarını, yaşam döngüsü sonucu Avrupa elektrik karışımını ve raporun kendi varsayımlarını kapsar."));
    box.append(table(["Kalem", "Bu senaryo", "Üretici raporu"], [
      ["Gövde ve parçalar", amount(result.rawNonBattery + result.processNonBattery), amount(vehicle.report.materials)],
      ["Batarya", amount(result.batteryTotal), amount(vehicle.report.battery)],
      ["Fabrika", amount(result.assemblyKg), amount(vehicle.report.assembly)],
      ["Lojistik (farklı kapsam)", amount(result.delivery), amount(vehicle.report.logistics)],
      ["Ömür toplamı (farklı varsayımlar)", amount(result.lifetimeKg), amount(vehicle.report.europe)],
    ]));
    box.append(sourceLink("volvoLca"));
  }

  function renderCatalog() {
    const shared = ["partGrid", "factoryGrid", "batteryGrid", "heatFactor", "deliveryKm", "deliveryFactor", "firstSoc", "firstGrid", "firstEfficiency", "useGrid", "efficiency", "power", "distance", "finalSoc", "maintenanceKg", "processingKg"];
    const rows = Object.entries(D.vehicles).filter(([key]) => key !== "example").map(([key, vehicle]) => {
      const profile = M.scenario(key);
      for (const field of shared) profile[field] = state[field];
      const calculated = M.calculate(profile);
      const name = el("span", vehicle.name);
      const button = el("button", "Seç", "prod-secondary"); button.type = "button";
      button.addEventListener("click", () => { reset(key); by("production-main").scrollIntoView({ behavior: "smooth" }); });
      return [name, number(vehicle.nominal, 1) + " kWh", number(vehicle.consumption) + " kWh/100 km", amount(calculated.production), amount(calculated.ready), amount(calculated.lifetimeKg), button];
    });
    by("catalog-comparison").replaceChildren(table(["Model", "Batarya", "Yayınlanmış tüketim", "Üretim", "İlk şarj dahil", "Ömür toplamı", "Profil"], rows), el("p", "Teknik veriler üretici beyanlarına, üretim hesapları düzenlenebilir başlangıç envanterlerine dayanır. Kullanıcı tarafından düzenlenen özel parça satırları katalogdaki diğer araçlara uygulanmaz.", "field-note"));
  }

  function render() {
    try {
      result = M.calculate(state);
      by("prod-error").hidden = true;
      by("prod-export").disabled = false;
      by("open-detail").removeAttribute("aria-disabled");
    } catch (error) {
      by("prod-error").textContent = error.message + " Son geçerli hesap gösteriliyor.";
      by("prod-error").hidden = false;
      by("prod-export").disabled = true;
      by("open-detail").setAttribute("aria-disabled", "true");
      return;
    }
    const vehicle = D.vehicles[state.profile];
    by("sum-production").textContent = tonnes(result.production);
    by("sum-delivery").textContent = tonnes(result.beforeCharge);
    by("sum-ready").textContent = tonnes(result.ready);
    by("sum-lifetime").textContent = tonnes(result.lifetimeKg);
    by("sum-distance").textContent = number(state.distance, 0) + " km · " + number(result.cycle.gramsPerKm, 1) + " g CO₂e/km";
    by("model-caption").textContent = "Temsili EX30 3B modeli · " + number(state.nominal, 1) + " kWh · " + number(result.mass, 1) + " kg";
    by("profile-note").textContent = vehicle.note + " Batarya: " + vehicle.chemistry + "." + (vehicle.range ? " Beyan edilen menzil: " + vehicle.range + " km." : "");
    by("profile-sources").replaceChildren(...vehicle.sources.map(sourceLink));
    const combined = [...result.stages, { key: "maintenance", kg: state.maintenanceKg }, { key: "end", kg: state.processingKg }];
    for (const button of by("stage-buttons").children) {
      const key = button.dataset.stage;
      button.setAttribute("aria-pressed", String(key === stage));
      button.querySelector("strong").textContent = amount(result.stages.find(item => item.key === key).kg);
    }
    by("stage-carbon").textContent = amount(result.stages.find(item => item.key === stage).kg);
    by("life-distribution").replaceChildren(...combined.map((item, index) => barRow(stageInfo[item.key]?.[0] || (item.key === "maintenance" ? "Bakım" : "Ömür sonu"), item.kg, result.lifetimeKg, colors[index])));
    by("intensity").textContent = number(result.cycle.gramsPerKm, 1) + " g CO₂e/km";
    const params = new URLSearchParams();
    for (const key of window.CycleModel.scenarioFields) params.set(key, String(result.inputs[key]));
    by("open-detail").href = "ayrintili-hesap.html?" + params.toString();
    renderSelected(); renderBenchmark(); renderCatalog();
    for (const refresh of bindings) refresh();
    viewer?.configure({ battery: state.nominal });
  }

  function reset(profile) {
    state = M.scenario(profile);
    options(by("profile"), Object.entries(D.vehicles).map(([key, v]) => [key, v.name]), profile);
    buildPanel();
  }

  const csvNumber = new Intl.NumberFormat("tr-TR", { useGrouping: false, maximumFractionDigits: 8 });
  function csvCell(value) { return '"' + (typeof value === "number" ? csvNumber.format(value) : String(value)).replaceAll('"', '""') + '"'; }
  function exportCsv() {
    const rows = [["Bölüm", "Kalem", "Değer", "Birim"], ["Araç", "Profil", D.vehicles[state.profile].name, ""], ["Araç", "Toplam kütle", result.mass, "kg"]];
    for (const [key, value] of Object.entries(state)) if (typeof value === "number" || typeof value === "string") rows.push(["Girdi", key, value, ""]);
    for (const [key, factor] of Object.entries(state.materials)) rows.push(["Malzeme faktörü", D.materials[key].label + " birincil", factor.virgin, "kg CO₂e/kg"], ["Malzeme faktörü", D.materials[key].label + " ikincil", factor.secondary, "kg CO₂e/kg"]);
    for (const part of result.components) {
      for (const row of part.rows) rows.push([part.label, D.materials[row.material].label + " kütle", row.mass, "kg"], [part.label, D.materials[row.material].label + " geri dönüşüm payı", row.recycled, "%"], [part.label, D.materials[row.material].label + " faktör", row.intensity, "kg CO₂e/kg"], [part.label, D.materials[row.material].label + " emisyon", row.kg, "kg CO₂e"]);
      rows.push([part.label, "İşlem elektriği", part.electricity, "kWh"], [part.label, "İşlem emisyonu", part.processKg, "kg CO₂e"], [part.label, "Üretim toplamı", part.total, "kg CO₂e"]);
    }
    for (const process of result.factory) rows.push(["Fabrika", process.label + " elektrik", process.electricity, "kWh"], ["Fabrika", process.label + " ısı", process.heat, "kWh"], ["Fabrika", process.label + " doğrudan", process.direct, "kg CO₂e"], ["Fabrika", process.label + " toplam", process.total, "kg CO₂e"]);
    for (const item of result.stages) rows.push(["Aşama", stageInfo[item.key][0], item.kg, "kg CO₂e"]);
    rows.push(["Özet", "Üretim", result.production, "kg CO₂e"], ["Özet", "İlk şarj öncesi", result.beforeCharge, "kg CO₂e"], ["Özet", "İlk şarj", result.cycle.first.kg, "kg CO₂e"], ["Özet", "İlk şarj dahil", result.ready, "kg CO₂e"], ["Özet", "Ömür boyu", result.lifetimeKg, "kg CO₂e"], ["Örnek şarj", "Sayaç enerjisi", result.session.meter, "kWh"], ["Örnek şarj", "Emisyon", result.session.kg, "kg CO₂e"]);
    for (const [label, url] of Object.values(D.sources)) rows.push(["Kaynak", label, url, ""]);
    const csv = rows.map(row => row.map(csvCell).join(";")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }));
    const link = el("a"); link.href = url; link.download = "arac-uretim-ve-sarj-envanteri.csv";
    document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  for (const [key, label] of Object.entries(groups)) {
    const button = el("button", label); button.type = "button"; button.dataset.part = key;
    button.addEventListener("click", () => choosePart(key)); by("prod-parts").append(button);
  }
  for (const [key, [label]] of Object.entries(stageInfo)) {
    const button = el("button"); button.type = "button"; button.dataset.stage = key;
    button.append(el("span", label), el("strong", "—")); button.addEventListener("click", () => chooseStage(key));
    by("stage-buttons").append(button);
  }
  for (const key of Object.keys(D.sources)) { const li = el("li"); li.append(sourceLink(key)); by("all-prod-sources").append(li); }
  by("profile").addEventListener("change", event => reset(event.target.value));
  by("prod-reset").addEventListener("click", () => reset(state.profile));
  by("prod-export").addEventListener("click", exportCsv);
  by("open-detail").addEventListener("click", event => { if (by("open-detail").getAttribute("aria-disabled") === "true") event.preventDefault(); });
  by("jump-component").addEventListener("click", () => chooseStage("parts"));
  function fallback() {
    viewer = null; by("production-canvas").hidden = true; by("production-fallback").hidden = false;
    for (const id of ["prod-cutaway", "prod-zoom-out", "prod-zoom-in", "prod-home"]) by(id).disabled = true;
  }
  viewer = window.CarViewer?.mount(by("production-canvas"), { onPick: choosePart, onUnavailable: fallback });
  if (!viewer) fallback();
  by("prod-cutaway").addEventListener("click", () => {
    const button = by("prod-cutaway"); const value = button.getAttribute("aria-pressed") !== "true";
    button.setAttribute("aria-pressed", String(value)); button.textContent = value ? "Dış gövdeyi göster" : "İç yapıyı göster"; viewer?.setCutaway(value);
  });
  by("prod-zoom-out").addEventListener("click", () => viewer?.zoom(1 / 1.18));
  by("prod-zoom-in").addEventListener("click", () => viewer?.zoom(1.18));
  by("prod-home").addEventListener("click", () => viewer?.home());
  const requestedPart = new URLSearchParams(location.search).get("part");
  if (Object.hasOwn(groups, requestedPart)) { selected = requestedPart; stage = "parts"; viewer?.select(selected); }
  reset("example");
})();
