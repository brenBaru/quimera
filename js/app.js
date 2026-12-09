// Quimera — interfaz. Vistas simples renderizadas con plantillas; el estado vive en `ui`.

import { icons } from './ui/icons.js';
import { THEMES, MAX_THEMES, getTheme, campaignThemes, resourceDefs, hasMechanic, themeLabel } from './engine/themes.js';
import { STATS, ARCHETYPES, getArchetype, adjustStat, pointsLeft, hpMax, sanityMax, createCharacter, MIN_CLUES_TO_ACCUSE } from './engine/rules.js';
import { createCampaign, addLog, NARRATION } from './engine/campaign.js';
import { rollDie, OUTCOME_LABEL } from './engine/dice.js';
import { genesis, playTurn, maybeSummarize, accuse } from './oracle/oracle.js';
import { PROVIDERS, resolveSettings, testConnection } from './oracle/providers.js';
import * as store from './storage.js';

const $app = document.getElementById('app');

const ui = {
  view: 'home',
  campaigns: [],
  campaign: null,
  settings: store.loadSettings(),
  draft: null,
  busy: false,
  error: null,
  pendingAction: '',
  input: '',
  sheet: false,
  hideFrom: null, // durante la animación del dado, oculta las entradas posteriores
  rolling: null, // { index, face }
  returnTo: 'home',
  threshold: null, // { state: 'loading' | 'error', message }
  settingsDraft: null,
  testResult: null,
  confirmDelete: null,
  confirmAccuse: null,
  scrollTop: false, // al empezar una partida, mostrar el prólogo desde arriba
};

/** Texto del Oráculo en párrafos (separados por línea en blanco). */
function paragraphs(text) {
  return String(text || '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${esc(p)}</p>`).join('');
}

function narrationSeg(current, action) {
  return `<div class="seg three">${Object.entries(NARRATION).map(([id, n]) =>
    `<button aria-pressed="${id === current}" data-action="${action}" data-id="${id}">${esc(n.label)}</button>`).join('')}</div>
    <span class="help">${esc(NARRATION[current].help)} (${NARRATION[current].words[0]}-${NARRATION[current].words[1]} palabras por escena)</span>`;
}

const SKIN_COLOR = { 'theme-terror': '#0b0a0a', 'theme-scifi': '#061214', 'theme-superv': '#11130e', 'theme-misterio': '#14111a' };
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// ——— utilidades ———
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function ago(ts) {
  const s = Math.round((Date.now() - ts) / 1000);
  if (s < 60) return 'hace un momento';
  const m = Math.round(s / 60);
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? 'ayer' : `hace ${d} días`;
}

let toastTimer;
function toast(msg) {
  const el = document.getElementById('toast');
  el.innerHTML = `<div>${esc(msg)}</div>`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.innerHTML = ''), 2600);
}

function isDemo() {
  return resolveSettings(ui.settings).provider === 'demo';
}

// ——— navegación ———
function go(view, { push = true } = {}) {
  ui.view = view;
  ui.sheet = false;
  if (push) history.pushState({ view }, '');
  render();
  if (view !== 'game') window.scrollTo(0, 0);
}

window.addEventListener('popstate', (e) => {
  const view = e.state?.view || 'home';
  if (view === 'game' && !ui.campaign) return go('home', { push: false });
  if (ui.sheet) { ui.sheet = false; render(); return; }
  if (view === 'home') refreshHome();
  go(view, { push: false });
});

async function refreshHome() {
  ui.campaigns = await store.listCampaigns();
  if (ui.view === 'home') render();
}

