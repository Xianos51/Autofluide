import {
  ACHIEVEMENTS,
  GENERATORS,
  HERITAGE,
  MAX_CONTRACTS,
  PRESTIGE_BASE,
  RESEARCH,
  SAVE_VERSION,
  UPGRADES
} from './data.js';

const MAX_NUMBER = 1e300;
const GENERATOR_SCALE = 1.16;

export function finite(value, fallback = 0) {
  const number = Number(value);
  if (number === Number.POSITIVE_INFINITY) return MAX_NUMBER;
  if (!Number.isFinite(number)) return fallback;
  return Math.min(MAX_NUMBER, Math.max(0, number));
}

function randomValue(rng) {
  return Math.min(0.999999, Math.max(0, finite(rng(), 0.5)));
}

function baseState(now) {
  return {
    saveVersion: SAVE_VERSION,
    resources: { shards: 0, insight: 0, renown: 0 },
    totalEarned: 0,
    runEarned: 0,
    totalClicks: 0,
    runClicks: 0,
    totalPurchases: 0,
    generators: Object.fromEntries(GENERATORS.map((generator) => [generator.id, 0])),
    upgrades: [],
    research: [],
    heritage: Object.fromEntries(HERITAGE.map((item) => [item.id, 0])),
    contracts: [],
    completedContracts: 0,
    achievements: [],
    journal: [],
    opportunity: null,
    opportunityIn: 180,
    settings: { discreet: false, notation: 'standard', paused: false },
    stats: { playTime: 0, prestiges: 0, bestRun: 0, opportunities: 0 },
    lastTick: now,
    offlineReport: null,
    nextId: 1
  };
}

export function addJournal(state, text, now = Date.now()) {
  state.journal.unshift({ id: `journal-${state.nextId++}`, text: String(text).slice(0, 180), timestamp: now });
  state.journal = state.journal.slice(0, 24);
}

export function createInitialState(now = Date.now(), rng = Math.random) {
  const state = baseState(now);
  state.opportunityIn = 150 + Math.floor(randomValue(rng) * 120);
  fillContracts(state, rng);
  addJournal(state, 'Bienvenue dans votre atelier. Tout commence par une première pièce.', now);
  return state;
}

export function isSaveData(raw) {
  return Boolean(raw && typeof raw === 'object' && raw.saveVersion === SAVE_VERSION && raw.resources && typeof raw.resources === 'object' && raw.generators && typeof raw.generators === 'object');
}

