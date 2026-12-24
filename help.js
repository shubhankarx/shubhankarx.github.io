// Help for every page, in the way games show it: press ?, the page dims, and everything worth using lights up.
// A lit control still works, so people learn by using the real thing. Nothing opens by itself.
import { tr } from './square-text.js';

const sized=el=>{const r=el.getBoundingClientRect();return r.width>0&&r.height>0;};
const store='help-tried';
function triedBefore() {
  try {return new Set(JSON.parse(localStorage.getItem(store))||[]);} catch {return new Set();}
}

// The part of an element that can be seen, cut by the window and by every scrolling box around it.
function visibleBox(el,layer) {
  let {left,top,right,bottom}=el.getBoundingClientRect();
  const full=(right-left)*(bottom-top);
  if(!full||(el.checkVisibility&&!el.checkVisibility({visibilityProperty:true}))) return null;
  for(let box=el.parentElement;box&&box!==document.body;box=box.parentElement) {
    const style=getComputedStyle(box);
    if(style.overflowX==='visible'&&style.overflowY==='visible') continue;
    const r=box.getBoundingClientRect();
    left=Math.max(left,r.left);top=Math.max(top,r.top);right=Math.min(right,r.right);bottom=Math.min(bottom,r.bottom);
  }
  left=Math.max(left,0);top=Math.max(top,0);right=Math.min(right,innerWidth);bottom=Math.min(bottom,innerHeight);
  if(right<=left||bottom<=top||(right-left)*(bottom-top)<Math.min(full*.4,9000)) return null;
  // Something else, such as a fixed header, may lie on top of it.
  const over=document.elementsFromPoint((left+right)/2,(top+bottom)/2).find(hit=>!layer.contains(hit));
  if(over&&!el.contains(over)&&!over.contains(el)) return null;
  return {left,top,right,bottom};
}

// Lights may overlap. Under the even-odd rule their shared areas must be cut as well, or they would turn dark again.
const within=(a,b)=>a.left>=b.left&&a.top>=b.top&&a.right<=b.right&&a.bottom<=b.bottom;
function holes(boxes) {
  const all=[];
  for(const box of boxes.filter((b,i)=>!boxes.some((o,n)=>n!==i&&within(b,o)&&(n<i||!within(o,b))))) {
    const shared=all.map(o=>({left:Math.max(o.left,box.left),top:Math.max(o.top,box.top),
      right:Math.min(o.right,box.right),bottom:Math.min(o.bottom,box.bottom),square:true}));
    all.push(box,...shared.filter(b=>b.right>b.left&&b.bottom>b.top));
  }
  return all;
}

// The other views, in the same order, language and destination as the live navigation.
export function viewGuide(nav) {
  const descriptions={
    classic:tr('Read the portfolio section by section.'),
    lab:tr('Run experiments and edit Python code.'),
    design:tr('See sketches become working prototypes.'),
    mosaic:tr('Browse projects, poems and music by cover.'),
    private:tr('For admissions reviewers with an access code.')
  };
  const guide=document.createElement('div');
  guide.className='help-views';
  for(const item of nav.querySelectorAll('a[data-view]')) {
    const row=document.createElement('a'), name=document.createElement('strong'), about=document.createElement('span');
    row.href=item.href;name.textContent=item.textContent.trim();about.textContent=descriptions[item.dataset.view];
    row.append(name,about);guide.append(row);
  }
  return guide;
}

