(function (scope) {
  "use strict";

  scope.createEX30Wheels = function ({
    wheels, axles, hubY, group, surface, box, cylinderX, material, point,
    black, shadow, bright, alloy, graphite, rubber, tread, brakeCaliper,
  }) {
    const turn = 2 * Math.PI;
    const spokePitch = turn / 5;
    const gloss = material(0x15181c, .25, .35);
    const machined = material(0xeeeeea, .26, .49);
    const polar = (x, radius, angle) => point(x, radius * Math.cos(angle), radius * Math.sin(angle));
    const mix = (a, b, t) => a + (b - a) * t;

    function ring(wheel, finish, profile, steps = 56) {
      return surface(wheel, finish, steps, profile.length - 1, (angle, row) => {
        const [x, radius] = profile[Math.round(row * (profile.length - 1))];
        return polar(x, radius, angle * turn);
      }, true);
    }

    const shoulder = [[.063, .3544], [.078, .3534], [.091, .3485], [.103, .339], [.111, .324]];
    const treadProfile = [
      [.012, .355], [.017, .3485], [.022, .3547],
      [.044, .3546], [.050, .3481], [.056, .3544],
    ];
    const sidewall = [...shoulder, [.1155, .306], [.1145, .285], [.109, .266], [.101, .254]];
    const tyreProfile = [...treadProfile, ...sidewall];
    const tyreSection = [...tyreProfile.slice().reverse().map(([x, radius]) => [-x, radius]), ...tyreProfile];

    function addTyre(wheel) {
      ring(wheel, rubber, tyreSection, 64).name = "Low-profile tyre";
      ring(wheel, tread, [[.1147, .285], [.116, .2885], [.1149, .292]], 48);

      for (const side of [-1, 1]) {
        for (let block = 0; block < 36; block++) {
          const start = (block + (side > 0 ? .4 : 0)) * turn / 36;
          const sweep = block % 2 ? .065 : .083;
          surface(wheel, shadow, 1, shoulder.length - 1, (edge, row) => {
            const [x, radius] = shoulder[Math.round(row * (shoulder.length - 1))];
            return polar(side * (x + .00035), radius + .00035, start + side * (row * sweep + edge * .009));
          }, true);
        }
      }
    }

    // Station angles follow the swept edge of each milled spoke from hub to rim.
    const blade = [
      [.053, -.32, .24, .086, .089, .085],
      [.081, -.31, .25, .090, .094, .087],
      [.138, -.29, .29, .095, .102, .091],
      [.198, -.27, .34, .103, .112, .099],
      [.235, -.26, .36, .108, .114, .104],
      [.249, -.25, .35, .109, .113, .106],
      [.255, -.24, .34, .109, .110, .107],
    ];

    function addSpoke(wheel, angle) {
      function face(finish, name, from, to, across) {
        surface(wheel, finish, across, blade.length - 1, (u, v) => {
          const [r, leading, trailing, left, ridge, right] = blade[Math.round(v * (blade.length - 1))];
          const t = mix(from, to, u);
          const x = t <= .72 ? mix(left, ridge, t / .72) : mix(ridge, right, (t - .72) / .28);
          return polar(x, r, angle + mix(leading, trailing, t));
        }).name = name;
      }
      face(machined, "Diamond-cut spoke", 0, .72, 3);
      face(graphite, "Spoke bevel", .72, .82, 1);
      face(alloy, "Spoke edge", .82, 1, 2);

      surface(wheel, gloss, 4, blade.length - 1, (u, v) => {
        const [r, leading, trailing, left, , right] = blade[Math.round(v * (blade.length - 1))];
        const start = trailing + .055;
        const end = spokePitch + leading - .065;
        const x = mix(right, left, u) - .011 + Math.sin(Math.PI * u) * .004;
        return polar(x, r, angle + mix(start, end, u));
      }).name = "Gloss-black aero insert";
    }

    function addCap(wheel) {
      cylinderX(wheel, black, .081, 0, 0, .061, .016, 32);
      ring(wheel, graphite, [[.089, .032], [.097, .030], [.101, .027], [.101, .023]], 24);
      ring(wheel, bright, [[.101, .0253], [.102, .025], [.102, .0239], [.101, .0237]], 24);
      cylinderX(wheel, gloss, .099, 0, 0, .024, .005, 24).name = "Volvo center cap";

      const vee = [[0, 1], [.5, 0], [1, 1]];
      const oval = [[.2, 0], [0, .2], [0, .8], [.2, 1], [.8, 1], [1, .8], [1, .2], [.8, 0], [.2, 0]];
      const ell = [[0, 1], [0, 0], [1, 0]];
      [vee, oval, ell, vee, oval].forEach((glyph, i) => {
        const offset = i * .0068 - .016;
        glyph.slice(1).forEach(([u, v], j) => {
          const [u0, v0] = glyph[j];
          const z = -offset - (u + u0) * .0023;
          const y = (v + v0 - 1) * .0033;
          const dy = (v - v0) * .0066;
          const dz = -(u - u0) * .0046;
          const stroke = box(wheel, bright, .102, y, z, .0011, Math.hypot(dy, dz) + .0005, .00085);
          stroke.rotation.x = Math.atan2(dz, dy);
        });
      });
    }

    for (const side of [-1, 1]) for (const axle of axles) {
      const wheel = group("20-inch five-spoke aero wheel", wheels);
      wheel.position.set(side * (axle>0 ? .795 : .7975), hubY, axle);
      wheel.rotation.y = side < 0 ? Math.PI : 0;

      addTyre(wheel);
      ring(wheel, graphite, [[-.107, .246], [-.104, .256], [.096, .257], [.111, .254], [.111, .249], [.101, .241], [-.100, .237]]);
      ring(wheel, bright, [[.103, .257], [.111, .252], [.109, .249]]);
      ring(wheel, shadow, [[.074, .249], [.068, .235], [.066, .051]]);
      const rotorRadius = axle > 0 ? .173 : .156;
      cylinderX(wheel, alloy, .024, 0, 0, rotorRadius, .010, 32);
      cylinderX(wheel, graphite, .018, 0, 0, .071, .014, 24);
      const caliper = box(wheel, brakeCaliper, .026, .049, rotorRadius - .012, .035, .082, .036);
      caliper.rotation.x = -.28;

      const clocking = axle > 0 ? -.14 : .17;
      for (let spoke = 0; spoke < 5; spoke++) addSpoke(wheel, clocking + spoke * spokePitch);
      addCap(wheel);
    }
  };
})(typeof window === "undefined" ? globalThis : window);
