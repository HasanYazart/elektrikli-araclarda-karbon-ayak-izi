(function (scope) {
  "use strict";

  function create(T) {
    const root = new T.Group();
    root.name = "Volvo EX30 · illustrative life-cycle model";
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
      color: 0xc4c5c3, roughness: .265, metalness: .39,
      clearcoat: .64, clearcoatRoughness: .29, side: T.DoubleSide,
    });
    const rubber = material(0x191d20, .84);
    const tread = material(0x262a2c, .82);
    const black = material(0x191f23, .35, .28);
    const shadow = material(0x0c1114, .49);
    const bright = material(0xc8d0d2, .22, .75);
    const alloy = material(0x939da2, .39, .62);
    const graphite = material(0x475259, .39, .55);
    const glass = material(0x111519, .215, .16, {transparent:true, opacity:.77, depthWrite:false});
    const smokedLens = material(0x19212a, .22, .32);
    const panoramicRoof = material(0x0c1014, .195, .27);
    const brakeCaliper = material(0x9b5037, .39, .18);
    const upholstery = material(0x363c3f, .9);
    const inlay = material(0x525b5c, .79);
    const cooling = material(0x47716d, .4, .46);
    const copper = material(0xbe693b, .34, .65);
    const hv = material(0xf07227, .51);
    const whiteLED = material(0xecf8ff, .25, .12, {emissive:0xd1efff, emissiveIntensity:1.2});
    const redLED = material(0xed081c, .25, .2, {emissive:0xc7000e, emissiveIntensity:.72});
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
    // Metres, +Z towards the nose. Both end panels use the same cross
    // sections as the sides so the shoulders roll into the lamps.
    const axles = [-1.34, 1.31], hubY = .356, archR = .403;
    const back = -1.956, front = 1.835, cowl = .958;
    const belt = z => 1.003 - .036*z;
    const crown = x => .039*(1-x*x);
    const sq = x => x*x;
    const smooth = t => sq(clamp(t))*(3-2*clamp(t));
    const bell = t => Math.exp(-sq(t));
    const archDistance = z => Math.min(Math.abs(z-axles[0]),Math.abs(z-axles[1]));
    function shoulder(z) {
      const t=clamp((z-cowl)/(front-cowl));
      return belt(z)-.088*t*t+.041*Math.sin(pi*t);
    }
    const base = z => .193 + .043*smooth((Math.abs(z)-1.6)/.4);
    const topWidth = z => .836 - .023*sq(z/2) - .024*sq(clamp((z-1.51)/.325));
    function outer(z,y) {
      const h = shoulder(z), dz = archDistance(z);
      const arch = Math.hypot(dz, Math.max(0,y-hubY));
      const fender = .034*bell(dz/.51) + .014*bell((arch-.425)/.070);
      const waist = .545 - .059*z;
      const dish = .046*bell((y-waist)/.114)*bell(z/1.16);
      const rocker = .047*smooth((.39-y)/.21);
      const corner = .067*sq(clamp((-z-1.58)/.376)) + .071*sq(clamp((z-1.51)/.325));
      const w = .879 + fender - dish - rocker - corner + .008*bell((y-.406+.023*z)/.04)+.009*bell((y-h+.103)/.043);
      return mix(w,topWidth(z),Math.pow(clamp(1-(h-y)/.20),3.1));
    }
    function sidePoint(s,z,y,out=0) { return point(s*(outer(z,y)+out),y,z); }
    const cladding = material(0x242628,.54,.13);
    const piano = material(0x090b0e,.21,.28);
    const seam = material(0x333537,.54);
    const darkGlass = material(0x121719,.19,.18,{transparent:true,opacity:.84,depthWrite:false});
    for (const s of [-1,1]) {
      // Add vertices at the arch tangencies to avoid pinching the side panels.
      const stations = [];
      function run(a,b,n) {
        for(let i=0;i<n;i++) stations.push([mix(a,b,i/n),base(mix(a,b,i/n))]);
      }
      let start=back;
      for(const z of axles) {
        run(start,z-archR-.014,Math.ceil((z-archR-start)*32));
        for(let i=0;i<=60;i++) {
          const a=pi*i/60;
          stations.push([z-archR*Math.cos(a),hubY+archR*Math.sin(a)]);
        }
        start=z+archR+.014;
      }
      run(start,front,10);
      stations.push([front,base(front)]);
      surface(shell,lacquer,stations.length-1,21,(u,v)=>{
        const [z,lo]=stations[Math.round(u*(stations.length-1))];
        return sidePoint(s,z,mix(lo,shoulder(z),v));
      },s<0);
      for(const axle of axles) {
        const edge=(t,r,out)=>{
          const a=pi*clamp((t-.07)/.86), z=axle-r*Math.cos(a);
          const y=hubY+r*Math.sin(a)-.14*clamp((Math.abs(t-.5)-.43)/.07);
          return sidePoint(s,z,y,out);
        };
        surface(wheels,shadow,72,2,(u,v)=>edge(u,archR-.001,-v*.25));
        surface(wheels,shadow,48,1,(u,v)=>{
          const a=pi*u;
          return point(s*.652,hubY+v*.406*Math.sin(a),axle+v*.406*Math.cos(a));
        },s<0);
        surface(trim,cladding,72,3,(u,v)=>edge(u,archR-.004+v*.018,.002+.003*Math.sin(pi*v)),s<0);
        surface(shell,lacquer,72,5,(u,v)=>edge(u,archR+.014+v*.046,.001+.005*Math.sin(pi*(.18+.82*v))),s<0);
        path(trim,seam,t=>edge(t,archR+.06,.001),.0015,72);
      }
      for (const [a,b] of [[back,axles[0]-.409],[axles[0]+.409,axles[1]-.409],[axles[1]+.409,front]]) {
        const sill=(u,v)=>{
          const z=mix(a,b,u), y=mix(base(z),.388-.021*z+.022*sq(z/2),v);
          return sidePoint(s,z,y,.004+.012*Math.sin(pi*v));
        };
        const panel=a<0 && b>0?sills:trim;
        surface(panel,cladding,36,8,sill,s<0);
        surface(panel,piano,36,3,(u,v)=>sill(u,.11+.26*v).add(point(s*.003,0,0)),s<0);
        path(panel,black,t=>sill(t,.985),.004,36);
      }
    }
    // A rounded windscreen header and a steep, inward-leaning tailgate.
    const fore = h => cowl-.706*h+.036*Math.sin(pi*h)-.115*Math.pow(h,7);
    const aft = h => back+.289*h+.064*Math.pow(h,6);
    function cabin(s,t,h,out=0) {
      const z=mix(aft(h),fore(h),t);
      const roofY=1.432+.071*Math.sin(pi*t)+.014*t;
      const w=mix(topWidth(z),.668+.037*Math.sin(pi*t),h)+.027*Math.sin(pi*h);
      return point(s*(w+out),mix(belt(z),roofY,h),z);
    }
    function screenPoint(x,h,isFront) {
      const p=cabin(1,isFront?1:0,h);
      const curve=isFront ? mix(.118,.079,h) : -mix(.121,.062,h);
      return point(x*p.x,p.y+crown(x),p.z+curve*(1-Math.pow(x,4)));
    }
    function roof(u,v) {
      const x=2*u-1,p=cabin(1,v,1);
      return point(x*p.x,p.y+crown(x),p.z+mix(-.062,.079,v)*(1-Math.pow(x,4)));
    }
    surface(roofPanel,panoramicRoof,28,32,roof);
    for(const frontPane of [true,false]) {
      const pane=(u,h)=>screenPoint(2*u-1,h,frontPane);
      const glassEdge=frontPane ? .041 : .086;
      surface(glazing,frontPane?glass:darkGlass,36,18,pane,frontPane);
      for (const side of [0,1]) {
        surface(roofPanel,piano,5,20,(u,h)=>pane(side?1-glassEdge*u:glassEdge*u,h),frontPane!==Boolean(side));
        surface(roofPanel,piano,36,4,(u,v)=>pane(u,side?1-v*.09:v*.052),frontPane!==Boolean(side));
        path(roofPanel,black,t=>pane(side,t),.014,30);
      }
      if(frontPane) {
        for (const x of [-.44,.39]) path(roofPanel,black,t=>{
          const p=screenPoint(x+.39*(2*t-1),.049+.048*t,true);
          p.z+=.005;return p;
        },.007,20);
      } else {
        for(let j=0;j<7;j++) path(glazing,graphite,t=>pane(mix(.095,.905,t),.15+j*.098),.001,22);
        path(roofPanel,black,t=>screenPoint(-.48*t,.108+.008*t,false).add(point(0,0,-.012)),.012);
        // The two vertical LED stacks follow the glass instead of floating behind it.
        for(const s of [-1,1]) for(let j=0;j<7;j++) {
          surface(roofPanel,redLED,5,2,(u,v)=>{
            const p=screenPoint(s*mix(.873,.955,u),.071+j*.093+.066*v,false);
            p.z-=.008;return p;
          },s<0);
        }
      }
    }
    // Overhanging rear spoiler, including the underside and brake light.
    function spoiler(x,t) {
      const p=screenPoint(x,1,false);
      p.y+=.016*Math.sin(pi*t)-.021*t; p.z-=.208*t*(1-.22*x*x);
      return p;
    }
    surface(roofPanel,piano,30,7,(u,v)=>spoiler(2*u-1,v),true);
    surface(roofPanel,black,30,5,(u,v)=>screenPoint(2*u-1,.856,false).lerp(spoiler(2*u-1,1),v),false);
    path(roofPanel,redLens,t=>spoiler(1.05*t-.525,.99),.007);
    for(const s of [-1,1]) {
      surface(roofPanel,piano,8,4,(u,v)=>screenPoint(s,.856+.144*u,false).lerp(spoiler(s,u),v));
      const pane=(t,h,out)=>cabin(s,t,h,out);
      // Painted rear sail, kick-up in the quarter window, gloss black pillars.
      const rearEdge=h=>{
        const z=-1.207-.338*clamp(h/.356)+.204*clamp((h-.356)/.52);
        return (z-aft(h))/(fore(h)-aft(h));
      };
      const frontEdge=h=>.953-.042*Math.pow(h,6);
      const glassAt=(u,h,out=0)=>pane(mix(rearEdge(h),frontEdge(h),u),h,out);
      surface(roofPanel,lacquer,12,24,(u,h)=>pane(u*rearEdge(h),h),s<0);
      surface(roofPanel,piano,12,5,(u,v)=>{
        const h=.879+.121*v;
        return pane(u*rearEdge(h),h,.003);
      },s<0);
      surface(roofPanel,piano,6,24,(u,h)=>pane(mix(frontEdge(h),1,u),h),s<0);
      surface(glazing,darkGlass,26,16,(u,v)=>glassAt(u,.035+.838*v),s<0);
      for(const [a,b] of [[0,.035],[.873,1]]) {
        surface(roofPanel,piano,38,4,(u,v)=>glassAt(u,mix(a,b,v)),s<0);
      }
      for(const t of [0,1]) {
        path(roofPanel,piano,h=>glassAt(t,h),.014,32);
        path(roofPanel,black,u=>t?pane(u,t):glassAt(u,t),.008,38);
      }
      for(const [z,w] of [[-.19,.057],[-1.031,.019]]) {
        surface(roofPanel,piano,4,18,(u,h)=>{
          const target=z+(u*2-1)*w-.058*h;
          return pane((target-aft(h))/(fore(h)-aft(h)),h,.006);
        },s<0);
      }
      // Slim seams are evaluated on the actual door skin.
      for (const [a,b] of [[.876,.766],[-.19,-.19],[-1.237,-.872]]) {
        path(trim,seam,t=>{
          const z=mix(a,b,smooth(t*(a<-1?1.42:1)));
          const y=mix(shoulder(a),.391-.021*b,t);
          return sidePoint(s,z,y,.0015);
        },.0031,46);
      }
      for(const z of [-.902,.016]) {
        const y=belt(z)-.106;
        path(trim,shadow,t=>sidePoint(s,z+.157*(t-.5),y+.006*t,.002),.014,14);
        path(trim,lacquer,t=>sidePoint(s,z+.166*(t-.5),y+.006*t+.009,.015),.014,14);
      }
      pipe(trim,piano,[point(s*.807,.962,.704),point(s*.848,.976,.677),point(s*.908,1.048,.676)],.024,14,10);
      const housing=mesh(trim,new T.SphereGeometry(1,28,16),piano);
      housing.scale.set(.111,.059,.083); housing.position.set(s*.906,1.073,.676);
      housing.rotation.z=s*.085;
      const mirror=mesh(trim,new T.SphereGeometry(1,20,10),alloy);
      mirror.scale.set(.092,.045,.014);mirror.position.set(s*.906,1.076,.602);
    }
    // End caps share the windshield and bonnet boundaries vertex for vertex.
    const topY = (x,isFront) => shoulder(isFront?front:back)+crown(x);
    function face(x,y,isFront,offset=0) {
      const z=isFront?front:back, h=topY(x,isFront);
      const t=clamp((h-y)/(h-base(z)));
      const width=outer(z,y-crown(x)*(1-t));
      const curve=1-Math.pow(x,4);
      const depth=isFront
        ? (.197+.055*Math.sin(pi*t)-.024*t)*Math.pow(Math.max(0,curve),.56)
        : (.121+.046*Math.sin(pi*t)-.035*t)*mix(curve,Math.sqrt(Math.max(0,curve)),smooth(t*4));
      return point(x*width,y,z+(isFront?1:-1)*(depth+offset));
    }
    function bonnet(x,t) {
      const p=screenPoint(x,0,true), q=face(x,topY(x,true),true);
      const z=mix(p.z,q.z,t), ridge=bell((Math.abs(x)-.72)/.11);
      const rail=mix(cowl,front,t);
      return point(x*topWidth(rail),shoulder(rail)+crown(x)+
        (.019*ridge-.008*sq(x))*Math.sin(pi*t)*(1-Math.pow(x,8)),z);
    }
    const hingeY=belt(cowl), hingeZ=cowl;
    hood.position.set(0,hingeY,hingeZ);
    function hoodPoint(x,t) {
      const p=bonnet(x,t);
      p.y-=hingeY;p.z-=hingeZ;
      return p;
    }
    const cut=t=>.767+.062*t;
    // The liner and strakes move with the hinge in the engine view.
    surface(hood,black,30,18,(u,v)=>{
      const t=.056+.885*v;
      return hoodPoint((2*u-1)*(cut(t)-.045),t).sub(point(0,.009,0));
    },true);
    for(const side of [-1,1]) path(hood,cladding,v=>{
      return hoodPoint(side*(.32+.24*v),.12+.716*v).sub(point(0,.019,0));
    },.012);
    surface(hood,lacquer,44,28,(u,v)=>hoodPoint((2*u-1)*cut(v),v));
    for(const s of [-1,1]) {
      path(hood,seam,t=>hoodPoint(s*cut(t),t),.0035,32);
      surface(shell,lacquer,12,28,(u,v)=>bonnet(s*mix(cut(v),1,u),v),s<0);
    }
    path(hood,seam,t=>hoodPoint((2*t-1)*cut(1),1),.003,42);

    // Small raised emblems remain legible at oblique angles without texture assets.
    const glyphs={
      V:[[0,1],[.5,0],[1,1]], O:[[.25,0],[0,.18],[0,.8],[.25,1],[.75,1],[1,.8],[1,.18],[.75,0],[.25,0]],
      L:[[0,1],[0,0],[1,0]], E:[[1,1],[0,1],[0,.5],[.88,.5],[0,.5],[0,0],[1,0]],
      X:[[0,1],[1,0],[.5,.5],[1,1],[0,0]], 3:[[0,1],[1,1],[.45,.55],[.9,.5],[1,.2],[.8,0],[0,0]]
    };
    function letters(parent,mat,word,center,size,spacing,dir) {
      [...word].forEach((letter,i)=>{
        const line=glyphs[letter==="0"?"O":letter];
        for(let j=1;j<line.length;j++){
          const [a,b]=line[j-1], [c,d]=line[j];
          const x=center.x+dir*((i-(word.length-1)/2)*spacing+size*(a+c-1)*.5);
          const y=center.y+size*(b+d-1)*.5;
          const stroke=box(parent,mat,x,y,center.z,size*(Math.hypot(c-a,d-b)+.12),size*.19,.003);
          stroke.rotation.z=Math.atan2(d-b,dir*(c-a));
        }
      });
    }
    const badgeFace=material(0x0a0b0d,.34,.15);
    const lettering=material(0xf7f7f5,.32,.19,{emissive:0x727272,emissiveIntensity:.45});
    for(const isFront of [true,false]) {
      const parent=isFront?bumper:trim, z=isFront?front:back;
      const panel=(x,y,d=0)=>face(x,y,isFront,d);
      surface(isFront?bumper:shell,lacquer,84,24,(u,v)=>{
        const x=2*u-1;
        return panel(x,mix(base(z),topY(x,isFront),v));
      },isFront);
      function band(mat,x0,x1,low,high,d,steps=48,rows=4) {
        surface(parent,mat,steps,rows,(u,v)=>{
          const x=mix(x0,x1,u);
          return panel(x,mix(low(x),high(x),v),d);
        },isFront===(x1>x0));
      }
      const topTrim=x=>isFront ? .492-.155*smooth((Math.abs(x)-.59)/.14)+.03*x*x :
        .636-.185*smooth((Math.abs(x)-.60)/.19);
      band(cladding,-1,1,()=>base(z)-.004,topTrim,.006,84,12);
      for(const s of [-1,1]) {
        surface(parent,cladding,4,8,(u,v)=>{
          const y=mix(base(z),topTrim(s),v);
          const q=sidePoint(s,z,y,.004+.012*Math.sin(pi*v));
          return q.lerp(panel(s,y,.006),u);
        });
      }
      band(piano,-1,1,x=>.244+.012*x*x,x=>.303+.016*x*x,.01,84);
      band(shadow,-.92,.92,x=>.304+.016*x*x,x=>.349+.027*x*x,.011);
      if(isFront) {
        band(shadow,-.65,.65,x=>.315+.048*sq(x),x=>.49-.029*sq(x),.013);
        for(let j=0;j<6;j++) path(parent,black,t=>panel(1.22*t-.61,.333+j*.025,.017),.004,32);
        for(const s of [-1,1]) {
          // Black lower return and vertical air curtain meet the pixel headlights.
          band(piano,0,s*.916,x=>.490+.020*sq(x),x=>.534+.041*sq(x),.008);
          surface(parent,piano,8,9,(u,v)=>panel(s*mix(.847+.016*v,.93+.012*v,u),.524+.304*v,.010),s>0);
          const light=(t,h,d=.014)=>{
            const x=mix(.427,.965,t);
            const low=.743-.013*t+.004*Math.cos(pi*t);
            const high=.771+.079*t+.01*sq(t);
            return panel(s*x,mix(low,high,h),d);
          };
          surface(parent,smokedLens,34,8,(u,v)=>light(u,v),s>0);
          surface(parent,piano,30,4,(u,v)=>light(u,.40*v,.017),s>0);
          for(let i=0;i<6;i++) {
            surface(parent,whiteLED,5,3,(u,v)=>{
              const t=.033+(i+.94*u)*.149;
              return panel(s*(.427+.538*t),.752+.057*t+.021*v,.021);
            },s>0);
          }
          for(let j=0;j<4;j++) {
            band(whiteLED,s*.888,s*.947,()=>.694+j*.041,()=>.729+j*.041,.022,6,2);
          }
          for(let j=0;j<3;j++) band(graphite,s*(.70+.048*j),s*(.739+.048*j),()=>.735,()=>.763,.020,4,2);
          path(parent,shadow,t=>panel(s*mix(.425,.96,t),.771+.079*t+.01*sq(t),.016),.004,30);
          surface(parent,smokedLens,16,6,(u,v)=>{
            const y=mix(.726+.061*u,.86-.016*u,v);
            const p=panel(s*mix(.958,1,u),y,.014*(1-u));
            p.x+=s*.004*u;
            return p;
          },s>0);
          const wing=(u,v)=>{
            const z=mix(front,1.633,u);
            return sidePoint(s,z,mix(.787+.103*u,.844+.046*u,v)+.002*Math.sin(pi*u),.004);
          };
          surface(trim,smokedLens,18,4,wing,s>0);
          path(trim,black,t=>wing(t,1),.004,20);
        }
        for (const s of [-1,1]) path(parent,bright,t=>{
          const q=s*mix(.19,1,t);
          return panel(.427*q,.677+.118*q,.009);
        },.006,18);
        const center=panel(0,.678,.012);
        const ring=mesh(parent,new T.TorusGeometry(.069,.006,8,48),bright);
        ring.position.copy(center);
        const logo=mesh(parent,new T.CircleGeometry(.068,48),badgeFace);
        logo.position.copy(center);
        letters(parent,lettering,"VOLVO",center.clone().add(point(0,0,.004)),.013,.019,1);
      } else {
        // Tailgate surround, segmented C lamps and rear bumper reflectors.
        const upper=x=>topY(x,false)-.026;
        const lower=x=>.842-.012*sq(x);
        band(piano,-.974,.974,x=>upper(x)-.039,upper,.007,72);
        band(piano,-.974,.974,lower,x=>lower(x)+.027,.009,72);
        for(const s of [-1,1]) {
          band(piano,s*.777,s*.975,lower,upper,.011,28,9);
          band(redLens,s*.842,s*.959,x=>lower(x)+.008,x=>upper(x)-.009,.014,18);
          for(let j=0;j<8;j++) {
            band(redLED,s*(j===0 || j===7?.753:.869),s*.944,
              x=>mix(lower(x)+.018,upper(x)-.028,j/7),
              x=>mix(lower(x)+.018,upper(x)-.028,j/7)+.015,.019,14,2);
          }
          path(parent,seam,t=>panel(s*(.755+.018*t),.719+.128*t,.005),.003);
          band(redLens,s*.471,s*.692,()=>.585,()=>.606,.014,16);
          path(parent,redLED,t=>panel(s*(.482+.187*t),.597,.018),.003,18);
        }
        path(parent,seam,t=>panel(1.51*t-.755,.714,.005),.003,46);
        band(black,-.41,.41,()=>.445,()=>.594,.012);
        band(graphite,-.77,.77,x=>.354-.046*sq(x),x=>.368-.046*sq(x),.016);
        band(shadow,-.75,.75,x=>.275-.012*sq(x),x=>.353-.046*sq(x),.017);
        box(parent,graphite,0,.522,-2.115,.534,.133,.017);
        box(parent,shadow,0,.522,-2.129,.516,.12,.014);
        letters(parent,lettering,"EX30",point(0,.522,-2.138),.051,.067,-1);
        letters(parent,bright,"VOLVO",panel(0,.944,.012),.033,.132,-1);
        letters(parent,graphite,"EX30",panel(.621,.79,.011),.023,.031,-1);
      }
    }
    scope.createEX30Wheels({T,wheels,axles,hubY,group,mesh,surface,box,cylinderX,
      material,point,black,shadow,bright,alloy,graphite,rubber,tread,brakeCaliper});
    // Seats, steering wheel, instrument binnacle and center display sit behind the glass.
    function cushion(x,y,z,w,h,d,tilt,mat) {
      // Rounded rectangular cushions and head restraints.
      const rounded=x=>Math.sign(x)*Math.pow(Math.abs(x),.52);
      const p=surface(interior,mat,20,12,(u,v)=>{
        const a=u*2*pi,b=(v-.5)*pi;
        return point(rounded(Math.cos(a)*Math.cos(b)),rounded(Math.sin(b)),rounded(Math.sin(a)*Math.cos(b)));
      });
      p.position.set(x,y,z);p.scale.set(w,h,d);p.rotation.x=tilt;
    }
    box(interior,shadow,0,.470,-.275,1.55,.05,2.61);
    box(interior,upholstery,0,.763,-1.395,1.49,.49,.11);
    cushion(0,.587,-.78,.636,.079,.208,0,upholstery);
    for(const z of [.18,-.78]) for(const x of [-.39,.39]) {
      cushion(x,.603,z,.232,.09,.254,-.06,upholstery);
      cushion(x,.849,z-.179,.211,.286,.082,-.19,upholstery);
      cushion(x,.863,z-.107,.139,.214,.027,-.19,inlay);
      cushion(x,1.153,z-.234,.117,.112,.073,-.13,upholstery);
    }
    cushion(0,.858,.78,.765,.111,.21,0,upholstery);
    cushion(0,.878,.587,.762,.035,.05,0,inlay);
    const steer=mesh(interior,new T.TorusGeometry(.125,.012,8,40),black);
    steer.position.set(.39,.943,.461);steer.rotation.x=.26;
    box(interior,black,.39,.931,.47,.242,.038,.035);
    cushion(.39,.928,.46,.071,.055,.087,.26,black);
    const media=box(interior,screen,0,.932,.527,.17,.228,.018);media.rotation.x=.16;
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
    const inletZ=-1.565, inletY=.883;
    const inletX=outer(inletZ,inletY);
    const coverPoint=(u,v,d)=>{
      const y=.077*(2*v-1);
      const rounded=.026-Math.sqrt(.026**2-sq(clamp((Math.abs(y)-.051)/.026)*.026));
      return sidePoint(1,inletZ+(.091-rounded)*(2*u-1),inletY+y,d);
    };
    chargeDoor.position.copy(coverPoint(0,.5,.006));
    surface(chargeDoor,lacquer,10,22,(u,v)=>coverPoint(u,v,.006).sub(chargeDoor.position));
    for(const end of [0,1]) {
      path(chargeDoor,seam,t=>coverPoint(end,t,.006).sub(chargeDoor.position),.003,28);
      path(chargeDoor,seam,t=>coverPoint(t,end,.006).sub(chargeDoor.position),.003,12);
    }
    surface(chargePort,black,10,22,(u,v)=>coverPoint(u,v,.003));
    cylinderX(chargePort,graphite,inletX+.016,inletY,inletZ,.06,.028,32);
    for (const [dy,dz] of [[.04,0],[.016,.028],[.016,-.028],[-.015,.02],[-.015,-.02]]) {
      cylinderX(chargePort,black,inletX+.031,inletY+dy,inletZ+dz,.009,.006,12);
    }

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
    const fadeGroups=[shell,trim,roofPanel,sills,glazing,interior,wheels,hood,bumper,chargeDoor,chargePort];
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
      chargePort.visible=chargeDoor.rotation.y>.20;
      const reveal=Math.max(b,c);
      fade(shell,reveal,.12);fade(trim,reveal,.075);fade(sills,reveal,.10);
      fade(roofPanel,Math.max(reveal,cabinView),.045);
      fade(glazing,Math.max(reveal,cabinView),.055);
      fade(interior,reveal,.032);fade(wheels,reveal,.23);fade(hood,reveal*(1-h),.12);
      fade(bumper,reveal,.10);fade(chargeDoor,reveal,.11);fade(chargePort,reveal,.12);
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
