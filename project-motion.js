import { tr } from './square-text.js';

// Project scenes are short, original illustrations of the mechanism in each study.
const captions = {
  tune: 'A gesture starts the waveform', cockpit: 'Anticipating the next update',
  pulse: 'The same trades, before and after costs',
  detector: 'From neutral to happy',
  gpu: 'Parallel tiles combine into one output', samsung: 'Finding the crop inside a screenshot',
  nomads: 'Two people find a shared workspace', bmw: 'A driver approaches the braking point',
  dream: 'A pursuer finds a route around obstacles', vr: 'Riding the elevator up the launch tower',
  mining: 'Following a split in a decision tree', gamma: 'Recovering a distribution from observations',
  design: 'Aligning the elements of a layout',
  deep: 'Eleven decoded steps from T-shirt to sneaker',
  parallel: 'Neighboring birds turn together', solver: 'Solver time on one, four and eight processes',
  asking: tr('72 tasks × 8 settings = 576 pairs'),
  retrieval: tr('Title vs. abstract · 2,885 to 3,920 matches'),
  cpu: 'Processing four values in parallel', ml: 'Counting predictions for each class',
  transformer: 'One token gathers context from the sequence', rnn: 'Passing a hidden state to the next word',
  rnla: 'Adding directions to a low-rank approximation', convex: 'Taking steps toward a minimum',
  spark: 'Classifying a flower through a decision tree', prob: 'Sampling a Gamma distribution',
  time: 'Extending the series into a forecast'
};
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let hybridFrames;

