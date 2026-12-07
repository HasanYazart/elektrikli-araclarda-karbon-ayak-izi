const assert = require("node:assert/strict");
const { test } = require("node:test");
const quick = require("./dist/model.js");
const lab = require("./dist/lab-model.js");
const cycle = require("./dist/cycle-model.js");
const { examples } = lab;
const factors = quick.batteryFactors;
const run = (profile) => lab.simulate(profile, factors);

function close(actual, expected, tolerance = 1e-8) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `Beklenen ${expected}, hesaplanan ${actual}`);
}

test("Türkiye dağıtım faktörü ve raporun eş kapsamlı kontrolü", () => {
  const baseline = run(examples.stable);
  close(baseline.values.electricity, 16.884);
  close(baseline.driving(15000).electricity * 1000, 1266.3);
  close(quick.calculate(quick.presets.turkey).total, baseline.total);
  const ev = run(examples.reportEv);
  const ice = run(examples.reportIce);
  close(ev.total, 27);
  close(ice.total, 42);
  close(lab.crossings(ev, ice).events[0].km, 100000 / 3, 0.00001);
  close(lab.crossings(ice, ev).events[0].km, 100000 / 3, 0.00001);
  assert.deepEqual(lab.crossings(ev, ev), { equal: true, events: [] });
});

test("Doğrusal elektrik faktörü değişimi ve sayaç kaybı", () => {
  const model = run({ ...examples.transition, measurement: "battery", consumption: 16.2, efficiency: 90 });
  close(model.averageGrid, 359.5);
  close(model.meter, 18);
  close(model.values.power, 36000);
  close(model.values.electricity, 12.942);
  close(model.driving(100000).electricity, 7.4565);
  close(model.total, 23.042);
  close(model.fleetTonnes, model.total * 10);
  close(model.passengerKm, model.gKm / 1.5);
});

test("PHEV elektrikli mesafe payı, soğuk koşullar ve egzoz ayrımı", () => {
  const model = run({ ...examples.phev, gridStart: 500, gridEnd: 500, consumption: 20,
    winterShare: 25, winterIncrease: 40, electricShare: 50, distance: 100000 });
  close(model.values.power, 11000);
  close(model.values.litres, 3000);
  close(model.values.electricity, 5.5);
  close(model.values.upstream, 1.95);
  close(model.values.tailpipe, 7.05);
});

test("Batarya modeli, yenileme adımı ve ömür sonu tahsisi", () => {
  const model = run({ ...examples.reportEv, batteryMode: "icct", chemistry: "lfp", region: "jp",
    replacementKm: 50000, replacementFactor: 65, retirement: 0.4,
    allocation: "substitution", recoveredMass: 90, displacedShare: 50, netMaterialFactor: 4 });
  close(model.values.battery, 3.96);
  close(model.values.replacement, 3.9);
  close(model.values.credit, -0.18);
  close(model.cumulative(50000) - model.cumulative(50000, true), 3.9);
  close(model.cumulative(200000) - model.cumulative(200000, true), 0.22);
  close(model.gross - model.total, 0.18);
  close(lab.timeline(model).at(-1).total, model.total);
  assert.equal(lab.timeline(model).filter(({ km }) => km === 50000).length, 2);
  const inventory = run({ ...examples.reportEv, batteryMode: "inventory" });
  close(inventory.factor, 60);
  close(inventory.values.battery, 3.6);
});

test("Yenileme sonrası yeniden sıralama ve ikinci başabaş", () => {
  const ev = run({ ...examples.reportEv, replacementKm: 50000, replacementFactor: 70 });
  const ice = run(examples.reportIce);
  const { events } = lab.crossings(ev, ice);
  assert.deepEqual(events.map((item) => [Math.round(item.km), item.type, item.next]), [
    [33333, "equal", -1], [50000, "step", 1], [80000, "equal", -1],
  ]);
  const shortened = run({ ...examples.reportIce, distance: 30000 });
  assert.deepEqual(lab.crossings(ev, shortened).events, []);
});

