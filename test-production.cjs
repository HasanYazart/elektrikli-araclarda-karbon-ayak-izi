const test = require("node:test");
const assert = require("node:assert/strict");
const Data = require("./dist/production-data.js");
const Model = require("./dist/production-model.js");
const Cycle = require("./dist/cycle-model.js");

function close(actual, expected, tolerance = 1e-7) {
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} != ${expected}`);
}

test("Her araç profili kütleyi ve yaşam döngüsü aşamalarını korur", () => {
  for (const [key, vehicle] of Object.entries(Data.vehicles)) {
    const state = Model.scenario(key);
    const result = Model.calculate(state);
    close(result.mass, vehicle.weight);
    close(result.production, result.components.reduce((sum, part) => sum + part.total, 0) + result.batteryTotal + result.assemblyKg);
    close(result.production, result.stages.slice(0, 3).reduce((sum, step) => sum + step.kg, 0));
    close(result.beforeCharge, result.production + result.delivery);
    close(result.ready, result.cycle.readyTonnes * 1000);
    close(result.lifetimeKg, result.stages.reduce((sum, stage) => sum + stage.kg, 0) + state.maintenanceKg + state.processingKg);
  }
});

test("Parça kütlesi, geri dönüştürülmüş oran ve proses elektriği doğru kalemleri etkiler", () => {
  const state = Model.scenario();
  const base = Model.calculate(state);
  const part = state.components[0];
  const row = part.rows[0];
  const m = state.materials[row.material];
  const previousMass = row.mass;
  const oldFactor = m.virgin * (1 - row.recycled / 100) + m.secondary * row.recycled / 100;
  row.mass += 10;
  const heavier = Model.calculate(state);
  close(heavier.rawNonBattery - base.rawNonBattery, 10 * oldFactor);
  close(heavier.mass - base.mass, 10);
  close(heavier.delivery - base.delivery, 10 / 1000 * state.deliveryKm * state.deliveryFactor / 1000);
  row.mass = previousMass;
  row.recycled = 100;
  const recycled = Model.calculate(state);
  close(recycled.rawNonBattery - base.rawNonBattery, previousMass * (m.secondary - oldFactor));
  part.electricity += 100;
  const processed = Model.calculate(state);
  close(processed.processNonBattery - recycled.processNonBattery, 100 * state.partGrid / 1000);
  close(processed.assemblyKg, recycled.assemblyKg);
});

test("Volvo'nun yayımlanan batarya yükü hammaddeye yeniden eklenmez", () => {
  for (const key of ["ex30Lfp", "ex30Nmc"]) {
    const state = Model.scenario(key);
    const reported = Model.calculate(state);
    close(reported.batteryTotal, Data.vehicles[key].batteryKg);
    close(reported.batteryRaw, 0);
    state.batteryMode = "inventory";
    const inventory = Model.calculate(state);
    close(inventory.batteryRaw, state.nominal * (state.extraction + state.refining));
    close(inventory.batteryTotal, inventory.batteryRaw + inventory.batteryCell + inventory.batteryPack);
  }
});

test("Fabrika ve batarya elektrik kaynakları kullanım şarjından bağımsızdır", () => {
  const state = Model.scenario();
  const base = Model.calculate(state);
  state.factoryGrid = 100;
  let next = Model.calculate(state);
  close(next.assemblyKg - base.assemblyKg, (100 - 462) / 1000 * state.factory.reduce((sum, item) => sum + item.electricity, 0));
  close(next.electricity, base.electricity);
  close(next.batteryTotal, base.batteryTotal);
  state.batteryGrid = 200;
  const battery = Model.calculate(state);
  close(battery.batteryTotal - next.batteryTotal, state.nominal * state.cellElectricity * (200 - 462) / 1000);
  close(battery.electricity, next.electricity);
  state.useGrid = 50;
  next = Model.calculate(state);
  close(next.production, battery.production);
  close(next.cycle.first.kg, battery.cycle.first.kg);
  assert.ok(next.electricity < battery.electricity);
});

test("Tek şarj enerji denklemi korunur ve ömür toplamına iki kez eklenmez", () => {
  const state = Model.scenario();
  const base = Model.calculate(state);
  close(base.session.stored, 36);
  close(base.session.meter, 40);
  close(base.session.losses, 4);
  close(base.session.kg, 18.48);
  close(base.session.hours, 40 / 7.4);
  state.sessionStart = 0;
  state.sessionEnd = 100;
  const full = Model.calculate(state);
  assert.ok(full.session.kg > base.session.kg);
  close(full.lifetimeKg, base.lifetimeKg);
  assert.throws(() => Model.chargeSession(60, 80, 20, 90, 462, 7.4), RangeError);
  close(Model.chargeSession(60, 40, 40, 90, 462, 7.4).kg, 0);
});

test("Sayaç tüketimi referans verimiyle dönüştürülür ve şarj kaybı çift sayılmaz", () => {
  const state = Model.scenario("ex30Lfp");
  const base = Model.calculate(state);
  close(base.inputs.consumption, state.consumption * state.referenceEfficiency / 100);
  state.efficiency = 80;
  const loss = Model.calculate(state);
  close(loss.inputs.consumption, base.inputs.consumption);
  assert.ok(loss.electricity > base.electricity);
});

test("Ayrıntılı sayfaya aktarılan bütün senaryo girdileri aynı toplamı verir", () => {
  const state = Model.scenario("ex30Nmc");
  Object.assign(state, { deliveryKm: 1234, firstSoc: 72, firstGrid: 100, efficiency: 88, power: 50, distance: 186000, finalSoc: 15 });
  const result = Model.calculate(state);
  const params = new URLSearchParams();
  for (const key of Cycle.scenarioFields) params.set(key, String(result.inputs[key]));
  const inputs = { ...Cycle.defaults, ...Object.fromEntries([...params].map(([key, value]) => [key, Number(value)])) };
  assert.equal(Cycle.validate(inputs), null);
  close(Cycle.calculate(inputs).total * 1000, result.lifetimeKg);
});

test("Geçersiz kapasite, olumsuz kütle, bozuk doluluk ve NaN değerleri reddedilir", () => {
  const state = Model.scenario();
  assert.throws(() => Model.calculate({ ...state, usable: 200 }), RangeError);
  assert.throws(() => Model.calculate({ ...state, power: NaN }), RangeError);
  assert.throws(() => Model.calculate({ ...state, sessionStart: 90, sessionEnd: 20 }), RangeError);
  state.components[0].rows[0].mass = -1;
  assert.throws(() => Model.calculate(state), RangeError);
});
