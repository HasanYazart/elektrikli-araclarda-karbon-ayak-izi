(function (root) {
  "use strict";

  const grids = {
    tr2024: { label: "Türkiye dağıtım · 2024", factor: 462, note: "462 g CO₂e/kWh · ETKB dağıtım hattı tüketim noktası (10.12.2026 yayını)" },
    tr2023: { label: "Türkiye dağıtım · 2023", factor: 469, note: "469 g CO₂e/kWh · ETKB dağıtım hattı tüketim noktası" },
    tr2022: { label: "Türkiye dağıtım · 2022", factor: 478, note: "478 g CO₂e/kWh · ETKB dağıtım hattı tüketim noktası" },
    low: { label: "Düşük karbon · örnek", factor: 250, note: "250 g CO₂e/kWh · Varsayımsal elektrik karışımı" },
    sample: { label: "Rapordaki WTW örneği", factor: 500, note: "500 g CO₂e/kWh · Rapordaki varsayımsal elektrik tedarik zinciri" },
    high: { label: "Yoğun karbon · örnek", factor: 750, note: "750 g CO₂e/kWh · Varsayımsal elektrik karışımı" },
    custom: { label: "Özel faktör", note: "Benzinli WTW karşılaştırması için tüm elektrik tedarik zincirini kapsayan bir faktör kullanın." },
  };

  // ICCT 2025, Tablo 2. Bu GREET değerleri bataryanın ömür sonu işlemlerini içerir.
  const batteryFactors = {
    lfp: { eu: 52, us: 57, kr: 63, jp: 66, cn: 69 },
    nmc622: { eu: 60, us: 64, kr: 73, jp: 75, cn: 80 },
    nmc811: { eu: 59, us: 64, kr: 72, jp: 75, cn: 79 },
  };

  const baseline = {
    distance: 200000, annualKm: 15000, measurement: "meter", consumption: 18, efficiency: 90,
    grid: "tr2023", customGrid: 469, materials: 4.4, assembly: 1, capacity: 60, chemistry: "custom",
    region: "eu", batteryFactor: 60, replacement: 0, maintenance: 0.8, retirement: 0.3,
    petrolProduction: 6, petrolUse: 180, petrolMaintenance: 0.8, petrolRetirement: 0.3,
  };

  const presets = {
    turkey: baseline,
    report: { ...baseline, grid: "sample", maintenance: 0, retirement: 0, petrolMaintenance: 0, petrolRetirement: 0 },
    low: { ...baseline, grid: "low", consumption: 15 },
    high: { ...baseline, grid: "high", consumption: 22 },
  };

  const limits = {
    distance: [1, 3000000], annualKm: [1, 1000000], consumption: [0.1, 200],
    efficiency: [1, 100], customGrid: [0, 3000], materials: [0, 1000],
    assembly: [0, 1000], capacity: [1, 1000], batteryFactor: [0, 2000],
    maintenance: [0, 1000], retirement: [0, 1000], petrolProduction: [0, 1000],
    petrolUse: [0, 2000], petrolMaintenance: [0, 1000], petrolRetirement: [0, 1000],
  };

  function readNumber(value, isDistance = false) {
    let clean = value.trim();
    if (/^\d{1,3}(?:[. ]\d{3})+(?:,\d+)?$/.test(clean) && (isDistance || clean.includes(","))) {
      clean = clean.replace(/[. ]/g, "");
    }
    if (!/^\d+(?:[.,]\d+)?$/.test(clean)) return NaN;
    return Number(clean.replace(",", "."));
  }

  function charging(meterConsumption, factor, distance) {
    const energy = distance * meterConsumption / 100;
    const gramsPerKm = meterConsumption * factor / 100;
    return { energy, gramsPerKm, kilograms: energy * factor / 1000 };
  }

  function crossing(productionDifference, usageSaving) {
    const equalAtStart = Math.abs(productionDifference) < 1e-10;
    const parallel = Math.abs(usageSaving) < 1e-10;
    if (equalAtStart && parallel) return { kind: "equal" };
    if (equalAtStart) return { kind: usageSaving > 0 ? "electric" : "petrol", km: 0 };
    if (productionDifference < 0 && (parallel || usageSaving > 0)) return { kind: "electric-start" };
    if (productionDifference > 0 && (parallel || usageSaving < 0)) return { kind: "no-crossing" };
    return {
      kind: usageSaving > 0 ? "electric" : "petrol",
      km: productionDifference * 1000000 / usageSaving,
    };
  }

  function calculate(inputs) {
    const factor = inputs.grid === "custom" ? inputs.customGrid : grids[inputs.grid].factor;
    const batteryFactor = inputs.chemistry === "custom" ? inputs.batteryFactor : batteryFactors[inputs.chemistry][inputs.region];
    const batteryIncludesRetirement = inputs.chemistry !== "custom";
    const meterConsumption = inputs.measurement === "meter" ? inputs.consumption : inputs.consumption / (inputs.efficiency / 100);
    const charge = charging(meterConsumption, factor, inputs.distance);
    const chargeAnnual = charging(meterConsumption, factor, inputs.annualKm);
    const battery = inputs.capacity * batteryFactor / 1000;
    const evProduction = inputs.materials + inputs.assembly + battery;
    const replacement = inputs.replacement * battery;
    const stages = [
      { label: "Hammadde ve parçalar", amount: inputs.materials, color: "#7d9ee9" },
      { label: "Montaj ve lojistik", amount: inputs.assembly, color: "#596f9d" },
      { label: batteryIncludesRetirement ? "Batarya (ömür sonu dahil)" : "Batarya üretimi", amount: battery, color: "#25867a" },
      { label: "Şarj elektriği", amount: charge.kilograms / 1000, color: "#3157e2" },
      { label: "Bakım", amount: inputs.maintenance, color: "#c17a36" },
      { label: "Batarya değişimi", amount: replacement, color: "#7d69a9" },
      { label: batteryIncludesRetirement ? "Araç ömür sonu" : "Ömür sonu ve geri dönüşüm", amount: inputs.retirement, color: "#9ea9be" },
    ];
    const total = stages.reduce((sum, stage) => sum + stage.amount, 0);
    const petrolEnergy = inputs.petrolUse * inputs.distance / 1000000;
    const petrolTotal = inputs.petrolProduction + petrolEnergy + inputs.petrolMaintenance + inputs.petrolRetirement;
    return {
      factor, batteryFactor, batteryIncludesRetirement, meterConsumption, charge, chargeAnnual,
      evProduction, stages, total, petrolEnergy, petrolTotal,
      intensity: total * 1000000 / inputs.distance,
      percentSaving: petrolTotal ? 100 * (petrolTotal - total) / petrolTotal : null,
      breakeven: crossing(evProduction - inputs.petrolProduction, inputs.petrolUse - charge.gramsPerKm),
    };
  }

  const model = { grids, batteryFactors, presets, limits, readNumber, charging, calculate };
  if (typeof module === "object" && module.exports) module.exports = model;
  else root.CarbonModel = model;
})(globalThis);
