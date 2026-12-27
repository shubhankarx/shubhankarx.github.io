// Four bars, pinned end to end. Draw a loop and they search for a way to draw it.
// A machine is a list of numbers: where it stands (ax, ay, turn), its four lengths (ground, crank,
// middle, rocker), then two numbers for each pen carried by the middle bar.
// ---------- the four bars ----------
// machine m = [ax, ay, th, g, r, l, s,  u1,v1, u2,v2 ...] , side = +1/-1
const TAU = Math.PI*2, N = 40;
const COS = new Float64Array(N), SIN = new Float64Array(N);
for (let i=0;i<N;i++){COS[i]=Math.cos(i/N*TAU);SIN[i]=Math.sin(i/N*TAU);}
const bx=new Float64Array(N),by=new Float64Array(N),ex=new Float64Array(N),ey=new Float64Array(N);
const px=new Float64Array(N+1),py=new Float64Array(N+1),len=new Float64Array(N+1);
const qx=new Float64Array(N),qy=new Float64Array(N);

function joints(m, side, phi){
  const [ax,ay,th,g,r,l,s]=m;
  const dx=ax+g*Math.cos(th), dy=ay+g*Math.sin(th);
  const x=ax+r*Math.cos(phi), y=ay+r*Math.sin(phi);
  const vx=dx-x, vy=dy-y, d=Math.hypot(vx,vy)||1e-9;
  const c=Math.max(-1,Math.min(1,(d*d+l*l-s*s)/(2*d*l))), k=side*Math.sqrt(1-c*c);
  const ux=(vx*c-vy*k)/d, uy=(vy*c+vx*k)/d;
  return {ax,ay,dx,dy,bx:x,by:y,ex:ux,ey:uy,cx:x+l*ux,cy:y+l*uy};
}
const penAt=(j,u,v)=>[j.bx+u*j.ex-v*j.ey, j.by+u*j.ey+v*j.ex];

function sweep(m, side, lim){ // fills bx.. ex.. ; returns penalty for leaving the page
  const ax=m[0],ay=m[1],g=m[3],r=m[4],l=m[5],s=m[6];
  const dx=ax+g*Math.cos(m[2]), dy=ay+g*Math.sin(m[2]);
  let out=0; const {x0,y0,x1,y1}=lim;
  const o=(x,y)=>{ let e=0; if(x<x0)e+=x0-x; if(x>x1)e+=x-x1; if(y<y0)e+=y0-y; if(y>y1)e+=y-y1; return e; };
  out+=4*o(dx,dy)+4*o(ax,ay);
  for(let i=0;i<N;i++){
    const x=ax+r*COS[i], y=ay+r*SIN[i], vx=dx-x, vy=dy-y, d2=vx*vx+vy*vy, d=Math.sqrt(d2)||1e-9;
    let c=(d2+l*l-s*s)/(2*d*l); if(c>1)c=1; else if(c<-1)c=-1;
    const k=side*Math.sqrt(1-c*c);
    const ux=(vx*c-vy*k)/d, uy=(vy*c+vx*k)/d;
    bx[i]=x;by[i]=y;ex[i]=ux;ey[i]=uy;
    out+=(o(x,y)+o(x+l*ux,y+l*uy))/N*3;
  }
  return out;
}
// can it turn all the way round, are the bars long enough to be bars
function strain(m, lim){
  const g=m[3],r=m[4],l=m[5],s=m[6], M=lim.margin; let p=0;
  const a=(v)=>{ if(v>0) p+=v; };
  a(lim.r-r); a(lim.g+r-g); a(lim.l-l); a(lim.s-s); a(lim.l2+r-l);
  a(g-lim.max); a(l-lim.max); a(s-lim.max);
  a(g+r+M-l-s); a(Math.abs(l-s)+M-(g-r));
  return p;
}
const ang=(l,s,d)=>Math.abs((l*l+s*s-d*d)/(2*l*s));

