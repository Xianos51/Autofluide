import * as Engine from './engine.js';
import {
  ACHIEVEMENTS,
  GENERATORS,
  HERITAGE,
  PRESTIGE_BASE,
  RELEASE_DATE,
  RELEASE_NOTES,
  RESEARCH,
  SAVE_KEY,
  UPGRADES,
  VERSION
} from './data.js';
import { formatDuration, formatNumber, formatRate, formatRelativeTime } from './format.js';

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Engine.isSaveData(parsed)) return Engine.normalizeState(parsed, Date.now());
    }
  } catch {
    return Engine.createInitialState();
  }
  return Engine.createInitialState();
}

let state = loadState();
const initialOffline = Engine.applyOfflineProgress(state, Date.now());
let activeTab = 'workshop';
let buyAmount = 1;
let lastSave = Date.now();
let toastTimer;

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

function icon(name, className = '') {
  return `<svg class="icon ${escapeHTML(className)}" aria-hidden="true"><use href="#i-${escapeHTML(name)}"/></svg>`;
}

function format(value) {
  return formatNumber(value, state.settings.notation);
}

function rate(value) {
  return formatRate(value, state.settings.notation);
}

function percent(value, target) {
  return Math.min(100, Math.max(0, target > 0 ? value / target * 100 : 0));
}

function progressBar(value, target, warm = false) {
  return `<div class="progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(percent(value, target))}"><div class="progress-bar${warm ? ' warm' : ''}" style="width:${percent(value, target)}%"></div></div>`;
}

function panelHeader(eyebrow, title, description, stat = '') {
  return `<header class="panel-header"><div><span class="eyebrow">${escapeHTML(eyebrow)}</span><h2>${escapeHTML(title)}</h2><p>${escapeHTML(description)}</p></div>${stat ? `<div class="panel-header-stat">${stat}</div>` : ''}</header>`;
}

function getGoal() {
  if (state.runEarned < PRESTIGE_BASE) {
    return { title: 'Première réorganisation', text: `${format(state.runEarned)} / ${format(PRESTIGE_BASE)} éclats dans cette partie`, value: state.runEarned, target: PRESTIGE_BASE };
  }
  const generator = GENERATORS.find((item) => state.totalEarned < item.unlockAt);
  if (generator) {
    return { title: `Débloquer : ${generator.name}`, text: `${format(state.totalEarned)} / ${format(generator.unlockAt)} éclats produits`, value: state.totalEarned, target: generator.unlockAt };
  }
  for (const item of GENERATORS) {
    const count = state.generators[item.id];
    const target = count < 25 ? 25 : count < 50 ? 50 : count < 100 ? 100 : null;
    if (target) return { title: `Palier : ${item.name}`, text: `${format(count)} / ${target} exemplaires`, value: count, target };
  }
  return { title: 'Atelier accompli', text: 'Les contrats et héritages restent à explorer', value: 1, target: 1 };
}

function renderNextGoal() {
  const goal = getGoal();
  $('#next-goal').innerHTML = `<span class="eyebrow">PROCHAIN REPÈRE</span><strong>${escapeHTML(goal.title)}</strong><p>${escapeHTML(goal.text)}</p>${progressBar(goal.value, goal.target)}`;
}