// tips() lists [selector, sentence or element] pairs. find(selector) returns the control to light up.
// scope() names the page or section, so that a tick on one page does not count on another.
export function mountHelp({tools,root=document.body,tips,find,scope=()=>''}) {
  if(!tools||!('showPopover' in HTMLElement.prototype)) return null;
  if(!document.querySelector('link[href^="/help.css"]')) {
    const styles=document.createElement('link');
    styles.rel='stylesheet';styles.href='/help.css?v=1';
    document.head.append(styles);
  }
  const make=(tag,cls,parent)=>{const el=document.createElement(tag);el.className=cls;parent?.append(el);return el;};
  const control=(cls,label,sign,parent)=>{
    const el=make('button',cls,parent);
    el.type='button';el.title=label;el.setAttribute('aria-label',label);el.textContent=sign;
    return el;
  };
  const button=control('help-open',tr('Explore the portfolio'),'?',tools);
  button.setAttribute('aria-expanded','false');
  const layer=make('div','help-layer',root);
  layer.popover='manual';
  const drawing=document.createElementNS('http://www.w3.org/2000/svg','svg');
  drawing.setAttribute('class','help-dim');drawing.setAttribute('aria-hidden','true');
  const dim=document.createElementNS('http://www.w3.org/2000/svg','path');
  drawing.append(dim);layer.append(drawing);
  const lights=make('div','help-lights',layer);
  lights.setAttribute('aria-hidden','true');
  const card=make('div','help-card',layer);
  card.setAttribute('role','dialog');card.setAttribute('aria-label',button.title);
  const head=make('div','help-row',card), number=make('span','help-number',head), tip=make('div','help-tip',head);
  tip.setAttribute('aria-live','polite');
  tip.id='help-tip';card.setAttribute('aria-describedby',tip.id);
  const close=control('help-close',tr('Close tips'),'×',head);
  const hint=make('p','help-hint',card);
  const foot=make('div','help-row',card), dots=make('span','help-dots',foot);
  dots.setAttribute('aria-hidden','true');
  const back=control('help-step',tr('Previous'),'←',foot), next=control('help-step',tr('Next'),'→',foot);

  let steps=[], active=0, open=false, drawn='', tried=triedBefore(), hoverTimer, over=-1, mouseAt='', stepped=false, firstTap=false;
  const pick=find||(selector=>{
    const matches=[...document.querySelectorAll(selector)].filter(sized);
    return matches.find(el=>visibleBox(el,layer))||matches[0];
  });
  // The innermost control wins, such as a button inside a lit panel.
  const stepAt=node=>steps.reduce((best,{target},i)=>target.contains(node)&&(best<0||steps[best].target.contains(target))?i:best,-1);
  const reach='a[href],button:not([disabled]),input:not([disabled]),select,textarea,summary,[tabindex]';

  function select(index,scroll=true) {
    active=(index+steps.length)%steps.length;
    const step=steps[active];
    if(scroll&&!visibleBox(step.target,layer)) step.target.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
    number.textContent=active+1;
    tip.replaceChildren(step.tip);
    card.classList.toggle('help-wide',typeof step.tip!=='string');
    steps.forEach((s,i)=>{
      for(const el of [s.light,s.dot]) {el.classList.toggle('active',i===active);el.classList.toggle('tried',tried.has(s.key));}
    });
    drawn='';
  }

  // Keep the card beside its control, where it covers the fewest other lights. A phone docks it to an edge.
  function placeCard(boxes) {
    const w=card.offsetWidth, h=card.offsetHeight, edge=12, gap=16, box=boxes[active];
    const phone=innerWidth<=700;
    const spots=phone||!box?[[(innerWidth-w)/2,innerHeight-h-28],[(innerWidth-w)/2,edge]]:[
      [(box.left+box.right-w)/2,box.bottom+gap],[(box.left+box.right-w)/2,box.top-gap-h],
      [box.right+gap,(box.top+box.bottom-h)/2],[box.left-gap-w,(box.top+box.bottom-h)/2]];
    let best, least=Infinity;
    for(const [wantX,wantY] of spots) {
      const x=Math.max(edge,Math.min(innerWidth-w-edge,wantX)), y=Math.max(edge,Math.min(innerHeight-h-edge,wantY));
      let covered=0;
      boxes.forEach((b,i)=>{
        if(!b) return;
        const area=Math.max(0,Math.min(b.right,x+w)-Math.max(b.left,x))*Math.max(0,Math.min(b.bottom,y+h)-Math.max(b.top,y));
        covered+=area*(i===active?1000:1);      // whatever else it hides, the control being explained stays in view
      });
      if(covered<least) {least=covered;best=[x,y];}
    }
    card.style.transform=`translate(${Math.round(best[0])}px,${Math.round(best[1])}px)`;
    requestAnimationFrame(()=>{card.style.transition='';});
  }

  // Covers and birds move by themselves, so follow every control for as long as help is open.
  function follow() {
    if(!open) return;
    const pad=5, boxes=steps.map(step=>step.target.isConnected?visibleBox(step.target,layer):null);
    let d=`M0 0H${innerWidth}V${innerHeight}H0Z`;
    // Something as large as the desk stays dim until its own turn, so that the smaller lights stand out.
    const lit=boxes.map((b,i)=>b&&(i===active||(b.right-b.left)*(b.bottom-b.top)<.6*innerWidth*innerHeight)
      ?{left:b.left-pad,top:b.top-pad,right:b.right+pad,bottom:b.bottom+pad}:null).filter(Boolean);
    for(const b of holes(lit)) {
      const x=Math.round(b.left), y=Math.round(b.top), w=Math.round(b.right)-x, h=Math.round(b.bottom)-y, r=b.square?0:Math.min(12,w/2,h/2);
      d+=`M${x+r} ${y}h${w-2*r}a${r} ${r} 0 0 1 ${r} ${r}v${h-2*r}a${r} ${r} 0 0 1 ${-r} ${r}h${2*r-w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2*r-h}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
    }
    if(d!==drawn) {
      drawn=d;dim.setAttribute('d',d);
      steps.forEach(({light},i)=>{
        const b=boxes[i];
        light.hidden=!b;
        if(!b) return;
        // Keep the ring and its number inside the window, even around something as large as the desk.
        const x=Math.max(3,Math.round(b.left-pad)), y=Math.max(3,Math.round(b.top-pad));
        // The number sits outside the corner, off the words, but never outside the window.
        const below=y<12&&b.bottom+pad<innerHeight-14;
        light.classList.toggle('below',below);light.classList.toggle('inset',y<12&&!below);
        light.style.setProperty('--at',Math.max(-16,3-x)+'px');
        Object.assign(light.style,{transform:`translate(${x}px,${y}px)`,
          width:Math.min(innerWidth-3,Math.round(b.right+pad))-x+'px',height:Math.min(innerHeight-3,Math.round(b.bottom+pad))-y+'px'});
      });
      placeCard(boxes);
    }
    requestAnimationFrame(follow);
  }

  function show() {
    tried=triedBefore();
    steps=tips().map(([selector,content])=>({key:`${scope()} ${selector}`,tip:content,target:pick(selector)})).filter(step=>step.target);
    // Two sentences can name the same control. The first one stays.
    steps=steps.filter((step,i)=>steps.findIndex(other=>other.target===step.target)===i);
    const nav=pick('.portfolio-nav');
    if(nav) steps.push({key:'views',tip:viewGuide(nav),target:nav});
    if(!steps.length) return;
    lights.replaceChildren();dots.replaceChildren();
    steps.forEach((step,i)=>{
      step.light=make('div','help-light',lights);make('span','',step.light).textContent=i+1;
      step.dot=make('i','',dots);
    });
    hint.textContent=matchMedia('(hover:none)').matches
      ?tr('Tap a light to see what it does. Tap again to use it.')
      :tr('Point at a light to see what it does. Click to use it.');
    hint.hidden=tried.size>0;
    open=true;stepped=firstTap=false;over=-1;
    button.setAttribute('aria-expanded','true');
    card.style.transition='none';      // it opens in place, and glides only from light to light
    layer.showPopover();
    select(0);follow();
    next.focus({preventScroll:true});
  }
  function hide(focus) {
    if(!open) return;
    open=false;clearTimeout(hoverTimer);
    button.setAttribute('aria-expanded','false');
    layer.hidePopover();
    if(!focus) return;
    // After stepping with the keyboard, the control last described takes the focus, ready to use.
    const target=stepped&&steps[active].target, control=target&&(target.matches(reach)?target:target.querySelector(reach));
    (control||button).focus({preventScroll:true});
  }
  function use(step) {
    tried.add(step.key);
    try {localStorage.setItem(store,JSON.stringify([...tried]));} catch {}
    hide();
  }

  button.onclick=()=>open?hide(true):show();
  close.onclick=()=>hide(true);
  const move=(by,keyboard)=>{stepped=keyboard;select(active+by);};
  back.onclick=event=>move(-1,!event.detail);
  next.onclick=event=>move(1,!event.detail);
  dim.addEventListener('click',()=>hide(true));
  // Only a mouse that moves is pointing. When the card glides away, a resting mouse finds itself over whatever lay beneath.
  document.addEventListener('pointermove',event=>{
    const at=event.clientX+' '+event.clientY;
    if(!open||event.pointerType!=='mouse'||at===mouseAt) return;
    mouseAt=at;
    const i=layer.contains(event.target)?-1:stepAt(event.target);
    if(i===over) return;
    over=i;clearTimeout(hoverTimer);
    if(i>=0&&i!==active) hoverTimer=setTimeout(()=>open&&select(i,false),90);
  });
  document.addEventListener('focusin',event=>{
    const i=open&&!layer.contains(event.target)?stepAt(event.target):-1;
    if(i>=0&&i!==active) select(i,false);
  });
  // Listen on the window, ahead of the page's own shortcuts.
  // A finger cannot point first, so its first tap explains and its second tap uses the control.
  for(const type of ['pointerdown','pointermove','pointerup']) addEventListener(type,event=>{
    if(type==='pointerdown') {
      const i=open&&event.pointerType==='touch'&&!layer.contains(event.target)?stepAt(event.target):-1;
      firstTap=i>=0&&i!==active;
    }
    if(open&&firstTap) event.stopImmediatePropagation();
  },true);
  addEventListener('click',event=>{
    if(!open) return;
    if(layer.contains(event.target)) {
      // A view chosen in the card leaves the page, or only changes the section.
      if(event.target.closest('.help-views a')) use(steps[active]);
      return;
    }
    const i=stepAt(event.target);
    if(i<0) return;
    if(firstTap&&event.detail) {firstTap=false;event.preventDefault();event.stopImmediatePropagation();select(i,false);return;}
    use(steps[i]);
  },true);
  addEventListener('keydown',event=>{
    if(event.ctrlKey||event.metaKey||event.altKey) return;
    const field=event.target.closest?.('input,textarea,select,[contenteditable]'), question=event.key==='?';
    const typing=field&&!field.matches('select,[type=range],[type=checkbox],[type=radio]');
    const act={Escape:()=>hide(true),ArrowRight:()=>move(1,true),ArrowLeft:()=>move(-1,true),'?':()=>hide(true)}[event.key];
    if(open&&act&&(event.key==='Escape'||!(question?typing:field))) {event.preventDefault();event.stopImmediatePropagation();act();}
    // A dialog makes the rest of the page inert, and the help with it.
    else if(!open&&question&&!typing&&sized(button)&&!document.querySelector(':modal')) {event.preventDefault();show();}
  },true);
  return {button,close:()=>hide()};
}