// distance between the loop the pen draws and the loop the hand drew; also improves (u,v)
function trace(u,v,T){
  let L=0; px[0]=bx[0]+u*ex[0]-v*ey[0]; py[0]=by[0]+u*ey[0]+v*ex[0]; len[0]=0;
  for(let i=1;i<=N;i++){ const j=i%N; px[i]=bx[j]+u*ex[j]-v*ey[j]; py[i]=by[j]+u*ey[j]+v*ex[j];
    const a=px[i]-px[i-1],b=py[i]-py[i-1]; L+=Math.sqrt(a*a+b*b); len[i]=L; }
  if(L<1e-6) return {e:9,k:0,dir:1,L};
  let j=0; for(let i=0;i<N;i++){ const t=i/N*L; while(len[j+1]<t) j++; const f=(t-len[j])/((len[j+1]-len[j])||1);
    qx[i]=px[j]+(px[j+1]-px[j])*f; qy[i]=py[j]+(py[j+1]-py[j])*f; }
  let best=1e9,bk=0,bd=1; const X=T.x,Y=T.y;
  const cost=(k,dir)=>{ let e=0; for(let i=0;i<N;i++){ let q=dir>0?i+k:k-i; if(q>=N)q-=N; else if(q<0)q+=N; const a=qx[i]-X[q],b=qy[i]-Y[q]; e+=a*a+b*b; if(e>=best) return e; } return e; };
  for(const d of [1,-1]) for(let k=0;k<N;k+=3){ const e=cost(k,d); if(e<best){best=e;bk=k;bd=d;} }
  for(const o of [-1,1]){ const k=(bk+o+N)%N, e=cost(k,bd); if(e<best){best=e;bk=k;} }
  return {e:best/N,k:bk,dir:bd,L};
}
function refit(tr,T){ // given which point answers which, the best place for the pen is a mean
  const {k,dir,L}=tr; let u=0,v=0;
  for(let i=0;i<N;i++){ let q=len[i]/L*N; q=dir>0?k+q:k-q; q=((q%N)+N)%N; const a=Math.floor(q),f=q-a,b=(a+1)%N;
    const tx=T.x[a]+(T.x[b]-T.x[a])*f-bx[i], ty=T.y[a]+(T.y[b]-T.y[a])*f-by[i];
    u+=tx*ex[i]+ty*ey[i]; v+=-tx*ey[i]+ty*ex[i]; }
  return [u/N,v/N];
}
function score(m, side, loops, lim, improve=true){
  let p=strain(m,lim); if(p>.25) return 10+p;
  const g=m[3],r=m[4],l=m[5],s=m[6];
  const w=Math.max(ang(l,s,g-r),ang(l,s,g+r)); if(w>.92) p+=(w-.92)*.6;
  p+=sweep(m,side,lim)*.5;
  let e=0;
  for(let i=0;i<loops.length;i++){ const T=loops[i], o=7+2*i;
    let t=trace(m[o],m[o+1],T);
    if(improve){ const n=refit(t,T), t2=trace(n[0],n[1],T); if(t2.e<t.e){m[o]=n[0];m[o+1]=n[1];t=t2;} }
    const a=Math.hypot(m[o]-l/2,m[o+1])-.7; if(a>0) p+=a*.3;
    e+=t.e*(T.w||1);
  }
  return e+p*p*2+p*.02;
}
// ---------- a hand-drawn stroke as an even loop ----------
function loopFrom(pts){
  let p=pts.map(q=>[q[0],q[1]]);
  let L=0,x0=9,x1=-9,y0=9,y1=-9; for(let i=0;i<p.length;i++){ if(i)L+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]); x0=Math.min(x0,p[i][0]);x1=Math.max(x1,p[i][0]);y0=Math.min(y0,p[i][1]);y1=Math.max(y1,p[i][1]); }
  const size=Math.hypot(x1-x0,y1-y0), gap=Math.hypot(p[0][0]-p[p.length-1][0],p[0][1]-p[p.length-1][1]);
  const open=gap>size*.5;
  if(open) p=p.concat(p.slice(1,-1).reverse());
  const even=(p,n)=>{ const c=p.concat([p[0]]),d=[0]; for(let i=1;i<c.length;i++) d.push(d[i-1]+Math.hypot(c[i][0]-c[i-1][0],c[i][1]-c[i-1][1])); const T=d[d.length-1],o=[]; let j=0; for(let i=0;i<n;i++){ const t=i/n*T; while(d[j+1]<t) j++; const f=(t-d[j])/((d[j+1]-d[j])||1); o.push([c[j][0]+(c[j+1][0]-c[j][0])*f,c[j][1]+(c[j+1][1]-c[j][1])*f]); } return o; };
  let q=even(p,120);
  for(let k=0;k<3;k++) q=q.map((_,i)=>{const a=q[(i+119)%120],b=q[(i+1)%120];return[(a[0]+2*q[i][0]+b[0])/4,(a[1]+2*q[i][1]+b[1])/4];});
  q=even(q,N);
  return {x:Float64Array.from(q,a=>a[0]),y:Float64Array.from(q,a=>a[1]),open,size,L};
}
// ---------- what it has met before ----------
const F=5;
function sign(X,Y){ // shape without place, size, turn, start
  let cx=0,cy=0; for(let i=0;i<N;i++){cx+=X[i];cy+=Y[i];} cx/=N;cy/=N;
  const mag=[]; for(let k=-F;k<=F;k++){ if(!k) continue; let a=0,b=0; for(let i=0;i<N;i++){ const q=((k*i)%N+N)%N,c=COS[q],s=-SIN[q],x=X[i]-cx,y=Y[i]-cy; a+=x*c-y*s; b+=x*s+y*c; } mag.push(Math.hypot(a,b)/N); }
  // direction: bigger of +1/-1 first
  if(mag[F-1]>mag[F]) mag.reverse();
  const n=Math.hypot(...mag)||1; return mag.map(v=>v/n);
}
function makeAtlas(rnd,count,atlas=[]){
  for(let n=0;n<count;){
    const g=1, r=.12+rnd()*.6, l=r+rnd()*1.6, s=r+rnd()*1.6;
    if(g+r>l+s-.05||Math.abs(l-s)>g-r-.05) continue;
    if(Math.max(ang(l,s,g-r),ang(l,s,g+r))>.93) continue;
    const a=rnd()*TAU, d=Math.pow(rnd(),.7)*1.6, u=l/2+d*Math.cos(a), v=d*Math.sin(a), side=rnd()<.5?1:-1;
    const m=[0,0,0,g,r,l,s,u,v]; sweep(m,side,{x0:-99,y0:-99,x1:99,y1:99});
    trace(u,v,{x:qx,y:qy});
    atlas.push({m,side,f:sign(qx,qy),x:Float32Array.from(qx),y:Float32Array.from(qy)}); n++;
  }
  return atlas;
}
function place(a,T){ // lay a remembered machine over a new loop: turn, size, place
  let mx=0,my=0,tx=0,ty=0; for(let i=0;i<N;i++){mx+=a.x[i];my+=a.y[i];tx+=T.x[i];ty+=T.y[i];} mx/=N;my/=N;tx/=N;ty/=N;
  let vv=0; for(let i=0;i<N;i++) vv+=(a.x[i]-mx)**2+(a.y[i]-my)**2;
  let best=null; for(const d of [1,-1]) for(let k=0;k<N;k+=2){ let c=0,s=0; for(let i=0;i<N;i++){ const q=((d>0?i+k:k-i)%N+N)%N; const x=a.x[i]-mx,y=a.y[i]-my,X=T.x[q]-tx,Y=T.y[q]-ty; c+=x*X+y*Y; s+=x*Y-y*X; } const h=Math.hypot(c,s); if(!best||h>best.h) best={h,c,s}; }
  const z=best.h/vv, th=Math.atan2(best.s,best.c), c=z*Math.cos(th), s=z*Math.sin(th), m=a.m;
  return [tx-(c*mx-s*my), ty-(s*mx+c*my), th, z*m[3],z*m[4],z*m[5],z*m[6],z*m[7],z*m[8]];
}