// ——— vistas ———
function viewHome() {
  const active = ui.campaigns.find((c) => c.status === 'activa');
  const others = ui.campaigns.filter((c) => c !== active);
  const notice = isDemo()
    ? `<div class="notice"><span>${icons.moon}</span><span>Estás en <b>modo demo</b>: una historia guionada para probar. Para que el Oráculo invente historias de verdad, configurá una IA gratuita en <button class="btn" style="min-height:32px;padding:0 10px;font-size:13px" data-action="settings">Ajustes</button></span></div>`
    : '';
  const hero = active
    ? `<button class="card card-hero" data-action="open" data-id="${esc(active.id)}">
        <div class="row-between"><span class="badge">Tu turno</span><span class="small muted">Guardado ${esc(ago(active.updatedAt))}</span></div>
        <div class="title">${esc(active.title)}</div>
        <div class="small muted">${esc(themeLabel(active))} · ${esc(active.character.name)}, ${esc(active.character.archetypeLabel)}</div>
        <div class="progress"><span style="width:${Math.min(100, Math.round((active.turn / 25) * 100))}%"></span></div>
        <div class="row-between small muted"><span>Escena ${active.turn + 1}${active.scene ? ' · ' + esc(active.scene) : ''}</span><span>Solitario</span></div>
      </button>`
    : '';
  const list = others.length
    ? others.map((c) => `
      <div class="list-item">
        <button class="meta" style="background:none;border:0;padding:0;text-align:left;color:inherit" data-action="open" data-id="${esc(c.id)}">
          <strong>${esc(c.title)}</strong>
          <span class="small muted">${esc(themeLabel(c))} · ${c.status === 'terminada' ? esc(c.ending?.title || 'Terminada') : 'Escena ' + (c.turn + 1)} · ${esc(ago(c.updatedAt))}</span>
        </button>
        ${ui.confirmDelete === c.id
          ? `<button class="btn btn-danger" style="min-height:40px;padding:0 12px;font-size:13px" data-action="delete" data-id="${esc(c.id)}">¿Borrar?</button>`
          : `<button class="icon-btn" data-action="delete" data-id="${esc(c.id)}" aria-label="Borrar ${esc(c.title)}">${icons.trash}</button>`}
      </div>`).join('')
    : `<div class="empty">${active ? 'No hay otras campañas.' : 'Todavía no hay campañas. Empezá una nueva aventura.'}</div>`;

  return `<div class="screen">
    <header class="topbar"><div class="wordmark">QUIMERA</div>
      <button class="icon-btn bordered" data-action="settings" aria-label="Ajustes">${icons.gear}</button></header>
    <main class="content">
      ${notice}
      ${active ? '<div class="label">Continuar</div>' + hero : ''}
      <div class="grid-2">
        <button class="tile primary" data-action="new">${icons.plus}<strong>Nueva aventura</strong><span>Elegí temática y personaje</span></button>
        <label class="tile dashed" style="cursor:pointer">${icons.upload}<strong>Importar partida</strong><span>Archivo .json exportado</span>
          <input type="file" accept="application/json,.json" class="sr-only" data-action="import"></label>
      </div>
      <div class="label">Tus campañas</div>
      <div class="stack">${list}</div>
    </main>
  </div>`;
}

function newDraft() {
  const arch = ARCHETYPES[0];
  return {
    themes: ['terror'],
    rulesMode: 'estricto',
    narration: 'normal',
    seed: '',
    seedPlaceholder: pick(THEMES.terror.seedExamples),
    name: '',
    archetype: arch.id,
    stats: { ...arch.stats },
    bgQuestion: '',
    bgFor: '',
    background: '',
  };
}

function viewNew() {
  const d = ui.draft;
  const chosen = d.themes.map(getTheme);
  const chips = Object.values(THEMES).map((t) => {
    if (!t.enabled) return `<button class="chip" disabled aria-pressed="false">${esc(t.label)} <span class="soon">pronto</span></button>`;
    const i = d.themes.indexOf(t.id);
    const full = i === -1 && d.themes.length >= MAX_THEMES;
    return `<button class="chip" aria-pressed="${i !== -1}" data-action="theme" data-id="${t.id}" ${full ? 'aria-disabled="true"' : ''}>${i !== -1 ? `<span class="order">${i + 1}</span>` : ''}${esc(t.label)}</button>`;
  }).join('');
  const mech = chosen.flatMap((t) => t.mechanics.map((m) => ({ ...m, theme: t.label })));
  return `<div class="screen">
    <header class="topbar"><button class="icon-btn" data-action="home" aria-label="Volver">${icons.back}</button><h1>Nueva aventura</h1></header>
    <main class="content">
      <div class="stack">
        <div class="row-between"><span class="label">Temáticas</span><span class="small muted">Elegí hasta ${MAX_THEMES}</span></div>
        <div class="chips">${chips}</div>
        <span class="help">La <b>1</b> es la principal: define la estética de la partida (${esc(chosen[0].label)}). Las demás suman sus mecánicas a la historia.</span>
      </div>
      <div class="card stack">
        <strong style="font-size:14px">Mecánicas que se activan</strong>
        <div class="mechanics">${mech.map((m) => `<div><span><b>${esc(m.label)}</b> <span class="muted">· ${esc(m.desc)}</span></span></div>`).join('')}</div>
      </div>
      <div class="field">
        <label for="seed">Idea para la historia (opcional)</label>
        <textarea id="seed" class="textarea" data-bind="seed" maxlength="400" placeholder="${esc(d.seedPlaceholder)}">${esc(d.seed)}</textarea>
        <span class="help">Dejalo vacío y el Oráculo te sorprende${isDemo() && (d.themes.length > 1 || d.themes[0] !== 'terror') ? '. <b>Ojo:</b> el modo demo siempre juega la misma historia de terror y solo le suma las mecánicas; para historias nuevas configurá la IA en Ajustes' : ''}.</span>
      </div>
      <div class="stack">
        <span class="label">Estilo de reglas</span>
        <div class="seg">
          <button aria-pressed="${d.rulesMode === 'narrativo'}" data-action="rules" data-id="narrativo">Narrativo</button>
          <button aria-pressed="${d.rulesMode === 'estricto'}" data-action="rules" data-id="estricto">Estricto (dados)</button>
        </div>
        <span class="help">${d.rulesMode === 'estricto' ? 'La app tira los dados en cada acción con riesgo.' : 'Pocas tiradas, solo en momentos decisivos.'}</span>
      </div>
      <div class="stack">
        <span class="label">Extensión de la narración</span>
        ${narrationSeg(d.narration, 'narration')}
      </div>
    </main>
    <div class="footer-bar"><button class="btn btn-primary btn-block" data-action="to-character">Siguiente: tu personaje</button></div>
  </div>`;
}

