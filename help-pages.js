// What the ? lights up on each page. Square lists its own sections in classic.js.
// Steps whose control is hidden or absent are left out, so one list can serve several states of a page.
// A third entry is the window size a sentence is true for.
import { mountHelp } from './help.js?v=1';
import { tr } from './square-text.js';

const pages={
  home:[
    ['.square-modes','Switch between Comic, Windows and 2099.'],
    ['#rooms .room > a','Open a picture to visit that section.'],
    ['#rooms .room > button','Expand a room to explore the objects inside.'],
    ['#comic a','Open a panel to visit that section.'],
    ['.seat .ball','Pull this to open a window, or press it for the next one.'],
    ['.pane.research h2','Press a window to look inside.'],
    ['.dock .sections','Open the list of sections.'],
    ['.chat-open','Ask a question about my work.'],
    ['.strip .inside','See what each page is about.']
  ],
  lab:[
    ['.lab-actions','Pick something to do and jump straight to it.'],
    ['.hero .scatter','Press the sky to scatter the birds.'],
    ['.chooser a[href="/talk.html"]','Ask the avatar about something I built.'],
    ['.lab-groups','Choose a subject to see its projects.'],
    ['#all-projects','Search every project by name, skill or topic.'],
    ['#mix','Drag the slider to blend one garment into another.']
  ],
  design:[
    ['.play','Play a 45-second reel of the design projects.'],
    ['.views','Switch between the gallery and the comic book.'],
    ['.collections','Show all the work, the projects from one place or the pitch decks.'],
    ['.wall .print:first-child','Choose a picture to open its project.'],
    ['.words-switch','Show the gallery with its text, or the pictures alone.'],
    ['.looks','Pick a different cover for the comic book.'],
    // A closed book is only as wide as its cover.
    ['.book[data-closed=front] .front, .book[data-closed=back] .back, .book[data-closed=""]','Drag a page to turn it, or press it. On the cover, pick an object to open its page.','(min-width:1000px) and (min-height:540px)'],
    ['.book .front','Pick an object to open its page, or scroll down to read on.','(max-width:999.9px), (max-height:539.9px)'],
    ['.pager','Turn the pages with these arrows, or go back to the contents.'],
    ['#project .bar a','Go back to all the design work.'],
    ['#project .tools','Choose another picture or step from this project.'],
    ['.connections','Open a related design project.']
  ],
  talk:[
    ['#face-button','Press the face to choose a different one.'],
    ['#mic','Press the microphone to ask aloud. It works in Chrome and Edge.'],
    ['#in','Type a question about my work, then press Enter.'],
    ['#vtog','Turn the spoken answers on or off.'],
    ['#voicesel','Choose the voice that reads the answers.']
  ],
  private:[
    ['#code','Type the access code you were given, then open the page.'],
    ['#passkey-open','Open with your saved passkey instead of the code.'],
    ['#patterns > summary','Choose a different pattern for this cover.'],
    ['#weave-motion','Pause or restart the moving pattern.']
  ],
  boids:[
    ['.compare-control','Compare your flock with one that has steering switched off.'],
    ['#play','Pause or resume the birds.'],
    ['#reset','Start the flock again.'],
    ['#demo-birds','Change the bird style and colours.'],
    ['.controls','Move these sliders to change how the birds steer together.']
  ],
  'smart-trade':[
    ['.pick','Choose a message to see which path it takes.'],
    ['#replay','Play the path of this message again.'],
    ['#board','Follow the message down three checks until one can handle it.'],
    ['.outcome:not([hidden])','Read what happened and the figures reported for that path.'],
    ['footer a[href^="/paper.html"]','Open the thesis behind this demonstration.']
  ],
  'literature-review':[
    ['.weeks','Pick a paper from the series to jump to it.'],
    ['.cutter fieldset','Choose a paper to see how it cuts the same sentence.'],
    ['.papers .more a','Read a longer entry on this paper.'],
    ['.papers .by a','Open the original paper.'],
    ['.links a','See what these ideas became.']
  ],
  entry:[
    ['.group a','Go back to all twelve papers.'],
    ['.paper a','Open the original paper.'],
    ['.entries a:last-child','Go on to another entry.']
  ],
  course:[
    ['.back-link','Go back to all the coursework.'],
    ['.cover-choice','Switch the cover pictures between Original and Lab.'],
    ['.case-contents','Jump to any section of this project.'],
    ['.course-catalog .shelf-card','Choose a project to open its case study.'],
    ['.header-tools .appearance > summary','Change the colours, the brightness or the theme.']
  ],
  case:[
    ['.case a.back','Go back to all projects.'],
    ['#try','Try the detector here with your own camera or a picture.'],
    ['.case .hero a','Open the picture at full size.'],
    ['.case video[controls]','Play the video.'],
    ['.case .next a:last-child','Go on to the next project.']
  ],
  paper:[
    ['#back','Go back to the portfolio.'],
    ['#counts summary','Compare what a title search and an abstract search find.'],
    ['#example summary','Try a short test. Should the assistant answer or ask?'],
    ['#pages img','Scroll down to read the paper, page by page.']
  ],
  desk:[
    ['nav a','Go back to the portfolio.'],
    ['#replay','Watch the opening view of the desk again.'],
    ['.crown','Turn this dial to change the view from room to landscape.'],
    ['#scene','Drag to look around. Press something on the desk to open it.']
  ],
  mosaic:[
    ['.mosaic .mo-layouts',tr('Switch between flat rows, a 3D view and my desk room.')],
    ['.mosaic .mo-actions select',tr('Jump straight to a section.')],
    ['#mosaic-hci .mo-title .mo-control:last-child',tr('Use the arrows to see more projects in this row.')],
    ['#mosaic-hci .mo-tile, .mo-column.is-front .mo-tile.is-current',tr('Choose a project to open it here.')],
    ['#mosaic-poems .mo-tile',tr('Choose a poem to read it here.')],
    ['#mosaic-experience .mo-tile',tr('Open a role to read more about the work.')]
  ],
  vertical:[
    ['.chapter-track',tr('Jump to any section of this long page.')],
    ['body > .pub-top',tr('Choose a publication to read it in your browser.')],
    ['#whats-new .feature-choices',tr('Choose a featured project to show it above.')],
    ['#whats-new .shelf-list',tr('Choose a project cover to open it.')],
    ['.hero-ctas .cv-choice > summary',tr('Open the CV menu and pick a version.')]
  ]
};

function pageName() {
  const path=location.pathname.replace(/\/index\.html$/,'/'), file=path.split('/').pop().replace(/\.html$/,'');
  if(path.includes('/coursework/')) return 'course';
  if(path.includes('/case/')) return 'case';
  if(path.includes('/review/')) return 'entry';
  // The earlier front page names its own view. It is at /classic.html, and at /fr/ and the other languages.
  return document.documentElement.dataset.portfolioView||file||'home';
}

// The shared header has a place for the button. The demo pages get one, and pages without a header use their top corner.
function toolbar() {
  const tools=document.querySelector('.header-tools');
  if(tools) return tools;
  const bar=document.querySelector('.portfolio-bar'), box=document.createElement('div');
  if(bar) {
    const theme=bar.querySelector(':scope > .theme-toggle');
    box.className='header-tools';
    if(theme) box.append(theme);
    bar.append(box);
  } else {
    box.className='help-corner';
    document.body.append(box);
  }
  return box;
}

const name=pageName();
// The desk inside Mosaic already has the button of the page around it.
if(name!=='classic'&&window.top===window) mountHelp({tools:toolbar(),scope:()=>name,
  tips:()=>(pages[name]||[]).filter(([,,media])=>!media||matchMedia(media).matches)});
