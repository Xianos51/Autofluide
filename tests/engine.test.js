import test from 'node:test';
import assert from 'node:assert/strict';
import * as Engine from '../src/engine.js';
import { GENERATORS, PRESTIGE_BASE, RESEARCH } from '../src/data.js';

const NOW = 1000000;
const fixedRandom = () => 0.5;

function newState() {
  return Engine.createInitialState(NOW, fixedRandom);
}

function closeTo(actual, expected, tolerance = 1e-8) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} ≠ ${expected}`);
}

test('une nouvelle partie contient trois contrats et aucun générateur', () => {
  const state = newState();
  assert.equal(state.contracts.length, 3);
  assert.equal(state.resources.shards, 0);
  assert.equal(Engine.getProduction(state), 0);
  assert.ok(state.contracts.every((contract) => contract.target > 0));
});

test('le façonnage manuel produit des éclats et débloque le premier succès', () => {
  const state = newState();
  const result = Engine.craft(state, NOW + 1);
  assert.equal(result.ok, true);
  assert.equal(result.earned, 1);
  assert.equal(state.totalClicks, 1);
  assert.equal(state.runClicks, 1);
  assert.equal(state.totalEarned, 1);
  assert.equal(state.resources.shards, 11);
  assert.deepEqual(state.achievements, ['first-click']);
});

test('la pause bloque le façonnage et la production automatique', () => {
  const state = newState();
  state.settings.paused = true;
  state.generators.etabli = 4;
  assert.equal(Engine.craft(state).ok, false);
  const result = Engine.advance(state, 60, NOW + 60000);
  assert.equal(result.paused, true);
  assert.equal(state.totalEarned, 0);
  assert.equal(state.stats.playTime, 0);
});

test('le coût des générateurs suit une progression géométrique', () => {
  const state = newState();
  closeTo(Engine.getGeneratorCost(state, 'etabli'), 15);
  closeTo(Engine.getGeneratorCost(state, 'etabli', 2), 15 + 17.4);
  state.resources.shards = 1000;
  const result = Engine.buyGenerator(state, 'etabli', 2, NOW + 1);
  assert.equal(result.ok, true);
  closeTo(result.cost, 32.4);
  assert.equal(state.generators.etabli, 2);
  assert.equal(state.totalPurchases, 2);
  closeTo(Engine.getGeneratorCost(state, 'etabli'), 15 * Math.pow(1.16, 2));
});

test('un générateur verrouillé ne peut pas être acheté', () => {
  const state = newState();
  state.resources.shards = 1e9;
  const result = Engine.buyGenerator(state, 'tour');
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'locked');
  assert.equal(state.generators.tour, 0);
});

test('l’achat maximum utilise les fonds sans dépasser la réserve', () => {
  const state = newState();
  state.achievements.push('machines-10');
  state.resources.shards = 1000;
  const amount = Engine.getMaxGeneratorAmount(state, 'etabli');
  assert.ok(amount > 1);
  const result = Engine.buyGenerator(state, 'etabli', 'max');
  assert.equal(result.ok, true);
  assert.equal(result.amount, amount);
  assert.ok(state.resources.shards >= 0);
  assert.ok(state.resources.shards < Engine.getGeneratorCost(state, 'etabli'));
});

test('les paliers de 25, 50 et 100 machines augmentent leur rendement', () => {
  const state = newState();
  state.generators.etabli = 25;
  closeTo(Engine.getProduction(state), 0.25 * 25 * 1.5);
  state.generators.etabli = 50;
  closeTo(Engine.getProduction(state), 0.25 * 50 * 2);
  state.generators.etabli = 100;
  closeTo(Engine.getProduction(state), 0.25 * 100 * 4);
});

test('les recherches modifient le clic, la production et les coûts', () => {
  const state = newState();
  state.resources.insight = 1000;
  assert.equal(Engine.buyResearch(state, 'geste').ok, true);
  assert.equal(Engine.getClickPower(state), 2);
  assert.equal(Engine.buyResearch(state, 'organisation').ok, true);
  assert.equal(Engine.getProductionMultiplier(state), 1.25);
  assert.equal(Engine.buyResearch(state, 'optimisation').ok, true);
  closeTo(Engine.getGeneratorCost(state, 'etabli'), 13.5);
  assert.equal(Engine.buyResearch(state, 'geste').reason, 'owned');
});

test('une recherche ne peut pas être achetée sans inspiration', () => {
  const state = newState();
  const result = Engine.buyResearch(state, RESEARCH[0].id);
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'funds');
});

test('les améliorations respectent leurs prérequis et leurs effets', () => {
  const state = newState();
  state.achievements.push('first-click');
  state.resources.shards = 1000;
  assert.equal(Engine.buyUpgrade(state, 'outils').reason, 'locked');
  state.totalClicks = 20;
  const result = Engine.buyUpgrade(state, 'outils');
  assert.equal(result.ok, true);
  assert.equal(Engine.getClickPower(state), 3);
  assert.equal(state.resources.shards, 750);
});

test('la production automatique avance avec le temps actif', () => {
  const state = newState();
  state.generators.etabli = 4;
  state.opportunityIn = 1000;
  const result = Engine.advance(state, 10, NOW + 10000, fixedRandom);
  closeTo(result.earned, 10);
  closeTo(state.totalEarned, 10);
  closeTo(state.stats.playTime, 10);
  assert.equal(state.lastTick, NOW + 10000);
});

test('un contrat terminé donne sa récompense et est remplacé', () => {
  const state = newState();
  state.contracts = [{ id: 'test', type: 'click', title: 'Test', description: 'Test', target: 2, baseline: 0, rewardInsight: 4, rewardShards: 50 }];
  state.totalClicks = 2;
  const before = state.resources.insight;
  const result = Engine.claimContract(state, 'test', NOW + 1, fixedRandom);
  assert.equal(result.ok, true);
  assert.equal(result.insight, 4);
  assert.equal(state.resources.insight, before + 4);
  assert.equal(state.completedContracts, 1);
  assert.equal(state.contracts.length, 3);
  assert.ok(!state.contracts.some((contract) => contract.id === 'test'));
});

test('un contrat incomplet ne peut pas être récolté', () => {
  const state = newState();
  state.contracts = [{ id: 'test', type: 'build', title: 'Test', description: 'Test', target: 5, baseline: 0, rewardInsight: 4, rewardShards: 50 }];
  const result = Engine.claimContract(state, 'test');
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'progress');
  assert.equal(state.completedContracts, 0);
});

test('la négociation augmente les récompenses des contrats', () => {
  const state = newState();
  state.research.push('negociation');
  state.contracts = [{ id: 'test', type: 'click', title: 'Test', description: 'Test', target: 1, baseline: 0, rewardInsight: 4, rewardShards: 50 }];
  state.totalClicks = 1;
  const result = Engine.claimContract(state, 'test');
  assert.equal(result.insight, 6);
  assert.equal(result.shards, 75);
});

test('les opportunités peuvent être créées puis collectées', () => {
  const state = newState();
  const opportunity = Engine.createOpportunity(state, () => 0, NOW);
  assert.equal(opportunity.kind, 'commande');
  const shards = state.resources.shards;
  const result = Engine.claimOpportunity(state, NOW + 1, fixedRandom);
  assert.equal(result.ok, true);
  assert.ok(state.resources.shards > shards);
  assert.equal(state.stats.opportunities, 1);
  assert.equal(state.opportunity, null);
  assert.ok(state.opportunityIn >= 180);
});

test('le minuteur fait apparaître une opportunité sans pression temporelle', () => {
  const state = newState();
  state.opportunityIn = 2;
  Engine.advance(state, 3, NOW + 3000, fixedRandom);
  assert.ok(state.opportunity);
  const id = state.opportunity.id;
  Engine.advance(state, 1000, NOW + 1003000, fixedRandom);
  assert.equal(state.opportunity.id, id);
});

test('le progrès hors ligne est plafonné à quatre heures au départ', () => {
  const state = newState();
  state.generators.etabli = 4;
  state.lastTick = 0;
  const report = Engine.applyOfflineProgress(state, 10 * 3600 * 1000, fixedRandom);
  closeTo(report.actualSeconds, 36000);
  closeTo(report.seconds, 14400);
  closeTo(report.shards, 7200);
  closeTo(state.totalEarned, 7200);
  assert.equal(report.efficiency, 0.5);
});

test('la recherche Anticipation améliore la capacité et le rendement hors ligne', () => {
  const state = newState();
  state.generators.etabli = 4;
  state.research.push('anticipation');
  state.lastTick = 0;
  const report = Engine.applyOfflineProgress(state, 10 * 3600 * 1000, fixedRandom);
  assert.equal(Engine.getOfflineCapHours(state), 8);
  closeTo(report.seconds, 8 * 3600);
  closeTo(report.efficiency, 0.6);
  closeTo(report.shards, 8 * 3600 * 0.6);
});

test('une absence pendant une pause ne produit rien', () => {
  const state = newState();
  state.generators.etabli = 4;
  state.settings.paused = true;
  state.lastTick = 0;
  const report = Engine.applyOfflineProgress(state, 3600000);
  assert.equal(report, null);
  assert.equal(state.totalEarned, 0);
});

test('le prestige réinitialise la partie et conserve les acquis permanents', () => {
  const state = newState();
  state.runEarned = 1000000;
  state.totalEarned = 1000000;
  state.achievements.push('earn-1k', 'earn-1m');
  state.generators.etabli = 20;
  state.research.push('geste');
  state.upgrades.push('outils');
  state.heritage.production = 2;
  state.heritage.capital = 2;
  const result = Engine.prestige(state, NOW + 1, fixedRandom);
  assert.equal(result.ok, true);
  assert.equal(result.gain, 3);
  assert.equal(state.runEarned, 0);
  assert.equal(state.totalEarned, 1000000);
  assert.equal(state.generators.etabli, 0);
  assert.equal(state.research.length, 0);
  assert.equal(state.upgrades.length, 0);
  assert.equal(state.heritage.production, 2);
  assert.equal(state.resources.shards, 200);
  assert.equal(state.stats.prestiges, 1);
  assert.ok(state.resources.renown >= 3);
  assert.equal(state.contracts.length, 3);
});

test('le prestige est impossible sous le seuil initial', () => {
  const state = newState();
  state.runEarned = PRESTIGE_BASE - 1;
  assert.equal(Engine.getPrestigeGain(state), 0);
  assert.equal(Engine.prestige(state).ok, false);
});

test('les héritages coûtent du renom et respectent le niveau maximal', () => {
  const state = newState();
  state.resources.renown = 100;
  const result = Engine.buyHeritage(state, 'production');
  assert.equal(result.ok, true);
  assert.equal(result.cost, 1);
  assert.equal(state.heritage.production, 1);
  assert.equal(Engine.getProductionMultiplier(state), 1.15);
  state.heritage.production = 10;
  assert.equal(Engine.buyHeritage(state, 'production').reason, 'owned');
});

test('les succès ne sont attribués qu’une seule fois', () => {
  const state = newState();
  Engine.craft(state);
  const shards = state.resources.shards;
  Engine.craft(state);
  assert.equal(state.achievements.filter((id) => id === 'first-click').length, 1);
  assert.equal(state.resources.shards, shards + 1);
});

test('la normalisation nettoie une sauvegarde et borne les valeurs', () => {
  const raw = newState();
  raw.resources.shards = -50;
  raw.resources.insight = '12';
  raw.generators.etabli = -4;
  raw.generators.invalide = 100;
  raw.upgrades = ['outils', 'inconnu', 'outils'];
  raw.heritage.production = 999;
  raw.lastTick = NOW + 50000;
  raw.journal = [{ text: '<img src=x onerror=alert(1)>', timestamp: NOW }];
  const state = Engine.normalizeState(raw, NOW);
  assert.equal(state.resources.shards, 0);
  assert.equal(state.resources.insight, 12);
  assert.equal(state.generators.etabli, 0);
  assert.equal(state.generators.invalide, undefined);
  assert.deepEqual(state.upgrades, ['outils']);
  assert.equal(state.heritage.production, 10);
  assert.equal(state.lastTick, NOW);
  assert.equal(state.journal[0].text, '<img src=x onerror=alert(1)>');
  assert.equal(state.contracts.length, 3);
});

test('une sauvegarde JSON fait un aller-retour sans perte des systèmes clés', () => {
  const original = newState();
  original.resources.shards = 5000;
  original.resources.insight = 30;
  original.generators.etabli = 12;
  original.research.push('geste');
  original.settings.discreet = true;
  const restored = Engine.normalizeState(JSON.parse(JSON.stringify(original)), NOW + 1000);
  assert.equal(restored.resources.shards, 5000);
  assert.equal(restored.resources.insight, 30);
  assert.equal(restored.generators.etabli, 12);
  assert.deepEqual(restored.research, ['geste']);
  assert.equal(restored.settings.discreet, true);
  assert.equal(Engine.isSaveData(restored), true);
});

test('les très grandes valeurs saturent sans retomber à zéro', () => {
  assert.equal(Engine.finite(Number.POSITIVE_INFINITY), 1e300);
  const state = newState();
  state.resources.shards = 1e300;
  state.totalEarned = 1e300;
  state.runEarned = 1e300;
  Engine.craft(state);
  assert.equal(state.resources.shards, 1e300);
  assert.equal(state.totalEarned, 1e300);
});

test('tous les générateurs ont une configuration valide et progressive', () => {
  for (let index = 0; index < GENERATORS.length; index += 1) {
    const generator = GENERATORS[index];
    assert.ok(generator.baseCost > 0);
    assert.ok(generator.baseRate > 0);
    if (index > 0) {
      assert.ok(generator.unlockAt > GENERATORS[index - 1].unlockAt);
      assert.ok(generator.baseCost > GENERATORS[index - 1].baseCost);
    }
  }
});
