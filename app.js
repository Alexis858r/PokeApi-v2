'use strict';

const BASE_URL  = 'https://pokeapi.co/api/v2';
const PAGE_SIZE = 24;

// ── Estado ────────────────────────────────────────────────────
let allPokemon  = [];
let filtered    = [];
let currentPage = 1;
let searchQuery = '';

// ── Referencias ───────────────────────────────────────────────
const grid        = document.getElementById('pokemonGrid');
const loader      = document.getElementById('loader');
const errorBox    = document.getElementById('errorBox');
const searchInput = document.getElementById('searchInput');
const typeFilter  = document.getElementById('typeFilter');
const pagination  = document.getElementById('pagination');
const modal       = document.getElementById('detailModal');
const modalContent= document.getElementById('modalContent');
const modalClose  = document.getElementById('modalClose');

// ── Utilidades ────────────────────────────────────────────────
async function apiFetch(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

function idFromUrl(url) {
  const parts = url.split('/').filter(Boolean);
  return parseInt(parts[parts.length - 1], 10);
}

function formatId(id) {
  return '#' + String(id).padStart(3, '0');
}

function showLoader(show) {
  loader.classList.toggle('hidden', !show);
}

function showError(msg) {
  errorBox.textContent = msg;
  errorBox.classList.add('visible');
}

function clearError() {
  errorBox.textContent = '';
  errorBox.classList.remove('visible');
}

// ── Inicio ────────────────────────────────────────────────────
async function init() {
  showLoader(true);
  clearError();
  try {
    const data = await apiFetch(`${BASE_URL}/pokemon?limit=898&offset=0`);
    allPokemon = data.results;
    filtered   = [...allPokemon];
    await loadTypes();
    renderPage(1);
  } catch {
    showError('No se pudo conectar con la PokeAPI. Verifica tu conexión.');
  } finally {
    showLoader(false);
  }
}

async function loadTypes() {
  try {
    const data = await apiFetch(`${BASE_URL}/type`);
    data.results
      .filter(t => !['unknown', 'shadow'].includes(t.name))
      .forEach(t => {
        const opt = document.createElement('option');
        opt.value = t.name;
        opt.textContent = t.name.charAt(0).toUpperCase() + t.name.slice(1);
        typeFilter.appendChild(opt);
      });
  } catch { /* no crítico */ }
}

// ── Renderizado de página ─────────────────────────────────────
async function renderPage(page) {
  currentPage = page;
  showLoader(true);
  clearError();
  grid.innerHTML = '';
  pagination.innerHTML = '';

  const total      = filtered.length;
  const totalPages = Math.ceil(total / PAGE_SIZE);
  const start      = (page - 1) * PAGE_SIZE;
  const slice      = filtered.slice(start, start + PAGE_SIZE);

  if (slice.length === 0) {
    showLoader(false);
    showError('No se encontraron Pokémon.');
    return;
  }

  try {
    const data = await Promise.all(
      slice.map(p => apiFetch(`${BASE_URL}/pokemon/${idFromUrl(p.url)}`))
    );

    // Requisito 2: construcción dinámica del DOM
    data.forEach((poke, i) => {
      const card = buildCard(poke);
      grid.appendChild(card);

      // Requisito 3: animación con transform + opacity
      requestAnimationFrame(() => {
        setTimeout(() => card.classList.add('visible'), i * 40);
      });
    });

    buildPagination(totalPages);
  } catch {
    showError('Error al cargar los Pokémon. Intenta de nuevo.');
  } finally {
    showLoader(false);
  }
}

// ── Construcción de tarjetas ──────────────────────────────────
function buildCard(poke) {
  const card = document.createElement('article');
  card.className = 'poke-card';

  const img = document.createElement('img');
  img.src = poke.sprites.other['official-artwork'].front_default
            ?? poke.sprites.front_default;
  img.alt = poke.name;
  img.loading = 'lazy';

  const num = document.createElement('p');
  num.className = 'num';
  num.textContent = formatId(poke.id);

  const name = document.createElement('p');
  name.className = 'name';
  name.textContent = poke.name;

  const types = document.createElement('div');
  types.className = 'poke-types';
  poke.types.forEach(t => {
    const badge = document.createElement('span');
    badge.className = `type-badge type-${t.type.name}`;
    badge.textContent = t.type.name;
    types.appendChild(badge);
  });

  card.appendChild(img);
  card.appendChild(num);
  card.appendChild(name);
  card.appendChild(types);

  card.addEventListener('click', () => openModal(poke.id));
  return card;
}

// ── Paginación ────────────────────────────────────────────────
function buildPagination(totalPages) {
  if (totalPages <= 1) return;

  const prev = document.createElement('button');
  prev.className = 'page-btn';
  prev.textContent = '← Anterior';
  prev.disabled = currentPage === 1;
  prev.addEventListener('click', () => renderPage(currentPage - 1));

  const info = document.createElement('span');
  info.className = 'page-info';
  info.textContent = `Página ${currentPage} de ${totalPages}`;

  const next = document.createElement('button');
  next.className = 'page-btn';
  next.textContent = 'Siguiente →';
  next.disabled = currentPage === totalPages;
  next.addEventListener('click', () => renderPage(currentPage + 1));

  pagination.appendChild(prev);
  pagination.appendChild(info);
  pagination.appendChild(next);
}

// ── Modal ─────────────────────────────────────────────────────
// Requisito 4: Mecanismo híbrido opacity + visibility
async function openModal(pokeId) {
  modalContent.innerHTML = '<p style="color:var(--muted);text-align:center;padding:2rem">Cargando...</p>';
  modal.classList.add('open');
  document.body.style.overflow = 'hidden';

  try {
    const [poke, species] = await Promise.all([
      apiFetch(`${BASE_URL}/pokemon/${pokeId}`),
      apiFetch(`${BASE_URL}/pokemon-species/${pokeId}`)
    ]);
    modalContent.innerHTML = '';
    buildModalContent(poke, species);

    requestAnimationFrame(() => {
      setTimeout(() => {
        document.querySelectorAll('.stat-bar-fill')
          .forEach(bar => bar.classList.add('animated'));
      }, 150);
    });
  } catch {
    modalContent.innerHTML = '<p style="color:var(--red);text-align:center;padding:2rem">Error al cargar los detalles.</p>';
  }
}

function buildModalContent(poke, species) {
  // Header
  const header = document.createElement('div');
  header.className = 'modal-pokemon-header';

  const img = document.createElement('img');
  img.className = 'modal-img';
  img.src = poke.sprites.other['official-artwork'].front_default ?? poke.sprites.front_default;
  img.alt = poke.name;

  const info = document.createElement('div');

  const num = document.createElement('p');
  num.className = 'modal-number';
  num.textContent = formatId(poke.id);

  const title = document.createElement('h2');
  title.id = 'modalTitle';
  title.textContent = poke.name;

  const types = document.createElement('div');
  types.className = 'modal-types';
  poke.types.forEach(t => {
    const badge = document.createElement('span');
    badge.className = `type-badge type-${t.type.name}`;
    badge.textContent = t.type.name;
    types.appendChild(badge);
  });

  info.appendChild(num);
  info.appendChild(title);
  info.appendChild(types);
  header.appendChild(img);
  header.appendChild(info);

  // Info grid
  const infoGrid = document.createElement('div');
  infoGrid.className = 'modal-info-grid';

  [
    { label: 'Altura',      value: `${(poke.height / 10).toFixed(1)} m` },
    { label: 'Peso',        value: `${(poke.weight / 10).toFixed(1)} kg` },
    { label: 'Exp. Base',   value: poke.base_experience ?? 'N/A' },
    { label: 'Generación',  value: species.generation?.name?.replace('generation-', 'Gen. ').toUpperCase() ?? 'N/A' },
  ].forEach(({ label, value }) => {
    const box = document.createElement('div');
    box.className = 'info-item';
    box.innerHTML = `<span class="info-label">${label}</span><span class="info-value">${value}</span>`;
    infoGrid.appendChild(box);
  });

  // Stats
  const statsSection = document.createElement('div');
  statsSection.className = 'modal-stats';
  const statsTitle = document.createElement('h3');
  statsTitle.textContent = 'ESTADÍSTICAS';
  statsSection.appendChild(statsTitle);

  poke.stats.forEach(s => {
    const row = document.createElement('div');
    row.className = 'stat-row';

    const label = document.createElement('span');
    label.className = 'stat-label';
    label.textContent = s.stat.name.replace('-', ' ');

    const barBg = document.createElement('div');
    barBg.className = 'stat-bar-bg';
    const barFill = document.createElement('div');
    barFill.className = 'stat-bar-fill';
    barFill.style.width = `${Math.min((s.base_stat / 255) * 100, 100)}%`;
    barBg.appendChild(barFill);

    const val = document.createElement('span');
    val.className = 'stat-value';
    val.textContent = s.base_stat;

    row.appendChild(label);
    row.appendChild(barBg);
    row.appendChild(val);
    statsSection.appendChild(row);
  });

  // Habilidades
  const abilitiesSection = document.createElement('div');
  abilitiesSection.className = 'modal-abilities';
  const abilitiesTitle = document.createElement('h3');
  abilitiesTitle.textContent = 'HABILIDADES';
  const abilitiesList = document.createElement('div');
  abilitiesList.className = 'abilities-list';

  poke.abilities.forEach(a => {
    const tag = document.createElement('span');
    tag.className = 'ability-tag';
    tag.textContent = a.ability.name.replace('-', ' ') + (a.is_hidden ? ' (oculta)' : '');
    abilitiesList.appendChild(tag);
  });

  abilitiesSection.appendChild(abilitiesTitle);
  abilitiesSection.appendChild(abilitiesList);

  modalContent.appendChild(header);
  modalContent.appendChild(infoGrid);
  modalContent.appendChild(statsSection);
  modalContent.appendChild(abilitiesSection);
}

function closeModal() {
  modal.classList.remove('open');
  document.body.style.overflow = '';
}

modalClose.addEventListener('click', closeModal);
modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

// ── Búsqueda y filtro ─────────────────────────────────────────
let searchTimer = null;
searchInput.addEventListener('input', e => {
  searchQuery = e.target.value.toLowerCase().trim();
  clearTimeout(searchTimer);
  searchTimer = setTimeout(applyFilters, 350);
});

typeFilter.addEventListener('change', async e => {
  const type = e.target.value;
  if (!type) {
    filtered = [...allPokemon];
    applyFilters();
    return;
  }
  showLoader(true);
  try {
    const data = await apiFetch(`${BASE_URL}/type/${type}`);
    const names = new Set(data.pokemon.map(p => p.pokemon.name));
    filtered = allPokemon.filter(p => names.has(p.name));
    applyFilters();
  } catch {
    showError('Error al filtrar por tipo.');
  } finally {
    showLoader(false);
  }
});

function applyFilters() {
  const base = typeFilter.value
    ? filtered
    : [...allPokemon];

  filtered = searchQuery
    ? base.filter(p => p.name.includes(searchQuery) || String(idFromUrl(p.url)).includes(searchQuery))
    : base;

  renderPage(1);
}

// ── Arranque ──────────────────────────────────────────────────
init();