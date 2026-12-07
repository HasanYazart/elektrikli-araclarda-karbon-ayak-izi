(function (root) {
  "use strict";

  const commonJs = typeof module === "object" && module.exports;
  const cycleModel = commonJs ? require("./cycle-model.js") : root.CycleModel;
  const baseline = cycleModel.defaults;
  const defaults = {
    motor: 90, battery: 60, plastic: 0, materialsSaving: 0,
    assemblyKg: baseline.assembly * 1000, batteryFactor: baseline.batteryFactor,
    deliveryKm: baseline.deliveryKm, grid: baseline.grid, efficiency: baseline.efficiency,
    maintenanceKg: baseline.maintenance * 1000, processingKg: baseline.endProcessing * 1000,
  };
  const limits = {
    motor: [80, 98], battery: [35, 90], plastic: [0, 100], materialsSaving: [0, 40],
    assemblyKg: [300, 1500], batteryFactor: [30, 120], deliveryKm: [0, 3000],
    grid: [20, 900], efficiency: [70, 98], maintenanceKg: [300, 1600], processingKg: [100, 600],
  };

  // Örnek parça envanteri. Malzeme katsayıları kg CO₂e/kg, tesis elektriği kg CO₂e/kWh.
  // Motor tedarikçisindeki işlem ve tampon enjeksiyonu, araç montajından ayrı tutulur.
  const factoryGrid = 0.469;
  const motorProduction = 35 * 2       // Elektrik çeliği
                       + 8 * 4        // Bakır sargı
                       + 10 * 6       // Alüminyum gövde
                       + 40 * factoryGrid;

  function bumperProduction(recycledPercent) {
    // Eş kütlede 5 kg tampon kaplaması, aynı kalıpta 3 kWh enjeksiyon elektriği.
    const recycledKg = 5 * recycledPercent / 100;
    const resinKg = (5 - recycledKg) * 2 + recycledKg * 0.7;
    const moldingKg = 3 * factoryGrid;
    return { production: resinKg + moldingKg, resinKg, moldingKg };
  }

  function calculate(settings = {}) {
    const scenario = { ...defaults, ...settings };
    for (const [key, [min, max]] of Object.entries(limits)) {
      const value = scenario[key];
      if (!Number.isFinite(value) || value < min || value > max) {
        throw new RangeError(`${key} değeri ${min} ile ${max} arasında olmalı.`);
      }
    }

    const { motor, battery, plastic } = scenario;
    // Her 100 km için aynı 14,4 kWh mekanik iş ve 2 kWh yardımcı tüketim.
    const mechanicalKwh = 14.4;
    const motorInputKwh = mechanicalKwh / (motor / 100);
    const consumption = motorInputKwh + 2;
    const bumper = bumperProduction(plastic);
    const otherMaterialsKg = baseline.materials * 1000 - motorProduction - bumperProduction(defaults.plastic).production;
    const materialsKg = otherMaterialsKg * (1 - scenario.materialsSaving / 100) + motorProduction + bumper.production;
    const inputs = {
      ...baseline,
      materials: materialsKg / 1000,
      assembly: scenario.assemblyKg / 1000,
      batteryFactor: scenario.batteryFactor,
      deliveryKm: scenario.deliveryKm,
      grid: scenario.grid,
      firstGrid: scenario.grid,
      efficiency: scenario.efficiency,
      firstEfficiency: scenario.efficiency,
      maintenance: scenario.maintenanceKg / 1000,
      endProcessing: scenario.processingKg / 1000,
      nominal: battery,
      usable: battery,
      consumption,
    };
    const cycle = cycleModel.calculate(inputs);
    const kg = Object.fromEntries(cycle.stages.map(stage => [stage.key, stage.tonnes * 1000]));
    const phases = {
      production: kg.materials + kg.battery + kg.assembly,
      delivery: kg.delivery + kg.first,
      use: kg.routine + kg.maintenance + kg.replacement,
      end: kg.end,
    };
    const lifecycle = {
      materials: kg.materials, factory: kg.battery + kg.assembly, delivery: kg.delivery,
      operation: kg.first + kg.routine + kg.maintenance + kg.replacement, recovery: kg.end,
    };
    // Motor kaybı bataryadan çekilen elektriğin içindedir. Şebeke karşılığı,
    // ilk ve rutin dolumun aynı faktör ve şarj verimini kullandığı bu örneğe aittir.
    const lifetimeMotorLossKwh = (motorInputKwh - mechanicalKwh) * inputs.lifetime / 100;
    const motorUseKg = lifetimeMotorLossKwh / (inputs.efficiency / 100) * (inputs.grid / 1000);
    return {
      inputs,
      totalKg: cycle.total * 1000,
      rangeKm: 100 * inputs.usable / inputs.consumption,
      consumption,
      phases,
      lifecycle,
      parts: {
        motor: { production: motorProduction, use: motorUseKg },
        battery: { production: kg.battery },
        plastic: bumper,
      },
      cycle,
    };
  }

  const api = { defaults, limits, calculate };
  if (commonJs) module.exports = api;
  else root.VehicleModel = api;
})(globalThis);
