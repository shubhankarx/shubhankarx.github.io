// The pitch curve repeats once per lobe. All lengths below are plate units.
const TAU = 2 * Math.PI;
const SECTOR = TAU / 3;
const SAMPLES = 288;
const TEETH = 12;
const mod = (x, n) => ((x % n) + n) % n;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const original = [151, 152, 136, 117, 99, 100, 125, 145];
const stations = [
  {x:39, y:207},
  {axis:-0.48, lobes:2, x:716, y:122},
  {axis:0.82, lobes:3, x:716, y:388},
  {axis:2.40, lobes:1, x:39, y:548}
];

function radius(knots, angle) {
  const at = mod(angle, SECTOR) * knots.length / SECTOR;
  const i = Math.floor(at), f = at - i;
  const k = d => knots[mod(i + d, knots.length)];
  // A periodic cubic B-spline keeps the cutter tangent through each edit.
  return (k(-1)*(1-f)**3 + k(0)*(4-6*f*f+3*f**3) +
    k(1)*(1+3*f+3*f*f-3*f**3) + k(2)*f**3) / 6;
}

function interpolate(table, position) {
  const i = Math.min(Math.floor(position), SAMPLES - 1);
  return table[i] + (table[i+1]-table[i])*(position-i);
}

function solve(knots) {
  const r = [], arc = [0], step = SECTOR / SAMPLES;
  for (let i=0; i<=SAMPLES; i++) {
    r.push(radius(knots, step*i));
    if (i) arc.push(arc[i-1] + Math.hypot(r[i]-r[i-1], step*(r[i]+r[i-1])/2));
  }
  const mesh = stations.map((station, index) => {
    const lobes = station.lobes || 3;
    const sector = TAU/lobes;
    let spacing = 0;
    const roll = [0];
    if (index) {
      // Choose the axle distance for which the mating wheel closes exactly.
      let lo = Math.max(...r)+0.01, hi = 530;
      for (let k=0; k<34; k++) {
        const d = (lo+hi)/2;
        let sweep = 0;
        for (let i=0; i<SAMPLES; i++) sweep += step*r[i]/(d-r[i]);
        if (sweep > sector) lo = d; else hi = d;
      }
      spacing = (hi+lo)/2;
      for (let i=1; i<=SAMPLES; i++) roll.push(roll[i-1]+step/2*
        (r[i-1]/(spacing-r[i-1])+r[i]/(spacing-r[i])));
    } else for (let i=1; i<=SAMPLES; i++) roll.push(i*step);

    const outline = new Path2D(), pitch = new Path2D(), holes = new Path2D();
    const point = (i,lobe) => {
      const a = (lobe*sector+interpolate(roll,i))*(index?-1:1);
      const rad = index ? spacing-interpolate(r,i) : interpolate(r,i);
      return [rad*Math.cos(a),rad*Math.sin(a)];
    };
    for (let j=0;j<lobes;j++) {
      let i=0;
      for (let tooth=0;tooth<TEETH;tooth++) {
        for (const [f,h] of [[0,1],[.13,1],[.18,.86],[.34,-.88],[.39,-1],[.61,-1],[.66,-.88],[.82,.86],[.87,1]]) {
          const s = (tooth+f)/TEETH*arc[SAMPLES];
          while (i<SAMPLES-1 && arc[i+1]<s) i++;
          const pos = i+(s-arc[i])/(arc[i+1]-arc[i]);
          const p = point(pos,j);
          const q = point(Math.min(SAMPLES,pos+.08),j), b = point(Math.max(0,pos-.08),j);
          const dx=q[0]-b[0], dy=q[1]-b[1], length=Math.hypot(dx,dy);
          const height = (h*(index?-1:1)*4.5-.42)*(index?-1:1)/length;
          const x=p[0]+dy*height, y=p[1]-dx*height;
          if (!j&&!tooth&&!f) outline.moveTo(x,y); else outline.lineTo(x,y);
        }
      }
      for(let i=0;i<SAMPLES;i+=3) {
        const [x,y]=point(i,j);
        if(!i&&!j) pitch.moveTo(x,y); else pitch.lineTo(x,y);
      }
    }
    outline.closePath(); pitch.closePath();

    // Spoke windows follow the actual changing rim, including its deep valleys.
    const rim = a => {
      if (!index) return radius(knots,a);
      const v=mod(-a,sector);
      let lo=0,hi=SAMPLES;
      while(hi-lo>1){const mid=(lo+hi)>>1;if(roll[mid]>v)hi=mid;else lo=mid;}
      return spacing-interpolate(r,lo+(v-roll[lo])/(roll[hi]-roll[lo]));
    };
    const windows = [3,2,3,2][index];
    const lip = new Path2D();
    for (let k=0;k<360;k++){
      const a=k*TAU/360,rad=rim(a)-9;
      const x=rad*Math.cos(a), y=rad*Math.sin(a);
      if(k)lip.lineTo(x,y);else lip.moveTo(x,y);
    }
    lip.closePath();
    for(let j=0;j<windows;j++){
      const a=(j+.5)*TAU/windows, half=TAU/windows*.335;
      // Rounded ends in polar coordinates make an arched casting aperture.
      for(let k=0;k<80;k++){
        const t=TAU*k/80, c=Math.cos(t), s=Math.sin(t);
        const angle=a+half*Math.sign(c)*Math.abs(c)**.72 + (index===0?.21:index===2?-.18:0)*s;
        const inner=index===3?16:index===1?18:29;
        const outer=Math.max(inner+2,rim(angle)-(index===3?13:23));
        const rad=inner+(outer-inner)*(.5+.5*Math.sign(s)*Math.abs(s)**.67);
        const x=rad*Math.cos(angle),y=rad*Math.sin(angle);
        if(k) holes.lineTo(x,y); else holes.moveTo(x,y);
      }
      holes.closePath();
    }
    const face = new Path2D(outline); face.addPath(holes);
    return {face,pitch,lip,roll,rim,spacing,sector,x:310+spacing*Math.cos(station.axis||0),
      y:321+spacing*Math.sin(station.axis||0)};
  });
  return mesh;
}

