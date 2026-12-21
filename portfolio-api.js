// Shared by text and voice. Only topic IDs carry over between questions in this tab.
const worker = 'https://shubhankar-portfolio-chat.desk-7e5ecf24.workers.dev';
const endpoint = worker + '/say';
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

// The form posts directly to the private inbox, independently of chat.
export function wireContactForm(form) {
  const {name, email, message, company} = form.elements;
  const fields = {name, email, message};
  const status = form.querySelector('.contact-status');
  const submit = form.querySelector('.contact-submit');

  function fieldError(field, text) {
    field.closest('.contact-field').querySelector('.contact-field__error').textContent = text;
    if (text) field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
  }
  for (const field of Object.values(fields)) field.addEventListener('input', () => {
    fieldError(field, '');
    status.textContent = '';
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled) return;
    submit.disabled = true;
    submit.textContent = 'Sending…';
    for (const field of Object.values(fields)) field.readOnly = true;
    status.textContent = '';
    try {
      const response = await fetch(worker + '/contact', {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(15000),
        body: JSON.stringify({name: name.value.trim(), email: email.value.trim(),
          message: message.value.trim(), company: company.value})
      });
      const data = await response.json();
      if (response.status === 201 && data.ok === true) {
        form.reset();
        status.textContent = 'Thanks, your message was sent.';
      } else {
        for (const [key, field] of Object.entries(fields)) fieldError(field, data.fields?.[key] || '');
        status.textContent = data.error || 'Your message wasn’t sent. Please try again.';
      }
    } catch {
      status.textContent = 'We couldn’t confirm delivery. Please try again or use the email link below.';
    } finally {
      for (const field of Object.values(fields)) field.readOnly = false;
      submit.disabled = false;
      submit.textContent = 'Send message';
      const invalid = form.querySelector('[aria-invalid="true"]');
      if (invalid) invalid.focus();
      else status.scrollIntoView({block: 'nearest'});
    }
  });
  submit.disabled = false;
  form.hidden = false;
}
