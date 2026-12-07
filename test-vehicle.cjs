const assert = require("node:assert/strict");
const { test } = require("node:test");
const cycle = require("./dist/cycle-model.js");
const { calculate } = require("./dist/vehicle-model.js");

function close(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-7, `Beklenen ${expected}, hesaplanan ${actual}`);
}

test("Yaşam döngüsü kararları ilgili emisyon kalemini ve toplamı değiştirir", () => {
  const base = calculate();
  const material = calculate({ materialsSaving: 20 });
  close(base.totalKg - material.totalKg, 841.5666);
  const factory = calculate({ assemblyKg: 700, batteryFactor: 45 });
  close(base.totalKg - factory.totalKg, 1200);
  const transport = calculate({ deliveryKm: 250 });
  close(base.totalKg - transport.totalKg, 81);
  const electricity = calculate({ grid: 250, efficiency: 95 });
  assert.ok(electricity.totalKg < base.totalKg - 8000);
  close(electricity.parts.motor.use, 3200 / 0.95 * 0.25);
  const lifetime = calculate({ maintenanceKg: 600, processingKg: 200 });
  close(base.totalKg - lifetime.totalKg, 300);
  close(Object.values(lifetime.phases).reduce((total, phase) => total + phase, 0), lifetime.totalKg);
});

test("Referans aracın dört aşaması mevcut yaşam döngüsü toplamını korur", () => {
  const result = calculate();
  close(result.totalKg, cycle.calculate(cycle.defaults).total * 1000);
  close(result.phases.production, 9000);
  close(result.phases.delivery, 146.51333333333333);
  close(result.phases.use, 19541.24);
  close(result.phases.end, 300);
  close(result.consumption, 18);
  close(result.rangeKm, 1000 / 3);
});

test("Motorun üretim envanteri sabittir, yalnızca enerji kaybı verime göre değişir", () => {
  for (const [motor, consumption, lostKwh] of [[80, 20, 7200], [90, 18, 3200], [98, 16.693877551020407, 587.7551020408164]]) {
    const result = calculate({ motor });
    close(result.parts.motor.production, 180.76);
    close(result.consumption, consumption);
    close(result.cycle.energy.driving, 28800 + 4000 + lostKwh);
    close(result.parts.motor.use, lostKwh / 0.9 * 0.469);
    close(result.totalKg - calculate().totalKg, (lostKwh - 3200) / 0.9 * 0.469);
  }
});

test("Kapasite, paket üretimini ve tam dolu menzili birlikte belirler", () => {
  for (const battery of [35, 60, 90]) {
    const result = calculate({ battery });
    close(result.parts.battery.production, battery * 60);
    close(result.phases.production, 5400 + battery * 60);
    close(result.rangeKm, battery / 0.18);
    close(result.cycle.energy.final, battery * 0.2);
    close(result.consumption, 18);
  }
});

test("Geri dönüştürülmüş granül yalnızca tampon hammaddesinin payını değiştirir", () => {
  const base = calculate();
  for (const [plastic, kg, resinKg] of [[0, 11.407, 10], [40, 8.807, 7.4], [100, 4.907, 3.5]]) {
    const result = calculate({ plastic });
    close(result.parts.plastic.production, kg);
    close(result.parts.plastic.resinKg, resinKg);
    close(result.parts.plastic.moldingKg, 1.407);
    close(result.phases.production, 9000 - (11.407 - kg));
    close(result.totalKg - base.totalKg, kg - 11.407);
    close(result.rangeKm, base.rangeKm);
  }
});

test("Birlikte değişen ayarlar parçaları, dolumu ve montajı yalnızca bir kez sayar", () => {
  const result = calculate({ motor: 80, battery: 90, plastic: 100 });
  close(result.rangeKm, 450);
  close(result.phases.production, 4207.833 + 180.76 + 4.907 + 5400 + 1000);
  close(result.cycle.energy.totalMeter, (40000 + 18) / 0.9);
  close(result.totalKg, 10793.5 + 121.5 + 800 + 300 + (40000 + 18) / 0.9 * 0.469);
  close(Object.values(result.phases).reduce((sum, kg) => sum + kg, 0), result.totalKg);
  close(result.cycle.total * 1000, result.totalKg);
});

test("Ayrıntılı hesaba aktarılan girdiler parça senaryosunun toplamını yeniden üretir", () => {
  const result = calculate({ motor: 85, battery: 45, plastic: 75 });
  const inputs = result.inputs;
  assert.ok(inputs);
  close(inputs.materials, 4.395125);
  close(inputs.nominal, 45);
  close(inputs.usable, 45);
  close(inputs.consumption, 18.941176470588236);
  assert.equal(cycle.validate(inputs), null);
  close(cycle.calculate(inputs).total * 1000, result.totalKg);
});

test("Model fiziksel senaryo sınırlarını uygular", () => {
  for (const settings of [{ motor: 79 }, { motor: 99 }, { battery: 34 }, { battery: 91 },
    { plastic: -1 }, { plastic: 101 }, { battery: NaN }, { motor: Infinity }]) {
    assert.throws(() => calculate(settings), RangeError);
  }
});