function draw(ctx, key, t) {
  ctx.clearRect(0, 0, 320, 96);
  ctx.lineWidth = 2;
  ctx.lineJoin = ctx.lineCap = 'round';
  const ink = '#ffd293', soft = '#a7bfca', white = '#fff';
  function path(points, color=soft, portion=1) {
    ctx.strokeStyle = color;
    ctx.beginPath(); ctx.moveTo(...points[0]);
    const limit = Math.max(0, Math.min(1, portion)) * (points.length - 1);
    for (let i=1; i<points.length && i-1<limit; i++) {
      const f = Math.min(1, limit-i+1), prev=points[i-1], next=points[i];
      ctx.lineTo(prev[0]+f*(next[0]-prev[0]), prev[1]+f*(next[1]-prev[1]));
    }
    ctx.stroke();
  }
  function dot(x,y,r=4,color=ink) {
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fill();
  }
  function box(x,y,w,h,color=soft) {ctx.strokeStyle=color;ctx.strokeRect(x,y,w,h);}
  const range = (n, fn) => Array.from({length:n}, (_, i) => fn(i));
  const progress = Math.min(1, t*1.25);
  if (key === 'deep') {
    if (hybridFrames?.naturalWidth) {
      const size=hybridFrames.naturalHeight, index=Math.round(t*10);
      ctx.imageSmoothingEnabled=false;
      ctx.drawImage(hybridFrames,index*size,0,size,size,119,5,82,82);
    }
  } else if(key==='detector') {
    box(48,8,80,80);
    dot(76,37,4,white);dot(100,37,4,white);
    path(range(25,i=>[70+1.5*i,57+11*progress*Math.sin(i*Math.PI/24)]),ink);
    ctx.font='16px system-ui';
    for(const [name,y,weight] of [['Neutral',31,1-progress],['Happy',69,progress]]) {
      ctx.fillStyle=weight>.5?ink:white;
      ctx.fillText(name,153,y);
      path([[153,y+9],[153+118*weight,y+9]],ctx.fillStyle);
    }
  } else if(key==='parallel') {
    for(let i=0;i<15;i++) {
      const x=26+(i%5)*35+65*t, y=25+Math.floor(i/5)*22+Math.sin(i+t*3)*(1-progress)*13;
      ctx.save();ctx.translate(x,y);ctx.rotate(Math.sin(i)*(1-progress));
      path([[-7,-5],[2,0],[-7,5]],i%3?white:ink);ctx.restore();
    }
  } else if(key==='solver') {
    const times=[30.484,3.513,12.391];
    ctx.font='12px system-ui';ctx.fillStyle=white;
    times.forEach((ms,i)=>{
      const y=20+27*i;
      ctx.fillText(['1 MPI','4 MPI','8 MPI'][i],14,y+4);
      path([[62,y],[62+ms*5.4*progress,y]],ink);
      ctx.fillText(ms+' ms',70+ms*5.4,y+4);
    });
  } else if(key==='asking') {
    // Move the question example through a second lane while the report moves
    // vertically, so the examples never occupy the same box position.
    const swap=Math.max(0,Math.min(1,(t-.3)/.4));
    const lane=Math.max(0,Math.min(1,t/.3))-Math.max(0,Math.min(1,(t-.7)/.3));
    const questionY=58-42*swap, reportY=16+42*swap;
    const questionX=6+88*lane, reportX=6;
    const asks=Math.round(362*(1-t)), reports=Math.round(19+394*t);
    ctx.font='12px system-ui';
    box(questionX,questionY,82,18,white);box(reportX,reportY,82,18,soft);
    ctx.fillStyle=white;ctx.fillText(questionY>reportY?tr('question last'):tr('question'),questionX+4,questionY+12,74);
    ctx.fillStyle=soft;ctx.fillText(reportY>questionY?tr('report last'):tr('report'),reportX+4,reportY+12,74);
    ctx.fillStyle=white;ctx.fillText(tr('correct questions'),184,14,128);
    ctx.fillStyle=ink;ctx.fillRect(184,20,125*asks/576,14);
    ctx.fillStyle=white;ctx.textAlign='right';ctx.fillText(String(asks),316,32);
    ctx.textAlign='left';ctx.fillStyle=white;ctx.fillText(tr('correct reports'),184,52,128);
    ctx.fillStyle=soft;ctx.fillRect(184,58,125*reports/576,14);
    ctx.fillStyle=white;ctx.textAlign='right';ctx.fillText(String(reports),316,70);ctx.textAlign='left';
  } else if(key==='retrieval') {
    const title=1135*250/3920, kept=1750*250/3920, abstract=2170*250/3920;
    const titleDrop=Math.max(0,Math.min(1,t/.35));
    const sharedSlide=Math.max(0,Math.min(1,(t-.35)/.3));
    const abstractGrow=Math.max(0,Math.min(1,(t-.6)/.4));
    const titleY=37+35*titleDrop, sharedX=20+title*(1-sharedSlide);
    const total=Math.round(2885+1035*t);
    ctx.font='12px system-ui';ctx.fillStyle=white;ctx.fillText(tr('total')+' '+total.toLocaleString(document.documentElement.lang),20,17);
    ctx.globalAlpha=1-titleDrop;ctx.fillStyle=soft;ctx.fillRect(20,titleY,title,16);
    ctx.globalAlpha=.6*titleDrop;ctx.setLineDash([4,3]);ctx.strokeStyle=soft;ctx.strokeRect(20,titleY,title,16);ctx.setLineDash([]);
    ctx.globalAlpha=1;ctx.fillStyle=white;ctx.fillText(tr('1,135 lost'),20,titleY-4,70);
    ctx.globalAlpha=1;ctx.fillStyle=white;ctx.fillRect(sharedX,37,kept,16);
    ctx.fillStyle='#222';ctx.fillText(tr('1,750 kept'),sharedX+8,49,kept-16);
    ctx.globalAlpha=abstractGrow;ctx.fillStyle=ink;ctx.fillRect(sharedX+kept,37,abstract*abstractGrow,16);
    ctx.fillStyle=white;ctx.fillText(tr('+2,170'),sharedX+kept+8,29);
    ctx.globalAlpha=1;
  } else if(key==='cpu'||key==='transformer'||key==='rnn') {
    const n=key==='cpu'?4:6;
    for(let i=0;i<n;i++) {
      const x=28+i*43, active=key==='cpu'?progress>.28:i<=progress*(n-1);
      box(x,43,25,20,active?ink:soft);
      if(key==='cpu') path([[x+12,12],[x+12,35]],white,progress);
      if(key==='rnn'&&i<n-1) path([[x+26,53],[x+43,53]],soft,Math.max(0,progress*n-i));
      if(key==='transformer') path([[40,36],[40,28-i*3],[x+12,28-i*3],[x+12,40]],soft,Math.max(0,progress*n-i));
    }
  } else if(key==='rnla') {
    [[44,-48],[75,-22],[86,-5],[76,11],[51,30]].forEach(([x,y],i)=>{
      path([[125,60],[125+x,60+y]],i===0?ink:soft,Math.max(0,progress*5-i));
    });
  } else if(key==='convex') {
    const bowl=range(41,i=>[38+6*i,75-Math.pow((i-20)/20,2)*61]);
    path(bowl,soft);const k=Math.round(20*progress);
    path(bowl.slice(0,k+1),ink);dot(...bowl[k]);
  } else if(key==='ml') {
    for(let i=0;i<4;i++) {
      const x=111+(i%2)*44,y=9+Math.floor(i/2)*40;
      box(x,y,42,38);
      for(let j=0;j<Math.floor(progress*[7,2,3,6][i]);j++) dot(x+9+(j%3)*10,y+8+Math.floor(j/3)*10,2.5,i===0||i===3?ink:soft);
    }
  } else if (key === 'pulse') {
    // Illustration, not data: each trade widens the gap between gross and net.
    const gross=range(13,i=>[22+i*23,44-i*1.7-5*Math.sin(i*1.3)]);
    const net=gross.map(([x,y],i)=>[x,y+i*3.4]);
    path([[22,44],[298,44]],'#526673');
    for(let i=1;i<13;i++) if(i<=progress*12) path([gross[i],net[i]],'#526673');
    path(gross,white,progress);path(net,ink,progress);
    ctx.font='12px system-ui';
    ctx.fillStyle=white;ctx.fillText('before costs',226,13);
    ctx.fillStyle=ink;ctx.fillText('after costs',232,86);
  } else if (key === 'tune') {
    // Wind the finger back, touch the pad, then let the sound travel across it.
    const touch = Math.min(1,Math.max(0,(t-.16)/.20));
    const lift = t<.16 ? -5*Math.sin(Math.PI*t/.32) : -5+16*touch;
    box(19,60,52,9,soft);
    path([[30,18+lift],[40,21+lift],[48,34+lift],[50,48+lift],[45,48+lift],
      [40,37+lift],[38,43+lift],[31,42+lift],[24,31+lift]],white);
    const sound=Math.max(0,(t-.35)/.65);
    path([[82,49],[299,49]],'#526673');
    if(sound>0) {
      const ring=Math.min(1,sound*3);
      ctx.globalAlpha=1-ring;ctx.beginPath();ctx.arc(48,59,4+ring*18,0,Math.PI*2);ctx.strokeStyle=ink;ctx.stroke();ctx.globalAlpha=1;
      path(range(104,i=>[81+i*2.1,49+Math.sin(i*.61)*Math.sin(i*.083)*25]),ink,sound);
    }
  } else if (key === 'dream') {
    for (const [x,y,w,h] of [[65,14,25,35],[122,50,40,29],[197,18,27,39]]) box(x,y,w,h);
    const route=[[22,26],[48,26],[48,63],[99,63],[99,36],[178,36],[178,70],[248,70],[248,34],[294,34]];
    path(route,'#526673');path(route,ink,progress);dot(294,34,5,white);
    const k=progress*(route.length-1), a=route[Math.floor(k)], c=route[Math.min(route.length-1,Math.ceil(k))];
    dot(a[0]+(c[0]-a[0])*(k%1),a[1]+(c[1]-a[1])*(k%1));
  } else if (key === 'gpu') {
    for(let i=0;i<12;i++) {
      const x=28+(i%4)*19,y=23+Math.floor(i/4)*18;
      box(x,y,13,12,progress*12>=i?ink:soft);
      if(i%4===3) path([[x+15,y+6],[145,y+6],[185,48],[214,48]],soft);
    }
    for(let i=0;i<4;i++) box(222+i*17,40,12,16,progress> .65?ink:soft);
  } else if (key === 'samsung') {
    box(31,12,258,72);box(144,29,69,39,white);
    box(38+99*progress,17+7*progress,240-157*progress,61-11*progress,ink);
  } else if(key === 'nomads') {
    path([[27,31],[93,31],[145,51]],soft);path([[295,65],[226,65],[175,51]],soft);
    dot(27+112*progress,31+19*progress);dot(295-116*progress,65-17*progress,4,white);box(146,39,28,23);
  } else if(key === 'bmw') {
    path([[20,69],[300,69]]);path([[215,22],[215,67]],soft);
    const x=24+150*(1-Math.pow(1-progress,3));box(x,47,33,12,ink);dot(x+7,63,4);dot(x+27,63,4);box(262,47,32,12);
  } else if(key === 'vr') {
    path([[142,77],[142,21],[158,9],[173,21],[173,77]],white);
    for(let y=25;y<80;y+=13)path([[184,y],[208,y+10],[184,y+13]],soft);
    path([[184,76],[184,14],[208,14],[208,77]],soft);box(192,64-45*progress,19,11,ink);path([[82,79],[258,79]]);
  } else if(key === 'mining'||key==='spark') {
    const branches=[[[160,14],[96,43],[58,76]],[[96,43],[134,76]],[[160,14],[224,43],[188,76]],[[224,43],[262,76]]];
    branches.forEach(p=>path(p));path(branches[2],ink,progress);
    for(const [x,y] of [[160,14],[96,43],[224,43],[58,76],[134,76],[188,76],[262,76]])dot(x,y,4,white);
  } else if(key === 'gamma'||key==='prob') {
    path([[22,12],[22,78],[299,78]]);
    path(range(105,i=>[24+i*2.58,76-157*(i/20)*Math.exp(-i/20)]),ink,progress);
    for(const x of [40,59,66,73,85,103,128,160,209]) dot(x,78,2.5,white);
  } else if(key === 'design') {
    box(34,11,251,73);const x=69-19*progress;
    box(x,23,64,49,ink);box(153-20*progress,25,97,8);box(144-11*progress,45,77,6);box(159-26*progress,62,60,6);
  } else {
    const series=range(16,i=>[22+i*18,51+15*Math.sin(i*.79)+8*Math.cos(i*1.6)]);
    path(series.slice(0,11),white);ctx.setLineDash([4,5]);path(series.slice(10),ink,progress);ctx.setLineDash([]);
  }
}

