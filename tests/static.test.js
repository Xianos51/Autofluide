import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { ACHIEVEMENTS, GENERATORS, HERITAGE, RELEASE_DATE, RESEARCH, UPGRADES, VERSION } from '../src/data.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const game = readFileSync(new URL('../src/game.js', import.meta.url), 'utf8');

test('les identifiants HTML sont uniques', () => {
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(new Set(ids).size, ids.length);
});

test('toutes les ressources locales référencées existent', () => {
  const references = [...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((match) => match[1]);
  assert.ok(references.length >= 2);
  for (const reference of references) {
    assert.equal(existsSync(new URL(`../${reference.slice(2)}`, import.meta.url)), true, reference);
  }
});

test('le site ne dépend d’aucun script ou style distant', () => {
  assert.equal(/(?:src|href)="https?:\/\//.test(html), false);
});

test('les identifiants de contenu sont uniques dans chaque collection', () => {
  for (const collection of [GENERATORS, UPGRADES, RESEARCH, HERITAGE, ACHIEVEMENTS]) {
    const ids = collection.map((item) => item.id);
    assert.equal(new Set(ids).size, ids.length);
  }
});

test('chaque icône utilisée possède un symbole SVG', () => {
  const contentIcons = [GENERATORS, UPGRADES, HERITAGE].flatMap((collection) => collection.map((item) => item.icon));
  const gameIcons = [...game.matchAll(/icon\('([a-z-]+)'/g)].map((match) => match[1]);
  for (const name of new Set([...contentIcons, ...gameIcons])) {
    assert.match(html, new RegExp(`id="i-${name}"`), name);
  }
});

test('la version affichée correspond au paquet et possède une date', () => {
  const packageData = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(packageData.version, VERSION);
  assert.ok(RELEASE_DATE.length > 0);
});