function viewCharacter() {
  const d = ui.draft;
  const left = pointsLeft(d.archetype, d.stats);
  const base = getArchetype(d.archetype).stats;
  return `<div class="screen">
    <header class="topbar"><button class="icon-btn" data-action="back-new" aria-label="Volver">${icons.back}</button><h1>Tu personaje</h1></header>
    <main class="content">
      <div class="field">
        <label for="cname">Nombre</label>
        <input id="cname" class="input name" data-bind="name" maxlength="40" value="${esc(d.name)}" placeholder="Ana Ferreyra" autocomplete="off">
      </div>
      <div class="stack">
        <span class="label">Especialidad</span>
        <div class="arch-grid">${ARCHETYPES.map((a) => `<button aria-pressed="${a.id === d.archetype}" data-action="arch" data-id="${a.id}">${esc(a.label)}</button>`).join('')}</div>
        <span class="help">Empezás con: ${esc([...new Set([...getArchetype(d.archetype).items, ...d.themes.flatMap((id) => THEMES[id].items || [])])].join(', '))}.</span>
      </div>
      <div class="stack">
        <div class="row-between"><span class="label">Atributos</span><span class="small" style="color:#f0c46a">${left} ${left === 1 ? 'punto libre' : 'puntos libres'}</span></div>
        <div class="card stack" style="gap:8px">
          ${STATS.map((s) => `<div class="stat-line">
            <span class="name">${esc(s.label)}<small>${esc(s.hint)}</small></span>
            <button class="step" data-action="stat" data-id="${s.id}" data-delta="-1" aria-label="Restar ${esc(s.label)}" ${d.stats[s.id] <= base[s.id] ? 'disabled' : ''}>−</button>
            <span class="val">${d.stats[s.id]}</span>
            <button class="step" data-action="stat" data-id="${s.id}" data-delta="1" aria-label="Sumar ${esc(s.label)}" ${left <= 0 || d.stats[s.id] >= 5 ? 'disabled' : ''}>+</button>
          </div>`).join('')}
          <div class="derived"><span>Vida: ${hpMax(d.stats)}</span>${d.themes.includes('terror') ? `<span>Cordura: ${sanityMax(d.stats)}</span>` : ''}<span>Tirada: d20 + atributo</span></div>
        </div>
      </div>
      <div class="field">
        <label for="bg">${esc(d.bgQuestion)}</label>
        <textarea id="bg" class="textarea" data-bind="background" maxlength="400" placeholder="El Oráculo usa tu respuesta para tejer la historia.">${esc(d.background)}</textarea>
      </div>
    </main>
    <div class="footer-bar"><button class="btn btn-primary btn-block" data-action="cross">Cruzar el umbral</button></div>
  </div>`;
}

