import * as THREE from 'three';
import { bend, trail, hills, BEND, time, lit, SUN } from './air.js';
const { abs, sin, cos, max, hypot, PI, floor } = Math;
export const edges = [148.75, 388.4, 628], widths = [2.5, 3.2, 4], fall = 750;
export const waterY = z => .01*z-.035;
export const riverCenter = (x,k,sst) => 30+sst(abs(x),.35,11)*(2*sin(.4*x+k)+2.6*sin(.15*x))+.18*sin(1.7*x);
export const riverHalf = (x,width,sst) => width/2+sst(abs(x),.45,8)*(.85+.45*cos(x*1.3))+.11*sin(2.6*x);
export const bankDistance = (x,z,i,sst) => abs(z-riverCenter(x,2+i*4,sst))-riverHalf(x,widths[i],sst);

// A panorama painted once. The last metres of terrain fade into the same view.
function skyline(R) {
  const c = document.createElement('canvas'), w = c.width = 2048, h = c.height = 384, g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 135, 0, 282);
  sky.addColorStop(0, '#448be9'); sky.addColorStop(.7, '#96ccff'); sky.addColorStop(1, '#ffedd0');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  for (let j=0;j<31;j++) {
    const x=78+R()*(w-156), y=105+R()*125, span=18+R()*67, lift=4+R()*13;
    for(let k=0;k<19;k++) {
      const a=R()*2-1, l=4+R()*span*.22, b=(1-abs(a)**1.7)*(4+R()*lift);
      const p=g.createRadialGradient(0,-l*.16,0,0,0,l);
      p.addColorStop(0,k<6?'rgba(136,159,188,.55)':'rgba(255,249,233,.74)');
      p.addColorStop(.56,k<6?'rgba(162,180,203,.48)':'rgba(240,239,233,.62)');
      p.addColorStop(1,'rgba(225,233,242,0)');
      g.save(); g.translate(x+a*span*.70,y-(k<6 ? -.24*b : b)); g.scale(1.28,.66);
      g.fillStyle=p; g.fillRect(-l,-l,l*2,l*2); g.restore();
    }
  }
  const colors = ['#7199cb','#5b86af','#417998','#376b75','#558052','#8caa56'];
  for (let k=0;k<6;k++) {
    const ridge = a => 237 + 12*k + (14-k)*sin(a*5+2.4*k) + 6*sin(a*8+k) + 3*sin(a*15-k) + 1.4*sin(a*37+4*k) + .55*sin(a*106);
    const mist = g.createLinearGradient(0,218+12*k,0,258+12*k);
    mist.addColorStop(0,'#d3ecff00'); mist.addColorStop(1,'#d3ecff96');
    for (let i=0;i<w;i++) {
      const a = 2*PI*i/w, y = ridge(a), light = ridge(a+.04)-y;
      g.fillStyle = colors[k]; g.fillRect(i,y,1,h-y);
      g.fillStyle = 'rgba(255,238,170,'+max(0,.064+.035*light)+')'; g.fillRect(i,y,1,h-y);
      if (k>=2) {
        const l = k*(.4+R()*.6)*(.74+.58*sin(a*17)+.25*sin(a*29));
        g.fillStyle = light>0 ? '#4d7058' : '#204655'; g.beginPath(); g.moveTo(i,y-l); g.lineTo(i-l*.27,y+1); g.lineTo(i+l*.27,y+1); g.fill();
      }
    }
    for (let i=0;i<4200;i++) {
      const x=R()*w, y=ridge(x*PI*2/w)+R()*22;
      g.fillStyle=R()<.54?'#24496823':'#ffedaf2b';
      g.beginPath(); g.ellipse(x,y,1+R()*6,.6,-.38,0,2*PI); g.fill();
    }
    g.fillStyle=mist; g.fillRect(0,0,w,h);
  }
  const t = hills.value = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping;
}

