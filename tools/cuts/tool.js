// Coordinates are in sheet units. The mass of a scrap is its signed polygon area.
function measure(points) {
  let area2 = 0, mx = 0, my = 0;
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length];
    const cross = a.x * b.y - a.y * b.x;
    area2 += cross;
    mx += (a.x + b.x) * cross;
    my += (a.y + b.y) * cross;
  });
  return { mass: Math.abs(area2 / 2), x: mx / (3 * area2), y: my / (3 * area2) };
}

function contour(start, segments) {
  const out = [{ x: start[0], y: start[1] }];
  for (const [ax, ay, bx, by, x, y] of segments) {
    const p = out[out.length - 1];
    for (let i = 1; i <= 22; i++) {
      const t = i / 22, u = 1 - t;
      out.push({ x: u**3*p.x + 3*u*u*t*ax + 3*u*t*t*bx + t**3*x,
        y: u**3*p.y + 3*u*u*t*ay + 3*u*t*t*by + t**3*y });
    }
  }
  return out;
}

const stock = [
  contour([0, 190], [[10, 91, 72, 11, 174, 0], [231, 1, 267, 33, 278, 67],
    [268, 111, 181, 219, 94, 258], [52, 265, 7, 235, 0, 190]]),
  contour([0, 11], [[58, -3, 156, -8, 216, 16], [207, 72, 172, 119, 112, 159],
    [72, 152, 25, 98, 0, 11]]),
  contour([0, 107], [[21, 58, 125, 4, 230, 0], [223, 51, 174, 99, 126, 117],
    [72, 128, 26, 124, 0, 107]]),
  contour([36, 0], [[82, -3, 129, 36, 136, 79], [138, 119, 92, 152, 54, 150],
    [9, 142, -4, 101, 2, 63], [6, 34, 16, 10, 36, 0]])
];
const HOLD = 'Arrows choose and turn. Enter cuts.';

function scrap(points, kind) {
  const m = measure(points);
  const shape = points.map(p => ({ x: p.x - m.x, y: p.y - m.y }));
  return { shape, kind, mass: m.mass, grain: m.x, rise: m.y };
}
function branch(left, right, span, slope, drops, kind, offset = 0) {
  return { key: Symbol(), left, right, span, slope, drops, kind, offset, mass: left.mass + right.mass };
}

function clip(points, a, b, sign) {
  const result = [];
  const side = p => sign * ((b.x-a.x)*(p.y-a.y) - (b.y-a.y)*(p.x-a.x));
  points.forEach((p,i) => {
    const q = points[(i+1)%points.length], u = side(p), v = side(q);
    if (u >= 0) result.push(p);
    if ((u < 0) !== (v < 0)) {
      const t = u / (u-v);
      result.push({x:p.x+t*(q.x-p.x), y:p.y+t*(q.y-p.y)});
    }
  });
  return result;
}