function renderEntry(e, i, log) {
  switch (e.t) {
    case 'oracle': {
      const prev = log[i - 1];
      const speaker = !prev || prev.t === 'player' ? '<div class="speaker">El Oráculo</div>' : '';
      return `${speaker}<div class="entry-oracle${e.setup ? ' setup' : ''}">${paragraphs(e.text)}</div>`;
    }
    case 'prologue':
      return `<section class="prologue" aria-label="Prólogo"><div class="label">Prólogo</div>${paragraphs(e.text)}</section>`;
    case 'chapter':
      return `<div class="chapter-card" role="heading" aria-level="2"><span>Capítulo ${e.n}</span><strong>${esc(e.title)}</strong></div>`;
    case 'player':
      return `<div class="entry-player">${esc(e.text)}</div>`;
    case 'roll': {
      const rolling = ui.rolling && ui.rolling.index === i;
      const statLabel = STATS.find((s) => s.id === e.stat)?.label || e.stat;
      const face = rolling ? ui.rolling.face : e.die;
      const result = rolling
        ? '<span class="muted">tirando…</span>'
        : `d20 ${e.die} + ${esc(statLabel)} ${e.mod} = <b>${e.total}</b> · <span class="outcome-${e.outcome}">${esc(OUTCOME_LABEL[e.outcome])}</span>`;
      return `<div class="roll" role="status"><div class="die${rolling ? ' rolling' : ''}">${face}</div>
        <div class="info"><small>${esc(statLabel)} · dificultad ${e.difficulty}${e.reason ? ' · ' + esc(e.reason) : ''}</small><span>${result}</span></div></div>`;
    }
    case 'effects':
      return `<div class="entry-effects">${e.items.map((x) => {
        const cls = /^(−|Perdiste|Estado)/.test(x) ? 'neg' : /^(\+|Conseguiste|Nueva pista|Ya no)/.test(x) ? 'pos' : '';
        return `<span class="${cls}">${esc(x)}</span>`;
      }).join('')}</div>`;
    case 'system':
      return `<div class="entry-system">${esc(e.text)}</div>`;
    case 'ending':
      return `<div class="ending"><h2>${esc(e.title)}</h2>${e.text ? `<p>${esc(e.text)}</p>` : ''}
        <div class="grid-2" style="margin-top:6px"><button class="btn" data-action="export">${icons.download} Exportar</button><button class="btn btn-primary" data-action="home">A la mesa</button></div></div>`;
    default:
      return '';
  }
}

function viewGame() {
  const c = ui.campaign;
  const ch = c.character;
  const pct = (a, b) => Math.max(0, Math.min(100, Math.round((a / b) * 100)));
  const visible = ui.hideFrom == null ? c.log : c.log.slice(0, ui.hideFrom);
  const active = c.status === 'activa';

  const thinking = ui.busy && ui.hideFrom == null
    ? '<div class="thinking" role="status"><i></i><i></i><i></i><span>El Oráculo piensa…</span></div>' : '';
  const error = ui.error
    ? `<div class="error-box" role="alert"><span>${esc(ui.error.message)}</span>
        <div style="display:flex;gap:8px">${ui.error.retryable ? '<button class="btn" data-action="retry">Reintentar</button>' : ''}
        ${/Ajustes/.test(ui.error.message) || !ui.error.retryable ? '<button class="btn" data-action="settings">Ajustes</button>' : ''}</div></div>`
    : '';

  const suggestions = active && !ui.busy && c.suggestions.length
    ? `<div class="suggest">${c.suggestions.map((s) => `<button data-action="suggest" data-text="${esc(s)}">${esc(s)}</button>`).join('')}</div>` : '';

  const composer = active
    ? `<form class="composer" data-action="send-form">
        <button type="button" class="icon-btn bordered" data-action="free-roll" aria-label="Tirar un d20 libre" ${ui.busy ? 'disabled' : ''}>${icons.dice}</button>
        <label for="action" class="sr-only">Tu acción</label>
        <textarea id="action" rows="1" data-bind-ui="input" placeholder="¿Qué hacés?" maxlength="500" ${ui.busy ? 'disabled' : ''}>${esc(ui.input)}</textarea>
        <button type="submit" class="send" aria-label="Enviar acción" ${ui.busy ? 'disabled' : ''}>${icons.send}</button>
      </form>` : '';

  return `<div class="game">
    <header class="topbar">
      <button class="icon-btn" data-action="home" aria-label="Volver a la mesa">${icons.back}</button>
      <div class="game-title"><strong>${esc(c.title)}</strong><span>${c.bible.acts?.length ? `Cap. ${c.chapter + 1} · ` : ''}Escena ${c.turn + 1}${c.scene ? ' · ' + esc(c.scene) : ''} · Guardado</span></div>
      ${c.mystery && active ? `<button class="icon-btn bordered" data-action="sheet" aria-label="Tablero de sospechosos">${icons.board}</button>` : ''}
      <button class="icon-btn" data-action="sheet" aria-label="Personaje, inventario y opciones">${icons.menu}</button>
    </header>
    <div class="bars">
      <div class="bar${ch.hp <= 3 ? ' low' : ''}"><span class="k">Vida</span><span class="v">${ch.hp} / ${ch.hpMax}</span><div class="track"><span style="width:${pct(ch.hp, ch.hpMax)}%"></span></div></div>
      ${hasMechanic(c, 'cordura') ? `<div class="bar warn${ch.sanity <= 3 ? ' low' : ''}"><span class="k">Cordura</span><span class="v">${ch.sanity} / ${ch.sanityMax}</span><div class="track"><span style="width:${pct(ch.sanity, ch.sanityMax)}%"></span></div></div>` : ''}
      ${resourceDefs(c).map((r) => {
        const v = c.resources[r.id] ?? r.start;
        return `<div class="bar${pct(v, r.max) <= 20 ? ' low' : ''}"><span class="k">${esc(r.label)}</span><span class="v">${v}${r.unit ? esc(r.unit) : ' / ' + r.max}</span><div class="track"><span style="width:${pct(v, r.max)}%"></span></div></div>`;
      }).join('')}
      ${c.mystery ? `<div class="bar"><span class="k">Pistas</span><span class="v">${c.clues.length}${c.mystery.accused ? '' : c.clues.length < MIN_CLUES_TO_ACCUSE ? ` / ${MIN_CLUES_TO_ACCUSE}` : ' · podés acusar'}</span><div class="track"><span style="width:${pct(Math.min(c.clues.length, MIN_CLUES_TO_ACCUSE), MIN_CLUES_TO_ACCUSE)}%"></span></div></div>` : ''}
    </div>
    <div class="log" id="log" aria-live="polite">${visible.map((e, i) => renderEntry(e, i, c.log)).join('')}${thinking}${error}</div>
    ${suggestions}
    ${composer}
  </div>
  ${ui.sheet ? viewSheet() : ''}`;
}

