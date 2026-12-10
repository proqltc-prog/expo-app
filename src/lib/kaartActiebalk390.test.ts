// WEEK-390: de kaart van een gerecht op het weekmenu: links de foto met de knoppen eronder, rechts de gegevens.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const index = readFileSync(join(__dirname, '..', '..', 'app', 'index.tsx'), 'utf8').replace(/\r\n/g, '\n');
const kaart = index.slice(index.indexOf('kaarten.dagen.map('), index.indexOf('{/* WEEK-284: de vraag bij het vuilbakje'));
const links = kaart.slice(kaart.indexOf('<View style={s.kaartLinks}>'), kaart.indexOf('<View style={s.kaartInhoud}>'));

describe('WEEK-390: kaart met de knoppen onder de foto', () => {
  it('de naam staat op hoogstens 3 regels (WEEK-391), naast of onder de icoontjes', () => {
    assert.match(kaart, /\{inhoudBreed && <Text style=\{s\.naam\} numberOfLines=\{3\}>/);
    assert.match(kaart, /\{!inhoudBreed && <Text style=\{s\.naam\} numberOfLines=\{3\}>/);
  });
  it('één statuslabel bovenaan, en niet meer na koken (dan zegt de knop het)', () => {
    assert.match(kaart, /\{!gedaan && \(\s*<Text style=\{bevestigd \? s\.statusAan : s\.statusWacht\}>/);
    assert.doesNotMatch(kaart, /planning\.gedaan'/);
  });
  it('vóór bevestigen: de vier keuzes onder de foto, twee per rij (regressie WEEK-284, rechten van de beheerder)', () => {
    assert.match(links, /<GerechtFoto /);
    const rij = links.slice(links.indexOf('{wijzigbaar ? ('), links.indexOf(') : bevestigd ? ('));
    assert.match(rij, /<View style=\{s\.actieRij\}>/);
    for (const icoon of ['checkmark-circle-outline', 'refresh-outline', 'create-outline', 'trash-outline']) assert.match(rij, new RegExp(`naam="${icoon}"`), icoon);
    assert.equal((rij.match(/mag \? /g) ?? []).length, 4);
    assert.match(index, /kaartLinks: \{ width: 96, gap: 8 \}/);
    assert.match(index, /actieRij: \{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 \}/);
  });
  it('na bevestigen: een fijne knop Gekookt onder de foto, voor elk gezinslid (regressie WEEK-389)', () => {
    const knop = links.slice(links.indexOf(') : bevestigd ? ('));
    assert.match(knop, /style=\{\(\{ pressed \}\) => \[s\.gekooktKnop, gedaan && s\.gekooktKnopAan/);
    assert.match(knop, /onPress=\{\(\) => wisselGedaanKnop\(index\)\}/);
    assert.match(knop, /accessibilityRole="checkbox"/);
    assert.match(index, /gekooktKnop: \{ flexDirection: 'row'[^}]*height: 36, width: 96, borderRadius: 18/);
  });
  it('het vuilbakje van een bevestigd gerecht staat naast het boekje (regressie WEEK-319)', () => {
    // WEEK-391: de icoontjes blijven rechtsboven, in de koprij (vóór de naam op een smalle kaart).
    const kop = kaart.slice(kaart.indexOf('<View style={[s.kaartKopRij'), kaart.indexOf('{!inhoudBreed && <Text style={s.naam}'));
    assert.match(kop, /<View style=\{s\.kopIcoontjes\}>/);
    assert.match(kop, /!wijzigbaar && bevestigd && !gedaan && magDagVerwijderen\(kaarten\.dagen\[index\]\) && \(\s*<ActieIcoon\s*klein\s*naam="trash-outline"/);
    assert.match(kop, /naam="book-outline"/);
  });
  it('geen aparte balk onderaan de kaart meer', () => {
    assert.doesNotMatch(index, /actieBalk/);
  });
  it('regressie WEEK-387: de sterren blijven achter de kooktijd', () => {
    assert.match(kaart, /t\('algemeen\.minuten', \{ n: recept\.minuten \}\)\}<\/Text>\s*\{\/\* WEEK-387: de sterren van het gezin achter de kooktijd/);
  });
});