test("İkinci kullanımda eş depolama hizmeti ve çifte kredinin önlenmesi", () => {
  const p = { ...examples.reportEv, allocation: "secondUse", retirement: 0.3,
    reuseRefurbishment: 0.35, reuseCapacity: 40, reuseDisplacement: 80,
    newStorageFactor: 70, storageThroughput: 36000, reusedStorageEfficiency: 75, newStorageEfficiency: 90,
    storageGrid: 300, recoveredMass: 50, netMaterialFactor: 25 };
  const model = run(p);
  close(model.values.credit, 0);
  close(model.values.reuseRefurbishment, .35);
  close(model.values.reuseEnergy, 2.4);
  close(model.values.reuseCredit, -2.24);
  close(model.total, 27.81);
  close(lab.timeline(model).at(-1).total, model.total);
  assert.equal(lab.validate(p), "");
  assert.match(lab.validate({ ...p, reuseCapacity: 80 }), /kapasite/);
});

test("Monte Carlo yüzdelikleri aynı tohumla tekrarlanır", () => {
  const spreads = { grid: 25, consumption: 15, battery: 20 };
  const first = lab.uncertainty(examples.transition, factors, spreads, 42);
  const same = lab.uncertainty(examples.transition, factors, spreads, 42);
  assert.equal(first.outputs.length, 1500);
  assert.deepEqual(first.outputs, same.outputs);
  assert.ok(first.p05 < first.p50 && first.p50 < first.p95);
  assert.notEqual(first.p05, lab.uncertainty(examples.transition, factors, spreads, 7).p05);
  const fixed = lab.uncertainty(examples.transition, factors, { grid: 0, consumption: 0, battery: 0 });
  close(fixed.p05, fixed.p95);
});

test("Saatlik plan enerjiyi korur ve uygun olmayan saatten kaçınır", () => {
  const data = [
    { hour: 17, energy: 0, factor: 100, available: false },
    { hour: 18, energy: 7, factor: 600, available: true },
    { hour: 19, energy: 5, factor: 500, available: true },
    { hour: 20, energy: 0, factor: 300, available: true },
    { hour: 21, energy: 0, factor: 400, available: true },
  ];
  const model = lab.chargePlan(data, 7);
  close(model.energy, 12);
  close(model.before, 6.7);
  close(model.after, 4.1);
  close(model.rows.reduce((total, row) => total + row.planned, 0), model.energy);
  assert.equal(model.rows[0].planned, 0);
  assert.throws(() => lab.chargePlan(data, 6), /güç/);
  assert.throws(() => lab.chargePlan(data.map((row) => ({ ...row, energy: 0 })), 7), /pozitif/);
});

test("Senaryo sınırları, süre ve ömür sonu kontrolleri", () => {
  assert.equal(lab.validate(examples.transition), "");
  assert.match(lab.validate({ ...examples.transition, annualKm: 100 }), /50/);
  assert.match(lab.validate({ ...examples.transition, replacementKm: 200000 }), /yenilemesi/);
  assert.match(lab.validate({ ...examples.transition, powertrain: "invalid" }), /Geçersiz/);
});

test("Yola çıkış, sürüş ve yeniden dolum sayaç dengesini korur", () => {
  const p = cycle.defaults;
  const result = cycle.calculate(p);
  assert.equal(cycle.validate(p), null);
  close(result.first.stored, 48);
  close(result.first.meter, 160 / 3);
  assert.equal(result.trip.completed, true);
  close(result.trip.consumed, 32.4);
  close(result.trip.arrivalSoc, 26);
  close(result.trip.departureSoc, 80);
  close(result.trip.refill.stored, 32.4);
  close(result.trip.refill.meter, 36);
  close(result.trip.refill.losses, 3.6);
  close(result.trip.refill.kg, 16.884);
  close(result.trip.hours, 36 / 11);
  close(result.delivery, .1215);
  close(result.readyTonnes, 9.146513333333333);
});

test("Rota batarya alt sınırında kesilir ve dolum o noktadan başlar", () => {
  const result = cycle.calculate({ ...cycle.defaults, tripKm: 250 });
  assert.equal(result.trip.completed, false);
  close(result.trip.drivenKm, 700 / 3);
  close(result.trip.arrivalSoc, 10);
  close(result.trip.refill.stored, 42);
  close(result.trip.refill.meter, 140 / 3);
  const depleted = cycle.calculate({ ...cycle.defaults, reserve: 0, tripKm: 300 });
  close(depleted.trip.arrivalSoc, 0);
  close(depleted.trip.refill.stored, 48);
  const aboveTarget = cycle.calculate({ ...cycle.defaults, targetSoc: 20 });
  close(aboveTarget.trip.refill.meter, 0);
  close(aboveTarget.trip.departureSoc, 26);
});

