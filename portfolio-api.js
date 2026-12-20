// Shared by text and voice. Only topic IDs carry over between questions in this tab.
const endpoint = 'https://shubhankar-portfolio-chat.desk-7e5ecf24.workers.dev/say';
let topics = [];
let visitor = crypto.randomUUID();
try {
  const key = 'portfolio-chat-day';
  const day = new Date().toISOString().slice(0, 10);
  const saved = localStorage.getItem(key)?.split('/');
  if (saved?.[0] === day && /^[a-f0-9-]{36}$/.test(saved[1])) visitor = saved[1];
  else localStorage.setItem(key, day + '/' + visitor);
} catch { /* Session-only ID when storage is disabled. */ }

export async function askPortfolio(text) {
  const response = await fetch(endpoint, {
    method: 'POST', headers: {'Content-Type': 'application/json'},
    credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(15000),
    body: JSON.stringify({text, visitor, topics})
  });
  if (!response.ok) throw Error('Assistant unavailable');
  const {kind, reply, sources} = await response.json();
  if (kind === 'fallback' || !reply || !Array.isArray(sources)) throw Error('Use local answers');
  topics = sources.map(s => s.id).filter(Boolean);
  return {
    reply,
    links: sources.filter(s => /^\/(\?view=classic)?#[a-z/]+$/.test(s.path)).map(s => {
      const a = document.createElement('a');
      a.href = s.path;
      a.textContent = s.label + ' →';
      return a;
    })
  };
}
