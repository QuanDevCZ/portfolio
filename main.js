// Topo map behind the page. The layer is fixed and click-through, so the
// cursor is tracked on the window. Elevation labels stay out from under boxes.
if (window.TopoBackground) {
  TopoBackground(document.getElementById('topo-bg'), {
    interval: 0.07,
    speed: 0.6,
    seed: 26,
    labels: true,
    avoid: '.panel, .footer',
    pointerTarget: window,
  });
}

// Staggered fade-up on load
const reveals = document.querySelectorAll('.reveal');
requestAnimationFrame(() => {
  reveals.forEach((el, i) => {
    el.style.transitionDelay = `${i * 60}ms`;
    el.classList.add('in');
  });
});

// Morph buttons (Gabriel style): button pulses into a black circle with an X
// and opens its panel. About grows the hero box down; Contact grows socials right.
const morphs = [
  { btn: document.querySelector('.about-btn'), panel: document.getElementById('about-panel') },
  { btn: document.querySelector('.contact'),   panel: document.getElementById('socials-row') },
];

function setMorph(m, open) {
  const { btn, panel } = m;
  if (btn.classList.contains('is-open') === open) return;
  btn.classList.toggle('is-open', open);
  btn.setAttribute('aria-expanded', String(open));
  panel.classList.toggle('open', open);
  panel.setAttribute('aria-hidden', String(!open));
  panel.querySelectorAll('a').forEach(a => { a.tabIndex = open ? 0 : -1; });
  // restart the squash-and-settle pulse
  btn.classList.remove('anim-open', 'anim-close');
  void btn.offsetWidth;
  btn.classList.add(open ? 'anim-open' : 'anim-close');
}

const closeAll = () => morphs.forEach(m => setMorph(m, false));

// Nav "about": scroll to the top and open the About panel (same as its button).
document.querySelector('.nav-about').addEventListener('click', e => {
  e.preventDefault();
  e.stopPropagation(); // the click-outside handler below would close it again
  window.scrollTo({ top: 0 });
  setMorph(morphs[1], false);
  setMorph(morphs[0], true);
});

morphs.forEach(m => {
  m.btn.addEventListener('click', e => {
    e.stopPropagation();
    const willOpen = !m.btn.classList.contains('is-open');
    morphs.forEach(o => { if (o !== m) setMorph(o, false); });
    setMorph(m, willOpen);
  });
});

// Project sheet: "About" on a card (or a click on the card itself) opens that
// project's story in one shared <dialog>. data-about points at a <template>, or
// for OOS at the Client work article, so its story is written only once.
const sheet = document.getElementById('project-sheet');
const sheetBody = sheet.querySelector('.sheet-body');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
let sheetTimer = 0;
let sheetOpener = null; // the card's About button: focus goes back there on close

function openSheet(card) {
  const src = document.querySelector(card.dataset.about);
  if (!src) return;
  clearTimeout(sheetTimer);
  sheetBody.replaceChildren(src.content ? src.content.cloneNode(true) : src.cloneNode(true));
  const title = sheetBody.querySelector('.row-title');
  sheet.setAttribute('aria-label', title ? title.textContent : 'Project');
  closeAll();
  sheetOpener = card.querySelector('.about-project');
  if (!sheet.open) sheet.showModal(); // focuses the close button
  sheetBody.scrollTop = 0;
  void sheet.offsetWidth; // commit the hidden start state, so the fade-in always runs
  sheet.classList.add('is-open');
}

// Fade + slide out first, then really close. Reduced motion has no transition to wait for.
function closeSheet() {
  if (!sheet.open) return;
  sheet.classList.remove('is-open');
  clearTimeout(sheetTimer);
  if (reduceMotion.matches) { sheet.close(); return; }
  sheetTimer = setTimeout(() => sheet.close(), 320);
}