export function normalizeState(raw, now = Date.now()) {
  const state = baseState(now);
  if (!raw || typeof raw !== 'object') return createInitialState(now);
  state.resources.shards = finite(raw.resources?.shards);
  state.resources.insight = finite(raw.resources?.insight);
  state.resources.renown = finite(raw.resources?.renown);
  state.totalEarned = finite(raw.totalEarned);
  state.runEarned = finite(raw.runEarned);
  state.totalClicks = Math.floor(finite(raw.totalClicks));
  state.runClicks = Math.floor(finite(raw.runClicks));
  state.totalPurchases = Math.floor(finite(raw.totalPurchases));
  for (const generator of GENERATORS) {
    state.generators[generator.id] = Math.floor(finite(raw.generators?.[generator.id]));
  }
  state.upgrades = Array.isArray(raw.upgrades) ? [...new Set(raw.upgrades.filter((id) => UPGRADES.some((item) => item.id === id)))] : [];
  state.research = Array.isArray(raw.research) ? [...new Set(raw.research.filter((id) => RESEARCH.some((item) => item.id === id)))] : [];
  for (const item of HERITAGE) {
    state.heritage[item.id] = Math.min(item.maxLevel, Math.floor(finite(raw.heritage?.[item.id])));
  }
  state.completedContracts = Math.floor(finite(raw.completedContracts));
  state.achievements = Array.isArray(raw.achievements) ? [...new Set(raw.achievements.filter((id) => ACHIEVEMENTS.some((item) => item.id === id)))] : [];
  state.settings.discreet = Boolean(raw.settings?.discreet);
  state.settings.paused = Boolean(raw.settings?.paused);
  state.settings.notation = raw.settings?.notation === 'scientific' ? 'scientific' : 'standard';
  state.stats.playTime = finite(raw.stats?.playTime);
  state.stats.prestiges = Math.floor(finite(raw.stats?.prestiges));
  state.stats.bestRun = finite(raw.stats?.bestRun);
  state.stats.opportunities = Math.floor(finite(raw.stats?.opportunities));
  state.opportunityIn = finite(raw.opportunityIn, 180);
  state.nextId = Math.max(1, Math.floor(finite(raw.nextId, 1)));
  state.lastTick = Math.min(now, finite(raw.lastTick, now));
  if (raw.opportunity && typeof raw.opportunity === 'object' && typeof raw.opportunity.title === 'string') {
    state.opportunity = {
      id: String(raw.opportunity.id || `opportunity-${state.nextId++}`).slice(0, 80),
      kind: ['commande', 'inspiration', 'materiau'].includes(raw.opportunity.kind) ? raw.opportunity.kind : 'commande',
      title: raw.opportunity.title.slice(0, 100),
      description: String(raw.opportunity.description || '').slice(0, 220),
      shards: finite(raw.opportunity.shards),
      insight: finite(raw.opportunity.insight)
    };
  }
  if (Array.isArray(raw.contracts)) {
    const validTypes = ['earn', 'click', 'build', 'upgrade', 'research'];
    state.contracts = raw.contracts.filter((contract) => contract && validTypes.includes(contract.type) && finite(contract.target) > 0).slice(0, MAX_CONTRACTS).map((contract) => ({
      id: String(contract.id || `contract-${state.nextId++}`).slice(0, 80),
      type: contract.type,
      title: String(contract.title || 'Contrat').slice(0, 100),
      description: String(contract.description || '').slice(0, 220),
      target: finite(contract.target),
      baseline: finite(contract.baseline),
      rewardInsight: finite(contract.rewardInsight),
      rewardShards: finite(contract.rewardShards)
    }));
  }
  fillContracts(state);
  if (Array.isArray(raw.journal)) {
    state.journal = raw.journal.filter((entry) => entry && typeof entry.text === 'string').slice(0, 24).map((entry) => ({
      id: String(entry.id || `journal-${state.nextId++}`).slice(0, 80),
      text: entry.text.slice(0, 180),
      timestamp: finite(entry.timestamp, now)
    }));
  }
  return state;
}

export function hasUpgrade(state, id) {
  return state.upgrades.includes(id);
}

export function hasResearch(state, id) {
  return state.research.includes(id);
}

function effectMultiplier(state, key) {
  return UPGRADES.reduce((multiplier, upgrade) => hasUpgrade(state, upgrade.id) ? multiplier * (upgrade.effect[key] || 1) : multiplier, 1);
}

export function getProductionMultiplier(state) {
  let multiplier = effectMultiplier(state, 'production') * effectMultiplier(state, 'all');
  if (hasResearch(state, 'organisation')) multiplier *= 1.25;
  if (hasResearch(state, 'synthese')) multiplier *= 1.5;
  multiplier *= 1 + state.heritage.production * 0.15;
  return multiplier;
}

export function getClickPower(state) {
  let multiplier = effectMultiplier(state, 'click') * effectMultiplier(state, 'all');
  if (hasResearch(state, 'geste')) multiplier *= 2;
  multiplier *= 1 + state.heritage.click * 0.25;
  return multiplier;
}

export function getInsightMultiplier(state) {
  let multiplier = effectMultiplier(state, 'insight');
  if (hasResearch(state, 'curiosite')) multiplier *= 1.25;
  multiplier *= 1 + state.heritage.insight * 0.2;
  return multiplier;
}