export function createValley({ scene, parts, rng, ground, terrain, stream, rockMat, barkMat, leafMat, grassMat, tuft, geo, breeze, T, sst, D, dots }) {
  const R = rng(827), U = (a,b) => a+(b-a)*R(), sign = () => R()<.5 ? 1 : -1;
  skyline(rng(22));
  const M = new THREE.Object3D(), tint = new THREE.Color(), grass = tuft(25, 6, .26);
  function solid(mat) {
    const m=mat.clone();
    m.defines={...mat.defines,SOLID_HAZE:1};
    m.onBeforeCompile=mat.onBeforeCompile; m.customProgramCacheKey=mat.customProgramCacheKey;
    return m;
  }
  const meadowBark=solid(barkMat), meadowLeaves=solid(leafMat);
  // Taper the flat ends of the main trunks in the woodland meshes.
  const trunks={};
  for(const [type,x,y,z] of [['C',-1.12,15.97,-.46],['E',.87,15.95,.91]]) {
    const g=trunks[type]=parts['tree'+type+'_bark'].clone(), p=g.attributes.position;
    for(let i=0;i<p.count;i++) {
      if(p.getY(i)>y && hypot(p.getX(i)-x,p.getZ(i)-z)<.37)
        p.setXYZ(i,x+.09*(p.getX(i)-x),p.getY(i)+.29,z+.09*(p.getZ(i)-z));
    }
  }
  function plant(group, shape, mat, list) {
    const o = new THREE.InstancedMesh(shape, mat, list.length);
    list.forEach(([x,y,z,s,yaw,sy=s,sz=s,color],i) => {
      M.position.set(x,y,z); M.scale.set(s,sy,sz); M.rotation.y = yaw; M.updateMatrix(); o.setMatrixAt(i,M.matrix);
      if (color) o.setColorAt(i,tint.set(color));
    });
    o.frustumCulled = false; group.add(o); return o;
  }
  const petal = lit(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, vertexColors: true }), {
    back: .36, sway: breeze('transformed.y * .15'),
    color: 'if (vL.y < .24) diffuseColor.rgb = vec3(.067,.22,.018); else if(length(vL.xz)<.013) diffuseColor.rgb = vec3(1.,.48,.016); else diffuseColor.rgb *= 1.75;'
  });
  const pos = [], nor = [], col = [], tri = (a,b,c) => { pos.push(...a,...b,...c); for (let i=0;i<3;i++) { nor.push(0,1,0); col.push(1,1,1); } };
  tri([-.004,0,0],[.004,0,0],[0,.25,0]); tri([0,.11,0],[.018,.15,.01],[.052,.175,0]);
  for (let i=0;i<6;i++) {
    const p = (t,r,h) => [cos(i*PI/3+t)*r,.25+h+.38*r*sin(i*PI/3+t),sin(i*PI/3+t)*r], a=p(0,0,0), b=p(0,.044,.021);
    tri(a,p(-.51,.035,.008),b); tri(a,b,p(.51,.035,.008));
  }
  tri([-.014,.26,-.01],[.014,.26,-.01],[0,.265,.017]);
  const flower = geo(pos,nor,col), palette = [0xff4883,0xffbb12,0xfff9ee,0xa486ff,0xffe744,0xfffcfc,0xec70dc];
  const water = lit(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, forceSinglePass: true, depthWrite: false }), {
    uniforms: { uNoise:{value:T.bark}, uSun:{value:SUN} },
    vertPars:'varying vec2 waterUV;', vert:'waterUV = uv;',
    pars:'uniform sampler2D uNoise; uniform vec3 uSun; varying vec2 waterUV;',
    color:`vec2 p = vL.xz;
      float a = sin(p.y*6.3 + p.x*.69 - uTime*2.8 + sin(p.x*.96 - uTime*.8)*1.3 + sin(.41*p.x+.54*p.y)*1.9);
      float b = sin(p.y*11.1 - p.x*1.33 + uTime*2.1 + sin(p.x*.47+p.y)*1.2);
      float wake = texture2D(uNoise, p*vec2(.13,.43) - vec2(uTime*.11,0.)).g;
      vec3 toEye = normalize(-vAir * mat3(viewMatrix));
      vec3 n = normalize(vec3(.035*b,1.,.105*a+.055*b));
      float fresnel = pow(1.-clamp(dot(n,toEye),0.,1.),3.);
      float shore = abs(waterUV.y*2.-1.);
      float deep = 1.-smoothstep(.11,.91,shore);
      vec3 tint = mix(vec3(.055,.235,.176),vec3(.012,.108,.152),deep);
      vec3 sky = mix(vec3(.27,.45,.58),vec3(.15,.32,.48),clamp(reflect(-toEye,n).y,0.,1.));
      vec3 reflection = mix(tint,sky,fresnel*.67);
      float flash = pow(max(dot(n,normalize(uSun+toEye)),0.),76.)*smoothstep(.60,.79,wake);
      float ripples = (.5+.5*a)*(.5+.5*b)*smoothstep(.29,.66,wake);
      reflection += vec3(.042,.067,.072)*ripples+vec3(1.65,1.42,1.05)*flash;
      float foam = (1.-smoothstep(.008,.039,abs(shore-.89-.021*a)))*smoothstep(.45,.70,wake);
      diffuseColor.rgb = mix(reflection,vec3(.79,.89,.82),foam*.75);
      diffuseColor.a = (1.-smoothstep(.87,1.,shore))*max(.23+.50*deep+.20*fresnel,foam*.87);`
  });
  const cascade = lit(new THREE.MeshBasicMaterial({ side:THREE.DoubleSide, transparent:true, forceSinglePass:true }), {
    uniforms:{ uNoise:{value:T.bark} },
    vertPars:'varying vec2 sheetUV;', vert:'sheetUV=uv;', pars:'uniform sampler2D uNoise; varying vec2 sheetUV;',
    color:`float v=1.-sheetUV.y, x=sheetUV.x;
      float bend=sin(v*11.+x*19.-uTime*2.)*.009+sin(v*4.-uTime*.87)*.013;
      vec2 st=vec2((x+bend)*2.7,v*.29-uTime*.62);
      float a=texture2D(uNoise,st).r;
      float b=texture2D(uNoise,st*vec2(2.3,2.7)+vec2(a*.18,-uTime*.17)).g;
      float crease=smoothstep(.29,.72,a*.65+b*.35);
      float fold=.5+.5*sin(x*41.+v*3.+a*2.);
      float churn=smoothstep(.70,1.,v);
      diffuseColor.rgb=mix(vec3(.40,.60,.72),vec3(1.45,1.48,1.40),.43+.29*crease+.10*fold+.18*churn);
      float ragged=.013+.024*b+.014*sin(v*13.+uTime*1.3);
      diffuseColor.a=smoothstep(0.,.065,min(x,1.-x)-ragged)*mix(.92,1.,crease);`
  });
  const wetRock=lit(new THREE.MeshLambertMaterial({map:T.rock,normalMap:T.rock_n,side:THREE.DoubleSide}), {
    uniforms:{uStone:{value:T.rock}},
    pars:'uniform sampler2D uStone;',
    color:`vec3 grain=texture2D(uStone,vec2(vL.z*.28+vL.x*.16,vL.y*.35-vL.x*.18)).rgb;
      diffuseColor.rgb=mix(diffuseColor.rgb,grain,.84)*vec3(.38,.46,.50);`
  });
  const poolFoam=lit(new THREE.MeshBasicMaterial({side:THREE.DoubleSide,transparent:true,forceSinglePass:true,depthWrite:false}), {
    uniforms:{uNoise:{value:T.bark}},
    vertPars:'varying vec2 foamUV;', vert:'foamUV=uv;', pars:'uniform sampler2D uNoise; varying vec2 foamUV;',
    color:`float r=1.-foamUV.y, a=foamUV.x;
      float n=texture2D(uNoise,vec2(a*4.,r*.8-uTime*.32)).g;
      float lace=.5+.5*sin(r*24.-uTime*4.+n*4.);
      diffuseColor.rgb=vec3(.93,1.12,1.12);
      diffuseColor.a=(1.-smoothstep(.21,1.,r))*smoothstep(.27,.66,n*.85+lace*.21)*.91;`
  });
  const stoneFoam = lit(new THREE.MeshBasicMaterial({ color:0xd8eee3, side:THREE.DoubleSide, transparent:true, forceSinglePass:true, depthWrite:false }), {
    vertPars:'varying vec2 foamUV;', vert:'foamUV=uv;', pars:'varying vec2 foamUV;',
    color:`float arc = sin(foamUV.x*25.13+.6*sin(foamUV.x*50.26)-uTime*3.);
      diffuseColor.a = sin(foamUV.y*3.14159)*smoothstep(-.65,.7,arc)*.62;`
  });
  function shoreStones(group, rocks) {
    const p=[], uv=[], ix=[];
    for (const [x,y,z,s] of rocks) {
      if (y+s*.48 < waterY(z)) continue;
      for(let i=0;i<=16;i++) {
        const t=i/16, a=t*2*PI;
        for(let j=0;j<2;j++) {
          const r=s*(.8+.32*sin(a*2+.7)**2)+j*.075;
          const zz=z+sin(a)*r*1.2;
          p.push(x+cos(a)*r,waterY(zz)+.013,zz); uv.push(t,j);
        }
        const n=p.length/3-2;
        if (i) ix.push(n-2,n-1,n,n,n-1,n+1);
      }
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geometry.setIndex(ix);
    const lace=new THREE.Mesh(geometry,stoneFoam); lace.renderOrder=3; lace.frustumCulled=false; group.add(lace);
  }
  function surface(group,mat,cols,rows,point) {
    const g = new THREE.PlaneGeometry(1,1,cols,rows), p = g.attributes.position;
    for(let i=0;i<p.count;i++) p.setXYZ(i,...point(i%(cols+1)/cols,floor(i/(cols+1))/rows));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g,mat); m.frustumCulled=false; group.add(m); return m;
  }
  const poolLevel=z=>.01*z-.12;
  const poolRadius=(x,z)=>hypot((x+6.75)/5.15,(z-32)/6.8);
  function waterfall(g,rocks) {
    surface(g,wetRock,33,10,(u,v)=>{
      const z=21+23*u, ridge=3.4+4.17*cos((z-32)*.13)+.33*sin(z*1.7);
      return [-12.05+.94*v+.38*sin(z*1.6+v*3)+.16*sin(z*3.6-v),ridge*(1-v)-.22,z];
    });
    surface(g,wetRock,33,5,(u,v)=>{
      const z=21+23*u, ridge=3.4+4.17*cos((z-32)*.13)+.33*sin(z*1.7);
      const lip=-12.05+.38*sin(z*1.6)+.16*sin(z*3.6);
      return [lip-5*v,ridge-.22+v*(1.4+.39*sin(z*.94+v*5)),z];
    });
    const sheet=surface(g,cascade,32,32,(u,v)=>{
      const z=32+(u-.5)*(5.2+1.1*v)+.20*sin(v*7+u*4);
      return [-11.72+1.21*sst(v,0,.24)+1.57*v+.12*sin(u*36+v*5),
        poolLevel(z)-.05+(7.47+.23*sin(u*7.1))*(1-v*v),z];
    });
    sheet.name='valley cascade'; sheet.renderOrder=3;
    const pool=surface(g,water,64,10,(u,v)=>{
      const a=2*PI*u, radius=v*(1+.035*sin(5*a)+.025*cos(9*a)), z=32+radius*7*sin(a);
      return [-6.75+radius*5.35*cos(a),poolLevel(z),z];
    });
    pool.renderOrder=2;
    const uv=pool.geometry.attributes.uv;
    for(let i=0;i<uv.count;i++) uv.setY(i,1-.5*uv.getY(i));
    surface(g,poolFoam,35,9,(u,v)=>{
      const a=2*PI*u, z=32+v*4.12*sin(a);
      return [-8.72+v*2.76*cos(a),poolLevel(z)+.026,z];
    }).renderOrder=4;
    for(let i=0;i<18;i++) {
      const a=U(0,2*PI), f=U(.88,1.04), z=32+f*6.8*sin(a);
      rocks.push([-6.75+f*5.15*cos(a),poolLevel(z)+U(-.12,.09),z,U(.32,.93),U(0,6)]);
    }
    for(let i=0;i<16;i++) {
      const z=32+sign()*U(3.8,11), y=U(1.1,5.6);
      rocks.push([-12.6+U(-1.0,1.6),y,z,U(1.25,2.4),U(0,6),U(1.6,3.7),U(1.6,2.8)]);
    }
    for(let i=0;i<7;i++) {
      const z=22.8+i*3.1, y=3.5+3.7*cos((z-32)*.13);
      rocks.push([-13.63,y,z,U(1.6,2),U(0,6),U(.86,1.52),2.1]);
    }
  }
  const tiles = []; let meadow;
  for (let k=0;k<14;k++) {
    const g = new THREE.Group(), gate = k===0 || k===13, pool = k===12, width = k%4===2 ? widths[(k-2)/4] : 0;
    tiles.push(g); scene.add(g);
    const bank = (x,z) => bankDistance(x,z,(k-2)/4,sst);
    const open = z => gate ? sst(k ? 60-z : z,0,9) : 1;
    function land(x,z) {
      const a=abs(x), side=sst(a,1.2,14), m=open(z);
      let h = sst(a,1,3)*(.085*sin(2*x+z*PI*7/30)+.044*cos(x*1.9-z*PI*9/30)) +
        side*(1.4+.58*sin(x*.62+z*PI/15)+.7*cos(z*PI/15-x*.2)) + sst(a,13,40)*(3.7+1.8*sin(z*PI/30+x*.31));
      if (width) {
        const d = bank(x,z), blend = sst(d,.05,3+sst(a,6,27)*8);
        h = h*blend + (1-blend)*(-.035-.36*(1-sst(d,-.92,0))+.20*sst(d,0,.45));
      }
      if (pool) {
        const d=poolRadius(x,z);
        h=h*sst(d,.94,1.27)-.53*(1-sst(d,.72,1.13))+sst(-x,9,15)*sst(13-abs(z-32),0,8)*3.1;
      }
      if (gate && m<1) return ground(x,z)*(1-m) + (.01*z+h)*m;
      return .01*z+h;
    }
    if (width || gate || pool) g.floor = terrain(g,land,open);
    else if (meadow) g.add(g.floor = meadow.clone());
    else meadow = g.floor = terrain(g,land,open);
    const blades=[], flowers=[], rocks=[], trees=[], crowns=[];
    function tree(x,z,s,yaw) {
      const y=land(x,z)-.12, h=s*(gate ? .77 : .47);
      trees.push([x,y,z,s,yaw,h,s]); crowns.push([x,y,z,s,yaw,h,s]);
      for(let j=0;j<4;j++) crowns.push([x+U(-.7,.7),y+U(.9,1.8),z+U(-.7,.7),s*.85,yaw+j*1.55,h*.98,s*.85]);
      for(let j=0;j<8;j++) rocks.push([x+U(-1.6,1.6),y,z+U(-1,1),U(.25,.7),R()*6]);
    }
    if (gate) {
      const z=k ? 55 : 5;
      tree(6.3,z,1.53,.4); tree(-7.35,k ? 52 : 11.5,1.68,3.4);
      g.add(stream.group.clone());
    }
    if (width) {
      surface(g,water,204,10,(u,v)=>{
        const x=u*92-46, z=riverCenter(x,k,sst)+(v*2-1)*(riverHalf(x,width,sst)+.20);
        return [x,waterY(z),z];
      }).renderOrder = 2;
      for (let i=0;i<55;i++) {
        const x=sign()*U(7.1,26), z=riverCenter(x,k,sst)+sign()*(riverHalf(x,width,sst)+U(-.58,.38));
        rocks.push([x,waterY(z)+U(-.17,.10),z,U(.12,.48),U(0,6)]);
      }
      shoreStones(g,rocks);
    }
    if (pool) waterfall(g,rocks);
    if (!gate) {
      const x=sign()*U(8.9,12), z=width ? 41 : pool ? 10 : U(13,45);
      tree(pool ? abs(x) : x,z,U(.72,1.03),U(0,6));
    }
    for(let j=0;j<4;j++) { const x=sign()*U(15,29), z=U(3,57); if (!width || abs(z-30)>10) tree(x,z,U(.39,.8),U(0,6)); }
    for (let i=0;i<6200*D;i++) {
      const x=sign()*(.97+R()**2.4*13), z=60*R();
      if (width && bank(x,z)<.18 || pool && land(x,z)<0) continue;
      blades.push([x,land(x,z)-.02,z,U(.76,1.8),R()*6.28]);
    }
    for (let i=0;i<540*D;i++) {
      const x0=sign()*(1.35+R()**1.65*19), z0=60*R(), color=palette[floor(R()*palette.length)];
      for(let j=0;j<11;j++) {
        const x=x0+U(-1.3,1.3), z=z0+U(-.85,.85);
        if (abs(x)<1.2 || z<0 || z>60 || width && bank(x,z)<.36 || pool && land(x,z)<.1) continue;
        const s=U(.96,2.05); flowers.push([x,land(x,z)-.02,z,s,R()*6.28,s,s,color]);
      }
    }
    const type=gate ? 'A' : (k%3===1 ? 'E' : 'C');
    const grove=gate ? g : new THREE.Group();
    if(!gate) { g.grove=grove; scene.add(grove); }
    plant(grove,gate ? parts.treeA_bark : trunks[type],gate ? barkMat : meadowBark,trees);
    plant(grove,parts['tree'+type+'_leaf'],gate ? leafMat : meadowLeaves,crowns);
    plant(g,parts.rock1,rockMat,rocks);
    const tufts = plant(g,grass,grassMat,blades), blooms = plant(g,flower,petal,flowers), nb = blades.length, nf = flowers.length;
    tufts.receiveShadow = true;
    g.detail = (d, q) => {
      tufts.count = floor(nb*q*(1-sst(d,4,29)));
      blooms.count = floor(nf*q*(1-sst(d,8,48)));
    };
  }

  // Water beads fly out from each side, leaving the hooves behind.
  const mistSeeds=[];
  for(let i=0;i<190;i++) mistSeeds.push(R(),R(),R());
  const mistGeo=new THREE.BufferGeometry();
  mistGeo.setAttribute('position',new THREE.Float32BufferAttribute(mistSeeds,3));
  const mist=new THREE.Points(mistGeo,new THREE.ShaderMaterial({
    depthTest:false, uniforms:{uBend:bend,uTrail:trail,uTime:time,uR:dots},transparent:true,depthWrite:false,
    vertexShader:`${BEND} uniform float uTime,uR; varying float alpha;
      void main(){
        float t=fract(uTime*(.53+position.y*.45)+position.z), s=position.x;
        vec3 p=vec3(-8.97+t*(.45+1.75*position.y),.24+sin(t*2.65)*(.26+position.y*1.16),
          32.+(s-.5)*(5.3+2.9*t)+.31*sin(t*7.+s*12.));
        vec4 v=viewMatrix*vec4(curved((modelMatrix*vec4(p,1.)).xyz),1.);
        gl_Position=projectionMatrix*v; gl_PointSize=uR*(72.+119.*position.y+146.*t)/max(1.,-v.z);
        alpha=sin(t*3.14159)*(.18-.08*position.y);
      }`,
    fragmentShader:`varying float alpha; void main(){
      float d=length(gl_PointCoord-.5); gl_FragColor=vec4(.88,.96,1.,alpha*(1.-smoothstep(.03,.49,d)));
    }`
  }));
  mist.renderOrder=5; mist.frustumCulled=false; tiles[12].add(mist);

  const impacts = Array.from({ length:12 }, () => new THREE.Vector4(0,0,0,-100)), uniforms = {
    uBend:bend, uTrail:trail, uTime:time, uR:dots, uImpact:{value:impacts}
  };
  const impactVertex = `${BEND} uniform float uTime,uR;
    uniform vec4 uImpact[12]; varying float age; varying vec2 q;
    void main() {
      vec4 hit=uImpact[int(position.z)];
      age=uTime-hit.w;
      if(age<0. || age>LIFE) {gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.; return;}
      vec3 p=hit.xyz;
      MOTION
      vec4 v=viewMatrix*vec4(curved(p),1.);
      gl_Position=projectionMatrix*v;
      SIZE
    }`;
  function impactMesh(p, idx, rings) {
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    if(rings) g.setIndex(idx);
    const mat=new THREE.ShaderMaterial({ uniforms, transparent:true, depthWrite:false, side:THREE.DoubleSide, forceSinglePass:true,
      vertexShader:impactVertex.replace('LIFE',rings ? '.71' : '.48').replace('MOTION',rings ?
        'q=position.xy; p.xz+=q*(.12+age*1.4)*vec2(1.,.77); p.x+=age*.45; p.y+=.017;' :
        'float a=position.x*6.283185; float power=position.y; p.xz+=age*vec2(cos(a)*(1.1+power)+.7,sin(a)*(1.1+power)-.9); p.y+=age*(3.9+2.15*power-12.5*age); q=vec2(power);'
      ).replace('SIZE',rings ? '' : 'gl_PointSize=uR*(19.+24.*position.y)/max(1.,-v.z);'),
      fragmentShader:rings ? `
        varying float age; varying vec2 q;
        void main(){ float d=length(q), a=atan(q.y,q.x);
          float line=1.-smoothstep(.025,.11,abs(d-(.81+.026*sin(a*7.))));
          float broken=.62+.38*sin(a*4.+age*5.);
          gl_FragColor=vec4(.87,.98,.95,line*broken*(1.-age/.71)*.79);
        }` : `
        varying float age; varying vec2 q;
        void main() {float r=length(gl_PointCoord-.5);
          gl_FragColor=vec4(.86,.97,1.,(1.-smoothstep(.19,.5,r))*(1.-age/.49)*(.65+q.x*.35));
        }`
    });
    const m=rings ? new THREE.Mesh(g,mat) : new THREE.Points(g,mat);
    m.frustumCulled=false; m.renderOrder=rings ? 3.5 : 4.5; scene.add(m); return m;
  }
  const seeds=[], ring=[], idx=[];
  for(let i=0;i<impacts.length;i++) {
    for(let j=0;j<27;j++) seeds.push(R(),R(),i);
    const n=4*i;
    ring.push(-1,-1,i,1,-1,i,1,1,i,-1,1,i); idx.push(n,n+1,n+2,n,n+2,n+3);
  }
  const drops=impactMesh(seeds,null,false), rings=impactMesh(ring,idx,true);
  let next=0, latest=-100;
  return { tiles,
    splash(x,y,z,now) { impacts[next].set(x,y,z,now); next=(next+1)%impacts.length; latest=now; },
    spray(now) { drops.visible=rings.visible=now-latest<.71; }
  };
}
