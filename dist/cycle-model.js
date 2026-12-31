(function (root) {
  "use strict";

  const defaults = {
    materials: 4.4, assembly: 1, nominal: 60, usable: 60, batteryFactor: 60,
    deliveryKm: 750, deliveryMass: 1.8, deliveryFactor: 90,
    startSoc: 80, firstEfficiency: 90, firstGrid: 469,
    tripKm: 180, consumption: 18, reserve: 10, targetSoc: 80,
    efficiency: 90, chargePower: 11, grid: 469, gridMode: 0, gridSwitchKm: 100000, laterGrid: 250,
    lifetime: 200000, finalSoc: 20, maintenance: 0.8,
    replacement: 0, replacementFactor: 60, removedSoc: 15, endProcessing: 0.3,
  };

  const limits = {
    materials: [0, 100], assembly: [0, 100], nominal: [1, 1000], usable: [1, 1000],
    batteryFactor: [0, 2000], deliveryKm: [0, 50000], deliveryMass: [0.1, 50],
    deliveryFactor: [0, 10000], startSoc: [0, 100], firstEfficiency: [1, 100],
    firstGrid: [0, 3000], tripKm: [1, 10000], consumption: [0.1, 200], reserve: [0, 100],
    targetSoc: [0, 100], efficiency: [1, 100], chargePower: [0.1, 1000], grid: [0, 3000],
    gridSwitchKm: [1, 1999999], laterGrid: [0, 3000],
    lifetime: [100, 2000000], finalSoc: [0, 100], maintenance: [0, 100],
    replacementFactor: [0, 2000], removedSoc: [0, 100], endProcessing: [0, 100],
  };

  function validate(p) {
    if (![0, 1, false, true, undefined].includes(p.replacement)) return { key: "replacement", message: "Batarya yenileme seçimi geçersiz." };
    if (![0, 1, false, true, undefined].includes(p.gridMode)) return { key: "gridMode", message: "Şebeke senaryosu geçersiz." };
    for (const [key, [min, max]] of Object.entries(limits)) {
      if (key === "removedSoc" || key === "replacementFactor") {
        if (!p.replacement) continue;
      }
      if ((key === "gridSwitchKm" || key === "laterGrid") && !p.gridMode) continue;
      if (!Number.isFinite(p[key]) || p[key] < min || p[key] > max) return { key, min, max };
    }
    if (p.usable > p.nominal) return { key: "usable", message: "Kullanılabilir kapasite, nominal kapasiteyi aşamaz." };
    if (p.reserve > p.startSoc) return { key: "reserve", message: "Sürüş alt sınırı, yola çıkış doluluğunu aşamaz." };
    if (p.tripKm > p.lifetime) return { key: "tripKm", message: "Yolculuk mesafesi, ömür mesafesini aşamaz." };
    if (p.gridMode && p.gridSwitchKm >= p.lifetime) return { key: "gridSwitchKm", message: "Şebeke değişimi, aracın ömür mesafesinden önce olmalı." };
    return null;
  }

  function charge(stored, efficiency, factor) {
    const meter = stored * 100 / efficiency;
    return { stored, meter, losses: meter - stored, kg: meter * factor / 1000 };
  }

  function planJourney(p, trip, rate) {
    const remaining = (p.tripKm - trip.drivenKm) * rate;
    const perStop = p.usable * (p.targetSoc - p.reserve) / 100;
    if (trip.completed || perStop <= 1e-9) {
      return { ...trip, stops: 0, enroute: charge(0, p.efficiency, p.grid),
        totalMeter: trip.refill.meter, totalKg: trip.refill.kg };
    }

    const stops = Math.max(1, Math.ceil(remaining / perStop - 1e-9));
    const lastLegEnergy = remaining - (stops - 1) * perStop;
    const arrivalSoc = Math.max(p.reserve, p.targetSoc - lastLegEnergy * 100 / p.usable);
    const enroute = charge(stops * perStop, p.efficiency, p.grid);
    const refill = charge(p.usable * (p.targetSoc - arrivalSoc) / 100, p.efficiency, p.grid);
    const totalMeter = enroute.meter + refill.meter;
    return { drivenKm: p.tripKm, consumed: p.tripKm * rate, rangeKm: trip.rangeKm,
      arrivalSoc, departureSoc: p.targetSoc, refill, stops, enroute, totalMeter,
      totalKg: enroute.kg + refill.kg, hours: totalMeter / p.chargePower, completed: true };
  }

  function calculate(p) {
    const first = charge(p.usable * p.startSoc / 100, p.firstEfficiency, p.firstGrid);
    const rate = p.consumption / 100;
    const available = p.usable * (p.startSoc - p.reserve) / 100;
    const rangeKm = available / rate;
    const drivenKm = Math.min(p.tripKm, rangeKm);
    const consumed = drivenKm * rate;
    const arrivalSoc = Math.max(p.reserve, p.startSoc - consumed * 100 / p.usable);
    const departureSoc = Math.max(arrivalSoc, p.targetSoc);
    const refill = charge(p.usable * (departureSoc - arrivalSoc) / 100, p.efficiency, p.grid);
    const trip = { drivenKm, consumed, rangeKm, arrivalSoc, departureSoc, refill,
      hours: refill.meter / p.chargePower, completed: drivenKm + 1e-9 >= p.tripKm };
    const journey = planJourney(p, trip, rate);

    const drivingEnergy = rate * p.lifetime;
    const finalEnergy = p.usable * p.finalSoc / 100;
    const removedEnergy = p.replacement ? p.usable * p.removedSoc / 100 : 0;
    const requiredAfterFirst = drivingEnergy + finalEnergy + removedEnergy - first.stored;
    const unusedFirstEnergy = Math.max(0, -requiredAfterFirst);
    const routineStorage = Math.max(0, requiredAfterFirst);
    const firstPeriodStorage = p.gridMode
      ? Math.min(routineStorage, Math.max(0, rate * p.gridSwitchKm - first.stored))
      : routineStorage;
    const periods = [
      { distance: p.gridMode ? p.gridSwitchKm : p.lifetime, factor: p.grid,
        ...charge(firstPeriodStorage, p.efficiency, p.grid) },
    ];
    if (p.gridMode) {
      periods.push({ distance: p.lifetime - p.gridSwitchKm, factor: p.laterGrid,
        ...charge(routineStorage - firstPeriodStorage, p.efficiency, p.laterGrid) });
    }
    const routine = {
      ...charge(routineStorage, p.efficiency, p.grid),
      kg: periods.reduce((total, period) => total + period.kg, 0),
    };
    const stages = [
      { key: "materials", label: "Gövde malzemeleri ve parçalar", tonnes: p.materials, color: "#7d9ee9" },
      { key: "battery", label: "İlk bataryanın üretimi", tonnes: p.nominal * p.batteryFactor / 1000, color: "#25867a" },
      { key: "assembly", label: "Fabrika montajı", tonnes: p.assembly, color: "#596f9d" },
      { key: "delivery", label: "Aracın teslimat taşımacılığı", tonnes: p.deliveryKm * p.deliveryMass * p.deliveryFactor / 1000000, color: "#5b738c" },
      { key: "first", label: "Teslimat sırasında ilk dolum", tonnes: first.kg / 1000, color: "#6c8cce" },
      { key: "routine", label: "Ömür boyunca yeniden dolum", tonnes: routine.kg / 1000, color: "#3157e2" },
      { key: "maintenance", label: "Bakım ve parça değişimleri", tonnes: p.maintenance, color: "#b97940" },
      { key: "replacement", label: "Yeni batarya üretimi", tonnes: p.replacement ? p.nominal * p.replacementFactor / 1000 : 0, color: "#7d69a9" },
      { key: "end", label: "Toplama, söküm ve geri dönüşüm", tonnes: p.endProcessing, color: "#9ea9be" },
    ];
    const total = stages.reduce((sum, stage) => sum + stage.tonnes, 0);
    return {
      first, trip, journey, routine, periods, stages, total, gramsPerKm: total * 1000000 / p.lifetime,
      delivery: stages.find((stage) => stage.key === "delivery").tonnes,
      readyTonnes: stages.slice(0, 5).reduce((sum, stage) => sum + stage.tonnes, 0),
      energy: { driving: drivingEnergy, final: finalEnergy, removed: removedEnergy,
        unusedFirst: unusedFirstEnergy, totalMeter: first.meter + routine.meter },
    };
  }

  const scenarioFields = Object.keys(defaults);
  const api = { defaults, limits, scenarioFields, validate, calculate };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.CycleModel = api;
})(globalThis);
