export const VERSION = '1.0.0';
export const RELEASE_DATE = '18 décembre 2026';
export const SAVE_KEY = 'latelier.save.v1';
export const SAVE_VERSION = 1;
export const PRESTIGE_BASE = 100000;
export const MAX_CONTRACTS = 3;

export const GENERATORS = [
  { id: 'etabli', name: 'Établi', icon: 'hammer', description: 'Un poste simple pour débuter chaque pièce.', baseCost: 15, baseRate: 0.25, unlockAt: 0 },
  { id: 'tour', name: 'Tour à bois', icon: 'tool', description: 'Des formes régulières, produites sans relâche.', baseCost: 120, baseRate: 1.2, unlockAt: 100 },
  { id: 'four', name: 'Four à céramique', icon: 'flame', description: 'La chaleur révèle des éclats plus précieux.', baseCost: 1400, baseRate: 7, unlockAt: 1500 },
  { id: 'presse', name: 'Presse hydraulique', icon: 'press', description: 'Une pression constante pour les séries importantes.', baseCost: 16000, baseRate: 42, unlockAt: 20000 },
  { id: 'modulaire', name: 'Atelier modulaire', icon: 'boxes', description: 'Plusieurs postes réunis dans une même cellule.', baseCost: 180000, baseRate: 260, unlockAt: 250000 },
  { id: 'fabrication', name: 'Fabrication assistée', icon: 'cpu', description: 'Des gestes précis, répétés avec une grande régularité.', baseCost: 2200000, baseRate: 1700, unlockAt: 3000000 },
  { id: 'archive', name: 'Archive générative', icon: 'archive', description: 'Les anciens plans deviennent une source inépuisable.', baseCost: 30000000, baseRate: 11000, unlockAt: 50000000 },
  { id: 'reseau', name: 'Réseau d’ateliers', icon: 'network', description: 'Une multitude de petits ateliers travaille en harmonie.', baseCost: 500000000, baseRate: 78000, unlockAt: 1000000000 }
];

export const UPGRADES = [
  { id: 'outils', name: 'Outils affinés', icon: 'hammer', description: 'La puissance de façonnage est multipliée par 3.', cost: 250, effect: { click: 3 }, requirement: { type: 'totalClicks', value: 20, label: '20 façonnages' } },
  { id: 'routine', name: 'Routine efficace', icon: 'routine', description: 'La production des machines est multipliée par 1,5.', cost: 1500, effect: { production: 1.5 }, requirement: { type: 'totalPurchases', value: 10, label: '10 machines achetées' } },
  { id: 'lumiere', name: 'Lumière du soir', icon: 'sun', description: 'Production ×2 et inspiration gagnée ×1,25.', cost: 12000, effect: { production: 2, insight: 1.25 }, requirement: { type: 'totalEarned', value: 10000, label: '10 000 éclats produits' } },
  { id: 'assistant', name: 'Assistant discret', icon: 'cpu', description: 'Ajoute un façonnage automatique par seconde.', cost: 75000, effect: { autoClick: 1 }, requirement: { type: 'totalPurchases', value: 30, label: '30 machines achetées' } },
  { id: 'resonance', name: 'Résonance', icon: 'network', description: 'La production des machines est multipliée par 2,5.', cost: 500000, effect: { production: 2.5 }, requirement: { type: 'totalEarned', value: 500000, label: '500 000 éclats produits' } },
  { id: 'precision', name: 'Gestes précis', icon: 'tool', description: 'La puissance de façonnage est multipliée par 5.', cost: 2000000, effect: { click: 5 }, requirement: { type: 'totalClicks', value: 250, label: '250 façonnages' } },
  { id: 'synergie', name: 'Synergie des postes', icon: 'boxes', description: 'La production des machines est multipliée par 3.', cost: 20000000, effect: { production: 3 }, requirement: { type: 'totalPurchases', value: 100, label: '100 machines achetées' } },
  { id: 'maitrise', name: 'Maîtrise de l’atelier', icon: 'award', description: 'Tous les gains de production et de façonnage sont doublés.', cost: 200000000, effect: { all: 2 }, requirement: { type: 'totalEarned', value: 200000000, label: '200 M d’éclats produits' } }
];

