const assert = require("node:assert/strict");
const { test } = require("node:test");
const THREE = require("./dist/vendor/three/three.min.js");

require("./dist/ex30-wheels.js");
require("./dist/car-mesh.js");

function makeCar() {
  return globalThis.CarMesh.create(THREE);
}

function bounds(root) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  box.getSize(size);
  return size;
}

test("EX30 mesh has finite, plausible overall dimensions including mirrors", () => {
  const { root } = makeCar();
  const size = bounds(root);
  root.traverse(node => {
    if (!node.isMesh) return;
    for (const field of ["position", "normal"]) {
      assert.ok(node.geometry.attributes[field].array.every(Number.isFinite), `${node.parent.name} ${field}`);
    }
  });
  assert.ok([size.x, size.y, size.z].every(Number.isFinite));
  assert.ok(Math.abs(size.z - 4.233) < 0.025, `length ${size.z}`);
  assert.ok(Math.abs(size.x - 2.032) < 0.015, `width ${size.x}`);
  assert.ok(Math.abs(size.y - 1.55) < 0.02, `height ${size.y}`);
});

test("mesh exposes selectable part tags and hood, charge, and cutaway controls", () => {
  const { root, update } = makeCar();
  const tags = new Set();
  root.traverse(object => { if (object.userData.part) tags.add(object.userData.part); });
  for (const tag of ["body", "motor", "battery", "cabin", "wheels", "charge"]) {
    assert.ok(tags.has(tag), `missing selectable part ${tag}`);
  }
  const hood = root.getObjectByName("Hood hinge");
  const chargeDoor = root.getObjectByName("Charging inlet cover");
  const inlet = root.getObjectByName("Charging inlet");
  const panel = root.getObjectByName("Formed body panels").children[0];
  assert.ok(hood && chargeDoor && inlet);
  assert.equal(inlet.visible, false);
  update({ hood: 1, charge: 1, cutaway: 1 });
  assert.equal(inlet.visible, true);
  assert.ok(panel.material.transparent && panel.material.opacity < 0.4);
  assert.notEqual(hood.rotation.x, 0);
  assert.notEqual(chargeDoor.rotation.y, 0);
  assert.ok(bounds(root).toArray().every(Number.isFinite));
  update();
  assert.equal(Math.abs(hood.rotation.x), 0);
  assert.equal(chargeDoor.rotation.y, 0);
  assert.equal(inlet.visible, false);
  assert.equal(panel.material.opacity, 1);
});

test("paint changes lacquer color and reset restores the original finish", () => {
  const { root, paint, update } = makeCar();
  let lacquer;
  root.traverse(object => {
    if (object.material?.isMeshPhysicalMaterial) lacquer = object.material;
  });
  assert.ok(lacquer, "lacquer material is present");
  const original = lacquer.color.getHex();
  update({ cutaway: 1 });
  paint(0xc45235);
  assert.equal(lacquer.color.getHex(), 0xc45235);
  assert.equal(root.getObjectByName("Formed body panels").children[0].material.color.getHex(), 0xc45235);
  update();
  paint(original);
  assert.equal(lacquer.color.getHex(), original);
});
