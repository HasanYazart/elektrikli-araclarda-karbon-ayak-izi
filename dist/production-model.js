(function (root) {
  "use strict";

  const commonJs = typeof module === "object" && module.exports;
  const data = commonJs ? require("./production-data.js") : root.ProductionData;
  const cycleModel = commonJs ? require("./cycle-model.js") : root.CycleModel;

  const limits = {
    nominal: [1, 200], usable: [1, 200], packMass: [1, 2000], consumption: [0.1, 100],
    referenceEfficiency: [1, 100], partGrid: [0, 3000], factoryGrid: [0, 3000], batteryGrid: [0, 3000],
    heatFactor: [0, 3], batteryReportedFactor: [0, 1000], extraction: [0, 500], refining: [0, 500],
    cellElectricity: [0, 500], cellOther: [0, 500], packFactor: [0, 500],
    deliveryKm: [0, 50000], deliveryFactor: [0, 10000], firstSoc: [0, 100], firstGrid: [0, 3000],
    firstEfficiency: [1, 100], useGrid: [0, 3000], efficiency: [1, 100], power: [0.1, 1000],
    sessionStart: [0, 100], sessionEnd: [0, 100], distance: [100, 2000000], finalSoc: [0, 100],
    maintenanceKg: [0, 100000], processingKg: [0, 100000],
  };

  const rowLimits = { mass: [0, 5000], recycled: [0, 100], virgin: [0, 1000], secondary: [0, 1000], electricity: [0, 100000], heat: [0, 100000], direct: [0, 100000] };
  const baseMass = data.components.reduce((sum, part) => sum + part.rows.reduce((total, row) => total + row[1], 0), 0);

  function scenario(profile = "example") {
    const vehicle = data.vehicles[profile];
    if (!vehicle) throw new RangeError("Bilinmeyen araç profili.");
    const scale = (vehicle.weight - vehicle.packMass) / baseMass;
    return {
      profile, nominal: vehicle.nominal, usable: vehicle.usable, packMass: vehicle.packMass,
      consumption: vehicle.consumption, measurement: vehicle.measurement, referenceEfficiency: 90,
      partGrid: 462, factoryGrid: 462, batteryGrid: 462, heatFactor: 0.2,
      batteryMode: vehicle.batteryKg ? "reported" : "inventory",
      batteryReportedFactor: vehicle.batteryKg ? vehicle.batteryKg / vehicle.nominal : 60,
      extraction: 14, refining: 21, cellElectricity: 38, cellOther: 5, packFactor: 3,
      components: data.components.map(part => ({ id: part.id, electricity: part.electricity * scale,
        rows: part.rows.map(([material, mass, recycled]) => ({ material, mass: mass * scale, recycled })) })),
      materials: Object.fromEntries(Object.entries(data.materials).map(([key, material]) => [key, { virgin: material.virgin, secondary: material.recycled }])),
      factory: data.factory.map(process => ({ ...process })),
      deliveryKm: 750, deliveryFactor: 90, firstSoc: 80, firstGrid: 462, firstEfficiency: 90,
      useGrid: 462, efficiency: 90, power: 7.4, sessionStart: 20, sessionEnd: 80,
      distance: 200000, finalSoc: 20, maintenanceKg: 800, processingKg: 300,
    };
  }

  function check(value, range, label) {
    if (!Number.isFinite(value) || value < range[0] || value > range[1]) {
      throw new RangeError(`${label}: ${range[0]}–${range[1]} arasında bir değer girin.`);
    }
  }

  function chargeSession(usable, start, end, efficiency, factor, power) {
    check(usable, limits.usable, "Kullanılabilir kapasite");
    check(start, limits.sessionStart, "Başlangıç doluluğu");
    check(end, limits.sessionEnd, "Hedef doluluk");
    check(efficiency, limits.efficiency, "Şarj verimi");
    check(factor, limits.useGrid, "Elektrik faktörü");
    check(power, limits.power, "Ortalama şarj gücü");
    if (end < start) throw new RangeError("Hedef doluluk başlangıç doluluğundan küçük olamaz.");
    const stored = usable * (end - start) / 100;
    const meter = stored * 100 / efficiency;
    return { stored, meter, losses: meter - stored, kg: meter * factor / 1000, hours: meter / power };
  }

  function calculate(p) {
    if (!data.vehicles[p.profile]) throw new RangeError("Bilinmeyen araç profili.");
    for (const [key, range] of Object.entries(limits)) check(p[key], range, key);
    if (p.usable > p.nominal) throw new RangeError("Kullanılabilir kapasite nominal kapasiteyi aşamaz.");
    if (!["meter", "battery"].includes(p.measurement)) throw new RangeError("Tüketim ölçüm noktası geçersiz.");
    if (!["inventory", "reported"].includes(p.batteryMode)) throw new RangeError("Batarya hesap yöntemi geçersiz.");

    const components = data.components.map(template => {
      const part = p.components.find(item => item.id === template.id);
      if (!part || part.rows.length !== template.rows.length) throw new RangeError("Parça envanteri eksik.");
      check(part.electricity, rowLimits.electricity, template.label + " işlem elektriği");
      const rows = part.rows.map((row, index) => {
        if (row.material !== template.rows[index][0]) throw new RangeError("Parça malzemesi geçersiz.");
        const factor = p.materials[row.material];
        check(row.mass, rowLimits.mass, data.materials[row.material].label + " kütlesi");
        check(row.recycled, rowLimits.recycled, "Geri dönüştürülmüş pay");
        check(factor.virgin, rowLimits.virgin, "Birincil malzeme faktörü");
        check(factor.secondary, rowLimits.secondary, "İkincil malzeme faktörü");
        const intensity = factor.virgin * (1 - row.recycled / 100) + factor.secondary * row.recycled / 100;
        return { ...row, intensity, kg: row.mass * intensity };
      });
      const materialKg = rows.reduce((sum, row) => sum + row.kg, 0);
      const processKg = part.electricity * p.partGrid / 1000;
      return { ...template, rows, electricity: part.electricity, mass: rows.reduce((sum, row) => sum + row.mass, 0), materialKg, processKg, total: materialKg + processKg };
    });
    const rawNonBattery = components.reduce((sum, part) => sum + part.materialKg, 0);
    const processNonBattery = components.reduce((sum, part) => sum + part.processKg, 0);
    const batteryRaw = p.batteryMode === "inventory" ? p.nominal * (p.extraction + p.refining) : 0;
    const batteryCell = p.nominal * (p.cellElectricity * p.batteryGrid / 1000 + p.cellOther);
    const batteryPack = p.nominal * p.packFactor;
    const batteryProcess = p.batteryMode === "inventory" ? batteryCell + batteryPack : p.nominal * p.batteryReportedFactor;
    const batteryTotal = batteryRaw + batteryProcess;
    const factory = data.factory.map(template => {
      const process = p.factory.find(item => item.id === template.id);
      for (const key of ["electricity", "heat", "direct"]) check(process[key], rowLimits[key], template.label);
      const electricityKg = process.electricity * p.factoryGrid / 1000;
      const heatKg = process.heat * p.heatFactor;
      return { ...process, electricityKg, heatKg, total: electricityKg + heatKg + process.direct };
    });
    const assemblyKg = factory.reduce((sum, process) => sum + process.total, 0);
    const mass = components.reduce((sum, part) => sum + part.mass, p.packMass);
    if (mass < 100 || mass > 50000) throw new RangeError("Toplam araç kütlesi 100–50.000 kg olmalı.");
    const consumption = p.measurement === "meter" ? p.consumption * p.referenceEfficiency / 100 : p.consumption;
    const inputs = { ...cycleModel.defaults,
      materials: (rawNonBattery + processNonBattery) / 1000, assembly: assemblyKg / 1000,
      nominal: p.nominal, usable: p.usable, batteryFactor: batteryTotal / p.nominal,
      deliveryKm: p.deliveryKm, deliveryMass: mass / 1000, deliveryFactor: p.deliveryFactor,
      startSoc: p.firstSoc, firstGrid: p.firstGrid, firstEfficiency: p.firstEfficiency,
      tripKm: Math.min(180, p.distance), reserve: Math.min(10, p.firstSoc), targetSoc: 80,
      consumption, grid: p.useGrid, efficiency: p.efficiency, chargePower: p.power, lifetime: p.distance,
      finalSoc: p.finalSoc, maintenance: p.maintenanceKg / 1000, endProcessing: p.processingKg / 1000,
    };
    const error = cycleModel.validate(inputs);
    if (error) throw new RangeError(error.message || `Yaşam döngüsü girdisi sınır dışında: ${error.key}.`);
    const cycle = cycleModel.calculate(inputs);
    const production = rawNonBattery + processNonBattery + batteryTotal + assemblyKg;
    const delivery = cycle.delivery * 1000;
    const electricity = cycle.first.kg + cycle.routine.kg;
    const stages = [
      { key: "raw", kg: rawNonBattery + batteryRaw },
      { key: "parts", kg: processNonBattery + batteryProcess },
      { key: "factory", kg: assemblyKg },
      { key: "delivery", kg: delivery },
      { key: "charge", kg: electricity },
    ];
    const session = chargeSession(p.usable, p.sessionStart, p.sessionEnd, p.efficiency, p.useGrid, p.power);
    return { components, factory, mass, rawNonBattery, processNonBattery, batteryRaw, batteryCell, batteryPack, batteryProcess, batteryTotal,
      assemblyKg, production, delivery, electricity, stages, session, inputs, cycle,
      beforeCharge: production + delivery, ready: production + delivery + cycle.first.kg,
      fullRangeKm: p.usable * 100 / consumption, lifetimeKg: cycle.total * 1000 };
  }

  const api = { scenario, calculate, chargeSession, limits, rowLimits };
  if (commonJs) module.exports = api;
  else root.ProductionModel = api;
})(globalThis);