document.querySelectorAll('.project[data-about]').forEach(card => {
  card.querySelector('.about-project').addEventListener('click', () => openSheet(card));
  card.addEventListener('click', e => { if (!e.target.closest('a, button')) openSheet(card); });
});
sheet.querySelector('.sheet-close').addEventListener('click', closeSheet);
sheet.addEventListener('cancel', e => { e.preventDefault(); closeSheet(); }); // Esc
sheet.addEventListener('click', e => { if (e.target === sheet) closeSheet(); }); // the dimmed backdrop
sheet.addEventListener('close', () => {
  sheet.classList.remove('is-open');
  sheetBody.replaceChildren();
  if (sheetOpener) sheetOpener.focus({ preventScroll: true });
});

// Contact form: sent through Web3Forms (free, delivers to my Gmail), so the
// visitor stays on the page. Until the key is set, or if the request fails,
// fall back to opening the visitor's email app with the message filled in.
const WEB3FORMS_KEY = '210d36cd-b5fd-4887-b3a3-edde5bdd6c72'; // public by design: only delivers to my inbox
const CONTACT_EMAIL = 'nguyenhonza1301@gmail.com';
const form = document.getElementById('contact-form');
const statusEl = form.querySelector('.form-status');
const submitBtn = form.querySelector('button[type="submit"]');

function setStatus(text, ok = false) {
  statusEl.textContent = text;
  statusEl.classList.toggle('ok', ok);
}

async function sendViaWeb3Forms(f) {
  const { name, email, message, botcheck } = f.elements;
  const res = await fetch('https://api.web3forms.com/submit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      access_key: WEB3FORMS_KEY,
      subject: `Portfolio message from ${name.value.trim()}`,
      from_name: 'Portfolio',
      name: name.value.trim(),
      email: email.value.trim(),
      message: message.value.trim(),
      botcheck: botcheck.checked,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.message || `HTTP ${res.status}`);
}

function mailtoFromForm(f) {
  const { name: n, email: em, message: msg } = f.elements;
  const name = n.value.trim();
  const email = em.value.trim();
  const message = msg.value.trim();
  const subject = `Portfolio message from ${name}`;
  const body = `${message}\n\n${name}\n${email}`;
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

form.addEventListener('submit', async e => {
  e.preventDefault();
  if (!form.reportValidity()) return;
  if (!WEB3FORMS_KEY) { window.location.href = mailtoFromForm(form); return; }

  submitBtn.disabled = true;
  setStatus('Sending…');
  try {
    await sendViaWeb3Forms(form);
    form.reset();
    setStatus("Thanks, your message is on its way. I'll reply soon.", true);
  } catch {
    setStatus('Could not send right now. Opening your email app instead.');
    window.location.href = mailtoFromForm(form);
  } finally {
    submitBtn.disabled = false;
  }
});

// Click outside an open panel, or Esc, closes everything
document.addEventListener('click', e => {
  if (!e.target.closest('.about-panel, .socials-row')) closeAll();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeAll();
});

// Testimonials carousel: the active slide sits centred, neighbours peek in blurred.
// Arrows loop through the slides and stay disabled while there is only one.
(() => {
  const root = document.getElementById('testimonials');
  if (!root) return;
  const viewport = root.querySelector('.t-viewport');
  const track = root.querySelector('.t-track');
  const slides = [...track.children];
  const prev = root.querySelector('.t-prev');
  const next = root.querySelector('.t-next');
  let index = 0;

  function show(i) {
    index = (i + slides.length) % slides.length;
    slides.forEach((s, n) => {
      s.classList.toggle('is-active', n === index);
      s.setAttribute('aria-hidden', String(n !== index));
    });
    const s = slides[index];
    const x = viewport.clientWidth / 2 - (s.offsetLeft + s.offsetWidth / 2);
    track.style.transform = `translateX(${x}px)`;
  }

  const single = slides.length < 2;
  prev.disabled = next.disabled = single;
  viewport.classList.toggle('is-multi', !single);
  prev.addEventListener('click', () => show(index - 1));
  next.addEventListener('click', () => show(index + 1));
  slides.forEach((s, n) => s.addEventListener('click', () => { if (n !== index) show(n); }));
  root.addEventListener('keydown', e => {
    if (single) return;
    if (e.key === 'ArrowLeft') show(index - 1);
    if (e.key === 'ArrowRight') show(index + 1);
  });
  window.addEventListener('resize', () => show(index));
  show(0);
})();