// the machine that is already there when you arrive
const OPENING = {
  m: [0.1958, 0.581, -0.0596, 0.7556, 0.14, 0.5948, 0.5246, 0.4851, 0.0067, 0.1693, 0.5041, 0.0346, 0.0637],
  side: -1, phi: 4.63,
  loops: [
    [[0.503, 0.49, 0.478, 0.467, 0.457, 0.451, 0.449, 0.46, 0.477, 0.496, 0.514, 0.532, 0.549, 0.566, 0.583, 0.598, 0.61, 0.608, 0.598, 0.586, 0.572, 0.558, 0.544, 0.529, 0.515, 0.502, 0.493, 0.507, 0.525, 0.544, 0.562, 0.581, 0.599, 0.604, 0.589, 0.574, 0.559, 0.544, 0.53, 0.516], [0.227, 0.241, 0.255, 0.27, 0.285, 0.303, 0.321, 0.336, 0.341, 0.341, 0.338, 0.333, 0.327, 0.321, 0.312, 0.302, 0.288, 0.27, 0.254, 0.241, 0.228, 0.216, 0.205, 0.193, 0.181, 0.168, 0.152, 0.142, 0.14, 0.139, 0.138, 0.137, 0.137, 0.147, 0.158, 0.168, 0.179, 0.19, 0.202, 0.214]],
    [[0.646, 0.626, 0.605, 0.583, 0.559, 0.531, 0.51, 0.499, 0.493, 0.49, 0.49, 0.496, 0.519, 0.542, 0.561, 0.58, 0.598, 0.616, 0.635, 0.654, 0.674, 0.694, 0.716, 0.74, 0.766, 0.794, 0.818, 0.833, 0.84, 0.841, 0.84, 0.834, 0.824, 0.809, 0.786, 0.758, 0.732, 0.708, 0.687, 0.666], [0.819, 0.799, 0.78, 0.762, 0.748, 0.746, 0.765, 0.791, 0.818, 0.847, 0.875, 0.903, 0.914, 0.898, 0.878, 0.856, 0.835, 0.813, 0.791, 0.77, 0.75, 0.731, 0.713, 0.697, 0.686, 0.685, 0.699, 0.723, 0.751, 0.779, 0.807, 0.835, 0.862, 0.885, 0.901, 0.903, 0.892, 0.877, 0.858, 0.839]],
    [[0.112, 0.112, 0.116, 0.123, 0.133, 0.146, 0.162, 0.178, 0.198, 0.218, 0.239, 0.261, 0.282, 0.304, 0.326, 0.346, 0.365, 0.382, 0.397, 0.409, 0.417, 0.416, 0.411, 0.403, 0.393, 0.381, 0.366, 0.35, 0.332, 0.312, 0.29, 0.268, 0.246, 0.223, 0.201, 0.18, 0.162, 0.145, 0.13, 0.119], [0.632, 0.612, 0.592, 0.573, 0.554, 0.537, 0.52, 0.505, 0.492, 0.482, 0.475, 0.472, 0.472, 0.476, 0.483, 0.493, 0.505, 0.518, 0.532, 0.547, 0.565, 0.585, 0.605, 0.624, 0.644, 0.662, 0.68, 0.695, 0.707, 0.717, 0.723, 0.725, 0.725, 0.721, 0.715, 0.706, 0.695, 0.682, 0.667, 0.651]],
  ],
};

// ---------- the search ----------
// Try every machine it remembers, then breed the best few until nothing gets better.
class Search {
  constructor(loops, now, memory, lim) {
    Object.assign(this, { loops, now, memory, lim, best: null, bestE: 1e9, gen: 0, stale: 0, trial: null, crowd: [] });
    this.n = 7 + 2 * loops.length;
    this.run = this.go();
  }
  test(m, side) {
    const e = score(m, side, this.loops, this.lim);
    if (e < this.bestE) { this.bestE = e; this.best = { m: m.slice(), side }; this.stale = 0; }
    this.trial = { m, side };
    return e;
  }
  pull(m) { // bring a sketch of a machine within the possible
    const L = this.lim;
    m[4] = Math.max(m[4], L.r);
    m[3] = Math.min(L.max, Math.max(m[3], L.g + m[4]));
    m[5] = Math.min(L.max, Math.max(m[5], L.l, L.l2 + m[4]));
    m[6] = Math.min(L.max, Math.max(m[6], L.s, m[4] + L.margin));
    return m;
  }
  spread(m, side) { // hold the machine still and try each pen all over the plate
    sweep(m, side, this.lim);
    this.loops.forEach((T, k) => {
      const o = 7 + 2 * k, tries = [[m[o], m[o + 1]]];
      for (let a = 0; a < 10; a++) for (const d of [.15, .35, .6]) tries.push([m[5] / 2 + d * Math.cos(a / 10 * TAU), d * Math.sin(a / 10 * TAU)]);
      let b = null;
      for (let [u, v] of tries) {
        let t = trace(u, v, T);
        const n = refit(t, T), t2 = trace(n[0], n[1], T);
        if (t2.e < t.e) { t = t2; [u, v] = n; }
        if (!b || t.e < b.e) b = { e: t.e, u, v };
      }
      m[o] = b.u; m[o + 1] = b.v;
    });
    return m;
  }
  * go() {
    const K = this.loops.length, seeds = [], P = 30;
    const add = (m, side) => seeds.push({ m, side, e: this.test(m, side) });
    if (this.now) {
      const m = this.now.m.slice(0, this.n);
      while (m.length < this.n) m.push(m[5] / 2, .01);
      add(this.spread(m, this.now.side), this.now.side); yield 12;
    }
    for (let i = 0; i < K; i++) {
      const T = this.loops[i], f = sign(T.x, T.y);
      const near = this.memory.map((a, j) => { let d = 0; for (let k = 0; k < f.length; k++) d += (a.f[k] - f[k]) ** 2; return [d, j]; })
        .sort((a, b) => a[0] - b[0]).slice(0, K > 1 ? 36 : 70);
      yield 12;
      for (const [, j] of near) {
        const a = this.memory[j], p = place(a, T), m = p.slice(0, 7);
        for (let k = 0; k < K; k++) k === i ? m.push(p[7], p[8]) : m.push(m[5] / 2, 0);
        this.pull(m);
        add(this.spread(m, a.side), a.side); yield 12;
      }
    }
    seeds.sort((a, b) => a.e - b.e);
    let kin = [];
    for (const s of seeds) {
      if (kin.length >= 5) break;
      if (kin.some(([u]) => u.side === s.side && Math.hypot(u.m[0] - s.m[0], u.m[1] - s.m[1]) + Math.abs(u.m[3] - s.m[3]) < .12)) continue;
      const pop = [s];
      while (pop.length < P) {
        const m = this.pull(s.m.map((v, i) => v + (Math.random() + Math.random() - 1) * (i === 2 ? .5 : .09)));
        pop.push({ m, side: s.side, e: this.test(m, s.side) }); yield 1;
      }
      kin.push(pop);
    }
    while (this.gen < 230 && this.stale < 50) {
      this.gen++; this.stale++;
      kin.sort((a, b) => a[0].e - b[0].e);
      if (this.gen % 28 === 0 && kin.length > 1) kin.pop();
      this.crowd = kin[0];
      for (const pop of kin) {
        const one = () => pop[Math.floor(Math.random() * P)];
        for (let i = 0; i < P; i++) {
          const me = pop[i]; let lead = pop[0];
          for (let k = 0; k < 3; k++) { const c = one(); if (c.e < lead.e) lead = c; }
          const a = one(), b = one(), F = .45 + Math.random() * .4, m = (Math.random() < .5 ? lead : me).m.slice();
          for (let k = 0; k < m.length; k++) { if (Math.random() < .9) m[k] += F * (a.m[k] - b.m[k]); if (Math.random() < .04) m[k] += (Math.random() - .5) * .02; }
          const e = this.test(m, me.side);
          if (e <= me.e) { pop[i] = { m, side: me.side, e }; if (e < pop[0].e) { const t = pop[0]; pop[0] = pop[i]; pop[i] = t; } }
          yield 1;
        }
      }
    }
  }
}

