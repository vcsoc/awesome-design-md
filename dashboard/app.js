const get = (id) => document.getElementById(id);
const names = {
  airbnb: 'Airbnb', bmw: 'BMW', cal: 'Cal.com', clickhouse: 'ClickHouse',
  elevenlabs: 'ElevenLabs', hashicorp: 'HashiCorp', ibm: 'IBM',
  'linear.app': 'Linear', minimax: 'MiniMax', 'mistral.ai': 'Mistral AI',
  mongodb: 'MongoDB', nvidia: 'NVIDIA', 'opencode.ai': 'OpenCode AI',
  posthog: 'PostHog', runwayml: 'Runway', spacex: 'SpaceX',
  'together.ai': 'Together AI', voltagent: 'VoltAgent', webflow: 'Webflow', 'x.ai': 'xAI',
};
const themeButtons = [...document.querySelectorAll('button[data-theme]')];
const search = get('search');
const menu = get('menu-toggle');
const copy = get('copy-path');
const title = get('design-title');
const path = get('file-path');
const media = matchMedia('(max-width: 760px)');
let designs, current, theme;
let copyAttempt = 0;
let copyTimeout;

function route(slug, mode) {
  return `?${new URLSearchParams({ design: slug, theme: mode })}`;
}

function setMenu(open, focusBack = false) {
  document.body.classList.toggle('nav-open', open);
  menu.setAttribute('aria-expanded', open);
  if (focusBack) menu.focus();
}

function resetCopy(message = '', success = false) {
  clearTimeout(copyTimeout);
  get('copy-status').textContent = message;
  copy.querySelector('use').setAttribute('href', success ? '#check' : '#copy');
  copy.title = success ? 'Path copied' : 'Copy file path';
  if (message) copyTimeout = setTimeout(() => resetCopy(), 3000);
}

function show(design, mode) {
  if (design === current && mode === theme) return;
  if (design !== current) {
    ++copyAttempt;
    resetCopy();
  }
  current = design;
  theme = mode;
  for (const item of designs) {
    item.link.href = route(item.slug, mode);
    if (item === design) item.link.setAttribute('aria-current', 'page');
    else item.link.removeAttribute('aria-current');
  }
  for (const button of themeButtons) {
    button.setAttribute('aria-pressed', button.dataset.theme === mode);
  }
  const src = `./previews/${encodeURIComponent(design.slug)}/preview${mode === 'dark' ? '-dark' : ''}.html`;
  title.textContent = design.name;
  document.title = `${design.name} | Design Archive`;
  get('design-number').textContent = `${design.number} / ${designs.length}`;
  path.textContent = design.path;
  get('source-path').hidden = false;
  const external = get('open-preview');
  external.href = src;
  external.hidden = false;
  get('preview-label').textContent = `${design.slug} / ${mode} preview`;
  get('preview-window').dataset.theme = mode;
  // A fresh frame keeps preview swaps out of browser Back/Forward history.
  const previous = get('preview');
  const frame = previous.cloneNode(false);
  frame.title = `${design.name} ${mode} preview`;
  frame.src = src;
  previous.replaceWith(frame);
}

function readRoute() {
  const params = new URLSearchParams(location.search);
  show(designs.find(({ slug }) => slug === params.get('design')) ??
    designs.find(({ slug }) => slug === 'claude') ?? designs[0],
  params.get('theme') === 'dark' ? 'dark' : 'light');
}

function select(design, mode) {
  if (design === current && mode === theme) return;
  history.pushState(null, '', route(design.slug, mode));
  show(design, mode);
}

function filter() {
  const query = search.value.trim().toLowerCase();
  let visible = 0;
  for (const design of designs) {
    const match = `${design.name} ${design.slug}`.toLowerCase().includes(query);
    design.link.parentElement.hidden = !match;
    if (match) ++visible;
  }
  get('result-count').textContent = `${visible} / ${designs.length}`;
  get('no-matches').hidden = visible > 0;
}

async function start() {
  const response = await fetch('./catalog.json');
  if (!response.ok) throw new Error('Unable to load catalog');
  designs = (await response.json()).map(({ slug, path }) => ({
    slug, path, name: names[slug] ?? slug.charAt(0).toUpperCase() + slug.slice(1),
  })).sort((a, b) => a.name.localeCompare(b.name, 'en'));
  if (!designs.length) throw new Error('Catalog is empty');
  const list = get('design-list');
  designs.forEach((design, index) => {
    const entry = document.createElement('li');
    const marker = document.createElement('span');
    design.number = String(index + 1).padStart(2, '0');
    marker.className = 'nav-number';
    marker.textContent = design.number;
    marker.setAttribute('aria-hidden', 'true');
    const link = design.link = document.createElement('a');
    link.append(marker, design.name);
    link.addEventListener('click', (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      select(design, theme);
      if (media.matches) {
        setMenu(false);
        title.focus();
      }
    });
    entry.append(link);
    list.append(entry);
  });
  filter();
  readRoute();
  designs.find(({ link }) => link.hasAttribute('aria-current')).link.scrollIntoView({ block: 'nearest' });
  search.addEventListener('input', filter);
  addEventListener('popstate', readRoute);
  for (const button of themeButtons) {
    button.addEventListener('click', () => select(current, button.dataset.theme));
  }
}

menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
media.addEventListener('change', () => setMenu(false));
get('sidebar').addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && media.matches) setMenu(false, true);
});

copy.addEventListener('click', async () => {
  const attempt = ++copyAttempt;
  const value = current.path;
  try {
    await navigator.clipboard.writeText(value);
    if (attempt === copyAttempt) resetCopy('Copied', true);
  } catch {
    if (attempt !== copyAttempt) return;
    // Clipboard permissions are browser-controlled; select the path for manual copy.
    const selection = getSelection();
    const range = document.createRange();
    range.selectNodeContents(path);
    selection.removeAllRanges();
    selection.addRange(range);
    resetCopy('Path selected. Use your copy shortcut.');
  }
});

start().catch(() => {
  get('load-error').textContent = 'Could not load designs. Start the local server with python3 dashboard/serve.py.';
  get('load-error').hidden = false;
});