test("Ömür boyu toplam ilk enerjiyi ve örnek yolculuğu iki kez saymaz", () => {
  const p = cycle.defaults;
  const baseline = cycle.calculate(p);
  close(baseline.energy.driving, 36000);
  close(baseline.routine.stored, 35964);
  close(baseline.energy.totalMeter, (36000 + 12) / .9);
  close(baseline.total, 28.987753333333333);
  close(cycle.calculate({ ...p, tripKm: 50 }).total, baseline.total);
  const differentSources = cycle.calculate({ ...p, firstGrid: 0, grid: 500 });
  close(differentSources.first.kg, 0);
  close(differentSources.routine.kg, differentSources.routine.meter * .5);
});

test("Paket yenilemesi, işlem emisyonu ve kapasite sınırları uygulanır", () => {
  const p = cycle.defaults;
  const renewed = cycle.calculate({ ...p, replacement: 1, removedSoc: 15, replacementFactor: 50 });
  close(renewed.energy.removed, 9);
  close(renewed.energy.totalMeter, (36000 + 12 + 9) / .9);
  close(renewed.stages.find((stage) => stage.key === "replacement").tonnes, 3);
  close(renewed.stages.find((stage) => stage.key === "end").tonnes, .3);
  assert.equal(cycle.validate({ ...p, usable: 80 }).key, "usable");
  assert.equal(cycle.validate({ ...p, reserve: 90 }).key, "reserve");
  const parked = cycle.calculate({ ...p, lifetime: 100, tripKm: 50, finalSoc: 0 });
  close(parked.routine.meter, 0);
  close(parked.energy.unusedFirst, 30);
});

test("Uzun rota, iki ara dolumu ve varıştaki dolumu ayrı hesaplar", () => {
  const result = cycle.calculate({ ...cycle.defaults, tripKm: 600 });
  assert.equal(result.trip.completed, false);
  const journey = result.journey ?? {};
  assert.equal(journey.completed, true);
  assert.equal(journey.stops, 2);
  close(journey.drivenKm, 600);
  close(journey.arrivalSoc, 40);
  close(journey.enroute.stored, 84);
  close(journey.refill.stored, 24);
  close(journey.totalMeter, 120);
  close(journey.totalKg, 56.28);
});

test("Varış alt sınıra denk geliyorsa fazladan ara durak eklenmez", () => {
  const { journey = {} } = cycle.calculate({ ...cycle.defaults, tripKm: 700 });
  assert.equal(journey.stops, 2);
  close(journey.arrivalSoc, 10);
  close(journey.refill.stored, 42);
  close(journey.totalMeter, 140);
});

test("Dolum hedefi batarya alt sınırını aşmıyorsa rota kalan mesafeyi tamamlamaz", () => {
  const { journey = {} } = cycle.calculate({ ...cycle.defaults, tripKm: 600, targetSoc: 10 });
  assert.equal(journey.completed, false);
  assert.equal(journey.stops, 0);
  close(journey.drivenKm, 700 / 3);
  close(journey.totalKg, 0);
});

test("Şebeke iki döneme ayrıldığında sayaç enerjisi korunur ve faktörler doğru döneme uygulanır", () => {
  const inputs = { ...cycle.defaults, gridMode: 1, gridSwitchKm: 100000, laterGrid: 250 };
  const result = cycle.calculate(inputs);
  assert.equal(cycle.validate(inputs), null);
  assert.equal(result.periods?.length, 2);
  close(result.periods[0].stored, 17952);
  close(result.periods[1].stored, 18012);
  close(result.routine.meter, 39960);
  close(result.routine.kg, 14358.32);
  close(result.total, 24.604833333333333);
  assert.equal(cycle.validate({ ...inputs, gridSwitchKm: inputs.lifetime })?.key, "gridSwitchKm");
});

test("İlk dolum geçişe kadarki tüm sürüşü karşılıyorsa erken dönem şebekesine tekrar yük yazılmaz", () => {
  const result = cycle.calculate({ ...cycle.defaults, gridMode: 1, gridSwitchKm: 100, laterGrid: 250 });
  assert.equal(result.periods?.length, 2);
  close(result.periods[0].meter, 0);
  close(result.periods[1].meter, 39960);
  close(result.routine.kg, 9990);
});