// places: four [name, address] pairs, if the gears are to be labelled with links.
// cover: on a shelf, a function giving the scale the picture is shown at. The tool then draws once, that sharp, and rests.
export default function mount(root,{look,onLook,still,cover,places=[]}) {
  const plate=document.createElement('div');
  plate.className='gear-plate';
  const canvas=document.createElement('canvas');
  canvas.tabIndex=0; canvas.setAttribute('role','group');
  canvas.setAttribute('aria-label','Gear cutter. Drag a tooth, or use left and right to select a tooth and up and down to shape it. Enter turns the gears.');
  const footer=document.createElement('div'); footer.className='gear-controls';
  const turn=document.createElement('button'); turn.type='button'; turn.textContent='Turn';
  const undo=document.createElement('button'); undo.type='button'; undo.textContent='Undo'; undo.disabled=true;
  const rack=document.createElement('div'); rack.className='gear-rack';
  const rackTitle=document.createElement('span'); rackTitle.textContent='Cuts';
  rack.append(rackTitle);
  footer.append(undo,turn);
  const grip=document.createElement('span');grip.className='gear-grip';grip.ariaHidden='true';
  plate.append(canvas,grip,rack,footer);root.append(plate);
  const links=places.map(([name,href],i)=>{
    const s=stations[i],a=document.createElement('a'); a.href=href; a.textContent=name;
    a.className='gear-link'+(i===1||i===2?' right':'');
    a.style.left=s.x/7.6+'%'; a.style.top=s.y/7.6+'%';plate.append(a);return a;
  });
  const ctx=canvas.getContext('2d');
  let palette=look(), knots=original.slice(), mesh=solve(knots), rotation=-.12;
  let width=0,drawingScale=1,shiftX=0,shiftY=0,frame=0,visible=true,running=false,previous=0,drag=null;
  let editAngle=-2.02, keyboard=false, needsCut=false, cutSerial=0;
  const history=[], cuts=[], leaderWidths=[];
  function keepCut(){
    const key=knots.map(v=>Math.round(v)).join('/');
    if(!cuts.some(c=>c.key===key)){
      const saved=knots.slice(), button=document.createElement('button');
      const thumb=document.createElement('canvas');thumb.width=thumb.height=88;
      button.type='button';button.ariaLabel='Restore cut '+(++cutSerial);
      button.append(thumb);rack.append(button);
      const cut={key,button,thumb,saved,face:mesh[0].face};cuts.push(cut);
      button.addEventListener('click',()=>{
        halt();remember();knots=cut.saved.slice();needsCut=true;paint();markCuts();
      });
      if(cuts.length>5){cuts[1].button.remove();cuts.splice(1,1);}
    }
    markCuts();
  }
  function markCuts(){
    const key=knots.map(v=>Math.round(v)).join('/');
    cuts.forEach(cut=>{
      cut.button.setAttribute('aria-pressed',String(cut.key===key));
      const g=cut.thumb.getContext('2d');
      g.setTransform(.23,0,0,.23,44,44);g.clearRect(-192,-192,384,384);
      g.fillStyle=ink(palette.colours.fg);g.fill(cut.face,'evenodd');
    });
  }
  const circle=(x,y,r)=>{ctx.beginPath();ctx.arc(x,y,r,0,TAU);};
  const line=(points)=>{ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();};
  function ink(c) {
    if(!palette.bw) return c;
    const [r,g,b]=c.match(/[\d.]+/g).map(Number);
    const v=Math.round(.2126*r+.7152*g+.0722*b);return 'rgb('+[v,v,v].join(',')+')';
  }
  function setLook(value){
    palette=value;
    const c=value.colours;
    for(const key of ['bg','fg','card','border','accent']) plate.style.setProperty('--gear-'+key,ink(c[key]));
    measureLinks();markCuts();paint();
  }
  function measureLinks(){
    if(width)links.forEach((link,i)=>{leaderWidths[i]=link.offsetWidth*760/width;});
  }
  function angleOf(i){
    if(!i) return rotation;
    const m=mesh[i],t=stations[i].axis-rotation, n=Math.floor(t/SECTOR);
    return stations[i].axis+Math.PI+n*m.sector+interpolate(m.roll,mod(t,SECTOR)/SECTOR*SAMPLES);
  }
  function paint(){
    if(!width||!visible||document.hidden) return;
    if(needsCut){mesh=solve(knots);needsCut=false;}
    const c=palette.colours, paper=ink(c.bg), pen=ink(c.fg), tint=ink(c.card);
    const accent=palette.bw?'#d03a1b':ink(c.accent);
    ctx.setTransform(canvas.width/760,0,0,canvas.height/760,0,0);
    ctx.fillStyle=paper;ctx.fillRect(0,0,760,760);
    ctx.translate(shiftX,shiftY);ctx.scale(drawingScale,drawingScale);
    // The three axes make the relative displacement legible during a cut.
    ctx.strokeStyle=pen;ctx.globalAlpha=.25;ctx.lineWidth=.85;ctx.setLineDash([7,4,1.5,4]);
    for(let i=1;i<4;i++){
      const m=mesh[i],axis=stations[i].axis;
      line([[310,321],[m.x+Math.cos(axis)*91,m.y+Math.sin(axis)*91]]);
    }
    ctx.setLineDash([]);ctx.globalAlpha=1;
    // Fine leaders label the four bearings on the drawing.
    links.forEach((a,i)=>{
      const s=stations[i],m=mesh[i],right=i===1||i===2;
      const startX=(s.x-shiftX)/drawingScale;
      const y=(s.y+16-shiftY)/drawingScale, x=startX+(right?-1:1)*leaderWidths[i]/drawingScale;
      const endx=m.x+(right?13:-13),endy=m.y+(s.y<m.y?-10:10);
      ctx.strokeStyle=pen;ctx.lineWidth=1;
      line([[startX,y],[x,y],[endx,endy]]);
    });
    mesh.forEach((m,i)=>{
      ctx.save();ctx.translate(m.x,m.y); const a=angleOf(i);
      ctx.translate(0,3.6);ctx.rotate(a);
      ctx.fillStyle=pen;ctx.fill(m.face,'evenodd');ctx.strokeStyle=pen;ctx.lineWidth=1.4;ctx.stroke(m.face);
      ctx.rotate(-a);ctx.translate(0,-3.6);ctx.rotate(a);
      ctx.fillStyle=i===0||i===3?pen:i===1&&!palette.bw?ink(c.saffron):tint;
      ctx.fill(m.face,'evenodd');ctx.strokeStyle=pen;ctx.lineWidth=2;ctx.stroke(m.face);
      ctx.strokeStyle=i===0||i===3?paper:pen;ctx.lineWidth=.85;
      ctx.globalAlpha=.8;ctx.stroke(m.lip);
      if(i===2){
        ctx.save();ctx.clip(m.face,'evenodd');ctx.globalAlpha=.42;ctx.lineWidth=.8;
        ctx.beginPath();
        for(let k=-400;k<400;k+=5.3){ctx.moveTo(k,-200);ctx.lineTo(k+150,200);}
        ctx.stroke();ctx.restore();
      }
      ctx.lineWidth=.8;
      ctx.globalAlpha=.66;ctx.setLineDash([2.1,3]);ctx.stroke(m.pitch);
      ctx.setLineDash([]);ctx.globalAlpha=1;
      circle(0,0,i===3?9:15);ctx.fillStyle=paper;ctx.fill();ctx.strokeStyle=pen;ctx.lineWidth=2;ctx.stroke();
      circle(0,0,i===3?4.5:8);ctx.fillStyle=pen;ctx.fill();
      ctx.strokeStyle=paper;ctx.lineWidth=1.3;line([[-3,2],[3,-2]]);
      ctx.restore();
    });
    const angle=editAngle+rotation, rad=radius(knots,editAngle)-1;
    const x=310+Math.cos(angle)*rad,y=321+Math.sin(angle)*rad;
    grip.style.left=(shiftX+x*drawingScale)/7.6+'%';grip.style.top=(shiftY+y*drawingScale)/7.6+'%';
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    circle(0,0,11);ctx.fillStyle=accent;ctx.fill();ctx.strokeStyle=paper;ctx.lineWidth=2;ctx.stroke();
    ctx.strokeStyle=paper;ctx.lineWidth=1.6;line([[-6,0],[6,0]]);line([[-3,-3],[-6,0],[-3,3]]);line([[3,-3],[6,0],[3,3]]);
    if(keyboard){circle(0,0,15);ctx.strokeStyle=pen;ctx.stroke();}
    ctx.restore();
  }
  function tick(t){
    frame=0;
    if(!visible||document.hidden) return;
    if(running && previous) rotation+=Math.min(50,t-previous)*.00033;
    previous=t; paint();
    if(running) schedule();
  }
  function schedule(){if(visible&&!document.hidden&&!frame)frame=requestAnimationFrame(tick);}
  function halt(){running=false;turn.textContent='Turn';turn.setAttribute('aria-pressed','false');previous=0;}
  function spin(){
    if(running)halt();
    else if(still){rotation+=Math.PI/9;}
    else {running=true;previous=0;turn.textContent='Stop';turn.setAttribute('aria-pressed','true');}
    schedule();
  }
  function remember(){
    history.push({knots:knots.slice(),angle:editAngle});
    if(history.length>48)history.shift();undo.disabled=false;
  }
  function shape(at,r,base){
    const u=mod(at,SECTOR)/SECTOR*knots.length, delta=r-radius(base,at);
    knots=base.map((k,i)=>{
      const d=Math.abs(mod(i-u+4,8)-4);
      return clamp(k+delta*1.32*Math.exp(-d*d/1.25),83,171);
    });
    needsCut=true;schedule();
  }
  function where(e){
    const b=canvas.getBoundingClientRect();
    const x=((e.clientX-b.left)*760/b.width-shiftX)/drawingScale-310;
    const y=((e.clientY-b.top)*760/b.height-shiftY)/drawingScale-321;
    return {a:Math.atan2(y,x)-rotation,r:Math.hypot(x,y),x:x+310,y:y+321};
  }
  function followerAt(p){
    for(let i=1;i<mesh.length;i++){
      const m=mesh[i],dx=p.x-m.x,dy=p.y-m.y;
      if(Math.hypot(dx,dy)<m.rim(Math.atan2(dy,dx)-angleOf(i))+7)return i;
    }
    return 0;
  }
  function rollBy(i, radians){
    const m=mesh[i], phase=angleOf(i)-stations[i].axis-Math.PI+radians;
    const target=mod(phase,m.sector);
    let lo=0,hi=SAMPLES;
    while(hi-lo>1){const mid=(lo+hi)>>1;if(m.roll[mid]<target)lo=mid;else hi=mid;}
    const fraction=(lo+(target-m.roll[lo])/(m.roll[hi]-m.roll[lo]))/SAMPLES;
    rotation=stations[i].axis-(Math.floor(phase/m.sector)+fraction)*SECTOR;
    schedule();
  }
  function start(e){
    if(drag||e.button!==0)return;
    const p=where(e);
    if(e.currentTarget===grip || (p.r<=radius(knots,p.a)+13 && p.r>=18)){
      drag={id:e.pointerId,at:p.a,start:p.r,base:knots.slice(),moved:false};
      editAngle=p.a;
    }else{
      const wheel=followerAt(p);if(!wheel)return;
      drag={id:e.pointerId,wheel,angle:Math.atan2(p.y-mesh[wheel].y,p.x-mesh[wheel].x),moved:false};
    }
    halt();keyboard=false;canvas.setPointerCapture(e.pointerId);schedule();
  }
  canvas.addEventListener('pointerdown',start);grip.addEventListener('pointerdown',start);
  canvas.addEventListener('pointermove',e=>{
    const p=where(e);
    if(!drag){canvas.style.cursor=(p.r>18&&p.r<radius(knots,p.a)+13)||followerAt(p)?'grab':'default';return;}
    if(e.pointerId!==drag.id)return;
    if(drag.wheel){
      const m=mesh[drag.wheel],angle=Math.atan2(p.y-m.y,p.x-m.x);
      const delta=mod(angle-drag.angle+Math.PI,TAU)-Math.PI;
      if(Math.abs(delta)>.0001){drag.moved=true;rollBy(drag.wheel,delta);drag.angle=angle;}
      return;
    }
    if(Math.abs(p.r-drag.start)<1&&!drag.moved)return;
    if(!drag.moved){remember();drag.moved=true;}
    canvas.style.cursor='grabbing';
    shape(drag.at,radius(drag.base,drag.at)+p.r-drag.start,drag.base);
  });
  function release(e){
    if(!drag||drag.id!==e.pointerId)return;
    if(drag.wheel){
      if(!drag.moved&&e.type==='pointerup')rollBy(drag.wheel,Math.PI/12);
    }else if(e.type==='pointercancel'){
      if(drag.moved){knots=drag.base;history.pop();undo.disabled=!history.length;needsCut=true;}
    }else{
      if(!drag.moved){remember();shape(drag.at,radius(knots,drag.at)+(radius(knots,drag.at)>145?-19:19),drag.base);}
      paint();keepCut();
    }
    drag=null;canvas.style.cursor='grab';schedule();
  }
  canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);
  canvas.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter',' '].includes(e.key))return;
    e.preventDefault();keyboard=true;
    if(e.key==='Enter'||e.key===' '){spin();return;}
    halt();
    if(e.key==='ArrowLeft'||e.key==='ArrowRight')editAngle+=(e.key==='ArrowLeft'?-1:1)*SECTOR/8;
    else {remember();shape(editAngle,radius(knots,editAngle)+(e.key==='ArrowUp'?10:-10),knots);paint();keepCut();}
    schedule();
  });
  turn.addEventListener('click',spin);undo.addEventListener('click',()=>{
    if(!history.length)return;
    halt();const prior=history.pop();knots=prior.knots;editAngle=prior.angle;
    needsCut=true;undo.disabled=!history.length;paint();markCuts();schedule();
  });
  function resize(){
    width=Math.min(root.clientWidth,root.clientHeight);if(!width)return;
    const dpr=Math.min(2,(window.devicePixelRatio||1)*(cover?cover():1));
    // With labels the train leaves room for them. Without, it fills the plate.
    drawingScale=links.length?clamp(.88+(width-400)/2400,.87,1):1.13;
    shiftX=links.length?310*(1-drawingScale):380-378*drawingScale;
    shiftY=links.length?321*(1-drawingScale):352-414*drawingScale;
    plate.style.width=plate.style.height=width+'px';
    canvas.width=canvas.height=Math.round(width*dpr);measureLinks();paint();
  }
  new ResizeObserver(resize).observe(root);
  new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;previous=0;if(visible)schedule();else{cancelAnimationFrame(frame);frame=0;}}).observe(plate);
  const visibility=()=>{previous=0;if(document.hidden){cancelAnimationFrame(frame);frame=0;}else schedule();};
  document.addEventListener('visibilitychange',visibility);
  onLook(setLook);setLook(palette);resize();keepCut();
  document.fonts?.ready.then(()=>{measureLinks();schedule();});
  // On a cover, the train runs for as long as someone points at it.
  return {play(on){running=on;previous=0;schedule();}};
}