export function getGeneratorRate(state, id) {
  const generator = GENERATORS.find((item) => item.id === id);
  if (!generator) return 0;
  const count = state.generators[id] || 0;
  const milestone = count >= 100 ? 4 : count >= 50 ? 2 : count >= 25 ? 1.5 : 1;
  return generator.baseRate * count * milestone * getProductionMultiplier(state);
}

export function getProduction(state) {
  return GENERATORS.reduce((total, generator) => total + getGeneratorRate(state, generator.id), 0);
}

export function getAutoClickRate(state) {
  let clicks = 0;
  if (hasResearch(state, 'automation')) clicks += 0.5;
  if (hasUpgrade(state, 'assistant')) clicks += 1;
  return getClickPower(state) * clicks;
}

export function getTotalRate(state) {
  return getProduction(state) + getAutoClickRate(state);
}

export function getOfflineCapHours(state) {
  return Math.min(24, 4 + (hasResearch(state, 'anticipation') ? 4 : 0) + state.heritage.offline * 2);
}

export function getOfflineEfficiency(state) {
  return Math.min(1, 0.5 + state.heritage.offline * 0.1 + (hasResearch(state, 'anticipation') ? 0.1 : 0));
}

export function getGeneratorCost(state, id, amount = 1) {
  const generator = GENERATORS.find((item) => item.id === id);
  if (!generator || amount <= 0) return 0;
  const count = state.generators[id] || 0;
  const discount = hasResearch(state, 'optimisation') ? 0.9 : 1;
  const base = generator.baseCost * Math.pow(GENERATOR_SCALE, count) * discount;
  if (amount === 1) return base;
  return base * (Math.pow(GENERATOR_SCALE, amount) - 1) / (GENERATOR_SCALE - 1);
}

export function getMaxGeneratorAmount(state, id) {
  const generator = GENERATORS.find((item) => item.id === id);
  if (!generator || state.totalEarned < generator.unlockAt || getGeneratorCost(state, id) > state.resources.shards) return 0;
  let low = 0;
  let high = 1;
  while (high <= 1000000 && getGeneratorCost(state, id, high) <= state.resources.shards) {
    low = high;
    high *= 2;
  }
  if (high > 1000000 && getGeneratorCost(state, id, 1000000) <= state.resources.shards) return 1000000;
  while (low + 1 < high) {
    const middle = Math.floor((low + high) / 2);
    if (getGeneratorCost(state, id, middle) <= state.resources.shards) low = middle;
    else high = middle;
  }
  return low;
}

export function getGoalValue(state, goal) {
  const values = {
    totalClicks: state.totalClicks,
    totalEarned: state.totalEarned,
    totalPurchases: state.totalPurchases,
    researchCount: state.research.length,
    completedContracts: state.completedContracts,
    prestiges: state.stats.prestiges,
    opportunities: state.stats.opportunities,
    playTime: state.stats.playTime
  };
  return values[goal.type] ?? 0;
}

export function unlockAchievements(state, now = Date.now()) {
  const unlocked = [];
  for (const achievement of ACHIEVEMENTS) {
    if (state.achievements.includes(achievement.id) || getGoalValue(state, achievement.goal) < achievement.goal.value) continue;
    state.achievements.push(achievement.id);
    state.resources.shards = finite(state.resources.shards + (achievement.reward.shards || 0));
    state.resources.insight = finite(state.resources.insight + (achievement.reward.insight || 0));
    state.resources.renown = finite(state.resources.renown + (achievement.reward.renown || 0));
    addJournal(state, `Succès débloqué : ${achievement.name}.`, now);
    unlocked.push(achievement);
  }
  return unlocked;
}

function addEarned(state, amount) {
  const earned = finite(amount);
  state.resources.shards = finite(state.resources.shards + earned);
  state.totalEarned = finite(state.totalEarned + earned);
  state.runEarned = finite(state.runEarned + earned);
  return earned;
}

export function craft(state, now = Date.now()) {
  if (state.settings.paused) return { ok: false, reason: 'paused' };
  const earned = addEarned(state, getClickPower(state));
  state.totalClicks += 1;
  state.runClicks += 1;
  const achievements = unlockAchievements(state, now);
  return { ok: true, earned, achievements };
}

