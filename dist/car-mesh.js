(function (scope) {
  "use strict";

  function create(T) {
    const root = new T.Group();
    root.name = "Electric sport fastback";
    const pi = Math.PI;
    const mix = (a, b, t) => a + (b - a) * t;
    const clamp = t => Math.max(0, Math.min(1, t || 0));
    const point = (x, y, z) => new T.Vector3(x, y, z);
    function group(name, parent = root) {
      const g = new T.Group();
      g.name = name;
      parent.add(g);
      return g;
    }
    const shell = group("Formed body panels");
    const roofPanel = group("Roof and pillars");
    const trim = group("Body trim and window frames");
    const sills = group("Battery enclosure sill access");
    const glazing = group("Curved glazing");
    const interior = group("Cabin");
    const wheels = group("Wheel assemblies");
    const hood = group("Hood hinge");
    const bumper = group("Detachable front bumper cover");
    const motor = group("Electric drive assembly");
    const bay = group("Engine compartment");
    const battery = group("Underfloor traction battery");
    const modules = group("Illustrative traction battery module banks");
    const chargePort = group("Charging inlet");
    const chargeDoor = group("Charging inlet cover");
    const chassis = group("Chassis");
    function material(color, roughness, metalness = 0, extra = {}) {
      return new T.MeshStandardMaterial({ color, roughness, metalness, side: T.DoubleSide, ...extra });
    }
    const lacquer = new T.MeshPhysicalMaterial({
      color: 0x284b69, roughness: .32, metalness: .38,
      clearcoat: .54, clearcoatRoughness: .39, side: T.DoubleSide,
    });
    const rubber = material(0x191d20, .84);
    const tread = material(0x262a2c, .82);
    const black = material(0x191f23, .35, .28);
    const shadow = material(0x0c1114, .49);
    const bright = material(0xc8d0d2, .22, .75);
    const alloy = material(0x939da2, .39, .62);
    const graphite = material(0x475259, .39, .55);
    const glass = material(0x202a35, .26, .09, {transparent:true, opacity:.93, depthWrite:false});
    const smokedLens = material(0x202c35, .28, .32);
    const panoramicRoof = material(0x15202a, .38, .17);
    const brakeCaliper = material(0x9b5037, .39, .18);
    const upholstery = material(0x363c3f, .9);
    const inlay = material(0x525b5c, .79);
    const cooling = material(0x47716d, .4, .46);
    const copper = material(0xbe693b, .34, .65);
    const hv = material(0xf07227, .51);
    const whiteLED = material(0xecf8ff, .25, .12, {emissive:0xd1efff, emissiveIntensity:1.2});
    const redLED = material(0xf24841, .25, .2, {emissive:0xda2319, emissiveIntensity:.8});
    const redLens = material(0x5e141b, .23, .23);
    const screen = material(0x15262b, .2, .36);
    function mesh(parent, geom, mat) {
      const obj = new T.Mesh(geom, mat);
      parent.add(obj);
      return obj;
    }
    function box(parent, mat, x, y, z, w, h, d) {
      const obj = mesh(parent, new T.BoxGeometry(w, h, d), mat);
      obj.position.set(x,y,z);
      return obj;
    }
    function surface(parent, mat, across, along, sample, flip = false) {
      const xyz = [], idx = [];
      for (let j=0;j<=along;j++) {
        for (let i=0;i<=across;i++) {
          const p = sample(i/across,j/along);
          xyz.push(p.x,p.y,p.z);
        }
      }
      for (let j=0;j<along;j++) for (let i=0;i<across;i++) {
        const a=j*(across+1)+i, b=a+1, c=a+across+1, d=c+1;
        if (flip) idx.push(a,b,c,b,d,c);
        else idx.push(a,c,b,b,c,d);
      }
      const geom = new T.BufferGeometry();
      geom.setAttribute("position", new T.Float32BufferAttribute(xyz,3));
      geom.setIndex(idx);
      geom.computeVertexNormals();
      return mesh(parent, geom, mat);
    }
    function pipe(parent, mat, points, radius, segments=18, round=5) {
      const spline = new T.CatmullRomCurve3(points);
      return mesh(parent,new T.TubeGeometry(spline,segments,radius,round,false),mat);
    }
    function path(parent, mat, fn, radius, steps=20) {
      const pts = Array.from({length:steps+1}, (_,i)=>fn(i/steps));
      return pipe(parent,mat,pts,radius,steps,6);
    }
    function cylinderX(parent,mat,x,y,z,r,h,n=40) {
      const obj = mesh(parent,new T.CylinderGeometry(r,r,h,n),mat);
      obj.rotation.z=-pi/2;
      obj.position.set(x,y,z);
      return obj;
    }
    // Longitudinal tooling stations contain the outer half-width and shoulder height.
    const stations = [
      [-2.06,.792,.817],[-1.92,.862,.871],[-1.64,.94,.936],[-1.34,.965,.968],
      [-.97,.945,.947],[-.52,.913,.913],[0,.902,.890],[.6,.906,.889],
      [1.03,.929,.909],[1.36,.953,.924],[1.63,.938,.886],[1.91,.874,.809],[2.035,.793,.748]
    ];
    function station(z,col) {
      if (z<=stations[0][0]) return stations[0][col];
      let i=1;
      while (i<stations.length-1 && z>stations[i][0]) i++;
      const a=stations[i-1], b=stations[i], p=stations[Math.max(0,i-2)], n=stations[Math.min(stations.length-1,i+1)];
      const t=clamp((z-a[0])/(b[0]-a[0])), d=b[0]-a[0];
      const s0=(b[col]-p[col])/(b[0]-p[0]), s1=(n[col]-a[col])/(n[0]-a[0]);
      return (2*t*t*t-3*t*t+1)*a[col]+(t*t*t-2*t*t+t)*s0*d+(-2*t*t*t+3*t*t)*b[col]+(t*t*t-t*t)*s1*d;
    }
    const axles=[-1.34,1.33], hubY=.356, archR=.398;
    function foot(z) {
      const dz=Math.min(...axles.map(a=>Math.abs(z-a)));
      const base=.219 + .045*Math.pow(Math.abs(z)/2.06,3);
      if (dz < archR) return hubY+Math.sqrt(archR*archR-dz*dz);
      return mix(base,hubY,clamp(1-(dz-archR)/.036));
    }
    function outer(z,y) {
      const low=foot(z), high=station(z,2), t=clamp((y-low)/Math.max(.01,high-low));
      const sculptCenter=.447+.044*Math.tanh(-z/.78);
      const scoop=Math.exp(-Math.pow((y-sculptCenter)/.118,2))*.042*Math.exp(-Math.pow(z/1.11,4));
      const tuck=.065*(1-t)*(1-t)*clamp((.78-low)/.46);
      return station(z,1)-tuck-scoop+.016*Math.sin(pi*t)-.028*Math.pow(t,5);
    }
    function sidePoint(s,z,y,out=0) {return point(s*(outer(z,y)+out),y,z);}
    for(const s of [-1,1]){
      surface(shell,lacquer,9,166,(u,v)=>{
        const z=mix(-2.06,2.035,v), y=mix(foot(z),station(z,2),u);
        return sidePoint(s,z,y);
      },s===1);
      for (const axle of axles) {
        const wheelEdge=(t,r,inset)=> {
          const a=mix(-.18,pi+.18,t), z=axle+r*Math.cos(a);
          const y=hubY+r*Math.sin(a);
          return point(s*(outer(z,Math.max(y,foot(z)))-inset),y,z);
        };
        surface(shell,lacquer,3,66,(u,v)=>wheelEdge(v,archR+.019*u,.004-.005*Math.sin(pi*u)),s<0);
        surface(wheels,shadow,6,56,(u,v)=>wheelEdge(v,archR-.002,.011+u*.20));
        path(trim,black,t=>wheelEdge(t,archR-.001,.003),.006,56);
      }
      const sill=(u,v)=>{
        const z=mix(-.913,.9,v), y=.23+.078*u+.019*Math.pow(Math.abs(z),3);
        return sidePoint(s,z,y,.006+.015*Math.sin(pi*u));
      };
      surface(sills,graphite,5,34,sill,s===1);
      path(sills,alloy,t=>sill(.66,t),.004);
    }
    // Upper deck spans the beltline and rolls inward from the fender crowns.
    function deck(x,z) {
      const u=Math.abs(x), w=station(z,1)-.021;
      const endBulge=.108*Math.pow(clamp((z-1.58)/.455),2)-.148*Math.pow(clamp((-z-1.56)/.5),2);
      const crown=.042*Math.sin(pi*u)+.026*(1-u);
      const shoulder=.028*Math.exp(-Math.pow((u-.79)/.14,2))*clamp((z-.88)/.53);
      const y=station(z,2)+crown-shoulder;
      return point(x*w,y,z+endBulge*(1-u*u));
    }
    const hingeZ=.965, hingeY=.933, bonnetEdge=.785;
    hood.position.set(0,hingeY,hingeZ);
    function hoodPoint(u,v) {
      const z=mix(hingeZ,2.034,v), x=mix(-bonnetEdge,bonnetEdge,u);
      const p=deck(x,z);
      const crease=Math.exp(-Math.pow((Math.abs(x)-.50)/.17,2));
      p.y+=.004+(.021*crease+.008*(1-Math.abs(x)))*Math.sin(pi*v);
      p.y-=hingeY; p.z-=hingeZ;
      return p;
    }
    surface(hood,lacquer,34,42,hoodPoint);
    for(const side of [0,1]) path(hood,shadow,v=>hoodPoint(side,v),.0044,34);
    path(hood,shadow,u=>hoodPoint(u,1),.0038,32);
    surface(shell,lacquer,38,22,(u,v)=>deck(2*u-1,mix(-2.06,-1.54,v)));
    // Keep the cabin volume open between the two exterior shoulder panels.
    for (const side of [-1,1]) {
      surface(shell,lacquer,8,48,(u,v)=>{
        const z=mix(-1.54,hingeZ,v);
        const base=cabin(1,v,0).x;
        const inner=(base-.022)/(station(z,1)-.021);
        return deck(side*mix(inner,1,u),z);
      },side<0);
    }
    for(const s of [-1,1]) surface(shell,lacquer,9,43,(u,v)=>deck(s*mix(bonnetEdge+.002,1,u),mix(hingeZ-.003,2.035,v)),s<0);
    // Low, swept roof and continuous glazing.
    function cabin(s,t,h) {
      const z=mix(mix(-1.54,.967,t),mix(-.83,.035,t),h);
      const lower=station(mix(-1.54,.967,t),2)+.023;
      const upper=1.315+.078*Math.sin(pi*t)+.019*t;
      const w=mix(.828+.017*Math.sin(pi*t)-.059*(1-t),.581+.071*Math.sin(pi*t)+.036*t,h)+.012*Math.sin(pi*h);
      return point(s*w,mix(lower,upper,h),z);
    }
    function panoramic(u,v,front) {
      const x=2*u-1, end=front?1:0, p=cabin(1,end,v), roll=1-x*x;
      return point(x*p.x,p.y+(.023+.017*v)*roll,p.z+(front?1:-1)*mix(.11,.069,v)*roll);
    }
    function roof(u,v) {
      const x=2*u-1, side=cabin(1,v,1);
      return point(x*side.x,side.y+.04*(1-x*x),side.z+.069*(2*v-1)*(1-x*x));
    }
    surface(roofPanel,panoramicRoof,30,36,roof);
    for (const front of [false,true]) {
      const pane=(u,v)=>panoramic(u,v,front);
      surface(glazing,glass,30,20,pane,front);
      for(const edge of [0,1]) {
        path(trim,black,t=>pane(t,edge),edge?.013:.014,32);
        path(roofPanel,lacquer,t=>pane(edge,t),front?.022:.031,22);
      }
      if(front) {
        for(const [start,end] of [[.13,.47],[.49,.83]]) path(trim,black,t=>{
          const p=pane(mix(start,end,t),.061+.048*Math.sin(t*2)); p.z+=.006;
          return p;
        },.008);
      } else {
        for(let j=0;j<7;j++) path(glazing,graphite,t=>pane(mix(.1,.9,t),.17+j*.093),.0014,22);
      }
    }
    for (const s of [-1,1]) {
      const glassP=(t,h)=>cabin(s,t,h);
      surface(glazing,glass,36,15,glassP,s<0);
      for(const edge of [0,1]) {
        path(trim,black,t=>glassP(t,edge),.020,40);
        if (edge === 0) path(trim,alloy,t=>{const p=glassP(t,edge);p.x+=s*.013;return p;},.0043,42);
      }
      for(const [a,b] of [[.115,.048],[.51,.579]]){
        surface(trim,black,3,18,(u,h)=>{
          const p=glassP(mix(a,b,h)+(u-.5)*(a>.2?.047:.011),h); p.x+=s*.006; return p;
        },s<0);
      }
      for (const [fore,tail] of [[.967,.823],[-.255,-.255],[-1.54,-.879]]) {
        const seam=[
          sidePoint(s,fore,station(fore,2)+.001,.002),
          sidePoint(s,mix(fore,tail,.25),.82,.003),
          sidePoint(s,mix(fore,tail,.72),.59,.003),
          sidePoint(s,tail,.359,.003)
        ];
        if(fore< -1) {
          seam[2]=sidePoint(s,-.993,.642,.004);
          seam[3]=sidePoint(s,-.915,.363,.004);
        }
        pipe(trim,shadow,seam,.0046,28);
      }
      path(trim,shadow,t=>sidePoint(s,mix(-.91,.82,t),.354-.011*Math.sin(pi*t),.004),.004,40);
      for(const z of [-.725,-.081]) {
        const y=station(z,2)-.090;
        path(trim,black,t=>sidePoint(s,z+mix(-.074,.074,t),y+.003*t,.007),.0115,12);
        path(trim,alloy,t=>sidePoint(s,z+mix(-.061,.061,t),y+.005+.003*t,.015),.004,12);
      }
      pipe(trim,black,[point(s*.812,.959,.719),point(s*.878,.971,.713),point(s*.944,1.003,.692)],.022,12);
      const housing=mesh(shell,new T.SphereGeometry(1,24,12),lacquer);
      housing.scale.set(.101,.05,.077); housing.position.set(s*.948,1.013,.693);
      const mirror=mesh(trim,new T.SphereGeometry(1,18,10),bright);
      mirror.scale.set(.083,.038,.009); mirror.position.set(s*.95,1.015,.636);
    }
    // Full-width front cover wraps under the headlights. Its inner frame stays on the car.
    function nose(u,y) {
      const q=Math.abs(u), t=clamp((y-.22)/.58);
      const round=Math.pow(1-q*q,.69);
      return point(u*outer(2.035,y),y,2.035+round*(.186+.037*Math.sin(pi*t)-.093*(1-t)*(1-t)));
    }
    function tail(u,y) {
      const shape=clamp((y-.23)/.64);
      return point(u*outer(-2.06,y),y,-2.06-Math.pow(1-u*u,.73)*(.139+.024*Math.sin(pi*shape)-.086*(1-shape)*(1-shape)));
    }
    const frontTop=u=>deck(u,2.035).y-.011;
    const rearTop=u=>deck(u,-2.06).y;
    surface(bumper,lacquer,50,25,(u,v)=>{const x=2*u-1;return nose(x,mix(.251+.028*x*x,frontTop(x),v));},true);
    // Close the ledge under the bonnet seam across the full width.
    surface(bumper,lacquer,48,8,(u,v)=>{
      const x=2*u-1, rear=deck(x,2.033), front=nose(x,frontTop(x));
      rear.y-=.010;
      return rear.lerp(front,v);
    });
    surface(shell,lacquer,48,24,(u,v)=>{const x=2*u-1;return tail(x,mix(.253+.026*x*x,rearTop(x),v));});
    for(const front of [false,true]){
      const f=front?nose:tail, parent=front?bumper:trim, lift=front?.006:-.006;
      const fascia=(u,y,depth=0)=>{const p=f(u,y);p.z+=lift+depth;return p;};
      surface(parent,black,52,7,(u,v)=>{
        const x=2*u-1, q=Math.abs(x);
        return fascia(x*.976,mix(.269+.018*q*q,.365+.057*Math.pow(q,3),v));
      },front);
      path(parent,graphite,t=>fascia((2*t-1)*.95,.276+.017*Math.pow(2*t-1,2),lift),.011,46);
      if(front) {
        // Slim headlamps sit inside the front panel and continue into the fenders.
        for(const s of [-1,1]) {
          surface(bumper,shadow,24,7,(u,v)=>{
            const x=s*mix(.66+.045*v,.945-.022*v,u);
            return fascia(x,mix(.38+.021*u,.584+.017*u,v));
          },s>0);
          for(let j=0;j<3;j++)path(bumper,graphite,t=>fascia(s*mix(.696,.916,t),.412+.045*j+.018*t,.006),.004,12);
          const light=(t,h)=>{
            const x=s*mix(.28,.98,t);
            const thickness=.017+.058*Math.sin(pi*t*.83);
            return fascia(x,frontTop(x)-.013-thickness*(1-h),.005);
          };
          surface(bumper,smokedLens,38,5,light,s>0);
          path(bumper,whiteLED,t=>light(mix(.05,.98,t),.72),.0048,40);
          for(const lens of [.58,.70,.82]){
            surface(bumper,alloy,6,4,(u,v)=>light(lens+.067*u,.25+.30*v),s>0);
          }
          const wrap=(t,h)=>{
            const z=mix(2.035,1.759,t);
            return sidePoint(s,z,station(z,2)-.039+.031*h+.009*t,.004);
          };
          surface(trim,smokedLens,22,4,wrap,s<0);
          path(trim,whiteLED,t=>wrap(t,.58),.004,22);
        }
        for(let j=0;j<4;j++)path(bumper,graphite,t=>fascia(mix(-.62,.62,t),.293+j*.021,.006),.0032,42);
      } else {
        const light=(u,v)=>{
          const x=(2*u-1)*.977;
          return fascia(x,rearTop(x)-.047+.032*v,-.002);
        };
        surface(trim,redLens,54,5,light);
        path(trim,redLED,t=>light(t,.58),.0048,54);
        for (const s of [-1,1]) {
          path(trim,redLED,t=>{const z=mix(-2.06,-1.79,t);return sidePoint(s,z,station(z,2)-.025,.007);},.0047,24);
          path(trim,redLED,t=>fascia(s*mix(.72,.88,t),.397+.014*t,-.005),.0065,12);
        }
        path(shell,lacquer,t=>{const x=2*t-1;const p=deck(x,-2.033);p.y+=.008;p.z-=.016;return p;},.009,44);
      }
    }
    // Axial cross sections give the tires a rounded shoulder and the rim a deep barrel.
    function revolution(parent,mat,profile,steps=60) {
      return surface(parent,mat,steps,profile.length-1,(t,j)=>{
        const [x,r]=profile[Math.round(j*(profile.length-1))], a=t*2*pi;
        return point(x,r*Math.cos(a),r*Math.sin(a));
      },true);
    }
    function spoke(parent,mat,outline,x0,x1) {
      const shape=new T.Shape();
      outline.forEach(([z,y],i)=>{ if(i)shape.lineTo(-z,y);else shape.moveTo(-z,y); });
      shape.closePath();
      const geom=new T.ExtrudeGeometry(shape,{depth:x1-x0,bevelEnabled:false});
      geom.rotateY(pi/2);geom.translate(x0,0,0);
      return mesh(parent,geom,mat);
    }
    for(const s of [-1,1]) for(const z of axles) {
      const wheel=group("Wheel",wheels);
      wheel.position.set(s*.808,hubY,z); wheel.rotation.y=s>0?0:pi;
      revolution(wheel,rubber,[[-.118,.247],[-.122,.289],[-.114,.328],[-.095,.348],[-.07,.355],[.067,.355],[.095,.348],[.111,.330],[.121,.300],[.121,.269],[.110,.248]]);
      for (const x of [-.06,-.02,.022,.062]) revolution(wheel,shadow,[[x-.002,.3554],[x+.002,.3554]],60);
      revolution(wheel,tread,[[.120,.286],[.122,.29],[.121,.294]]);
      revolution(wheel,graphite,[[-.104,.238],[-.10,.252],[.102,.253],[.116,.246],[.112,.228],[.097,.225],[-.10,.227]]);
      revolution(wheel,bright,[[.112,.24],[.117,.244],[.116,.25],[.11,.252]]);
      cylinderX(wheel,alloy,.040,0,0,.188,.012);
      revolution(wheel,graphite,[[.047,.157],[.048,.158],[.047,.160]],48);
      box(wheel,brakeCaliper,.056,.032,.172,.051,.109,.057);
      for(let i=0;i<10;i++) {
        const a=Math.floor(i/2)*pi*2/5 + (i%2)*.27;
        const blade=spoke(wheel,graphite,[[-.024,.059],[.024,.058],[.052,.178],[.043,.233],[.008,.238],[-.012,.15]],.073,.104);
        blade.rotation.x=a;
        const face=spoke(wheel,bright,[[-.014,.068],[.005,.063],[.040,.173],[.035,.233],[.016,.235],[.016,.172]],.104,.11);
        face.rotation.x=a;
      }
      cylinderX(wheel,black,.105,0,0,.058,.014,40);
      cylinderX(wheel,alloy,.115,0,0,.033,.009,36);
      for(let i=0;i<5;i++) cylinderX(wheel,bright,.116,.045*Math.cos(i*2*pi/5),.045*Math.sin(i*2*pi/5),.006,.007,8);
    }
    // Seats, steering wheel, instrument binnacle and center display sit behind the glass.
    function cushion(x,y,z,w,h,d,tilt,mat) {
      const p=mesh(interior,new T.SphereGeometry(1,18,12),mat);
      p.position.set(x,y,z);p.scale.set(w,h,d);p.rotation.x=tilt;
    }
    box(interior,shadow,0,.470,-.22,1.55,.05,2.21);
    for(const z of [.18,-.78]) for(const x of [-.39,.39]) {
      cushion(x,.603,z,.232,.09,.254,-.06,upholstery);
      cushion(x,.849,z-.179,.211,.286,.082,-.19,upholstery);
      cushion(x,.863,z-.107,.139,.214,.027,-.19,inlay);
      cushion(x,1.124,z-.234,.124,.087,.067,-.13,upholstery);
    }
    cushion(0,.877,.73,.768,.092,.188,0,upholstery);
    const steer=mesh(interior,new T.TorusGeometry(.125,.012,8,40),black);
    steer.position.set(-.39,.94,.49);steer.rotation.x=-.24;
    box(interior,black,-.39,.93,.49,.13,.045,.04);
    const media=box(interior,screen,0,.994,.608,.268,.151,.013);media.rotation.x=-.17;
    box(interior,inlay,0,.685,.025,.188,.127,.485);
    // Battery enclosure and replaceable module banks are visible on the inspection tray.
    box(battery,graphite,0,.218,-.044,1.502,.095,1.93);
    for(const s of [-1,1]) {
      box(battery,alloy,s*.737,.278,-.044,.038,.067,1.92);
      box(battery,alloy,0,.278,-.044+s*.945,1.50,.068,.039);
    }
    for(const j of [2,1,3,0,4]) for(const s of [-1,1]){
      const x=s*.357,z=-.775+j*.364;
      box(modules,cooling,x,.289,z,.637,.064,.329);
      box(modules,alloy,x,.326,z,.598,.013,.290);
      for(let i=0;i<5;i++) box(modules,graphite,x-.227+i*.111,.335,z,.009,.005,.238);
      box(modules,copper,x-s*.295,.337,z,.037,.010,.092);
    }
    path(battery,hv,t=>point(.007,.34,mix(-.85,.84,t)),.012,18);
    // Low-mounted traction motor, reduction gear, inverter, cooling lines and power leads.
    box(chassis,graphite,0,.303,1.36,1.16,.075,.76);
    for(const s of [-1,1]) {
      box(bay,black,s*.653,.492,1.46,.098,.29,.95);
      box(bay,graphite,s*.611,.652,1.44,.094,.043,.96);
    }
    box(bay,black,0,.519,1.947,1.29,.337,.067);
    for(let j=0;j<10;j++) box(bay,graphite,0,.378+j*.028,1.984,1.18,.009,.009);
    box(bay,shadow,0,.606,1.045,1.26,.33,.046);
    box(motor,graphite,0,.45,1.47,.74,.093,.422);
    cylinderX(motor,alloy,-.086,.558,1.51,.173,.50,42);
    for(let i=0;i<12;i++) cylinderX(motor,graphite,-.325+i*.042,.558,1.51,.178,.011,40);
    cylinderX(motor,alloy,.206,.56,1.52,.19,.164);
    cylinderX(motor,graphite,.305,.555,1.538,.123,.038);
    box(motor,alloy,-.126,.718,1.476,.407,.128,.30);
    box(motor,graphite,-.126,.788,1.476,.422,.020,.314);
    for(let j=0;j<10;j++) box(motor,alloy,-.304+j*.039,.804,1.475,.016,.023,.263);
    box(motor,black,.153,.693,1.482,.101,.114,.199);
    for(let j=0;j<2;j++) pipe(motor,hv,[point(.13,.754,1.45+j*.056),point(.25,.767,1.41+j*.053),point(.397,.718,1.36+j*.052),point(.443,.625,1.227+j*.055),point(.441,.51,1.074+j*.036)],.0155,24,8);
    pipe(bay,black,[point(-.30,.688,1.34),point(-.44,.686,1.30),point(-.5,.637,1.57),point(-.53,.609,1.84)],.021,20,8);
    box(bay,black,-.467,.653,1.172,.207,.162,.171);
    box(bay,alloy,.482,.67,1.76,.141,.147,.192);
    cylinderX(chassis,graphite,0,.355,1.34,.032,1.57);
    cylinderX(chassis,graphite,0,.355,-1.34,.032,1.57);
    // The inlet is recessed in the left rear quarter, with its own hinged cover.
    const inletZ = -1.58, inletY = .868;
    const inletX = outer(inletZ, inletY);
    box(chargePort, black, inletX + .006, inletY, inletZ, .017, .172, .181);
    cylinderX(chargePort, graphite, inletX + .018, inletY + .019, inletZ, .060, .022, 32);
    for (const [dy, dz] of [[.04,0],[.016,.028],[.016,-.028],[-.015,.02],[-.015,-.02]]) {
      cylinderX(chargePort, black, inletX + .031, inletY + dy, inletZ + dz, .009, .006, 12);
    }
    chargeDoor.position.set(inletX + .03, inletY, inletZ - .093);
    box(chargeDoor, lacquer, .005, 0, .093, .016, .158, .176);

    // Bake stationary pieces into one draw call per material per movable assembly.
    // Keep the pivot groups and annotation anchors in their original coordinate systems.
    function batch(parent,part) {
      root.updateMatrixWorld(true);
      const inverse=parent.matrixWorld.clone().invert(), buckets=new Map(), old=[];
      parent.traverse(obj=>{
        if(!obj.isMesh)return;
        const source=obj.geometry, geom=source.index?source.toNonIndexed():source.clone();
        geom.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,obj.matrixWorld));
        let list=buckets.get(obj.material);
        if(!list){ list={positions:[],normals:[]};buckets.set(obj.material,list); }
        list.positions.push(geom.attributes.position.array); list.normals.push(geom.attributes.normal.array);
        old.push(obj);geom.dispose();
      });
      for(const obj of old){ obj.parent.remove(obj);obj.geometry.dispose(); }
      function join(items) {
        const arr=new Float32Array(items.reduce((n,item)=>n+item.length,0));
        let k=0;for(const item of items){arr.set(item,k);k+=item.length;}return arr;
      }
      for (const [mat,lists] of buckets) {
        const geom=new T.BufferGeometry();
        geom.setAttribute("position",new T.BufferAttribute(join(lists.positions),3));
        geom.setAttribute("normal",new T.BufferAttribute(join(lists.normals),3));
        geom.computeBoundingSphere();
        const obj=mesh(parent,geom,mat);
        obj.castShadow=true;obj.receiveShadow=true;
        if(part)obj.userData.part=part;
      }
      if(part)parent.userData.part=part;
    }
    for (const [g,part] of [[shell,"body"],[trim,"body"],[roofPanel,"cabin"],[sills,"battery"],
      [glazing,"cabin"],[interior,"cabin"],[wheels,"wheels"],[hood,"motor"],[bumper,"body"],
      [motor,"motor"],[bay,"motor"],[battery,"battery"],[modules,"battery"],
      [chassis,"body"],[chargeDoor,"charge"],[chargePort,"charge"]]) batch(g,part);
    battery.add(modules);
    const fadeGroups=[shell,trim,roofPanel,sills,glazing,interior,wheels,hood,bumper];
    const fades=new Map();
    for(const g of fadeGroups) {
      const entries=[];
      for(const obj of g.children) if(obj.isMesh) {
        const original=obj.material, ghost=original.clone();
        ghost.transparent=true;ghost.depthWrite=false;
        ghost.side=T.FrontSide;
        entries.push({obj,original,ghost});
      }
      fades.set(g,entries);
    }
    function fade(g,amount,minimum){
      for(const {obj,original,ghost} of fades.get(g)) {
        if(amount>.002) {
          ghost.opacity=mix(original.opacity,minimum,amount);
          obj.material=ghost;obj.castShadow=amount<.23;
        } else {obj.material=original;obj.castShadow=true;}
      }
    }
    function update(view={}) {
      const h=clamp(view.hood), b=clamp(view.battery), c=clamp(view.cutaway);
      const cabinView=clamp(view.cabin);
      hood.rotation.x=-1.035*h;
      chargeDoor.rotation.y=1.36*clamp(view.charge);
      const reveal=Math.max(b,c);
      fade(shell,reveal,.12);fade(trim,reveal,.075);fade(sills,reveal,.10);
      fade(roofPanel,Math.max(reveal,cabinView),.045);
      fade(glazing,Math.max(reveal,cabinView),.055);
      fade(interior,reveal,.032);fade(wheels,reveal,.23);fade(hood,reveal*(1-h),.12);
      fade(bumper,reveal,.10);
      root.updateMatrixWorld(true);
    }
    function paint(hex) {
      lacquer.color.set(hex);
      for(const entries of fades.values()) for(const {original,ghost} of entries) {
        if(original===lacquer)ghost.color.copy(lacquer.color);
      }
    }
    function configure(settings={}) {
      if(!Number.isFinite(settings.battery))return;
      const count=Math.round(mix(4,10,clamp((settings.battery-35)/55)));
      for(const obj of modules.children) {
        const geom=obj.geometry;
        geom.setDrawRange(0,count*(geom.attributes.position.count/10));
      }
    }
    configure({battery:60});
    update();
    return {root,update,paint,configure};
  }
  scope.CarMesh={create};
})(typeof window==="undefined"?globalThis:window);