// places: four [name, address] pairs, if the scraps are to be labelled with links.
// cover: on a shelf, a function giving the scale the picture is shown at. The tool then draws once, that sharp, and rests.
export default function mount(root, {look, onLook, still, cover, places = []}) {
  const el = document.createElement('section');
  el.className = 'cut-bench';
  el.innerHTML = '<canvas tabindex="0" role="application" aria-label="Cut a hanging scrap. Arrow keys choose a scrap and turn the cut. Enter cuts. Backspace undoes."></canvas><div class="cut-caption"><span></span><button disabled>Undo cut</button></div>';
  root.append(el);
  const canvas = el.querySelector('canvas'), ctx = canvas.getContext('2d');
  const caption = el.querySelector('span'), undo = el.querySelector('button');
  const links = places.map(([name, href]) => {
    const a = document.createElement('a');
    a.textContent = name; a.href = href; a.className = 'cut-link';
    el.append(a); return a;
  });

  const families = stock.map((s,i) => scrap(s,i));
  const lower = branch(families[2], families[3], 235, -.073, [114,137]);
  const east = branch(lower, families[1], 140, .10, [217,144]);
  let tree = branch(families[0], east, 287, -.075, [207,99]);
  const history = [];
  let palette, width = 0, height = 0, scale, ox, oy, layout, display;
  let active = true, id = 0, transition, gesture, hover, focus = false;
  let chosen = 0, angle = -.52, haltClick = false;
  const clamp = (x, a, b) => Math.min(b, Math.max(a,x));

  const packing = new WeakMap();
  function holeHeight(shape) {
    let top = Infinity, bottom = -Infinity;
    shape.forEach((p,i) => {
      const q = shape[(i+1)%shape.length];
      if ((p.x<0)===(q.x<0)) return;
      const y = p.y+(q.y-p.y)*(-p.x)/(q.x-p.x);
      top = Math.min(top,y); bottom = Math.max(bottom,y);
    });
    return top+Math.min(7,(bottom-top)*.14);
  }

  // Row intervals describe the space used by paper, wood and string.
  // Pack the two subtrees before finding the fulcrum of their common arm.
  function packed(n) {
    if (packing.has(n)) return packing.get(n);
    let result;
    if(n.shape) {
      const bands = [];
      const hole = holeHeight(n.shape);
      for (let y = Math.floor(Math.min(...n.shape.map(p=>p.y))/10)*10;
        y <= Math.max(...n.shape.map(p=>p.y)); y+=10) {
        const edges = [];
        n.shape.forEach((a,i) => {
          const b = n.shape[(i+1)%n.shape.length];
          if (a.y>=y && a.y<=y+10) edges.push(a.x);
          for(const h of [y,y+10]) if((a.y<h)!==(b.y<h)) edges.push(a.x+(b.x-a.x)*(h-a.y)/(b.y-a.y));
        });
        if(edges.length) bands.push([Math.min(...edges),y,Math.max(...edges),y+10]);
      }
      bands.push([-28,hole-34,28,hole-5]);
      result = {bands, hole};
    } else {
      const l=packed(n.left), r=packed(n.right);
      let best;
      const range = n.kind!==undefined ? 200 : 140;
      for(let extra=0;extra<=range;extra+=20) {
        for(const lowerLeft of (extra ? [true,false] : [false])) {
          const lifts=[n.drops[0]+(lowerLeft?extra:0),n.drops[1]+(lowerLeft?0:extra)];
          let span=n.span, yl,yr;
          for(let pass=0;pass<4;pass++) {
            yl=-span*n.right.mass/n.mass*n.slope;
            yr=span*n.left.mass/n.mass*n.slope;
            const dy=yr+lifts[1]-yl-lifts[0];
            let spacing=span;
            const cordL=[-2,-lifts[0],2,l.hole];
            const cordR=[-2,-lifts[1],2,r.hole];
            for(const a of [...l.bands,cordL]) for(const b of [...r.bands,cordR]) {
              if(a[1]<dy+b[3]+9 && a[3]>dy+b[1]-9)
                spacing=Math.max(spacing,a[2]-b[0]+16);
            }
            if(spacing-span<.1)break;
            span=spacing;
          }
          const cost=(span-n.span)*1.05+extra*.81;
          if(!best || cost<best.cost)best={cost,span,lifts};
        }
      }
      const ax=-best.span*n.right.mass/n.mass, bx=best.span+ax;
      const ay=n.offset+ax*n.slope, by=n.offset+bx*n.slope;
      const ly=ay+best.lifts[0],ry=by+best.lifts[1];
      const shift=(item,x,y)=>item.bands.map(b=>[b[0]+x,b[1]+y,b[2]+x,b[3]+y]);
      const bands=[...shift(l,ax,ly),...shift(r,bx,ry),
        [ax-4,Math.min(ay,by)-3,bx+4,Math.max(ay,by)+3],
        [ax-1,ay,ax+1,ly+l.hole],[bx-1,by,bx+1,ry+r.hole]];
      // Collapse occupied bands to horizontal silhouettes for the next arm.
      const rows=new Map();
      for(const [x0,y0,x1,y1] of bands) {
        for(let row=Math.floor(y0/8);row<=Math.floor(y1/8);row++) {
          const b=rows.get(row);
          if(b) { b[0]=Math.min(b[0],x0); b[2]=Math.max(b[2],x1); }
          else rows.set(row,[x0,row*8,x1,(row+1)*8]);
        }
      }
      result={ax,bx,ay,by,ly,ry,bands:[...rows.values()],hole:n.offset};
    }
    packing.set(n,result);
    return result;
  }

  function arrange() {
    const scene={leaves:[],arms:[],cords:[]}, all=packed(tree);
    function lay(n,x,y,px,py,level) {
      const p=packed(n);
      scene.cords.push({key:n.key||n,xy:[px,py,x,y+p.hole]});
      if(n.shape) {
        scene.leaves.push({n,x,y,hole:y+p.hole});
        return;
      }
      scene.arms.push({key:n.key,level,xy:[x+p.ax,y+p.ay,x+p.bx,y+p.by,x,y+n.offset]});
      lay(n.left,x+p.ax,y+p.ly,x+p.ax,y+p.ay,level+1);
      lay(n.right,x+p.bx,y+p.ry,x+p.bx,y+p.by,level+1);
    }
    const left=Math.min(...all.bands.map(b=>b[0])),right=Math.max(...all.bands.map(b=>b[2]));
    const bottom=Math.max(...all.bands.map(b=>b[3])), y0=links.length?Math.max(51,height*.13):height*.09;
    const space=height*.89-y0;
    scale=Math.min(width*.90/(right-left),space/(bottom+5));
    ox=(width-(right+left)*scale)/2;
    oy=y0+(space-bottom*scale)*.34;
    lay(tree,0,0,0,-oy/scale-10,0);
    layout={...scene,scale,ox,oy};
  }

  function line(x,y,u,v,ink,weight) {
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);
    ctx.strokeStyle=ink;ctx.lineWidth=weight;ctx.stroke();
  }
  const etchings=[false,true].map(full=>{
    const path=new Path2D();
    for(let k=full?-100:124;k<400;k+=full?5:5.2) {
      path.moveTo(k,-40);path.bezierCurveTo(k+36,53,k-12,155,k-96,310);
    }
    return path;
  });
  function body(leaf) {
    const {n,x,y,hole} = leaf, c = palette;
    ctx.save();ctx.translate(x,y);
    const shape = new Path2D();
    n.shape.forEach((p,i)=>i ? shape.lineTo(p.x,p.y) : shape.moveTo(p.x,p.y));
    shape.closePath();
    const solid = [c.fg,c.accent,c.bg,c.fg][n.kind];
    ctx.fillStyle=solid;ctx.fill(shape);
    ctx.save();ctx.clip(shape);
    // Stock is marked before cutting. The grain stays registered on both halves.
    const gx = n.grain, gy = n.rise;
    ctx.translate(-gx,-gy);
    if (n.kind===2 || n.kind===0) {
      const full = n.kind===2;
      ctx.lineWidth=full?1.8:1.35;ctx.strokeStyle=full?c.fg:c.bg;
      ctx.stroke(etchings[full?1:0]);
    } else if(n.kind===3) {
      ctx.fillStyle=c.bg;
      ctx.beginPath();ctx.ellipse(17,71,58,77,-.47,0,Math.PI*2);ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle=c.fg;ctx.lineWidth=1.6;ctx.stroke(shape);
    ctx.beginPath();ctx.arc(0,hole-y,2.7,0,Math.PI*2);ctx.fillStyle=c.bg;ctx.fill();ctx.stroke();
    ctx.restore();
  }
  function betweenFrames() {
    if (!transition) return layout;
    const t=clamp(((gesture?.time??performance.now())-transition.start)/400,0,1);
    if (t===1) { transition=null; return layout; }
    const ease=t*t*(3-2*t);
    const mix=(a,b)=>a+(b-a)*ease;
    const blend=(elements,previous)=>elements.map(item=>{
      const old=previous.get(item.key);
      return {...item,xy:item.xy.map((v,i)=>mix(old[i],v))};
    });
    const leaves=layout.leaves.map(l=>{
      const old=transition.from.get(l.n);
      return {...l,x:mix(old.x,l.x),y:mix(old.y,l.y),hole:mix(old.hole,l.hole)};
    });
    return {leaves, arms:blend(layout.arms,transition.arms),cords:blend(layout.cords,transition.cords),
      scale:mix(transition.scale,scale),ox:mix(transition.ox,ox),oy:mix(transition.oy,oy)};
  }

  function drawArm({xy,level}) {
    const [ax,ay,bx,by,x,y]=xy, thick=Math.max(1.8,3.2-level*.42);
    ctx.beginPath();
    ctx.moveTo(ax-5,ay-1);ctx.lineTo(x,y-thick);ctx.lineTo(bx+5,by-1);
    ctx.lineTo(bx+5,by+1.2);ctx.lineTo(x,y+thick);ctx.lineTo(ax-5,ay+1.2);
    ctx.closePath();ctx.fillStyle=palette.fg;ctx.fill();
    for(const [u,v] of [[ax,ay],[bx,by]]) {
      for(const dx of [-1.5,1.5]) line(u+dx-1,v-2,u+dx,v+2.5,palette.fg,1);
    }
    ctx.beginPath();ctx.arc(x,y,3,0,Math.PI*2);ctx.fillStyle=palette.bg;
    ctx.fill();ctx.lineWidth=1.35;ctx.strokeStyle=palette.fg;ctx.stroke();
  }

  function draw() {
    if (!width || !active || document.hidden) return;
    if(!layout) arrange();
    display=betweenFrames();
    const {scale,ox,oy}=display;
    ctx.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
    ctx.fillStyle=palette.bg;ctx.fillRect(0,0,width,height);
    ctx.translate(ox,oy);ctx.scale(scale,scale);
    for(const c of display.cords) line(...c.xy,palette.fg,1.2/Math.sqrt(scale));
    display.arms.forEach(drawArm);
    display.leaves.forEach(body);
    for(let k=0;k<links.length;k++) {
      const leaf=display.leaves.filter(l=>l.n.kind===k).reduce((a,b)=>a.n.mass>b.n.mass?a:b);
      links[k].style.left=(ox+leaf.x*scale)+'px';
      links[k].style.top=(oy+(leaf.hole-10)*scale-12)+'px';
    }
    const guide = gesture || ((!transition && (focus || hover)) && preview());
    if(guide) {
      ctx.save();ctx.setLineDash([5/scale,4/scale]);
      line(guide.a.x,guide.a.y,guide.b.x,guide.b.y,palette.mark,1.7/scale);ctx.restore();
    }
  }

  function frame() {
    id=0;
    if (!active || document.hidden) return;
    draw();
    if(transition && !gesture) id=requestAnimationFrame(frame);
  }
  function redraw() { if(!id && active && !document.hidden) id=requestAnimationFrame(frame); }
  function update(state) {
    const c = state.colours;
    const rgb = s => s.match(/[\d.]+/g).slice(0,3).map(Number);
    const grey = s => {const [r,g,b]=rgb(s);const v=Math.round(.2126*r+.7152*g+.0722*b);return 'rgb('+[v,v,v].join(',')+')';};
    palette={bg:state.bw?grey(c.bg):c.bg,fg:state.bw?grey(c.fg):c.fg,
      accent:state.bw?grey(c.muted):c.accent,mark:state.bw?'#d03a1b':c.fg};
    el.style.setProperty('--ink',palette.fg);el.style.setProperty('--paper',palette.bg);
    draw();
  }
  function resize() {
    width=el.clientWidth;height=el.clientHeight;
    const dpr=Math.min(2,(window.devicePixelRatio||1)*(cover?cover():1));
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);layout=null;transition=null;
    draw();
  }

  function point(e) {
    const r=canvas.getBoundingClientRect();
    return {x:(e.clientX-r.left-display.ox)/display.scale,y:(e.clientY-r.top-display.oy)/display.scale};
  }
  function hit(p) {
    return display.leaves.find(l=>{
      const x=p.x-l.x,y=p.y-l.y,poly=l.n.shape;
      let inside=false;
      poly.forEach((a,i)=>{
        const b=poly[(i+1)%poly.length];
        if((a.y>y)!==(b.y>y) && x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x) inside=!inside;
      });return inside;
    });
  }
  function guideThrough(center,dir) {
    const dx=Math.cos(dir)*200,dy=Math.sin(dir)*200;
    return {a:{x:center.x-dx,y:center.y-dy},b:{x:center.x+dx,y:center.y+dy}};
  }
  function preview() {
    const leaf=focus?layout.leaves[chosen%layout.leaves.length]:hover && hit(hover);
    if(!leaf)return;
    const p=focus?leaf:hover, g=guideThrough(p,angle);
    const piece=clip(leaf.n.shape,{x:g.a.x-leaf.x,y:g.a.y-leaf.y},{x:g.b.x-leaf.x,y:g.b.y-leaf.y},1);
    const ends=piece.filter(q=>Math.abs((q.y+leaf.y-p.y)*Math.cos(angle)-(q.x+leaf.x-p.x)*Math.sin(angle))<.001);
    if(ends.length<2)return;
    return {a:{x:ends[0].x+leaf.x,y:ends[0].y+leaf.y},b:{x:ends[1].x+leaf.x,y:ends[1].y+leaf.y}};
  }

  function replace(n,target,newNode) {
    if(n===target)return newNode;
    if(n.shape)return n;
    const left=replace(n.left,target,newNode),right=replace(n.right,target,newNode);
    return left===n.left && right===n.right ? n : {...n,left,right};
  }
  function cut(leaf,g) {
    if(!leaf)return false;
    const {n,x,y}=leaf,a={x:g.a.x-x,y:g.a.y-y},b={x:g.b.x-x,y:g.b.y-y};
    const halves=[1,-1].map(s=>clip(n.shape,a,b,s));
    if(halves.some(p=>p.length<3 || measure(p).mass<210))return false;
    halves.sort((p,q)=>measure(p).x-measure(q).x);
    const [l,r]=halves.map(p=>{
      const child=scrap(p,n.kind);
      child.grain+=n.grain;child.rise+=n.rise;
      return child;
    });
    const span=Math.max(42,Math.abs(l.grain-r.grain)+24);
    const drops=[l,r].map((c,i)=>28-Math.min(...c.shape.map(p=>p.y))+i*15);
    const fork=branch(l,r,span,clamp((b.y-a.y)/(Math.abs(b.x-a.x)+1)*.13,-.16,.16),drops,n.kind,Math.min(...n.shape.map(p=>p.y))-12);
    if (!still) {
      const from=new Map(display.leaves.map(s=>[s.n,s]));
      const arms=new Map(display.arms.map(s=>[s.key,s.xy]));
      const cords=new Map(display.cords.map(s=>[s.key,s.xy]));
      const hole=leaf.hole;
      arms.set(fork.key,[x,hole,x,hole,x,hole]);
      cords.set(fork.key,cords.get(n));
      for(const part of [l,r]) {
        const cx=x+part.grain-n.grain,cy=y+part.rise-n.rise;
        const childHole=cy+packed(part).hole;
        from.set(part,{x:cx,y:cy,hole:childHole});
        cords.set(part,[x,hole,cx,childHole]);
      }
      transition={from,arms,cords,scale:display.scale,ox:display.ox,oy:display.oy,start:performance.now()};
    }
    history.push(tree);tree=replace(tree,n,fork);layout=null;
    undo.disabled=false;hover=null;draw();redraw();return true;
  }
  function undoCut() {
    if(!history.length)return;
    tree=history.pop();layout=null;transition=null;undo.disabled=!history.length;hover=null;chosen=0;draw();
  }
  undo.addEventListener('click',undoCut);
  function down(e) {
    if(e.button!==0 || !e.isPrimary || e.target.tagName==='BUTTON' || !display)return;
    const p=point(e);hover=null;focus=false;haltClick=false;
    gesture={a:p,b:p,leaf:hit(p),pid:e.pointerId,time:performance.now()};
    e.target.setPointerCapture(e.pointerId);
    redraw();
  }
  function move(e) {
    if(!display)return;
    const p=point(e);
    if(gesture && gesture.pid===e.pointerId)gesture.b=p;
    else if(e.pointerType==='mouse' && e.target===canvas)hover=p;
    else hover=null;
    canvas.style.cursor=(gesture || hit(p))?'crosshair':'default';redraw();
  }
  function up(e) {
    if(!gesture || gesture.pid!==e.pointerId)return;
    const g=gesture;gesture=null;focus=false;caption.textContent='';
    g.b=point(e);
    const dist=Math.hypot(g.b.x-g.a.x,g.b.y-g.a.y);
    if(dist*scale<6) {
      if(e.target===canvas)cut(g.leaf,guideThrough(g.a,angle));
    } else {
      let leaf=g.leaf;
      if(!leaf) {
        for(let i=1;i<=24 && !leaf;i++)leaf=hit({x:g.a.x+(g.b.x-g.a.x)*i/24,y:g.a.y+(g.b.y-g.a.y)*i/24});
      }
      if(cut(leaf,g))haltClick=true;
    }
    redraw();
  }
  el.addEventListener('pointerdown',down);el.addEventListener('pointermove',move);
  el.addEventListener('pointerup',up);
  el.addEventListener('pointercancel',()=>{gesture=null;hover=null;redraw();});
  el.addEventListener('pointerleave',()=>{hover=null;redraw();});
  el.addEventListener('click',e=>{if(haltClick){e.preventDefault();haltClick=false;}},true);
  canvas.addEventListener('focus',()=>{focus=!gesture;caption.textContent=focus?HOLD:'';redraw();});
  canvas.addEventListener('blur',()=>{focus=false;caption.textContent='';redraw();});
  canvas.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter',' ','Backspace'].includes(e.key))return;
    e.preventDefault();focus=true;caption.textContent=HOLD;
    if(e.key==='ArrowLeft' || e.key==='ArrowRight')chosen=(chosen+(e.key==='ArrowLeft'?-1:1)+layout.leaves.length)%layout.leaves.length;
    else if(e.key==='ArrowUp'||e.key==='ArrowDown')angle+=(e.key==='ArrowUp'?-.21:.21);
    else if(e.key==='Backspace')undoCut();
    else {const l=display.leaves[chosen%display.leaves.length];cut(l,guideThrough(l,angle));}
    redraw();
  });
  update(look());resize();
  new ResizeObserver(resize).observe(root);
  new IntersectionObserver(([e])=>{active=e.isIntersecting;if(active)redraw();else transition=null;}).observe(root);
  const visibility=()=>{if(!document.hidden)redraw();else transition=null;};
  document.addEventListener('visibilitychange',visibility);
  onLook(update);
  // On a cover, pointing at it makes one cut. Moving away takes the cut back.
  return {play(on){
    still=!on;
    if(on && display && !history.length)cut(display.leaves[0],guideThrough(display.leaves[0],angle));
    else if(!on)undoCut();
  }};
}