function viewSheet() {
  const c = ui.campaign;
  const ch = c.character;
  return `<div class="sheet-backdrop" data-action="close-sheet">
    <div class="sheet" role="dialog" aria-modal="true" aria-label="Personaje y opciones" data-stop>
      <div class="grip"></div>
      <div class="stack">
        <h2>${esc(ch.name)}</h2>
        <span class="small muted">${esc(ch.archetypeLabel)} · ${STATS.map((s) => `${esc(s.label)} ${ch.stats[s.id]}`).join(' · ')}</span>
        ${ch.conditions?.length ? `<span class="small">Estados: ${esc(ch.conditions.join(', '))}</span>` : ''}
      </div>
      <div class="stack"><span class="label">Inventario</span>
        ${c.inventory.length ? `<ul>${c.inventory.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : '<span class="small muted">Nada.</span>'}</div>
      ${viewBoard()}
      ${viewStory()}
      <div class="stack"><span class="label">Pistas</span>
        ${c.clues.length ? `<ul>${c.clues.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : '<span class="small muted">Todavía ninguna.</span>'}</div>
      ${c.bible.premise ? `<div class="stack"><span class="label">Premisa</span><span class="small">${esc(c.bible.premise)}</span></div>` : ''}
      <div class="grid-2">
        <button class="btn" data-action="export">${icons.download} Exportar</button>
        <button class="btn" data-action="settings">Ajustes</button>
      </div>
      <button class="btn btn-block" data-action="close-sheet">Cerrar</button>
    </div>
  </div>`;
}

function viewBoard() {
  const c = ui.campaign;
  const m = c.mystery;
  if (!m) return '';
  const can = c.status === 'activa' && !m.accused && c.clues.length >= MIN_CLUES_TO_ACCUSE && !ui.busy;
  const note = m.accused
    ? `Acusaste a ${esc(m.accused)}.`
    : c.clues.length < MIN_CLUES_TO_ACCUSE
      ? `Necesitás al menos ${MIN_CLUES_TO_ACCUSE} pistas para acusar (tenés ${c.clues.length}).`
      : 'Tenés una sola acusación. Tocá Acusar dos veces para confirmar.';
  return `<div class="stack"><span class="label">Tablero de sospechosos</span>
    <div class="suspects">${m.suspects.map((x) => `<div class="suspect">
      <div class="meta"><strong>${esc(x.name)}</strong>${x.desc ? `<span class="small muted">${esc(x.desc)}</span>` : ''}</div>
      ${can ? `<button class="btn ${ui.confirmAccuse === x.name ? 'btn-primary' : ''}" style="min-height:40px;padding:0 12px;font-size:13px" data-action="accuse" data-name="${esc(x.name)}">${ui.confirmAccuse === x.name ? '¿Seguro?' : 'Acusar'}</button>` : ''}
    </div>`).join('')}</div>
    <span class="help">${note}</span></div>`;
}

function viewStory() {
  const c = ui.campaign;
  const b = c.bible;
  const acts = b.acts || [];
  return `<div class="stack"><span class="label">Historia</span>
    ${acts.length ? `<span class="small">Capítulo ${c.chapter + 1} de ${acts.length}: <b>${esc(acts[c.chapter].title)}</b></span>` : ''}
    ${b.prologue ? `<details class="story-details"><summary>Releer el prólogo</summary>${paragraphs(b.prologue)}</details>` : ''}
    ${b.summary ? `<details class="story-details"><summary>Lo que pasó hasta ahora</summary>${paragraphs(b.summary)}</details>` : ''}
    ${c.status === 'activa' ? `<span class="small muted" style="margin-top:4px">Extensión de la narración</span>${narrationSeg(c.narration || 'normal', 'narration-game')}` : ''}
  </div>`;
}

function viewSettings() {
  const s = ui.settingsDraft;
  const p = PROVIDERS[s.provider] || PROVIDERS.demo;
  const isDemoP = s.provider === 'demo';
  const showUrl = s.provider === 'ollama' || s.provider === 'custom';
  return `<div class="screen">
    <header class="topbar"><button class="icon-btn" data-action="settings-back" aria-label="Volver">${icons.back}</button><h1>Ajustes</h1></header>
    <main class="content">
      <div class="field">
        <label for="prov">Proveedor de IA para el Oráculo</label>
        <select id="prov" class="select" data-bind-settings="provider">
          ${Object.entries(PROVIDERS).map(([id, x]) => `<option value="${id}" ${id === s.provider ? 'selected' : ''}>${esc(x.label)}</option>`).join('')}
        </select>
        <span class="help">${esc(p.help || '')}${p.keyUrl ? ` <a href="${esc(p.keyUrl)}" target="_blank" rel="noopener">Conseguir clave</a>` : ''}</span>
      </div>
      ${isDemoP ? '' : `
      ${p.needsKey || s.provider === 'custom' ? `<div class="field">
        <label for="key">Clave de API</label>
        <input id="key" class="input" type="password" autocomplete="off" data-bind-settings="apiKey" value="${esc(s.apiKey)}" placeholder="Pegá tu clave acá">
        <span class="help">Se guarda solo en este dispositivo y se usa únicamente para hablar con el proveedor.</span>
      </div>` : ''}
      <div class="field">
        <label for="model">Modelo</label>
        <input id="model" class="input" data-bind-settings="model" value="${esc(s.model)}" placeholder="${esc(p.model || 'nombre-del-modelo')}" autocomplete="off">
        <span class="help">Vacío = ${esc(p.model || 'obligatorio')}. Los proveedores cambian de modelos seguido: si uno deja de existir, poné otro de su lista.</span>
      </div>
      ${showUrl ? `<div class="field">
        <label for="url">URL base (compatible con OpenAI)</label>
        <input id="url" class="input" data-bind-settings="baseUrl" value="${esc(s.baseUrl)}" placeholder="${esc(p.baseUrl || 'https://…/v1')}" autocomplete="off">
      </div>` : ''}
      <button class="btn" data-action="test">Probar conexión</button>
      ${ui.testResult ? `<div class="${ui.testResult.ok ? 'notice' : 'error-box'}">${esc(ui.testResult.text)}</div>` : ''}`}
    </main>
    <div class="footer-bar"><button class="btn btn-primary btn-block" data-action="settings-save">Guardar</button></div>
  </div>`;
}

function viewThreshold() {
  const t = ui.threshold;
  if (!t) return '';
  if (t.state === 'error') {
    return `<div class="threshold" role="alertdialog" aria-label="Error al crear la historia">
      <p>El umbral no se abrió</p><small>${esc(t.message)}</small>
      <div style="display:flex;gap:10px"><button class="btn" data-action="cross">Reintentar</button><button class="btn" data-action="threshold-close">Volver</button></div>
    </div>`;
  }
  return `<div class="threshold${t.leaving ? ' leaving' : ''}" role="status"><div class="door"></div><p>Cruzando el umbral</p><small>El Oráculo está tejiendo tu historia…</small></div>`;
}

const VIEWS = { home: viewHome, new: viewNew, character: viewCharacter, game: viewGame, settings: viewSettings };

function render() {
  const skin = ui.view === 'game' && ui.campaign ? campaignThemes(ui.campaign)[0].skin : '';
  document.body.className = skin || '';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', SKIN_COLOR[skin] || '#12100e');
  $app.innerHTML = (VIEWS[ui.view] || viewHome)() + viewThreshold();
  if (ui.view === 'game') {
    const log = document.getElementById('log');
    if (log) log.scrollTop = ui.scrollTop ? 0 : log.scrollHeight;
    autosize(document.getElementById('action'));
  }
}

function autosize(ta) {
  if (!ta) return;
  ta.style.height = 'auto';
  ta.style.height = Math.min(120, ta.scrollHeight + 2) + 'px';
}

// ——— acciones ———
async function openCampaign(id) {
  const c = await store.loadCampaign(id);
  if (!c) return toast('No se encontró la partida.');
  ui.campaign = c;
  ui.error = null;
  ui.input = '';
  ui.scrollTop = false;
  go('game');
}

async function save() {
  if (!ui.campaign) return;
  try {
    await store.saveCampaign(ui.campaign);
  } catch {
    toast('No se pudo guardar en este dispositivo.');
  }
}

async function crossThreshold() {
  const d = ui.draft;
  ui.threshold = { state: 'loading' };
  render();
  const start = Date.now();
  try {
    const character = createCharacter({ name: d.name, archetypeId: d.archetype, stats: d.stats, background: d.background, backgroundQuestion: d.bgQuestion });
    const campaign = createCampaign({ themes: d.themes, narration: d.narration, rulesMode: d.rulesMode, seed: d.seed, character });
    await genesis(campaign, ui.settings);
    await store.saveCampaign(campaign);
    // Que la transición se vea aunque la IA responda rapidísimo.
    const wait = Math.max(0, 1800 - (Date.now() - start));
    await new Promise((r) => setTimeout(r, wait));
    ui.campaign = campaign;
    ui.draft = null;
    ui.input = '';
    ui.error = null;
    ui.threshold = { state: 'loading', leaving: true };
    ui.scrollTop = true;
    ui.view = 'game';
    history.replaceState({ view: 'game' }, '');
    render();
    setTimeout(() => { ui.threshold = null; render(); }, 700);
  } catch (e) {
    ui.threshold = { state: 'error', message: e.message || 'Algo salió mal.' };
    render();
  }
}

async function sendAction(text) {
  const c = ui.campaign;
  ui.scrollTop = false;
  const action = String(text || '').trim();
  if (!action || ui.busy || c.status !== 'activa') return;
  ui.busy = true;
  ui.error = null;
  ui.pendingAction = action;
  ui.input = '';
  // Mostramos la acción del jugador ya mismo, aunque se registre recién cuando responde el Oráculo.
  c.log.push({ t: 'player', text: action, pending: true });
  render();
  c.log.pop();
  try {
    const entries = await playTurn(c, action, ui.settings);
    await save();
    const start = c.log.length - entries.length;
    const rollIdx = entries.findIndex((e) => e.t === 'roll');
    if (rollIdx !== -1) await animateRoll(start + rollIdx);
    ui.busy = false;
    render();
    if (c.status !== 'activa') return;
    maybeSummarize(c, ui.settings).then((did) => did && save());
  } catch (e) {
    ui.busy = false;
    ui.error = { message: e.message || 'Algo salió mal.', retryable: e.retryable !== false };
    ui.input = action;
    render();
  }
}

function animateRoll(index) {
  return new Promise((resolve) => {
    ui.hideFrom = index + 1;
    ui.rolling = { index, face: rollDie(20) };
    render();
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const timer = setInterval(() => {
      ui.rolling.face = rollDie(20);
      const die = document.querySelector('.die.rolling');
      if (die) die.textContent = ui.rolling.face;
    }, 70);
    setTimeout(() => {
      clearInterval(timer);
      ui.rolling = null;
      render();
      // Pausa breve para leer el resultado antes de ver la narración.
      setTimeout(() => { ui.hideFrom = null; resolve(); }, reduce ? 0 : 700);
    }, reduce ? 0 : 1100);
  });
}

const actions = {
  home: () => { refreshHome(); go('home'); },
  new: () => { ui.draft = newDraft(); go('new'); },
  open: (el) => openCampaign(el.dataset.id),
  delete: async (el) => {
    const c = ui.campaigns.find((x) => x.id === el.dataset.id);
    if (!c) return;
    // Primer toque: pide confirmación en el mismo lugar. Segundo toque: borra.
    if (ui.confirmDelete !== c.id) { ui.confirmDelete = c.id; render(); return; }
    ui.confirmDelete = null;
    await store.deleteCampaign(c.id);
    toast('Partida borrada.');
    refreshHome();
  },
  theme: (el) => {
    const d = ui.draft;
    const id = el.dataset.id;
    if (d.themes.includes(id)) {
      if (d.themes.length === 1) return toast('Elegí al menos una temática.');
      d.themes = d.themes.filter((x) => x !== id);
    } else {
      if (d.themes.length >= MAX_THEMES) return toast(`Hasta ${MAX_THEMES} temáticas. Sacá una para cambiarla.`);
      d.themes = [...d.themes, id];
    }
    d.seedPlaceholder = pick(getTheme(d.themes[0]).seedExamples);
    render();
  },
  rules: (el) => { ui.draft.rulesMode = el.dataset.id; render(); },
  narration: (el) => { ui.draft.narration = el.dataset.id; render(); },
  'narration-game': async (el) => {
    ui.campaign.narration = el.dataset.id;
    await save();
    toast(`Narración: ${NARRATION[el.dataset.id].label}. Se nota desde la próxima escena.`);
    render();
  },
  'to-character': () => {
    const d = ui.draft;
    // La pregunta de trasfondo sale de la temática principal; se mantiene si no cambió.
    if (d.bgFor !== d.themes[0]) { d.bgQuestion = pick(getTheme(d.themes[0]).backgroundQuestions); d.bgFor = d.themes[0]; }
    go('character');
  },
  accuse: async (el) => {
    const name = el.dataset.name;
    if (ui.confirmAccuse !== name) { ui.confirmAccuse = name; render(); return; }
    ui.confirmAccuse = null;
    ui.sheet = false;
    ui.busy = true;
    ui.error = null;
    render();
    try {
      await accuse(ui.campaign, name, ui.settings);
      await save();
    } catch (e) {
      ui.error = { message: e.message || 'Algo salió mal.', retryable: false };
    }
    ui.busy = false;
    render();
  },
  'back-new': () => go('new'),
  arch: (el) => {
    const a = getArchetype(el.dataset.id);
    ui.draft.archetype = a.id;
    ui.draft.stats = { ...a.stats };
    render();
  },
  stat: (el) => {
    const d = ui.draft;
    d.stats = adjustStat(d.archetype, d.stats, el.dataset.id, Number(el.dataset.delta));
    render();
  },
  cross: () => {
    if (!ui.draft) return;
    if (!ui.draft.name.trim()) {
      ui.threshold = null;
      render();
      toast('Ponele un nombre a tu personaje.');
      document.getElementById('cname')?.focus();
      return;
    }
    crossThreshold();
  },
  'threshold-close': () => { ui.threshold = null; render(); },
  suggest: (el) => sendAction(el.dataset.text),
  retry: () => sendAction(ui.pendingAction),
  'free-roll': async () => {
    const n = rollDie(20);
    addLog(ui.campaign, { t: 'system', text: `Tirada libre: d20 → ${n}` });
    await save();
    render();
  },
  sheet: () => { ui.sheet = true; history.pushState({ view: 'game', sheet: true }, ''); render(); },
  'close-sheet': () => { ui.sheet = false; render(); },
  export: () => { store.exportCampaign(ui.campaign); toast('Partida exportada.'); },
  settings: () => {
    ui.returnTo = ui.view;
    ui.settingsDraft = { ...ui.settings };
    ui.testResult = null;
    go('settings');
  },
  'settings-back': () => go(ui.returnTo === 'settings' ? 'home' : ui.returnTo),
  'settings-save': () => {
    ui.settings = { ...ui.settingsDraft };
    store.saveSettings(ui.settings);
    toast('Ajustes guardados.');
    if (ui.error) ui.error = null;
    go(ui.returnTo === 'settings' ? 'home' : ui.returnTo);
  },
  test: async () => {
    ui.testResult = { ok: true, text: 'Probando…' };
    render();
    try {
      const msg = await testConnection(ui.settingsDraft);
      ui.testResult = { ok: true, text: `Conectado. El Oráculo dice: "${msg}"` };
    } catch (e) {
      ui.testResult = { ok: false, text: e.message };
    }
    render();
  },
};

// ——— eventos delegados ———
$app.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-action]');
  if (!el || el.tagName === 'FORM' || el.tagName === 'INPUT') return;
  // Clics dentro de la hoja no la cierran.
  if (el.dataset.action === 'close-sheet' && el.classList.contains('sheet-backdrop') && ev.target.closest('[data-stop]')) return;
  if (ui.confirmDelete && el.dataset.action !== 'delete') ui.confirmDelete = null;
  if (ui.confirmAccuse && el.dataset.action !== 'accuse') ui.confirmAccuse = null;
  const fn = actions[el.dataset.action];
  if (fn) { ev.preventDefault(); fn(el); }
});