export const RESEARCH = [
  { id: 'geste', name: 'Étude du geste', description: 'Puissance de façonnage ×2.', cost: 5, effect: 'click' },
  { id: 'organisation', name: 'Organisation des postes', description: 'Production des machines ×1,25.', cost: 12, effect: 'production' },
  { id: 'anticipation', name: 'Anticipation', description: 'Hors ligne : +4 h de capacité et +10 % de rendement.', cost: 20, effect: 'offline' },
  { id: 'automation', name: 'Répétition automatique', description: 'Gagne 50 % de la puissance de façonnage chaque seconde.', cost: 40, effect: 'automation' },
  { id: 'negociation', name: 'Art de la négociation', description: 'Récompenses des contrats ×1,5.', cost: 65, effect: 'contracts' },
  { id: 'optimisation', name: 'Optimisation des matériaux', description: 'Coût des machines réduit de 10 %.', cost: 90, effect: 'cost' },
  { id: 'curiosite', name: 'Curiosité entretenue', description: 'Toute l’inspiration gagnée est augmentée de 25 %.', cost: 130, effect: 'insight' },
  { id: 'synthese', name: 'Synthèse des méthodes', description: 'Production des machines ×1,5.', cost: 200, effect: 'synthesis' }
];

export const HERITAGE = [
  { id: 'production', name: 'Mémoire des machines', icon: 'boxes', description: '+15 % de production par niveau.', baseCost: 1, maxLevel: 10 },
  { id: 'click', name: 'Mémoire du geste', icon: 'hammer', description: '+25 % de puissance de façonnage par niveau.', baseCost: 1, maxLevel: 10 },
  { id: 'capital', name: 'Réserve matérielle', icon: 'archive', description: 'Commence chaque nouvelle partie avec 100 éclats par niveau.', baseCost: 2, maxLevel: 5 },
  { id: 'offline', name: 'Veille de l’atelier', icon: 'clock', description: '+2 h hors ligne et +10 % de rendement par niveau.', baseCost: 2, maxLevel: 5 },
  { id: 'insight', name: 'Carnet partagé', icon: 'book', description: '+20 % d’inspiration gagnée par niveau.', baseCost: 2, maxLevel: 10 }
];

export const ACHIEVEMENTS = [
  { id: 'first-click', name: 'Première pièce', description: 'Façonner une pièce.', goal: { type: 'totalClicks', value: 1 }, reward: { shards: 10 } },
  { id: 'click-100', name: 'Le geste juste', description: 'Effectuer 100 façonnages.', goal: { type: 'totalClicks', value: 100 }, reward: { insight: 2 } },
  { id: 'earn-1k', name: 'Première commande', description: 'Produire 1 000 éclats au total.', goal: { type: 'totalEarned', value: 1000 }, reward: { shards: 100 } },
  { id: 'earn-1m', name: 'Belle réputation', description: 'Produire 1 M d’éclats au total.', goal: { type: 'totalEarned', value: 1000000 }, reward: { insight: 10 } },
  { id: 'machines-10', name: 'Atelier garni', description: 'Acheter 10 machines.', goal: { type: 'totalPurchases', value: 10 }, reward: { shards: 250 } },
  { id: 'machines-100', name: 'Cadence soutenue', description: 'Acheter 100 machines.', goal: { type: 'totalPurchases', value: 100 }, reward: { insight: 8 } },
  { id: 'research-3', name: 'Esprit curieux', description: 'Terminer 3 recherches dans une même partie.', goal: { type: 'researchCount', value: 3 }, reward: { insight: 5 } },
  { id: 'contracts-5', name: 'Personne de confiance', description: 'Accomplir 5 contrats.', goal: { type: 'completedContracts', value: 5 }, reward: { insight: 5 } },
  { id: 'prestige-1', name: 'Nouveau départ', description: 'Réorganiser l’atelier une fois.', goal: { type: 'prestiges', value: 1 }, reward: { renown: 1 } },
  { id: 'prestige-5', name: 'Tradition transmise', description: 'Réorganiser l’atelier 5 fois.', goal: { type: 'prestiges', value: 5 }, reward: { renown: 3 } },
  { id: 'opportunities-5', name: 'Bon timing', description: 'Saisir 5 opportunités.', goal: { type: 'opportunities', value: 5 }, reward: { insight: 4 } },
  { id: 'playtime-3600', name: 'Temps bien employé', description: 'Passer une heure dans l’atelier.', goal: { type: 'playTime', value: 3600 }, reward: { insight: 3 } }
];

export const RELEASE_NOTES = [
  'Huit machines à débloquer et à faire évoluer.',
  'Améliorations, recherches et contrats sans limite de temps.',
  'Prestige, héritages permanents et douze succès.',
  'Progression hors ligne, export et import de sauvegarde.',
  'Mode discret, pause et interface adaptable aux petits écrans.'
];
