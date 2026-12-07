(function (root) {
  "use strict";

  const common = {
    name: "Türkiye · elektrikli", powertrain: "bev", year: 2027, distance: 200000, annualKm: 15000,
    occupancy: 1.5, fleet: 10, materials: 4.4, assembly: 1, capacity: 60, batteryMode: "factor",
    chemistry: "lfp", region: "eu", batteryFactor: 60, extraction: 14, refining: 21, cells: 18,
    pack: 7, consumption: 18, measurement: "meter", efficiency: 90,
    winterShare: 0, winterIncrease: 25, electricShare: 60, gridStart: 469, gridEnd: 250,
    gridScope: "meter", fuelConsumption: 6, tailpipe: 2350, upstream: 650, maintenance: 0.8,
    replacementKm: 0, replacementFactor: 60, retirement: 0.3, allocation: "cutoff",
    recoveredMass: 0, displacedShare: 100, netMaterialFactor: 0, dataNote: "",
    reuseRefurbishment: 0.35, reuseCapacity: 40, reuseDisplacement: 80, newStorageFactor: 70,
    storageThroughput: 30000, reusedStorageEfficiency: 82, newStorageEfficiency: 90, storageGrid: 300,
  };
  const examples = {
    transition: common,
    stable: { ...common, name: "Türkiye · sabit şebeke", gridEnd: 469 },
    petrol: { ...common, name: "Benzinli referans", powertrain: "ice", materials: 5 },
    phev: { ...common, name: "Şarj edilebilir hibrit", powertrain: "phev", capacity: 16, materials: 5, consumption: 19 },
    reportEv: { ...common, name: "Rapor · elektrikli WTW", gridStart: 500, gridEnd: 500, gridScope: "wtw", maintenance: 0, retirement: 0 },
    reportIce: { ...common, name: "Rapor · benzinli WTW", powertrain: "ice", materials: 5, maintenance: 0, retirement: 0 },
  };
  const powertrains = { bev: "Tam elektrikli", phev: "Şarj edilebilir hibrit", ice: "Benzinli" };
  const gridScopes = { meter: "Elektrik tüketim noktası", wtw: "Elektrik tedarik zinciri (WTW)", custom: "Özel / belirtilmemiş kapsam" };
  const stages = [
    ["materials", "Hammadde ve araç parçaları", "#7d9ee9"],
    ["assembly", "Araç montajı ve lojistik", "#596f9d"],
    ["battery", "İlk batarya faktörü", "#25867a"],
    ["electricity", "Şarj elektriği", "#3157e2"],
    ["upstream", "Benzin tedariki (WTT)", "#bc825d"],
    ["tailpipe", "Egzoz (TTW)", "#9b4d29"],
    ["maintenance", "Bakım", "#c17a36"],
    ["replacement", "Batarya yenilemesi", "#7d69a9"],
    ["retirement", "Ömür sonu işlemleri", "#9ea9be"],
    ["credit", "Malzeme ikame kredisi", "#61788e"],
    ["reuseRefurbishment", "İkinci kullanım hazırlığı", "#8f7a59"],
    ["reuseEnergy", "İkinci kullanım enerji farkı", "#646f9a"],
    ["reuseCredit", "Yeni depolama ikame kredisi", "#57788e"],
  ];
  const ranges = {
    year: [1900, 2200], distance: [100, 1500000], annualKm: [100, 500000], occupancy: [1, 12], fleet: [1, 1000000],
    materials: [0, 100], assembly: [0, 100], capacity: [1, 1000], batteryFactor: [0, 1000],
    extraction: [0, 1000], refining: [0, 1000], cells: [0, 1000], pack: [0, 1000],
    consumption: [0.1, 150], efficiency: [1, 100], winterShare: [0, 100], winterIncrease: [0, 200],
    electricShare: [0, 100], gridStart: [0, 3000], gridEnd: [0, 3000], fuelConsumption: [0.1, 100],
    tailpipe: [0, 10000], upstream: [0, 10000], maintenance: [0, 100], replacementKm: [0, 1500000],
    replacementFactor: [0, 1000], retirement: [0, 100], recoveredMass: [0, 10000],
    displacedShare: [0, 100], netMaterialFactor: [0, 1000], reuseRefurbishment: [0, 100],
    reuseCapacity: [0, 1000], reuseDisplacement: [0, 100], newStorageFactor: [0, 1000],
    storageThroughput: [0, 5000000], reusedStorageEfficiency: [1, 100], newStorageEfficiency: [1, 100], storageGrid: [0, 3000],
  };
  const choice = {
    powertrain: Object.keys(powertrains), batteryMode: ["factor", "icct", "inventory"],
    chemistry: ["lfp", "nmc622", "nmc811"], region: ["eu", "us", "kr", "jp", "cn"],
    measurement: ["meter", "battery"], gridScope: Object.keys(gridScopes), allocation: ["cutoff", "substitution", "secondUse"],
  };
  const integerFields = ["year", "fleet"];

  function validate(profile) {
    if (!profile || typeof profile.name !== "string" || !profile.name.trim() || profile.name.length > 75) return "Senaryo adı 1–75 karakter olmalı.";
    if (typeof profile.dataNote !== "string" || profile.dataNote.length > 400) return "Veri notu 400 karakteri geçmemeli.";
    for (const [field, values] of Object.entries(choice)) {
      if (!values.includes(profile[field])) return `Geçersiz seçim: ${field}.`;
    }
    for (const [field, [min, max]] of Object.entries(ranges)) {
      const value = profile[field];
      if (!Number.isFinite(value) || value < min || value > max || (integerFields.includes(field) && !Number.isInteger(value))) {
        return `Geçersiz sayı: ${field} (${min}–${max}).`;
      }
    }
    if (profile.annualKm > profile.distance || profile.distance / profile.annualKm > 50) return "Yıllık mesafe ile ömür mesafesi 1–50 yıllık bir kullanım süresi vermeli.";
    if (profile.powertrain !== "ice" && profile.replacementKm >= profile.distance) return "Batarya yenilemesi ömür sonu mesafesinden önce olmalı. Yenileme yoksa 0 girin.";
    if (profile.allocation === "secondUse" && (profile.powertrain === "ice" || profile.reuseCapacity > profile.capacity)) {
      return "İkinci kullanım için bataryalı araç ve başlangıç kapasitesini aşmayan kalan kapasite seçin.";
    }
    return "";
  }

  function batteryFactor(p, regionalFactors) {
    if (p.batteryMode === "inventory") return p.extraction + p.refining + p.cells + p.pack;
    if (p.batteryMode === "icct") return regionalFactors[p.chemistry][p.region];
    return p.batteryFactor;
  }

  function simulate(p, regionalFactors, scale = {}) {
    const batteryEquipped = p.powertrain !== "ice";
    const electricFraction = p.powertrain === "bev" ? 1 : p.powertrain === "phev" ? p.electricShare / 100 : 0;
    const winterMultiplier = 1 + p.winterShare / 100 * p.winterIncrease / 100;
    const efficiency = p.measurement === "battery" ? p.efficiency / 100 : 1;
    const meter = p.consumption * winterMultiplier / efficiency * (scale.consumption ?? 1);
    const kwhPerKm = meter * electricFraction / 100;
    const litresPerKm = p.fuelConsumption * (1 - electricFraction) / 100;
    const gridScale = scale.grid ?? 1;
    const factor = batteryEquipped ? batteryFactor(p, regionalFactors) : 0;
    const batteryScale = scale.battery ?? 1;
    const battery = batteryEquipped ? p.capacity * factor * batteryScale / 1000 : 0;
    const replacement = batteryEquipped && p.replacementKm > 0
      ? p.capacity * p.replacementFactor * batteryScale / 1000 : 0;
    const credit = p.allocation === "substitution"
      ? -(p.recoveredMass * p.displacedShare / 100 * p.netMaterialFactor / 1000) : 0;
    const secondUse = p.allocation === "secondUse";
    const reuseRefurbishment = secondUse ? p.reuseRefurbishment : 0;
    const reuseEnergy = secondUse ? p.storageThroughput * (100 / p.reusedStorageEfficiency - 100 / p.newStorageEfficiency)
      * p.storageGrid / 1000000 : 0;
    const reuseCredit = secondUse ? -(p.reuseCapacity * p.reuseDisplacement / 100 * p.newStorageFactor / 1000) : 0;
    const gridAt = (km) => gridScale * (p.gridStart + (p.gridEnd - p.gridStart) * km / p.distance);
    const driving = (km) => {
      const power = kwhPerKm * km;
      const litres = litresPerKm * km;
      return {
        power, litres, electricity: power * (gridAt(0) + gridAt(km)) / 2 / 1000000,
        tailpipe: litres * p.tailpipe / 1000000, upstream: litres * p.upstream / 1000000,
        maintenance: p.maintenance * km / p.distance,
      };
    };
    const values = { ...driving(p.distance), materials: p.materials, assembly: p.assembly, battery,
      replacement, retirement: p.retirement, credit, reuseRefurbishment, reuseEnergy, reuseCredit };
    const total = stages.reduce((sum, [key]) => sum + values[key], 0);
    const production = p.materials + p.assembly + battery;
    const cumulative = (km, beforeEvent = false) => {
      const use = driving(km);
      const replaced = p.replacementKm > 0 && (km > p.replacementKm || (km === p.replacementKm && !beforeEvent));
      const retired = km === p.distance && !beforeEvent;
      return production + use.electricity + use.tailpipe + use.upstream + use.maintenance
        + (replaced ? replacement : 0) + (retired ? p.retirement + credit + reuseRefurbishment + reuseEnergy + reuseCredit : 0);
    };
    const slope = (km) => (kwhPerKm * gridAt(km) + litresPerKm * (p.tailpipe + p.upstream)) / 1000000
      + p.maintenance / p.distance;
    return {
      profile: p, total, gross: total - credit - reuseCredit, production, values, factor, meter, driving, gridAt, cumulative, slope,
      years: p.distance / p.annualKm, gKm: total * 1000000 / p.distance,
      passengerKm: total * 1000000 / (p.distance * p.occupancy), fleetTonnes: total * p.fleet,
      averageGrid: (gridAt(0) + gridAt(p.distance)) / 2,
    };
  }

  function timeline(result) {
    const { profile: p } = result;
    const points = new Set([0, p.distance]);
    for (let km = p.annualKm; km < p.distance; km += p.annualKm) points.add(km);
    if (result.values.replacement > 0) points.add(p.replacementKm);
    const ordered = [...points].sort((a, b) => a - b);
    return ordered.flatMap((km) => {
      const before = result.cumulative(km, true);
      const after = result.cumulative(km);
      const event = km === 0 ? "Üretim" : km === p.distance ? "Ömür sonu" : km === p.replacementKm && result.values.replacement > 0 ? "Batarya yenilemesi" : "Yıl sonu";
      const point = { km, year: p.year + km / p.annualKm, total: after, event, ...result.driving(km), factor: result.gridAt(km) };
      return before === after ? [point] : [{ ...point, total: before, event: event + " öncesi" }, point];
    });
  }

  function crossings(first, second) {
    const end = Math.min(first.profile.distance, second.profile.distance);
    const delta = (km, before) => first.cumulative(km, before) - second.cumulative(km, before);
    const slope = (km) => first.slope(km) - second.slope(km);
    const changes = [0, end, first.profile.replacementKm, second.profile.replacementKm].filter((km) => km >= 0 && km <= end);
    const ordered = [...new Set(changes)].sort((a, b) => a - b);
    const result = [];
    const sign = (value) => Math.abs(value) < 1e-9 ? 0 : Math.sign(value);
    const add = (km, type, next) => {
      if (result.some((item) => Math.abs(item.km - km) < 0.001 && item.type === type)) return;
      result.push({ km, type, next });
    };
    if (ordered.every((km) => sign(delta(km)) === 0 && sign(delta(km, true)) === 0 && sign(slope(km)) === 0)) {
      return { equal: true, events: [] };
    }
    for (let index = 0; index < ordered.length - 1; index++) {
      const start = ordered[index];
      const stop = ordered[index + 1];
      const a = slope(start);
      const b = slope(stop);
      const gradientZero = sign(a) * sign(b) < 0 ? start - a * (stop - start) / (b - a) : null;
      const boundaries = gradientZero === null ? [start, stop] : [start, gradientZero, stop];
      boundaries.slice(0, -1).forEach((left, i) => {
        const right = boundaries[i + 1];
        const leftSign = sign(delta(left));
        const rightSign = sign(delta(right, right === stop));
        if (leftSign === 0 && rightSign !== 0) add(left, "equal", left === gradientZero ? null : rightSign);
        if (leftSign !== 0 && rightSign === 0) {
          const signAfter = right < stop ? leftSign : (right === end ? 0 : sign(delta(right)));
          add(right, "equal", signAfter || null);
        }
        if (leftSign * rightSign !== -1) return;
        let low = left;
        let high = right;
        for (let step = 0; step < 45; step++) {
          const mid = (low + high) / 2;
          if (Math.sign(delta(mid)) === leftSign) low = mid;
          else high = mid;
        }
        add((low + high) / 2, "equal", rightSign);
      });
      const before = sign(delta(stop, true));
      const after = sign(delta(stop));
      if (before !== after && (first.cumulative(stop, true) !== first.cumulative(stop)
        || second.cumulative(stop, true) !== second.cumulative(stop))) {
        add(stop, after === 0 ? "equal" : "step", after || null);
      }
    }
    return { equal: false, events: result.sort((a, b) => a.km - b.km) };
  }

  function uncertainty(profile, regionalFactors, spreads, seed = 42, iterations = 1500) {
    let state = seed >>> 0;
    const random = () => {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      return state / 4294967296;
    };
    const triangular = (spread) => 1 + (random() - random()) * spread / 100;
    const outputs = Array.from({ length: iterations }, () => simulate(profile, regionalFactors, {
      grid: triangular(spreads.grid), consumption: triangular(spreads.consumption), battery: triangular(spreads.battery),
    }).total).sort((a, b) => a - b);
    const quantile = (p) => {
      const index = p * (outputs.length - 1);
      const lower = Math.floor(index);
      return outputs[lower] + (outputs[Math.ceil(index)] - outputs[lower]) * (index - lower);
    };
    const sensitivity = Object.keys(spreads).map((key) => {
      const low = simulate(profile, regionalFactors, { [key]: 1 - spreads[key] / 100 }).total;
      const high = simulate(profile, regionalFactors, { [key]: 1 + spreads[key] / 100 }).total;
      return { key, low, high, impact: high - low };
    }).sort((a, b) => b.impact - a.impact);
    return { outputs, p05: quantile(.05), p50: quantile(.5), p95: quantile(.95), sensitivity };
  }

  function chargePlan(rows, power) {
    const studied = rows.map((row) => ({ ...row, planned: 0 }));
    const energy = studied.reduce((sum, row) => sum + row.energy, 0);
    if (energy <= 0) throw new Error("En az bir saatte pozitif sayaç tüketimi girin.");
    if (studied.some((row) => row.energy > power + 1e-8 || (!row.available && row.energy > 0))) {
      throw new Error("Mevcut plan, belirtilen güç sınırını veya araç uygunluğunu aşıyor.");
    }
    let remaining = energy;
    const allowed = studied.filter((row) => row.available).sort((a, b) => a.factor - b.factor || a.hour - b.hour);
    for (const slot of allowed) {
      slot.planned = Math.min(remaining, power);
      remaining -= slot.planned;
    }
    const before = studied.reduce((sum, row) => sum + row.energy * row.factor, 0) / 1000;
    const after = studied.reduce((sum, row) => sum + row.planned * row.factor, 0) / 1000;
    return { rows: studied.sort((a, b) => a.hour - b.hour), before, after, energy, meanBefore: before * 1000 / energy, meanAfter: after * 1000 / energy };
  }

  const api = { examples, powertrains, gridScopes, stages, ranges, choice, validate, simulate, timeline, crossings, uncertainty, chargePlan };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.LabModel = api;
})(globalThis);