export function buyGenerator(state, id, quantity = 1, now = Date.now()) {
  const generator = GENERATORS.find((item) => item.id === id);
  if (!generator) return { ok: false, reason: 'unknown' };
  if (state.totalEarned < generator.unlockAt) return { ok: false, reason: 'locked' };
  const amount = quantity === 'max' ? getMaxGeneratorAmount(state, id) : Math.floor(finite(quantity, 1));
  if (amount < 1) return { ok: false, reason: 'funds' };
  const cost = getGeneratorCost(state, id, amount);
  if (cost > state.resources.shards) return { ok: false, reason: 'funds' };
  state.resources.shards = finite(state.resources.shards - cost);
  state.generators[id] += amount;
  state.totalPurchases += amount;
  addJournal(state, `${amount} × ${generator.name} ajouté${amount > 1 ? 's' : ''} à l’atelier.`, now);
  const achievements = unlockAchievements(state, now);
  return { ok: true, amount, cost, achievements };
}

export function buyUpgrade(state, id, now = Date.now()) {
  const upgrade = UPGRADES.find((item) => item.id === id);
  if (!upgrade || hasUpgrade(state, id)) return { ok: false, reason: 'owned' };
  if (getGoalValue(state, upgrade.requirement) < upgrade.requirement.value) return { ok: false, reason: 'locked' };
  if (state.resources.shards < upgrade.cost) return { ok: false, reason: 'funds' };
  state.resources.shards = finite(state.resources.shards - upgrade.cost);
  state.upgrades.push(id);
  addJournal(state, `Amélioration installée : ${upgrade.name}.`, now);
  const achievements = unlockAchievements(state, now);
  return { ok: true, achievements };
}

export function buyResearch(state, id, now = Date.now()) {
  const research = RESEARCH.find((item) => item.id === id);
  if (!research || hasResearch(state, id)) return { ok: false, reason: 'owned' };
  if (state.resources.insight < research.cost) return { ok: false, reason: 'funds' };
  state.resources.insight = finite(state.resources.insight - research.cost);
  state.research.push(id);
  addJournal(state, `Recherche terminée : ${research.name}.`, now);
  const achievements = unlockAchievements(state, now);
  return { ok: true, achievements };
}

export function getHeritageCost(item, level) {
  return item.baseCost + level;
}

export function buyHeritage(state, id, now = Date.now()) {
  const item = HERITAGE.find((heritage) => heritage.id === id);
  if (!item) return { ok: false, reason: 'unknown' };
  const level = state.heritage[id];
  if (level >= item.maxLevel) return { ok: false, reason: 'owned' };
  const cost = getHeritageCost(item, level);
  if (state.resources.renown < cost) return { ok: false, reason: 'funds' };
  state.resources.renown = finite(state.resources.renown - cost);
  state.heritage[id] += 1;
  addJournal(state, `Héritage renforcé : ${item.name}, niveau ${level + 1}.`, now);
  return { ok: true, cost };
}

export function contractProgress(state, contract) {
  const values = {
    earn: state.runEarned,
    click: state.totalClicks,
    build: state.totalPurchases,
    upgrade: state.upgrades.length,
    research: state.research.length
  };
  return Math.max(0, finite((values[contract.type] ?? 0) - contract.baseline));
}