function renderHeader() {
  document.body.classList.toggle('discreet', state.settings.discreet);
  document.title = state.settings.discreet ? 'Atelier' : 'L’Atelier — Jeu incrémentiel';
  $('#shards-value').textContent = format(state.resources.shards);
  $('#shards-rate').textContent = state.settings.paused ? 'En pause' : `+${rate(Engine.getTotalRate(state))} / s`;
  $('#insight-value').textContent = format(state.resources.insight);
  $('#renown-value').textContent = format(state.resources.renown);
  $('#renown-caption').textContent = `${state.stats.prestiges} réorganisation${state.stats.prestiges > 1 ? 's' : ''}`;
  $('#discreet-label').textContent = state.settings.discreet ? 'Mode standard' : 'Mode discret';
  $('#pause-label').textContent = state.settings.paused ? 'Reprendre' : 'Pause';
  $('#pause-button use').setAttribute('href', state.settings.paused ? '#i-play' : '#i-pause');
  $('#discreet-button').setAttribute('aria-pressed', String(state.settings.discreet));
  $('#discreet-button').setAttribute('aria-label', state.settings.discreet ? 'Désactiver le mode discret' : 'Activer le mode discret');
  $('#pause-button').setAttribute('aria-pressed', String(state.settings.paused));
  $('#pause-button').setAttribute('aria-label', state.settings.paused ? 'Reprendre la production' : 'Mettre la production en pause');
  const availableUpgrades = UPGRADES.filter((item) => !Engine.hasUpgrade(state, item.id) && Engine.getGoalValue(state, item.requirement) >= item.requirement.value).length;
  const availableResearch = RESEARCH.filter((item) => !Engine.hasResearch(state, item.id) && state.resources.insight >= item.cost).length;
  const completeContracts = state.contracts.filter((contract) => Engine.contractProgress(state, contract) >= contract.target).length;
  $('#upgrade-count').textContent = availableUpgrades || '';
  $('#research-count').textContent = availableResearch || '';
  $('#achievement-count').textContent = `${state.achievements.length}/${ACHIEVEMENTS.length}`;
  $('#contract-badge').hidden = completeContracts === 0;
  $('#contract-badge').textContent = completeContracts;
  $$('.nav-item[data-tab]').forEach((button) => {
    const active = button.dataset.tab === activeTab;
    button.classList.toggle('active', active);
    if (active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
}

function renderGenerator(generator) {
  const unlocked = state.totalEarned >= generator.unlockAt;
  const count = state.generators[generator.id];
  const amount = buyAmount === 'max' ? Engine.getMaxGeneratorAmount(state, generator.id) : buyAmount;
  const shownAmount = Math.max(1, amount);
  const cost = Engine.getGeneratorCost(state, generator.id, shownAmount);
  const production = Engine.getGeneratorRate(state, generator.id);
  const unitProduction = generator.baseRate * Engine.getProductionMultiplier(state);
  if (!unlocked) {
    return `<div class="generator-row locked"><div class="generator-main"><span class="generator-icon">${icon(generator.icon)}</span><div class="generator-info"><div class="generator-title-line"><strong>${escapeHTML(generator.name)}</strong><span class="count-tag">Verrouillé</span></div><p class="generator-description">${escapeHTML(generator.description)}</p><div class="generator-stats"><span>${format(state.totalEarned)} / ${format(generator.unlockAt)} éclats produits</span></div></div></div><span class="lock-label">${icon('lock')}À débloquer</span></div>`;
  }
  const milestone = count < 25 ? 'Palier ×1,5 à 25' : count < 50 ? 'Palier ×2 à 50' : count < 100 ? 'Palier ×4 à 100' : 'Palier maximal atteint';
  const disabled = amount < 1 || cost > state.resources.shards;
  return `<div class="generator-row"><div class="generator-main"><span class="generator-icon">${icon(generator.icon)}</span><div class="generator-info"><div class="generator-title-line"><strong>${escapeHTML(generator.name)}</strong><span class="count-tag">× ${format(count)}</span></div><p class="generator-description">${escapeHTML(generator.description)} · ${escapeHTML(milestone)}</p><div class="generator-stats"><span>+${rate(production)} / s</span><span>${rate(unitProduction)} / s par unité</span></div></div></div><button class="button button-secondary generator-buy" data-action="buy-generator" data-id="${generator.id}" data-focus-key="generator-${generator.id}" ${disabled ? 'disabled' : ''}><span class="cost">${format(cost)} éclats</span><small>Acheter ${buyAmount === 'max' ? `× ${format(shownAmount)}` : `× ${buyAmount}`}</small></button></div>`;
}

function renderOpportunity() {
  const opportunity = state.opportunity;
  if (!opportunity) return '';
  const insight = Math.round(opportunity.insight * Engine.getInsightMultiplier(state));
  return `<section class="card opportunity-card"><div class="opportunity-label">${icon('spark')}OPPORTUNITÉ FACULTATIVE</div><h3>${escapeHTML(opportunity.title)}</h3><p>${escapeHTML(opportunity.description)}</p><div class="opportunity-rewards">${opportunity.shards ? `<span>+${format(opportunity.shards)} éclats</span>` : ''}${insight ? `<span>+${format(insight)} inspiration</span>` : ''}</div><button class="button button-secondary button-full" data-action="claim-opportunity" data-focus-key="opportunity">Saisir cette occasion</button></section>`;
}

function renderGoalCard() {
  const goal = getGoal();
  const gain = Engine.getPrestigeGain(state);
  return `<section class="card goal-card"><span class="eyebrow">CAP À SUIVRE</span><h3>${escapeHTML(goal.title)}</h3><p>${escapeHTML(goal.text)}</p>${progressBar(goal.value, goal.target, gain > 0)}<div class="goal-numbers"><span>${Math.floor(percent(goal.value, goal.target))} %</span><span>Sans limite de temps</span></div>${gain > 0 ? `<button class="button button-soft button-full" data-action="tab" data-tab="heritage" style="margin-top:12px">Réorganisation disponible : +${format(gain)} renom</button>` : ''}</section>`;
}

function renderJournal() {
  const entries = state.journal.slice(0, 6);
  return `<section class="card journal-card"><div class="section-header"><h3>${icon('book')}Journal discret</h3></div><div class="journal-list">${entries.length ? entries.map((entry) => `<div class="journal-entry">${escapeHTML(entry.text)}<time>${escapeHTML(formatRelativeTime(entry.timestamp))}</time></div>`).join('') : '<p class="muted">Vos prochaines étapes apparaîtront ici.</p>'}</div></section>`;
}

function renderWorkshop() {
  const goal = getGoal();
  return `${panelHeader('VUE D’ENSEMBLE', state.settings.paused ? 'Atelier en pause' : 'Bonjour, artisan.', 'Une progression tranquille, à reprendre quand vous le souhaitez.', `<strong>+${rate(Engine.getProduction(state))} / s</strong>production des machines`)}<div class="workshop-grid"><div class="stack"><section class="card craft-card"><div class="craft-copy"><span class="eyebrow">GESTE MANUEL</span><h3>Façonner une pièce</h3><p>Chaque geste rapporte des éclats. Les machines prendreont ensuite le relais, même pendant votre absence.</p></div><button class="craft-button" data-action="craft" data-focus-key="craft" ${state.settings.paused ? 'disabled' : ''}>${icon('hammer')}<span><strong>Façonner</strong><small>+${rate(Engine.getClickPower(state))} éclats</small></span></button></section><div class="stat-grid"><div class="stat-item"><span>Production totale</span><strong>${rate(Engine.getTotalRate(state))} / s</strong></div><div class="stat-item"><span>Façonnages</span><strong>${format(state.totalClicks)}</strong></div><div class="stat-item"><span>Temps dans l’atelier</span><strong>${formatDuration(state.stats.playTime)}</strong></div></div><section class="card"><div class="section-header"><div><h3>${icon('boxes')}Machines</h3><p>Des paliers automatiques à 25, 50 et 100 exemplaires.</p></div><div class="buy-switch" aria-label="Quantité d’achat">${[1, 10, 'max'].map((amount) => `<button data-action="buy-amount" data-amount="${amount}" class="${String(buyAmount) === String(amount) ? 'active' : ''}" aria-pressed="${String(buyAmount) === String(amount)}">${amount === 'max' ? 'Max' : `×${amount}`}</button>`).join('')}</div></div><div class="generator-list">${GENERATORS.map(renderGenerator).join('')}</div></section></div><aside class="side-stack">${renderOpportunity()}${renderGoalCard()}${renderJournal()}</aside></div><span hidden>${escapeHTML(goal.title)}</span>`;
}

function renderUpgrades() {
  const cards = UPGRADES.map((upgrade) => {
    const owned = Engine.hasUpgrade(state, upgrade.id);
    const value = Engine.getGoalValue(state, upgrade.requirement);
    const unlocked = value >= upgrade.requirement.value;
    const disabled = owned || !unlocked || state.resources.shards < upgrade.cost;
    return `<article class="item-card${owned ? ' owned' : unlocked ? '' : ' locked'}"><div class="item-top"><span class="item-icon">${icon(upgrade.icon)}</span><div class="item-content"><h3>${escapeHTML(upgrade.name)}</h3><p>${escapeHTML(upgrade.description)}</p></div>${owned ? `<span class="tag tag-success">${icon('check')}Installée</span>` : ''}</div>${!owned ? `<span class="item-requirement">${icon(unlocked ? 'check' : 'lock')}${escapeHTML(upgrade.requirement.label)} · ${format(Math.min(value, upgrade.requirement.value))}/${format(upgrade.requirement.value)}</span>` : ''}<div class="item-footer"><span class="item-cost">Coût<strong>${format(upgrade.cost)} éclats</strong></span><button class="button ${owned ? 'button-soft' : 'button-secondary'}" data-action="buy-upgrade" data-id="${upgrade.id}" data-focus-key="upgrade-${upgrade.id}" ${disabled ? 'disabled' : ''}>${owned ? 'Acquise' : unlocked ? 'Installer' : 'Verrouillée'}</button></div></article>`;
  }).join('');
  return `${panelHeader('ÉQUIPEMENT', 'Améliorations', 'Des bonus permanents pour la partie en cours.', `<strong>${state.upgrades.length} / ${UPGRADES.length}</strong>installées`)}<div class="item-grid">${cards}</div>`;
}

function renderResearch() {
  const cards = RESEARCH.map((item) => {
    const owned = Engine.hasResearch(state, item.id);
    const disabled = owned || state.resources.insight < item.cost;
    return `<article class="item-card${owned ? ' owned' : ''}"><div class="item-top"><span class="item-icon">${icon(owned ? 'check' : 'flask')}</span><div class="item-content"><h3>${escapeHTML(item.name)}</h3><p>${escapeHTML(item.description)}</p></div>${owned ? '<span class="tag tag-success">Terminée</span>' : ''}</div><div class="item-footer"><span class="item-cost">Coût<strong>${format(item.cost)} inspiration</strong></span><button class="button ${owned ? 'button-soft' : 'button-secondary'}" data-action="buy-research" data-id="${item.id}" data-focus-key="research-${item.id}" ${disabled ? 'disabled' : ''}>${owned ? 'Acquise' : 'Rechercher'}</button></div></article>`;
  }).join('');
  return `${panelHeader('SAVOIR-FAIRE', 'Recherche', 'L’inspiration vient des contrats, succès et opportunités.', `<strong>${format(state.resources.insight)}</strong>inspiration disponible`)}<div class="item-grid">${cards}</div><p class="contract-note">Les recherches sont réinitialisées lors d’une réorganisation, mais les héritages demeureront.</p>`;
}

function renderContracts() {
  const contractMultiplier = Engine.hasResearch(state, 'negociation') ? 1.5 : 1;
  const cards = state.contracts.map((contract) => {
    const value = Engine.contractProgress(state, contract);
    const complete = value >= contract.target;
    const insight = Math.max(1, Math.round(contract.rewardInsight * Engine.getInsightMultiplier(state) * contractMultiplier));
    const shards = Math.floor(contract.rewardShards * contractMultiplier);
    return `<article class="contract-card${complete ? ' complete' : ''}"><div class="contract-header"><div><h3>${escapeHTML(contract.title)}</h3><p>${escapeHTML(contract.description)}</p></div><span class="tag${complete ? ' tag-success' : ''}">${complete ? `${icon('check')}Prêt` : 'En cours'}</span></div><div class="contract-progress">${progressBar(value, contract.target, complete)}<div class="goal-numbers"><span>${format(Math.min(value, contract.target))} / ${format(contract.target)}</span><span>${Math.floor(percent(value, contract.target))} %</span></div></div><div class="contract-footer"><div class="contract-reward"><span>Récompense : <strong>+${format(insight)} inspiration</strong></span>${shards ? `<span><strong>+${format(shards)} éclats</strong></span>` : ''}</div><button class="button ${complete ? 'button-primary' : 'button-secondary'}" data-action="claim-contract" data-id="${escapeHTML(contract.id)}" data-focus-key="contract-${escapeHTML(contract.id)}" ${complete ? '' : 'disabled'}>Récolter</button></div></article>`;
  }).join('');
  return `${panelHeader('COMMANDES', 'Contrats', 'Trois objectifs tirés au sort, sans expiration ni pénalité.', `<strong>${state.completedContracts}</strong>contrats accomplis`)}<div class="contract-list">${cards}</div><p class="contract-note">Chaque contrat récolté est immédiatement remplacé par un nouveau. Leur difficulté évoluera avec votre expérience.</p>`;
}

function renderHeritage() {
  const gain = Engine.getPrestigeGain(state);
  const nextGain = Math.floor(Math.sqrt(state.runEarned / PRESTIGE_BASE)) + 1;
  const nextThreshold = Math.pow(nextGain, 2) * PRESTIGE_BASE;
  const cards = HERITAGE.map((item) => {
    const level = state.heritage[item.id];
    const maxed = level >= item.maxLevel;
    const cost = Engine.getHeritageCost(item, level);
    const disabled = maxed || state.resources.renown < cost;
    return `<article class="item-card${maxed ? ' owned' : ''}"><div class="item-top"><span class="item-icon">${icon(item.icon)}</span><div class="item-content"><h3>${escapeHTML(item.name)}</h3><p>${escapeHTML(item.description)}</p><div class="level-pips" aria-label="Niveau ${level} sur ${item.maxLevel}">${Array.from({ length: item.maxLevel }, (_, index) => `<span class="${index < level ? 'filled' : ''}"></span>`).join('')}</div></div><span class="tag">Nv. ${level}/${item.maxLevel}</span></div><div class="item-footer"><span class="item-cost">${maxed ? 'Niveau maximal' : 'Coût'}<strong>${maxed ? '—' : `${format(cost)} renom`}</strong></span><button class="button ${maxed ? 'button-soft' : 'button-secondary'}" data-action="buy-heritage" data-id="${item.id}" data-focus-key="heritage-${item.id}" ${disabled ? 'disabled' : ''}>${maxed ? 'Complet' : 'Renforcer'}</button></div></article>`;
  }).join('');
  return `${panelHeader('NOUVEAU DÉPART', 'Héritage', 'Réorganisez l’atelier pour conserver des bonus définitifs.', `<strong>${format(state.resources.renown)}</strong>renom disponible`)}<section class="prestige-banner"><div><span class="eyebrow">RÉORGANISATION</span><h3>${gain > 0 ? `+${format(gain)} renom vous attend` : 'Première réorganisation à 100 k'}</h3><p>Les éclats, machines, améliorations et recherches de cette partie seront réinitialisés. Les succès, statistiques, machines débloquées et héritages sont conservés.</p>${progressBar(state.runEarned, nextThreshold, true)}<div class="goal-numbers"><span>${format(state.runEarned)} éclats dans cette partie</span><span>Prochain palier : ${format(nextThreshold)}</span></div></div><div class="prestige-action"><strong>${gain > 0 ? `Gain : +${format(gain)} renom` : `Encore ${format(Math.max(0, PRESTIGE_BASE - state.runEarned))} éclats`}</strong><button class="button button-primary" data-action="prestige" data-focus-key="prestige" ${gain < 1 ? 'disabled' : ''}>Réorganiser</button></div></section><div class="heritage-grid">${cards}</div>`;
}

function rewardText(reward) {
  const parts = [];
  if (reward.shards) parts.push(`${format(reward.shards)} éclats`);
  if (reward.insight) parts.push(`${format(reward.insight)} inspiration`);
  if (reward.renown) parts.push(`${format(reward.renown)} renom`);
  return parts.join(' · ');
}

function renderAchievements() {
  const cards = ACHIEVEMENTS.map((achievement) => {
    const unlocked = state.achievements.includes(achievement.id);
    const value = Engine.getGoalValue(state, achievement.goal);
    return `<article class="achievement-card${unlocked ? ' unlocked' : ''}"><span class="item-icon">${icon(unlocked ? 'award' : 'lock')}</span><h3>${escapeHTML(achievement.name)}</h3><p>${escapeHTML(achievement.description)}</p><span class="achievement-reward">${unlocked ? `${icon('check')} Débloqué · ` : ''}${escapeHTML(rewardText(achievement.reward))}</span>${unlocked ? '' : `<div class="goal-numbers"><span>${format(Math.min(value, achievement.goal.value))} / ${format(achievement.goal.value)}</span><span>${Math.floor(percent(value, achievement.goal.value))} %</span></div>`}</article>`;
  }).join('');
  return `${panelHeader('COLLECTION', 'Succès', 'Des récompenses automatiques pour jalonner la progression.', `<strong>${state.achievements.length} / ${ACHIEVEMENTS.length}</strong>débloqués`)}<div class="achievement-grid">${cards}</div>`;
}

function renderPanel() {
  const renderers = { workshop: renderWorkshop, upgrades: renderUpgrades, research: renderResearch, contracts: renderContracts, heritage: renderHeritage, achievements: renderAchievements };
  $$('.panel[data-panel]').forEach((panel) => {
    panel.hidden = panel.dataset.panel !== activeTab;
  });
  const panel = $(`[data-panel="${activeTab}"]`);
  const focusKey = document.activeElement?.dataset?.focusKey;
  panel.innerHTML = renderers[activeTab]();
  if (focusKey) {
    const replacement = [...panel.querySelectorAll('[data-focus-key]')].find((element) => element.dataset.focusKey === focusKey);
    replacement?.focus({ preventScroll: true });
  }
}

function render() {
  renderHeader();
  renderNextGoal();
  renderPanel();
}

function toast(message) {
  const element = $('#toast');
  clearTimeout(toastTimer);
  element.textContent = message;
  element.hidden = false;
  toastTimer = setTimeout(() => {
    element.hidden = true;
  }, 3200);
}

function handleResult(result, successMessage) {
  if (!result.ok) {
    const messages = { funds: 'Ressources insuffisantes.', locked: 'Cet objectif n’est pas encore atteint.', owned: 'Ce bonus est déjà acquis.', progress: 'La progression est insuffisante.', paused: 'L’atelier est en pause.' };
    if (messages[result.reason]) toast(messages[result.reason]);
    return false;
  }
  if (result.achievements?.length) toast(`Succès débloqué : ${result.achievements.map((item) => item.name).join(', ')}`);
  else if (successMessage) toast(successMessage);
  return true;
}

function setSaveStatus(text, saving = false) {
  const element = $('#save-status');
  element.classList.toggle('saving', saving);
  const span = element.querySelector('span');
  if (span) span.textContent = text;
  element.title = text;
}

function saveState() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    lastSave = Date.now();
    setSaveStatus(`Sauvegardé à ${new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`);
    return true;
  } catch {
    setSaveStatus('Sauvegarde indisponible');
    return false;
  }
}

function toggleDiscreet() {
  state.settings.discreet = !state.settings.discreet;
  syncSettings();
  saveState();
  render();
}

function togglePause() {
  state.settings.paused = !state.settings.paused;
  state.lastTick = Date.now();
  saveState();
  render();
  toast(state.settings.paused ? 'Production et minuteurs en pause.' : 'L’atelier reprend son activité.');
}

function syncSettings() {
  $('#setting-discreet').checked = state.settings.discreet;
  $('#setting-notation').value = state.settings.notation;
}

function showDialog(id) {
  const dialog = $(id);
  if (id === '#settings-dialog') syncSettings();
  if (!dialog.open) dialog.showModal();
}

function showOffline(report) {
  if (!report) return;
  $('#offline-content').innerHTML = `<div class="offline-summary"><strong>+${format(report.shards)} éclats</strong><span>ajoutés à votre réserve</span></div><div class="offline-details"><div>Absence<strong>${formatDuration(report.actualSeconds)}</strong></div><div>Durée retenue<strong>${formatDuration(report.seconds)}</strong></div><div>Rendement hors ligne<strong>${Math.round(report.efficiency * 100)} %</strong></div><div>Capacité actuelle<strong>${Engine.getOfflineCapHours(state)} h</strong></div></div>`;
  if ($('dialog[open]')) toast(`Pendant votre absence : +${format(report.shards)} éclats.`);
  else showDialog('#offline-dialog');
}

function settle() {
  const now = Date.now();
  const elapsed = Math.max(0, (now - state.lastTick) / 1000);
  if (elapsed > 60) {
    const report = Engine.applyOfflineProgress(state, now);
    showOffline(report);
  } else {
    Engine.advance(state, elapsed, now);
  }
}

function exportSave() {
  settle();
  saveState();
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `atelier-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('Sauvegarde exportée.');
}

async function importSave(file) {
  try {
    const parsed = JSON.parse(await file.text());
    if (!Engine.isSaveData(parsed)) throw new Error('Format invalide');
    if (!window.confirm('Remplacer la progression actuelle par cette sauvegarde ?')) return;
    state = Engine.normalizeState(parsed, Date.now());
    const report = Engine.applyOfflineProgress(state, Date.now());
    activeTab = 'workshop';
    syncSettings();
    saveState();
    render();
    showOffline(report);
    toast('Sauvegarde importée.');
  } catch {
    toast('Import impossible : choisissez une sauvegarde valide de L’Atelier.');
  }
}

function resetSave() {
  if (!window.confirm('Effacer définitivement toute la progression ? Pensez à exporter une sauvegarde avant de continuer.')) return;
  state = Engine.createInitialState();
  activeTab = 'workshop';
  buyAmount = 1;
  syncSettings();
  saveState();
  render();
  $('#settings-dialog').close();
  toast('Une nouvelle page commence.');
}

document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const action = button.dataset.action;
  if (action === 'tab') {
    activeTab = button.dataset.tab;
    render();
  } else if (action === 'craft') {
    const result = Engine.craft(state);
    if (result.achievements?.length) handleResult(result);
    render();
  } else if (action === 'buy-generator') {
    const result = Engine.buyGenerator(state, button.dataset.id, buyAmount);
    if (handleResult(result, result.ok ? `${result.amount} machine${result.amount > 1 ? 's' : ''} ajoutée${result.amount > 1 ? 's' : ''}.` : '')) saveState();
    render();
  } else if (action === 'buy-amount') {
    buyAmount = button.dataset.amount === 'max' ? 'max' : Number(button.dataset.amount);
    render();
  } else if (action === 'buy-upgrade') {
    const result = Engine.buyUpgrade(state, button.dataset.id);
    if (handleResult(result, 'Amélioration installée.')) saveState();
    render();
  } else if (action === 'buy-research') {
    const result = Engine.buyResearch(state, button.dataset.id);
    if (handleResult(result, 'Recherche terminée.')) saveState();
    render();
  } else if (action === 'buy-heritage') {
    const result = Engine.buyHeritage(state, button.dataset.id);
    if (handleResult(result, 'Héritage renforcé.')) saveState();
    render();
  } else if (action === 'claim-contract') {
    const result = Engine.claimContract(state, button.dataset.id);
    if (handleResult(result, result.ok ? `Contrat récolté : +${result.insight} inspiration.` : '')) saveState();
    render();
  } else if (action === 'claim-opportunity') {
    const result = Engine.claimOpportunity(state);
    if (handleResult(result, 'Opportunité ajoutée à vos réserves.')) saveState();
    render();
  } else if (action === 'prestige') {
    const gain = Engine.getPrestigeGain(state);
    if (gain > 0 && window.confirm(`Réorganiser l’atelier pour gagner ${gain} renom ? Les machines, éclats, améliorations et recherches de cette partie seront réinitialisés.`)) {
      const result = Engine.prestige(state);
      handleResult(result, `Réorganisation terminée : +${result.gain} renom.`);
      activeTab = 'heritage';
      saveState();
      render();
    }
  } else if (action === 'discreet') {
    toggleDiscreet();
  } else if (action === 'pause') {
    togglePause();
  } else if (action === 'settings') {
    showDialog('#settings-dialog');
  } else if (action === 'guide') {
    showDialog('#guide-dialog');
  } else if (action === 'release') {
    showDialog('#release-dialog');
  } else if (action === 'close-dialog') {
    button.closest('dialog')?.close();
  } else if (action === 'export') {
    exportSave();
  } else if (action === 'import') {
    $('#import-file').click();
  } else if (action === 'reset') {
    resetSave();
  }
});

$('#setting-discreet').addEventListener('change', (event) => {
  state.settings.discreet = event.target.checked;
  saveState();
  render();
});

$('#setting-notation').addEventListener('change', (event) => {
  state.settings.notation = event.target.value;
  saveState();
  render();
});

$('#import-file').addEventListener('change', async (event) => {
  const file = event.target.files?.[0];
  if (file) await importSave(file);
  event.target.value = '';
});

document.addEventListener('keydown', (event) => {
  if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === 'd') {
    event.preventDefault();
    toggleDiscreet();
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    settle();
    saveState();
  } else {
    settle();
    render();
  }
});

window.addEventListener('beforeunload', () => {
  settle();
  saveState();
});

function init() {
  const version = `v${VERSION} · ${RELEASE_DATE}`;
  $('#version-button').textContent = version;
  $('#footer-version').textContent = `${version} · Note de version`;
  $('#release-meta').textContent = `Version ${VERSION} — ${RELEASE_DATE}`;
  $('#release-notes').innerHTML = RELEASE_NOTES.map((note) => `<li>${escapeHTML(note)}</li>`).join('');
  syncSettings();
  render();
  saveState();
  showOffline(initialOffline);
  setInterval(() => {
    settle();
    render();
    if (Date.now() - lastSave >= 10000) saveState();
  }, 1000);
}

init();