function remember(memory, m, side, u, v) { // keep a machine, stripped of its place and size
  const M = [0, 0, 0, m[3], m[4], m[5], m[6], u, v];
  sweep(M, side, { x0: -9, y0: -9, x1: 9, y1: 9 });
  trace(u, v, { x: qx, y: qy });
  memory.unshift({ m: M, side, f: sign(qx, qy), x: Float32Array.from(qx), y: Float32Array.from(qy) });
}

// ---------- the paper ----------
const HINTS = ['Draw a loop.', 'Draw another.\nThey must learn both.', 'Pull a pin,\nor keep drawing.', ''];
const LINES = 200, MOST = 4;

// places: four [name, address] pairs, if the bars are to be links: the ground, the crank, the middle bar and the rocker.
// cover: on a shelf, a function giving the scale the picture is shown at. The tool then draws once, that sharp, and rests.
export default function mount(root, { look, onLook, still, cover, places = [] }) {
  const el = (tag, cls, up = root) => { const e = document.createElement(tag); e.className = cls; up.append(e); return e; };
  const page = el('div', 'page');
  page.tabIndex = 0; page.setAttribute('role', 'application');
  page.setAttribute('aria-label', 'Paper. Arrow keys draw a loop, Enter finishes it.');
  const cloth = el('canvas', 'cloth', page), over = el('canvas', 'over', page);
  const say = el('p', 'say'); say.setAttribute('aria-live', 'polite');
  const bars = places.map(([name, href]) => { const a = el('a', 'bar'); a.href = href; a.draggable = false; const s = el('span', '', a); s.textContent = name; return a; });
  const pins = ['Ground pin, crank side', 'Ground pin, far side', 'Crank pin', 'Rocker pin'].map(t => { const b = el('button', 'pin'); b.type = 'button'; b.setAttribute('aria-label', t + '. Arrow keys pull it.'); return b; });
  pins[0].classList.add('fixed'); pins[1].classList.add('fixed');
  const nibs = [];

  let W = 0, H = 0, S = 1, ox = 0, oy = 0, dpr = 1, T = 26, lim = null, C = look();
  let loops = [], opening = true, stage = 0, drawing = null;
  let cur, goal, phi = OPENING.phi, speed = 0, woven = 1, from = OPENING.phi, search = null, weave = null, hold = null, near = null;
  let wide = [0, 0, 0, 0], raf = 0, seen = true, last = 0, dirty = true, clock = 0;
  const memory = [], slide = [.5, .5, .5, .5];

  const strokeOf = l => ({ x: Float64Array.from(l[0]), y: Float64Array.from(l[1]) });
  const save = () => { try { sessionStorage.setItem('four-bars', JSON.stringify({ stage, m: goal.m, side: goal.side, phi, loops: loops.map(l => ({ x: [...l.x], y: [...l.y], ink: l.ink })) })); } catch { } };
  const load = () => {
    try {
      const s = JSON.parse(sessionStorage.getItem('four-bars'));
      if (s && s.loops.length) { opening = false; stage = s.stage; phi = from = s.phi; loops = s.loops.map(l => ({ x: Float64Array.from(l.x), y: Float64Array.from(l.y), ink: l.ink })); return { m: s.m, side: s.side }; }
    } catch { }
    loops = OPENING.loops.map((l, i) => { const o = strokeOf(l); o.ink = i === OPENING.loops.length - 1 ? smooth(l[0].map((x, k) => [x, l[1][k]]), 120, 1) : null; return o; });
    return { m: OPENING.m.slice(), side: OPENING.side };
  };
  goal = load(); cur = { m: goal.m.slice(), side: goal.side };

  // ----- colours -----
  const rgb = s => (s.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number);
  const mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return `rgb(${p.map((v, i) => Math.round(v + (q[i] - v) * t)).join(',')})`; };
  let ink = {};
  const paint = () => {
    const c = C.colours;
    ink = { fg: c.fg, bg: c.bg, hand: C.bw ? '#d03a1b' : c.accent,
      warp: C.bw ? [mix(c.bg, c.fg, .46)] : [mix(c.bg, c.fg, .46), mix(c.bg, c.saffron, .8), mix(c.bg, c.accent, .6)],
      pale: C.bw ? [mix(c.bg, c.fg, .17)] : [mix(c.bg, c.fg, .17), mix(c.bg, c.saffron, .32), mix(c.bg, c.accent, .24)],
      faint: mix(c.bg, c.fg, .36) };
    root.style.setProperty('--ink', c.fg); root.style.setProperty('--paper', c.bg); root.style.setProperty('--hand', ink.hand);
    root.style.background = c.bg; dirty = true; wake();
  };

  // ----- size -----
  const measure = () => {
    if (!root.clientWidth || !root.clientHeight) return;
    W = root.clientWidth; H = root.clientHeight; S = Math.min(W, H); ox = (W - S) / 2; oy = (H - S) / 2; dpr = Math.min(2, (window.devicePixelRatio || 1) * (cover ? cover() : 1));
    T = Math.round(Math.max(24, Math.min(28, S * .036)));
    root.style.setProperty('--bar', T + 'px'); root.style.setProperty('--type', Math.max(13, Math.min(16, S * .021)) + 'px');
    for (const c of [cloth, over]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    wide = [0, 1, 2, 3].map(i => bars[i] ? bars[i].firstChild.offsetWidth : 0); const w = wide, pin = T * .55 + 8, pad = (T / 2 + 5) / S;
    lim = { x0: pad - ox / S, x1: 1 + ox / S - pad, y0: pad - oy / S, y1: 1 + oy / S - pad, margin: .045, max: .78,
      g: Math.max(.13, (w[0] + 6) / S), r: Math.max(.11, (w[1] + pin) / S), l: Math.max(.22, (w[2] + pin + 6) / S), s: Math.max(.2, (w[3] + pin + 6) / S), l2: .07 };
    dirty = true; wake();
  };
  const X = x => ox + x * S, Y = y => oy + y * S;

  // ----- the figure: everywhere the pens have been, and the threads between them -----
  // Pale while it is only a proposal; it takes ink where the crank has really passed.
  const drawCloth = () => {
    const c = cloth.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    const m = cur.m, K = (m.length - 7) / 2, n = Math.round(LINES * woven), P = [];
    for (let i = 0; i <= LINES; i++) {
      const j = joints(m, cur.side, from + i / LINES * TAU), row = [];
      if (K === 1) row.push([X(j.cx), Y(j.cy)]);
      for (let k = 0; k < K; k++) { const p = penAt(j, m[7 + 2 * k], m[8 + 2 * k]); row.push([X(p[0]), Y(p[1])]); }
      P.push(row);
    }
    const wide = P[0].length, first = K === 1 ? 1 : 0;
    c.lineCap = c.lineJoin = 'round';
    const threads = (a, b, tones) => {
      c.lineWidth = .75;
      for (let k = 0; k + 1 < wide; k++) { c.strokeStyle = tones[k % tones.length]; c.beginPath(); for (let i = a; i < Math.min(b, LINES); i++) { c.moveTo(P[i][k][0], P[i][k][1]); c.lineTo(P[i][k + 1][0], P[i][k + 1][1]); } c.stroke(); }
    };
    const paths = (a, b, tone, w) => { c.strokeStyle = tone; c.lineWidth = w; for (let k = first; k < wide; k++) { c.beginPath(); for (let i = a; i <= b; i++) i > a ? c.lineTo(P[i][k][0], P[i][k][1]) : c.moveTo(P[i][k][0], P[i][k][1]); c.stroke(); } };
    if (n < LINES) { threads(n, LINES, ink.pale); paths(n, LINES, ink.fg, 1); }
    if (n) { threads(0, n, ink.warp); paths(0, n, ink.fg, Math.max(1.6, S * .0032)); }
  };

  const line = (c, pts, shut) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1]))); if (shut) c.closePath(); c.stroke(); };
  const drawOver = j => {
    const c = over.getContext('2d'), m = cur.m, K = (m.length - 7) / 2; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    c.lineCap = c.lineJoin = 'round';
    if (search) { // the loops it is trying at this moment
      c.strokeStyle = ink.faint; c.lineWidth = .8;
      const o = 7 + 2 * (loops.length - 1), all = search.crowd.length ? search.crowd.slice(0, 22) : search.trial ? [search.trial] : [];
      for (const t of all) { const pts = []; for (let i = 0; i < 48; i++) pts.push(penAt(joints(t.m, t.side, i / 48 * TAU), t.m[o], t.m[o + 1])); line(c, pts, true); }
    }
    const newest = loops[loops.length - 1];
    c.lineWidth = Math.max(1.8, S * .0034);
    if (newest && newest.ink && !drawing) { c.strokeStyle = ink.hand; line(c, newest.ink, !newest.open); }
    if (drawing) { c.strokeStyle = ink.hand; line(c, drawing.pts); if (drawing.keys) { const p = drawing.pts[drawing.pts.length - 1]; c.fillStyle = ink.hand; c.beginPath(); c.arc(X(p[0]), Y(p[1]), 5, 0, TAU); c.fill(); } }
    c.strokeStyle = ink.fg; c.lineWidth = Math.max(3, T * .16);
    for (let k = 0; k < K; k++) { const p = penAt(j, m[7 + 2 * k], m[8 + 2 * k]); line(c, [[j.bx, j.by], p, [j.cx, j.cy]]); }
    const A = [j.ax, j.ay], B = [j.bx, j.by], E = [j.cx, j.cy], D = [j.dx, j.dy];
    for (const b of [[A, D], [D, E], [B, E], [A, B]]) { c.strokeStyle = ink.bg; c.lineWidth = T + 3; line(c, b); c.strokeStyle = ink.fg; c.lineWidth = T; line(c, b); }
  };

  // ----- the bars, which are links -----
  const ends = j => { const A = [X(j.ax), Y(j.ay)], D = [X(j.dx), Y(j.dy)], B = [X(j.bx), Y(j.by)], E = [X(j.cx), Y(j.cy)]; return { A, B, D, E, seg: [[A, D], [A, B], [B, E], [E, D]] }; };
  const above = [[1, 2, 3], [], [1], [1, 2]]; // which bars lie on top of which
  const far = (p, [a, b]) => { const vx = b[0] - a[0], vy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / (vx * vx + vy * vy || 1))); return Math.hypot(p[0] - a[0] - t * vx, p[1] - a[1] - t * vy); };
  const layBars = (e, dots, quick) => {
    if (!bars.length) return;
    e.seg.forEach(([a, b], i) => {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = wide[i], half = Math.min(.5, (w / 2 + T * .32 + 5) / L);
      let best = .5, bc = 1e9; // the name slides along its bar to stay clear of the bars crossing it
      for (let k = 0; k <= 8; k++) {
        const t = half + (1 - 2 * half) * k / 8; let cost = Math.abs(t - .5) * 6 + Math.abs(t - slide[i]) * 3;
        for (const f of [-1, -.5, 0, .5, 1]) { const q = t + f * w / 2 / L, p = [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]; for (const o of above[i]) cost += Math.max(0, T * .95 - far(p, e.seg[o])); for (const d of dots) cost += Math.max(0, T * .9 - Math.hypot(p[0] - d[0], p[1] - d[1])); }
        if (cost < bc) { bc = cost; best = t; }
      }
      slide[i] += (best - slide[i]) * (quick ? 1 : .1);
      let g = Math.atan2(b[1] - a[1], b[0] - a[0]), s = slide[i];
      if (g > Math.PI / 2 || g <= -Math.PI / 2) { g += Math.PI; s = 1 - s; }
      bars[i].style.width = (L + T) + 'px';
      bars[i].style.transform = `translate(${((a[0] + b[0]) / 2 - (L + T) / 2).toFixed(2)}px,${((a[1] + b[1]) / 2 - T / 2).toFixed(2)}px) rotate(${g.toFixed(4)}rad)`;
      bars[i].firstChild.style.transform = `translate(${(T / 2 + s * L - w / 2).toFixed(2)}px,0)`;
    });
  };
  const layPins = (e, dots) => {
    const put = (b, p) => { b.style.transform = `translate(${p[0].toFixed(2)}px,${p[1].toFixed(2)}px)`; };
    [e.A, e.D, e.B, e.E].forEach((p, i) => put(pins[i], p));
    const K = (cur.m.length - 7) / 2;
    while (nibs.length < K) { const b = el('button', 'pin nib'); b.type = 'button'; b.setAttribute('aria-label', 'Pen. Arrow keys move it, Delete removes it.'); b.onkeydown = ev => pinKey(ev, 4 + nibs.indexOf(b)); b.onkeyup = ev => { if (step(ev)) accept(); }; nibs.push(b); }
    while (nibs.length > K) nibs.pop().remove();
    nibs.forEach((b, k) => put(b, dots[k]));
  };

  // ----- words, set wherever the paper is emptiest -----
  const speak = () => {
    const t = HINTS[stage]; if (say.textContent !== t) say.textContent = t;
    say.classList.toggle('on', !!t && !search && !weave && !drawing && !hold);
    if (!t || !say.classList.contains('on')) return;
    const w = say.offsetWidth, h = say.offsetHeight, g = Math.max(14, S * .03), pts = [], m = goal.m, K = (m.length - 7) / 2;
    for (let i = 0; i < 48; i++) {
      const j = joints(m, goal.side, i / 48 * TAU), row = [[j.cx, j.cy], ...Array.from({ length: K }, (_, k) => penAt(j, m[7 + 2 * k], m[8 + 2 * k]))], q = (a, b, f, v) => pts.push([X(a[0] + (b[0] - a[0]) * f), Y(a[1] + (b[1] - a[1]) * f), v]);
      for (const f of [0, .25, .5, .75, 1]) { q([j.ax, j.ay], [j.dx, j.dy], f, 4); q([j.ax, j.ay], [j.bx, j.by], f, 3); q([j.bx, j.by], [j.cx, j.cy], f, 3); q([j.dx, j.dy], [j.cx, j.cy], f, 3); for (let k = K === 1 ? 0 : 1; k < K; k++) q(row[k], row[k + 1], f, 1); }
    }
    let best = null;
    for (const [px, py] of [[g, H - g - h], [W - g - w, H - g - h], [W - g - w, g], [g, g]]) {
      let n = 0; for (const p of pts) if (p[0] > px - 14 && p[0] < px + w + 14 && p[1] > py - 14 && p[1] < py + h + 14) n += p[2];
      if (!best || n < best.n) best = { n, px, py };
    }
    say.style.left = best.px + 'px'; say.style.top = best.py + 'px';
  };

  // ----- one moment -----
  const frame = now => {
    raf = 0; const dt = Math.max(1, Math.min(50, now - last || 16)); last = now;
    if (search && !still) {
      clock += dt; const t0 = performance.now(); let quota = 42 * Math.pow(1.03, clock / 16.7) * dt / 16.7, r;
      do { r = search.run.next(); quota -= r.value || 1; } while (!r.done && quota > 0 && performance.now() - t0 < 9);
      if (search.best) goal = search.best;
      if (r.done || clock > 3600) land();
    }
    let moving = false; const k = 1 - Math.pow(hold ? .35 : .8, dt / 16.7);
    if (goal.m.length !== cur.m.length) cur.m = goal.m.map((v, i) => i < cur.m.length ? cur.m[i] : v);
    let most = 0; for (let i = 0; i < cur.m.length; i++) if (i !== 2) most = Math.max(most, Math.abs(goal.m[i] - cur.m[i]));
    most = Math.max(most, Math.abs(Math.sin((goal.m[2] - cur.m[2]) / 2)));
    if (most > 3e-4 && !still) {
      const foot = m => [m[0] + m[3] * Math.cos(m[2]), m[1] + m[3] * Math.sin(m[2])], p = foot(cur.m), q = foot(goal.m);
      for (let i = 0; i < cur.m.length; i++) cur.m[i] += (goal.m[i] - cur.m[i]) * k;
      const x = p[0] + (q[0] - p[0]) * k - cur.m[0], y = p[1] + (q[1] - p[1]) * k - cur.m[1];
      cur.m[2] = Math.atan2(y, x); cur.m[3] = Math.hypot(x, y); moving = true;
    } else { if (most) dirty = true; cur.m = goal.m.slice(); }
    const ds = goal.side - cur.side; if (Math.abs(ds) > .002 && !still) { cur.side += ds * k; moving = true; } else cur.side = goal.side;
    if (weave) {
      weave.t = Math.min(1, weave.t + dt / 1900); const e = weave.t < .5 ? 2 * weave.t ** 2 : 1 - 2 * (1 - weave.t) ** 2;
      woven = e; phi = from + e * TAU; dirty = true;
      if (weave.t >= 1) { weave = null; woven = 1; speak(); }
    } else {
      const want = still || search || hold || drawing || near || root.querySelector('.bar:focus-visible,.pin:focus-visible') ? 0 : TAU / 20000;
      speed += (want - speed) * .08; if (speed < 1e-6) speed = 0; phi += speed * dt;
    }
    if (moving || dirty) { drawCloth(); dirty = false; }
    const j = joints(cur.m, cur.side, phi), e = ends(j);
    const dots = []; for (let k = 7; k < cur.m.length; k += 2) { const p = penAt(j, cur.m[k], cur.m[k + 1]); dots.push([X(p[0]), Y(p[1])]); }
    drawOver(j); layBars(e, dots, still); layPins(e, dots);
    if (seen && !document.hidden && (!still || moving || dirty)) raf = requestAnimationFrame(frame);
  };
  const wake = () => { if (!raf && W && ink.fg && seen && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  // ----- teaching it -----
  const teach = pts => {
    const l = loopFrom(pts); if (l.size < .05) return;
    l.ink = smooth(pts, 120, 2, l.open);
    if (opening) { loops = []; opening = false; }
    loops.forEach(o => { o.ink = null; });
    loops.push(l); let keep = goal.m.slice(0, 7);
    const pens = []; for (let k = 7; k < goal.m.length; k += 2) pens.push([goal.m[k], goal.m[k + 1]]);
    while (loops.length > MOST) { loops.shift(); pens.shift(); }
    loops.forEach((o, i) => { const size = Math.hypot(Math.max(...o.x) - Math.min(...o.x), Math.max(...o.y) - Math.min(...o.y)); o.w = Math.max(.7, Math.min(2.4, .36 / size)) * (i === loops.length - 1 ? 1.7 : 1); });
    if (loops.length === 1) pens.length = 0;
    pens.forEach(p => keep.push(...p));
    if (!memory.length) makeAtlas(Math.random, 2400, memory);
    stage = Math.max(stage, Math.min(2, loops.length));
    search = new Search(loops, { m: keep, side: goal.side }, memory, lim); clock = 0; weave = null; woven = 0; speak();
    if (still) { const s = search, some = () => { if (search !== s) return; const t0 = performance.now(); let r; do r = s.run.next(); while (!r.done && performance.now() - t0 < 12); if (r.done) land(); else setTimeout(some, 0); }; some(); }
    wake();
  };
  const land = () => {
    goal = search.best; search = null; from = phi;
    for (let k = 7; k < goal.m.length; k += 2) remember(memory, goal.m, goal.side, goal.m[k], goal.m[k + 1]);
    if (still) { woven = 1; dirty = true; } else { weave = { t: 0 }; woven = 0; }
    save(); speak(); wake();
  };
  const interrupt = () => { if (search) { if (search.best) goal = search.best; search = null; } weave = null; woven = 1; dirty = true; };

  // ----- pulling it about by hand -----
  const able = m => strain(m, { ...lim, r: lim.r * .9, g: 0, l: lim.l * .9, s: lim.s * .9, l2: 0, margin: .015, max: 1.2 }) <= 1e-9 && inside(m);
  const inside = m => { const D = [m[0] + m[3] * Math.cos(m[2]), m[1] + m[3] * Math.sin(m[2])]; return [[m[0], m[1]], D].every(p => p[0] > lim.x0 - .02 && p[0] < lim.x1 + .02 && p[1] > lim.y0 - .02 && p[1] < lim.y1 + .02); };
  const tug = (i, x, y) => {
    const m = goal.m.slice(), j = joints(m, goal.side, phi);
    if (i === 0) { m[3] = Math.hypot(j.dx - x, j.dy - y); m[2] = Math.atan2(j.dy - y, j.dx - x); m[0] = x; m[1] = y; }
    if (i === 1) { m[3] = Math.hypot(x - m[0], y - m[1]); m[2] = Math.atan2(y - m[1], x - m[0]); }
    if (i === 2) { phi = Math.atan2(y - m[1], x - m[0]); m[4] = Math.max(lim.r, Math.hypot(x - m[0], y - m[1])); }
    if (i === 3) { m[5] = Math.max(lim.l, Math.hypot(x - j.bx, y - j.by)); m[6] = Math.max(lim.s, Math.hypot(x - j.dx, y - j.dy)); }
    if (i > 3) { const k = 7 + 2 * (i - 4), a = x - j.bx, b = y - j.by; m[k] = a * j.ex + b * j.ey; m[k + 1] = -a * j.ey + b * j.ex; }
    m[2] = goal.m[2] + Math.atan2(Math.sin(m[2] - goal.m[2]), Math.cos(m[2] - goal.m[2]));
    // the other bars give way, so that whatever the hand asks for can still turn all the way round
    const M = .02, less = lim.r * .9; m[4] = Math.max(less, Math.min(m[4], m[3] - .05));
    const skew = Math.abs(m[5] - m[6]) + M - (m[3] - m[4]); if (skew > 0) { const d = Math.sign(m[5] - m[6]) * skew / 2; m[5] -= d; m[6] += d; }
    const short = Math.max(m[3] + m[4] + M - m[5] - m[6], 2 * (lim.l * .9 - m[5]), 2 * (lim.s * .9 - m[6])); if (short > 0) { m[5] += short / 2; m[6] += short / 2; }
    let ok = null;
    for (let f = 1; f > .02 && !ok; f *= .6) { const t = goal.m.map((v, q) => v + (m[q] - v) * f); if (able(t)) ok = t; }
    if (ok) goal = { m: ok, side: goal.side };
    if (loops.length) loops[loops.length - 1].ink = null;
    if (opening) opening = false;
    stage = 3; dirty = true; wake();
  };
  const accept = () => { // what the hand settled on is now what the machine must keep
    const K = (goal.m.length - 7) / 2; sweep(goal.m, goal.side, lim); const out = [];
    for (let k = 0; k < K; k++) { trace(goal.m[7 + 2 * k], goal.m[8 + 2 * k], { x: qx, y: qy }); out.push({ x: Float64Array.from(qx), y: Float64Array.from(qy), ink: null }); }
    loops = out; save(); speak();
  };
  const drop = k => { if (goal.m.length <= 9) return; interrupt(); goal = { m: goal.m.filter((_, i) => i !== 7 + 2 * k && i !== 8 + 2 * k), side: goal.side }; cur.m = goal.m.slice(); loops.splice(k, 1); accept(); wake(); };
  const turn = (x, y) => { // follow the hand with whatever point of the bar it took hold of
    let best = phi, bd = 1e9;
    for (let d = -.6; d <= .6; d += .02) { const j = joints(goal.m, goal.side, phi + d), [a, b] = hold.at(j), q = Math.hypot(a - x, b - y) + Math.abs(d) * .004; if (q < bd) { bd = q; best = phi + d; } }
    phi = best; wake();
  };

  // ----- hands -----
  const where = ev => { const r = root.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
  const what = (p, touch) => {
    const j = joints(cur.m, cur.side, phi), e = ends(j), reach = touch ? 21 : 15, K = (cur.m.length - 7) / 2; let hit = null, d = reach;
    for (let k = 0; k < K; k++) { const q = penAt(j, cur.m[7 + 2 * k], cur.m[8 + 2 * k]), v = Math.hypot(X(q[0]) - p[0], Y(q[1]) - p[1]); if (v < d) { d = v; hit = { pin: 4 + k }; } }
    [e.A, e.D, e.B, e.E].forEach((q, i) => { const v = Math.hypot(q[0] - p[0], q[1] - p[1]) + 1; if (v < d) { d = v; hit = { pin: i }; } });
    if (hit) return hit;
    for (const i of [1, 2, 3, 0]) if (far(p, e.seg[i]) < T / 2 + 1) return { bar: i };
    return null;
  };
  let press = null, swallow = false;
  root.addEventListener('pointerdown', ev => {
    if (ev.button || !ev.isPrimary) return;
    const p = where(ev), h = what(p, ev.pointerType === 'touch'), x = (p[0] - ox) / S, y = (p[1] - oy) / S; swallow = false;
    press = { id: ev.pointerId, p, h, t: performance.now(), touch: ev.pointerType === 'touch' };
    if (h && h.pin !== undefined) { interrupt(); hold = { pin: h.pin }; root.setPointerCapture(ev.pointerId); root.classList.add('holding'); }
    else if (!h) { drawing = { pts: [[x, y]] }; if (!press.touch) root.setPointerCapture(ev.pointerId); }
    speak(); wake();
  });
  root.addEventListener('pointermove', ev => {
    const p = where(ev), x = (p[0] - ox) / S, y = (p[1] - oy) / S;
    if (!press) { if (ev.pointerType !== 'touch') { const h = what(p); near = h; root.style.cursor = !h ? 'crosshair' : h.pin !== undefined || (!bars.length && h.bar === 1) ? 'grab' : bars.length ? 'pointer' : 'crosshair'; } return; }
    if (ev.pointerId !== press.id) return;
    const gone = Math.hypot(p[0] - press.p[0], p[1] - press.p[1]);
    if (press.touch && !mine(p)) return;
    if (press.h && press.h.bar !== undefined && !hold && !drawing && gone > 6) { // a press is a link; a pull is not
      swallow = true; root.setPointerCapture(ev.pointerId);
      const a = (press.p[0] - ox) / S, b = (press.p[1] - oy) / S;
      if (press.h.bar === 1) { // the crank is there to be turned
        interrupt(); root.classList.add('holding');
        const j = joints(goal.m, goal.side, phi), f = Math.hypot(a - j.ax, b - j.ay) / goal.m[4]; hold = { at: q => [q.ax + (q.bx - q.ax) * f, q.ay + (q.by - q.ay) * f] };
      } else drawing = { pts: [[a, b]] };
      speak();
    }
    if (hold) {
      if (hold.pin !== undefined) { if (gone > 2) { hold.moved = true; tug(hold.pin, x, y); } }
      else turn(x, y);
    } else if (drawing) {
      const all = ev.getCoalescedEvents ? ev.getCoalescedEvents() : [ev]; for (const c of all.length ? all : [ev]) { const q = where(c); drawing.pts.push([(Math.max(2, Math.min(W - 2, q[0])) - ox) / S, (Math.max(2, Math.min(H - 2, q[1])) - oy) / S]); }
      wake();
    }
  });
  const done = ev => {
    if (!press || ev.pointerId !== press.id) return;
    const d = drawing, h = hold; press = null; hold = null; drawing = null; root.classList.remove('holding');
    if (h && h.moved) accept();
    if (d && ev.type === 'pointerup' && d.pts.length > 5) teach(d.pts);
    speak(); wake();
  };
  root.addEventListener('pointerup', done); root.addEventListener('pointercancel', done);
  root.addEventListener('pointerleave', () => { near = null; });
  root.addEventListener('dblclick', ev => { const h = what(where(ev)); if (h && h.pin > 3) drop(h.pin - 4); });
  root.addEventListener('click', ev => { if (swallow) { ev.preventDefault(); ev.stopPropagation(); swallow = false; } }, true);
  root.addEventListener('dragstart', ev => ev.preventDefault());
  // a quick swipe up or down still scrolls the page; anything else is a drawing
  const mine = p => {
    if (press.mine === undefined) { const dx = Math.abs(p[0] - press.p[0]), dy = Math.abs(p[1] - press.p[1]); if (dx + dy < 3) return false; press.mine = !!hold || performance.now() - press.t > 220 || dx > dy * .6; }
    return press.mine;
  };
  root.addEventListener('touchmove', ev => { if (press && ev.touches.length === 1 && mine(where(ev.touches[0])) && ev.cancelable) ev.preventDefault(); }, { passive: false });

  // ----- keys -----
  const step = ev => ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] })[ev.key];
  page.addEventListener('keydown', ev => {
    const s = step(ev);
    if (s) { ev.preventDefault(); if (!drawing) { interrupt(); drawing = { keys: true, pts: [[.5, .5]] }; } const p = drawing.pts[drawing.pts.length - 1]; for (let k = 1; k <= 4; k++) drawing.pts.push([Math.max(.03, Math.min(.97, p[0] + s[0] * .03 * k / 4)), Math.max(.03, Math.min(.97, p[1] + s[1] * .03 * k / 4))]); speak(); wake(); }
    if (ev.key === 'Enter' && drawing) { ev.preventDefault(); const d = drawing; drawing = null; if (d.pts.length > 12) teach(d.pts); }
    if (ev.key === 'Escape') { drawing = null; speak(); wake(); }
  });
  function pinKey(ev, i) {
    if ((ev.key === 'Delete' || ev.key === 'Backspace') && i > 3) { ev.preventDefault(); drop(i - 4); return; }
    const s = step(ev); if (!s) return; ev.preventDefault(); interrupt();
    const j = joints(goal.m, goal.side, phi), p = i > 3 ? penAt(j, goal.m[7 + 2 * (i - 4)], goal.m[8 + 2 * (i - 4)]) : [[j.ax, j.ay], [j.dx, j.dy], [j.bx, j.by], [j.cx, j.cy]][i];
    tug(i, p[0] + s[0] * .016, p[1] + s[1] * .016);
  }
  pins.forEach((b, i) => { b.onkeydown = ev => pinKey(ev, i); b.onkeyup = ev => { if (step(ev)) accept(); }; });
  root.addEventListener('focusin', wake); root.addEventListener('focusout', wake);

  // ----- beginning -----
  onLook(l => { C = l; paint(); });
  new ResizeObserver(() => { measure(); speak(); }).observe(root);
  new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; wake(); }).observe(root);
  document.addEventListener('visibilitychange', wake);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { measure(); speak(); });
  measure(); paint(); speak();
  if (!cover) (window.requestIdleCallback || (f => setTimeout(f, 400)))(() => { if (!memory.length) makeAtlas(Math.random, 2400, memory); });
  return { play(on) { still = !on; wake(); } }; // on a cover, the crank turns for as long as someone points at it
}

// a hand's line, evened out for the eye
function smooth(pts, n, rounds, open) {
  const c = open ? pts : pts.concat([pts[0]]), d = [0];
  for (let i = 1; i < c.length; i++) d.push(d[i - 1] + Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]));
  const L = d[d.length - 1], o = []; let j = 0;
  for (let i = 0; i < n; i++) { const t = i / (open ? n - 1 : n) * L; while (j < d.length - 2 && d[j + 1] < t) j++; const f = (t - d[j]) / ((d[j + 1] - d[j]) || 1); o.push([c[j][0] + (c[j + 1][0] - c[j][0]) * f, c[j][1] + (c[j + 1][1] - c[j][1]) * f]); }
  let q = o; for (let k = 0; k < rounds; k++) q = q.map((p, i) => { if (open && (!i || i === n - 1)) return p; const a = q[(i + n - 1) % n], b = q[(i + 1) % n]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; });
  return q.map(p => [+p[0].toFixed(4), +p[1].toFixed(4)]);
}