export function createContract(state, rng = Math.random) {
  const roll = randomValue(rng);
  const available = ['earn', 'click'];
  if (state.totalEarned >= 100 || state.totalPurchases > 0) available.push('build');
  if (state.totalEarned >= 500) available.push('upgrade');
  if (state.totalEarned >= 5000) available.push('research');
  const type = available[Math.min(available.length - 1, Math.floor(roll * available.length))];
  const tier = state.completedContracts;
  const id = `contract-${state.nextId++}`;
  if (type === 'earn') {
    const target = Math.max(100, Math.max(state.runEarned * 0.6, getProduction(state) * 120) * (1 + randomValue(rng)));
    return { id, type, title: 'Une commande à honorer', description: `Produire ${Math.ceil(target)} éclats pendant cette partie.`, target, baseline: state.runEarned, rewardInsight: Math.max(2, Math.round(2 + Math.log10(target + 1) * 1.5)), rewardShards: Math.floor(target * 0.2) };
  }
  if (type === 'click') {
    const target = 20 + tier * 5 + Math.floor(randomValue(rng) * 20);
    return { id, type, title: 'Travail de précision', description: `Effectuer ${target} façonnages manuels.`, target, baseline: state.totalClicks, rewardInsight: 2 + Math.floor(target / 25), rewardShards: Math.max(50, Math.floor(getClickPower(state) * target * 2)) };
  }
  if (type === 'build') {
    const target = 3 + Math.floor(tier / 3) + Math.floor(randomValue(rng) * 4);
    return { id, type, title: 'Agrandir les locaux', description: `Acheter ${target} machines, tous modèles confondus.`, target, baseline: state.totalPurchases, rewardInsight: 3 + Math.floor(tier / 4), rewardShards: Math.max(100, Math.floor(getProduction(state) * 30)) };
  }
  if (type === 'upgrade') {
    return { id, type, title: 'Moderniser l’équipement', description: 'Installer une amélioration d’atelier.', target: 1, baseline: state.upgrades.length, rewardInsight: 5 + Math.floor(tier / 5), rewardShards: Math.max(200, Math.floor(getProduction(state) * 45)) };
  }
  return { id, type, title: 'Nouvelles idées', description: 'Terminer une recherche.', target: 1, baseline: state.research.length, rewardInsight: 6 + Math.floor(tier / 5), rewardShards: Math.max(250, Math.floor(getProduction(state) * 60)) };
}

export function fillContracts(state, rng = Math.random) {
  while (state.contracts.length < MAX_CONTRACTS) state.contracts.push(createContract(state, rng));
}

export function claimContract(state, id, now = Date.now(), rng = Math.random) {
  const index = state.contracts.findIndex((contract) => contract.id === id);
  if (index < 0) return { ok: false, reason: 'unknown' };
  const contract = state.contracts[index];
  if (contractProgress(state, contract) < contract.target) return { ok: false, reason: 'progress' };
  const contractMultiplier = hasResearch(state, 'negociation') ? 1.5 : 1;
  const insight = Math.max(1, Math.round(contract.rewardInsight * getInsightMultiplier(state) * contractMultiplier));
  const shards = Math.floor(contract.rewardShards * contractMultiplier);
  state.resources.insight = finite(state.resources.insight + insight);
  state.resources.shards = finite(state.resources.shards + shards);
  state.completedContracts += 1;
  state.contracts.splice(index, 1);
  fillContracts(state, rng);
  addJournal(state, `Contrat accompli : +${insight} inspiration et +${shards} éclats.`, now);
  const achievements = unlockAchievements(state, now);
  return { ok: true, insight, shards, achievements };
}

export function createOpportunity(state, rng = Math.random, now = Date.now()) {
  if (state.opportunity) return state.opportunity;
  const roll = randomValue(rng);
  const kind = roll < 0.5 ? 'commande' : roll < 0.8 ? 'inspiration' : 'materiau';
  const base = Math.max(50, getProduction(state) * 45 + getClickPower(state) * 20);
  const opportunity = {
    id: `opportunity-${state.nextId++}`,
    kind,
    title: kind === 'commande' ? 'Une commande inattendue' : kind === 'inspiration' ? 'Une idée qui demeure' : 'Un lot de matériaux',
    description: kind === 'commande' ? 'Un client souhaite recevoir une petite série.' : kind === 'inspiration' ? 'Une ancienne note mérite votre attention.' : 'Un fournisseur propose des chutes encore utilisables.',
    shards: kind === 'inspiration' ? Math.floor(base * 0.25) : Math.floor(base * (1 + randomValue(rng))),
    insight: kind === 'inspiration' ? 3 + Math.floor(randomValue(rng) * 4) : Math.floor(randomValue(rng) * 2),
    timestamp: now
  };
  state.opportunity = opportunity;
  addJournal(state, `Opportunité : ${opportunity.title}.`, now);
  return opportunity;
}

