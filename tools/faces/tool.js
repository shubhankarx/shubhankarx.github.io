const NS = 'http://www.w3.org/2000/svg';

// The cutting patterns are outlines in millimetre-like drawing units.
const patterns = [
  [[-84,-46],[-66,-75],[-23,-87],[13,-83],[34,-62],[38,-43],[59,-17],[81,-3],[79,2],[56,9],[50,16],[53,22],[42,26],[48,32],[40,38],[32,62],[9,68],[-21,64],[-58,48],[-78,12]],
  [[-32,-81],[-2,-104],[32,-97],[45,-68],[38,-25],[28,13],[32,62],[26,87],[-5,94],[-26,76],[-25,55],[-40,44],[-37,36],[-44,32],[-36,20],[-51,16],[-55,9],[-33,-21],[-36,-49]],
  [[-80,-34],[-72,-64],[-41,-70],[-27,-91],[-7,-73],[13,-88],[29,-62],[47,-68],[51,-39],[42,-11],[65,7],[71,14],[51,21],[50,32],[42,34],[49,40],[39,48],[32,68],[0,73],[-37,56],[-59,28]],
  [[-38,-67],[6,-81],[40,-66],[64,-29],[67,11],[51,47],[24,70],[-8,74],[-28,62],[-35,39],[-48,34],[-41,25],[-50,22],[-42,13],[-62,9],[-63,1],[-44,-26]]
];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
function spline(knots) {
  const points = [];
  for (let i = 0; i < knots.length; i++) {
    const [a,b,c,d] = [-1,0,1,2].map(k => knots[(i+k+knots.length)%knots.length]);
    for (let j = 0; j < 7; j++) {
      const t = j / 7;
      points.push([0,1].map(k => .5*((2*b[k])+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(-a[k]+3*b[k]-3*c[k]+d[k])*t*t*t)));
    }
  }
  return points;
}
function measure(p) {
  let twice = 0, mx = 0, my = 0;
  for (let i = 0; i < p.length; i++) {
    const [x,y] = p[i], [u,v] = p[(i+1)%p.length];
    const cross = x*v-u*y;
    twice += cross;
    mx += (x+u)*cross;
    my += (y+v)*cross;
  }
  return { area: Math.abs(twice)/2, cx: mx/(3*twice), cy: my/(3*twice) };
}
// Paper can be pinched very thin, but its perimeter cannot cross itself.
function simple(points) {
  const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const count=points.length;
  for(let i=0;i<count;i++) {
    const a=points[i], b=points[(i+1)%count];
    const last=i===0?count-1:count;
    for(let j=i+2;j<last;j++) {
      const c=points[j], d=points[(j+1)%count];
      if(turn(a,b,c)*turn(a,b,d)<0 && turn(c,d,a)*turn(c,d,b)<0) return false;
    }
  }
  return true;
}
function centered(p) {
  const {cx,cy} = measure(p);
  return p.map(([x,y]) => [x-cx,y-cy]);
}
const path = p => 'M'+p.map(([x,y])=>x.toFixed(2)+' '+y.toFixed(2)).join('L')+'Z';
function extent(p) {
  const xx=p.map(q=>q[0]), yy=p.map(q=>q[1]);
  return {left:Math.min(...xx), right:Math.max(...xx), top:Math.min(...yy), bottom:Math.max(...yy)};
}
function svg(tag, attrs, parent) {
  const node=document.createElementNS(NS,tag);
  set(node,attrs);
  parent.append(node);
  return node;
}
function set(node,attrs) {
  for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
}
// Intersect a horizontal cut with the paper to place the printed eye.
function faceSection(points,y) {
  const crossings=[];
  points.forEach(([x1,y1],i)=>{
    const [x2,y2]=points[(i+1)%points.length];
    if((y1<y)!==(y2<y)) crossings.push(x1+(y-y1)*(x2-x1)/(y2-y1));
  });
  crossings.sort((a,b)=>a-b);
  let widest=[0,0];
  for(let i=0;i+1<crossings.length;i+=2) {
    if(crossings[i+1]-crossings[i]>widest[1]-widest[0]) widest=crossings.slice(i,i+2);
  }
  return widest;
}
function topCross(points) {
  let y=Infinity;
  points.forEach(([x1,y1],i)=>{
    const [x2,y2]=points[(i+1)%points.length];
    if ((x1<0)!==(x2<0)) y=Math.min(y,y1-x1*(y2-y1)/(x2-x1));
  });
  return y;
}
// Compare possible cuts at precisely the mass required by the lever.
function counterform(shape, required, dx, dy, index) {
  let winner, lowest=Infinity;
  const gesture = Math.atan2(dy,dx), source = centered(shape);
  for (let trial=0; trial<24; trial++) {
    const phase=trial*2.39996+gesture;
    const angle = .35*Math.sin(phase)+.23*Math.cos(gesture);
    const stretch=.94+.3*Math.sin(phase+gesture);
    const cos=Math.cos(angle), sin=Math.sin(angle);
    const candidate=source.map(([x,y])=>{
      const u=-x*stretch+(y*y/170-15)*Math.sin(phase)*.65;
      const v=y/stretch+13*Math.sin(u/40+phase);
      return [u*cos-v*sin,u*sin+v*cos];
    });
    const scale=Math.sqrt(required/measure(candidate).area);
    const cut=centered(candidate).map(([x,y])=>[x*scale,y*scale]);
    const box=extent(cut);
    const breadth=box.right-box.left, height=box.bottom-box.top;
    const lean = cut.reduce((sum,[x,y])=>sum+x*y,0)/cut.length/1000;
    const cost = Math.max(0,breadth-185)**2+Math.max(0,height-199)**2
      +.018*(breadth-(133+27*Math.cos(gesture+index)))**2
      +6*(lean+.7*Math.cos(gesture))**2;
    if (cost<lowest && simple(cut)) { lowest=cost; winner=cut; }
  }
  if (winner) return winner;
  const scale=Math.sqrt(required/measure(source).area);
  return source.map(([x,y])=>[-x*scale,y*scale]);
}
function luminance(c) {
  const values=c.match(/[\d.]+/g).slice(0,3).map(Number).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  return .2126*values[0]+.7152*values[1]+.0722*values[2];
}
function grey(c) {
  const [r,g,b]=c.match(/[\d.]+/g).map(Number);
  const v=Math.round(.2126*r+.7152*g+.0722*b);
  return 'rgb('+[v,v,v].join(',')+')';
}