$app.addEventListener('submit', (ev) => {
  ev.preventDefault();
  if (ev.target.dataset.action === 'send-form') sendAction(ui.input);
});

$app.addEventListener('input', (ev) => {
  const t = ev.target;
  if (t.dataset.bind && ui.draft) ui.draft[t.dataset.bind] = t.value;
  if (t.dataset.bindUi) { ui[t.dataset.bindUi] = t.value; autosize(t); }
  if (t.dataset.bindSettings) ui.settingsDraft[t.dataset.bindSettings] = t.value;
});

$app.addEventListener('change', async (ev) => {
  const t = ev.target;
  if (t.dataset.bindSettings === 'provider') {
    ui.settingsDraft = { ...ui.settingsDraft, provider: t.value, model: '', baseUrl: '' };
    ui.testResult = null;
    render();
  }
  if (t.dataset.action === 'import' && t.files?.[0]) {
    try {
      const c = await store.importCampaignFile(t.files[0]);
      toast(`Importada: ${c.title}`);
      refreshHome();
    } catch (e) {
      toast(e.message);
    }
  }
});

$app.addEventListener('keydown', (ev) => {
  // Enter envía; Shift+Enter hace salto de línea.
  if (ev.target.id === 'action' && ev.key === 'Enter' && !ev.shiftKey) {
    ev.preventDefault();
    sendAction(ui.input);
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') save();
});

// ——— arranque ———
async function boot() {
  history.replaceState({ view: 'home' }, '');
  ui.campaigns = await store.listCampaigns();
  render();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

boot();