function animation(key) {
  const canvas=document.createElement('canvas');canvas.width=640;canvas.height=192;
  canvas.setAttribute('aria-hidden','true');
  const ctx=canvas.getContext('2d');
  if(!ctx) return {canvas};
  ctx.scale(2,2);
  let frame=0;
  function play() {
    cancelAnimationFrame(frame);
    const start=performance.now();
    function tick(now) {
      if(!canvas.isConnected) return;
      const t=reduced.matches?1:Math.max(0,Math.min(1,(now-start)/1800));
      draw(ctx,key,t);
      if(t<1) frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
  }
  if(key==='deep'&&!hybridFrames) {
    hybridFrames=new Image();hybridFrames.src='/images/course-hybrid.png';
  }
  if(key==='deep'&&!hybridFrames.complete) hybridFrames.addEventListener('load',play,{once:true});
  draw(ctx,key,reduced.matches?1:0);
  play();
  return {canvas,play};
}

export function projectClip(key) {
  const clip=document.createElement('span');
  clip.className='motion-clip';clip.setAttribute('aria-hidden','true');
  if(!captions[key]) { clip.hidden=true; return clip; }
  const caption=document.createElement('span');caption.textContent=captions[key];
  clip.append(animation(key).canvas,caption);
  return clip;
}

export function projectScene(card, key) {
  const scene=document.createElement('figure');
  scene.className='project-scene';
  const original=card.querySelector('.study-figure img, .project-cover img');
  if(original || key==='bmw') {
    const image=document.createElement('img');
    image.src=original?.getAttribute('src') || '/images/bmw-braking.jpg';
    if (original?.classList.contains('full-cover')) image.classList.add('full-cover');
    image.alt=original?.alt || 'Driving simulator from the braking study';
    scene.append(image);
  }
  if(!captions[key]) return scene;
  const strip=document.createElement('div');strip.className='scene-strip';
  const {canvas,play}=animation(key);
  const caption=document.createElement('figcaption');caption.textContent=captions[key];
  const replay=document.createElement('button');replay.type='button';replay.textContent=tr('Replay');
  replay.setAttribute('aria-label',tr('Replay project animation'));
  strip.append(canvas,caption,replay);scene.append(strip);
  replay.hidden=!play;
  if(play) replay.addEventListener('click',play);
  return scene;
}