// places: four [name, address] pairs, if the faces are to be labelled with links.
export default function mount(root,{look,onLook,places=[]}) {
  const names=places.length ? places.map(([name])=>name) : ['First face','Second face','Third face','Fourth face'];
  const wrap=document.createElement('div');
  wrap.className='balance';
  wrap.innerHTML='<svg class="mobile" aria-label="A balanced hanging sculpture"></svg><button type="button" disabled>Undo</button><span class="spoken" aria-live="polite"></span>';
  root.append(wrap);
  const drawing=wrap.querySelector('.mobile'), defs=svg('defs',{},drawing);
  const hatch=svg('pattern',{id:'balance-hatch',patternUnits:'userSpaceOnUse',width:5.3,height:5.3,patternTransform:'rotate(29)'},defs);
  const stripe=svg('path',{d:'M0 0V5.3','stroke-width':1.8},hatch);
  const strings=svg('g',{'aria-hidden':'true',fill:'none','stroke-linecap':'round','stroke-linejoin':'round'},drawing);
  const ceiling=svg('path',{},strings);
  const bars=Array.from({length:3},()=>svg('path',{},strings));
  const drops=Array.from({length:6},()=>svg('path',{},strings));
  const joints=Array.from({length:3},()=>svg('circle',{},strings));
  const leaves=names.map((name,i)=>{
    const body=svg('g',{class:'weight',role:'button',tabindex:0,'aria-label':'Reshape '+name+'. Use the arrow keys or press Enter.'},drawing);
    const face=svg('path',{class:'rim'},body);
    const screen=svg('path',{'pointer-events':'none'},body);
    const eye=svg('path',{'pointer-events':'none'},body);
    const pupil=svg('ellipse',{'pointer-events':'none'},body);
    const pin=svg('circle',{r:3.8},body);
    const ring=svg('path',{fill:'none','stroke-width':1.7},body);
    const link=places.length && document.createElement('a');
    if(link) {
      link.className='way';
      link.href=places[i][1];
      link.textContent=name;
      wrap.append(link);
    }
    return {body,face,screen,pin,ring,link,eye,pupil};
  });
  const original=patterns.map(p=>centered(spline(p)));
  let parts=original.slice(), suspended=[], selection=null, history=[], frame=0, visible=true;
  const restingTilt=[-41,35];
  let tilt=restingTilt.slice();
  let height=720, width=720, palette, undone=wrap.querySelector('button');
  const mass=original.map(p=>measure(p).area);
  const armSpans=[343,180,168];
  const splits=[(mass[2]+mass[3])/mass.reduce((a,b)=>a+b),mass[1]/(mass[0]+mass[1]),mass[3]/(mass[2]+mass[3])];

  function recolour(view) {
    const c=Object.fromEntries(Object.entries(view.colours).map(([k,v])=>[k,view.bw?grey(v):v]));
    const contrast=(a,b)=>(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
    const ink=[c.fg,c.accent,c.muted].sort((a,b)=>contrast(luminance(b),luminance(c.bg))-contrast(luminance(a),luminance(c.bg)))[0];
    palette={c,ink, fills:[ink,c.bg,view.bw?c.muted:c.accent,view.bw?c.bg:c.saffron]};
    wrap.style.setProperty('--ink',ink);
    wrap.style.setProperty('--paper',c.bg);
    wrap.style.setProperty('--line',c.border);
    stripe.setAttribute('stroke',ink);
    render();
  }
  function render() {
    if (!palette || !visible) return;
    if (!root.clientWidth || !root.clientHeight) return;
    width=root.clientWidth; height=720*root.clientHeight/width;
    drawing.setAttribute('viewBox','0 0 720 '+height);
    const {c,ink,fills}=palette;
    const ys = y => y*height/720;
    // A heavier pair moves the main beam underneath its fixed suspension.
    const m=parts.map(p=>measure(p).area);
    const fulcrum=(m[2]+m[3])/m.reduce((a,b)=>a+b);
    const spans=[armSpans[0],armSpans[1],armSpans[2]];
    const rods=[];
    function bar(x,y,span,tilt,fraction) {
      const ends=[[x-span*fraction,y-tilt*fraction],[x+span*(1-fraction),y+tilt*(1-fraction)]];
      rods.push({x,y,ends});
      return ends;
    }
    const main=bar(360,ys(131),spans[0],-68,fulcrum);
    const left=bar(main[0][0],ys(213),Math.sqrt(spans[1]**2+restingTilt[0]**2-tilt[0]**2),tilt[0],splits[1]);
    const right=bar(main[1][0],ys(268),Math.sqrt(spans[2]**2+restingTilt[1]**2-tilt[1]**2),tilt[1],splits[2]);
    set(strings,{stroke:ink});
    set(ceiling,{'stroke-width':1.35});
    rods.forEach(({x,y,ends:[[ax,ay],[bx,by]]},i)=>{
      const swell=i===0?14:8;
      const midX=(ax+bx)/2, midY=(ay+by)/2;
      set(bars[i],{d:'M'+ax+' '+ay+' Q'+midX+' '+(midY+swell)+' '+bx+' '+by+' Q'+midX+' '+(midY+swell+4)+' '+ax+' '+ay+'Z',fill:ink,'stroke-width':1.2});
      const at=(x-ax)/(bx-ax);
      const crossY=y+swell*2*at*(1-at);
      set(joints[i],{cx:x,cy:crossY,r:4.2,fill:c.bg,'stroke-width':2});
      if(i) set(drops[i-1],{d:'M'+main[i-1][0]+' '+main[i-1][1]+'V'+crossY,'stroke-width':1.4});
      else set(ceiling,{d:'M360 -4V'+crossY});
    });
    const ends=[...left,...right];
    const boxes=parts.map(extent);
    const minX=Math.min(...ends.map(([x],i)=>x+boxes[i].left));
    const maxX=Math.max(...ends.map(([x],i)=>x+boxes[i].right));
    const fit=Math.min(1,345/(360-minX),345/(maxX-360));
    const shift=360*(1-fit);
    set(strings,{transform:'translate('+shift+' 0) scale('+fit+' 1)'});
    suspended=ends.map(([x,y],i)=>{
      const pair=Math.floor(i/2), side=i%2;
      const p=parts[i], top=topCross(p);
      const moved=(tilt[pair]-restingTilt[pair])*(side-splits[pair+1]);
      const cy=clamp(ys([451,345,480,383][i])+moved,
        y+23-top*fit,ys(635)-Math.max(32,32*720/width)-boxes[i].bottom*fit);
      const leaf=leaves[i], box=extent(p), pin=top+8;
      set(drops[i+2],{d:'M'+x+' '+y+'V'+(cy+pin*fit),'stroke-width':1.4});
      const px=x*fit+shift;
      set(leaf.body,{transform:'translate('+px+' '+cy+') scale('+fit+')'});
      const d=path(p);
      set(leaf.face,{d,fill:fills[i],stroke:ink,'stroke-width':1.75});
      set(leaf.screen,{d,fill:i===1?'url(#balance-hatch)':'none'});
      const ey=box.top+(box.bottom-box.top)*[.39,.42,.46,.36][i];
      const [a,b]=faceSection(p,ey);
      const facing=i%2?-1:1;
      const ex=a+(b-a)*(facing>0?.67:.33);
      const rx=Math.min(24,(b-a)*.205), ry=rx*(i===2?.32:.50);
      const eyeInk=i===0||i===2?c.bg:ink;
      set(leaf.eye,{d:'M'+(ex-rx)+' '+ey+'Q'+(ex-rx*.22)+' '+(ey-2*ry)+' '+(ex+rx)+' '+(ey-ry*.25)+'Q'+(ex+rx*.26)+' '+(ey+ry*1.7)+' '+(ex-rx)+' '+ey+'Z',fill:eyeInk});
      set(leaf.pupil,{cx:ex+rx*.27*facing,cy:ey-ry*.1,rx:ry*.52,ry:ry*.79,fill:i===1?c.bg:fills[i]});
      set(leaf.pin,{cx:0,cy:pin,fill:c.bg,stroke:ink,'stroke-width':1.25});
      set(leaf.ring,{d:'M-2 '+(pin-1)+'Q-6 '+(pin-15)+' 0 '+(pin-21)+'Q5 '+(pin-16)+' 2 '+(pin-1),stroke:ink});
      if(leaf.link) {
        leaf.link.style.left=px/720*100+'%';
        leaf.link.style.top=(cy+box.bottom*fit+6)/height*100+'%';
      }
      return [px,cy,fit];
    });
    undone.disabled=!history.length;
  }
  function queue() {
    if (!frame && visible) frame=requestAnimationFrame(()=>{frame=0;render()});
  }
  function point(e) {
    const b=drawing.getBoundingClientRect();
    return [(e.clientX-b.left)*720/b.width,(e.clientY-b.top)*720/b.width];
  }
  function start(i,pos) {
    const [cx,cy,fit]=suspended[i], p=parts[i];
    const distances=p.map(([x,y])=>Math.hypot(x*fit+cx-pos[0],y*fit+cy-pos[1]));
    return {i,pos,before:parts.slice(),tilt:tilt.slice(),edge:distances.indexOf(Math.min(...distances))};
  }
  function recut(s,dx,dy) {
    const i=s.i, other=i^1, p=s.before[i], pair=Math.floor(i/2);
    // Advect nearby paper with the grip in small steps, keeping folds open.
    const [gripX,gripY]=p[s.edge];
    const raw=p.map(([x,y])=>{
      for(let step=0;step<8;step++) {
        const rx=x-gripX-dx*step/8, ry=y-gripY-dy*step/8;
        const pull=Math.exp(-(rx*rx+ry*ry)/2700)/8;
        x+=dx*pull;
        y+=dy*pull;
      }
      return [x,y];
    });
    tilt[pair]=clamp(s.tilt[pair]+dy*(i%2?1:-1)*.76,-92,92);
    const cut=centered(raw), area=measure(cut).area, box=extent(cut);
    const floor=Math.sqrt(.62*mass[i]/area);
    const scale=Math.min(Math.max(1,floor),190/(box.right-box.left),202/(box.bottom-box.top),Math.sqrt(1.48*mass[i]/area));
    let bounded=cut.map(([x,y])=>[x*scale,y*scale]);
    if (area*scale*scale<.48*mass[i] || !simple(bounded)) bounded=p;
    const needed=measure(bounded).area*mass[other]/mass[i];
    parts[i]=bounded;
    parts[other]=counterform(bounded,needed,dx,dy,i);
    queue();
  }
  function finish(s) {
    history.push({parts:s.before, tilt:s.tilt});
    if(history.length>50) history.shift();
    undone.disabled=false;
    wrap.querySelector('.spoken').textContent=names[s.i]+' reshaped. '+names[s.i^1]+' cut to balance.';
    queue();
  }
  function tug(s,dx,dy) {
    if(Math.hypot(dx,dy)<4) {
      const [x,y]=s.before[s.i][s.edge];
      const len=Math.hypot(x,y)||1;
      dx=34*x/len;dy=34*y/len;
    }
    recut(s,clamp(dx,-89,89),clamp(dy,-89,89));
  }
  leaves.forEach(({body},i)=>{
    body.addEventListener('pointerdown',e=>{
      if(selection || e.button!==0) return;
      selection=start(i,point(e));
      selection.id=e.pointerId;
      body.setPointerCapture(e.pointerId);
    });
    body.addEventListener('pointermove',e=>{
      if(selection?.id!==e.pointerId) return;
      const [x,y]=point(e);
      const dx=x-selection.pos[0],dy=y-selection.pos[1];
      if(Math.hypot(dx,dy)>3) recut(selection,clamp(dx,-89,89),clamp(dy,-89,89));
    });
    body.addEventListener('pointerup',e=>{
      if(selection?.id!==e.pointerId) return;
      const [x,y]=point(e);
      tug(selection,x-selection.pos[0],y-selection.pos[1]);
      finish(selection);selection=null;
    });
    function cancel(e) {
      if(selection?.id!==e.pointerId) return;
      parts=selection.before;tilt=selection.tilt;selection=null;queue();
    }
    body.addEventListener('pointercancel',cancel);
    body.addEventListener('lostpointercapture',cancel);
    body.addEventListener('keydown',e=>{
      const motions={ArrowLeft:[-35,0],ArrowRight:[35,0],ArrowUp:[0,-35],ArrowDown:[0,35],Enter:[24,-27],' ':[24,-27]};
      if(!motions[e.key] || selection) return;
      e.preventDefault();
      const [dx,dy]=motions[e.key], [cx,cy]=suspended[i];
      const s=start(i,[cx+dx*4,cy+dy*4]);
      tug(s,dx,dy);finish(s);
    });
  });
  undone.addEventListener('click',()=>{
    if(!history.length || selection) return;
    const saved=history.pop();
    parts=saved.parts;tilt=saved.tilt;render();
    wrap.querySelector('.spoken').textContent='Previous shape restored.';
  });
  const resize=new ResizeObserver(queue);
  resize.observe(root);
  const observer=new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    if(visible) queue();
  });
  observer.observe(root);
  recolour(look());
  onLook(recolour);
  // On a cover, for as long as someone points at it: one nose is pulled to and fro, and its neighbour answers.
  let playing=false;
  function play(on) {
    playing=on;
    if(!on || selection || !suspended.length) return;
    const [cx,cy]=suspended[2], s=selection=start(2,[cx+80,cy+7]), t0=performance.now();
    requestAnimationFrame(function step(now) {
      const a=Math.sin((now-t0)/420);
      if(!playing) { parts=s.before; tilt=s.tilt; selection=null; queue(); return; }
      recut(s,30*a,-20*a);
      requestAnimationFrame(step);
    });
  }
  return {play};
}