export function claimOpportunity(state, now = Date.now(), rng = Math.random) {
  if (!state.opportunity) return { ok: false, reason: 'empty' };
  const opportunity = state.opportunity;
  const insight = Math.round(opportunity.insight * getInsightMultiplier(state));
  state.resources.shards = finite(state.resources.shards + opportunity.shards);
  state.resources.insight = finite(state.resources.insight + insight);
  state.stats.opportunities += 1;
  state.opportunity = null;
  state.opportunityIn = 180 + Math.floor(randomValue(rng) * 180);
  addJournal(state, `Opportunité saisie : ${opportunity.title}.`, now);
  const achievements = unlockAchievements(state, now);
  return { ok: true, shards: opportunity.shards, insight, achievements };
}

export function advance(state, seconds, now = Date.now(), rng = Math.random) {
  const elapsed = finite(seconds);
  state.lastTick = now;
  if (elapsed <= 0 || state.settings.paused) return { earned: 0, paused: state.settings.paused };
  state.stats.playTime = finite(state.stats.playTime + elapsed);
  const earned = addEarned(state, getTotalRate(state) * elapsed);
  if (!state.opportunity) {
    state.opportunityIn = Math.max(0, state.opportunityIn - elapsed);
    if (state.opportunityIn <= 0) createOpportunity(state, rng, now);
  }
  const achievements = unlockAchievements(state, now);
  return { earned, achievements };
}

export function applyOfflineProgress(state, now = Date.now(), rng = Math.random) {
  const actualSeconds = Math.max(0, (now - state.lastTick) / 1000);
  state.lastTick = now;
  state.offlineReport = null;
  if (actualSeconds < 5 || state.settings.paused) return null;
  const effectiveSeconds = Math.min(actualSeconds, getOfflineCapHours(state) * 3600);
  const efficiency = getOfflineEfficiency(state);
  const earned = addEarned(state, getTotalRate(state) * effectiveSeconds * efficiency);
  if (!state.opportunity) {
    state.opportunityIn = Math.max(0, state.opportunityIn - effectiveSeconds);
    if (state.opportunityIn <= 0) createOpportunity(state, rng, now);
  }
  if (actualSeconds >= 30 && earned > 0) {
    state.offlineReport = { actualSeconds, seconds: effectiveSeconds, shards: earned, efficiency };
    addJournal(state, `L’atelier a produit ${Math.floor(earned)} éclats pendant votre absence.`, now);
  }
  unlockAchievements(state, now);
  return state.offlineReport;
}

export function getPrestigeGain(state) {
  if (state.runEarned < PRESTIGE_BASE) return 0;
  return Math.max(1, Math.floor(Math.sqrt(state.runEarned / PRESTIGE_BASE)));
}

export function prestige(state, now = Date.now(), rng = Math.random) {
  const gain = getPrestigeGain(state);
  if (gain < 1) return { ok: false, reason: 'progress' };
  state.stats.bestRun = Math.max(state.stats.bestRun, state.runEarned);
  state.stats.prestiges += 1;
  state.resources.renown = finite(state.resources.renown + gain);
  state.resources.shards = state.heritage.capital * 100;
  state.resources.insight = 0;
  state.runEarned = 0;
  state.runClicks = 0;
  for (const generator of GENERATORS) state.generators[generator.id] = 0;
  state.upgrades = [];
  state.research = [];
  state.contracts = [];
  state.opportunity = null;
  state.opportunityIn = 180;
  state.offlineReport = null;
  state.lastTick = now;
  state.journal = [];
  fillContracts(state, rng);
  addJournal(state, `Réorganisation terminée : +${gain} renom. Les héritages demeurent.`, now);
  const achievements = unlockAchievements(state, now);
  return { ok: true, gain, achievements };
}
