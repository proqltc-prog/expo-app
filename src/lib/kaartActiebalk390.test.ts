// WEEK-390: de kaart van een gerecht op het weekmenu: boven foto en gegevens, onderaan één actiebalk.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const index = readFileSync(join(__dirname, '..', '..', 'app', 'index.tsx'), 'utf8').replace(/\r\n/g, '\n');
const kaart = index.slice(index.indexOf('kaarten.dagen.map('), index.indexOf('{/* WEEK-284: de vraag bij het vuilbakje'));

describe('WEEK-390: kaart met actiebalk onderaan', () => {
  it('de naam staat op hoogstens 2 regels', () => {
    assert.match(kaart, /<Text style=\{s\.naam\} numberOfLines=\{2\}>/);
  });
  it('één statuslabel bovenaan, en niet meer na koken (dan zegt de knop het)', () => {
    assert.match(kaart, /\{!gedaan && \(\s*<Text style=\{bevestigd \? s\.statusAan : s\.statusWacht\}>/);
    assert.doesNotMatch(kaart, /planning\.gedaan'/);
  });
  it('het boekje staat rechtsboven, het vuilbakje niet meer ernaast', () => {
    const kop = kaart.slice(kaart.indexOf('<View style={s.kaartKopRij}>'), kaart.indexOf('<Text style={s.naam}'));
    assert.match(kop, /naam="book-outline"/);
    assert.doesNotMatch(kop, /trash-outline/);
  });
  it('vóór bevestigen: de vier keuzes in de actiebalk (regressie WEEK-284, rechten van de beheerder)', () => {
    const balk = kaart.slice(kaart.indexOf('{wijzigbaar ? ('), kaart.indexOf(') : bevestigd ? ('));
    assert.match(balk, /<View style=\{s\.actieBalk\}>/);
    for (const icoon of ['checkmark-circle-outline', 'refresh-outline', 'create-outline', 'trash-outline']) assert.match(balk, new RegExp(`naam="${icoon}"`), icoon);
    assert.equal((balk.match(/mag \? /g) ?? []).length, 4);
  });
  it('na bevestigen: een fijne knop Gekookt voor elk gezinslid, met het vuilbakje (regressie WEEK-319/389)', () => {
    const balk = kaart.slice(kaart.indexOf(') : bevestigd ? ('), kaart.indexOf(') : null}'));
    assert.match(balk, /style=\{\(\{ pressed \}\) => \[s\.gekooktKnop, gedaan && s\.gekooktKnopAan/);
    assert.match(balk, /onPress=\{\(\) => wisselGedaanKnop\(index\)\}/);
    assert.match(balk, /accessibilityRole="checkbox"/);
    assert.match(balk, /naam="trash-outline"/);
    assert.match(index, /gekooktKnop: \{ flexDirection: 'row'[^}]*height: 38, paddingHorizontal: 16, borderRadius: 19/);
    assert.doesNotMatch(index, /gekooktKnop: \{ flex: 1/);
  });
  it('de foto staat links in de echte verhouding (4:3), niet uitgerekt; gegevens en knoppen in de rechterkolom', () => {
    assert.match(index, /kaartRij: \{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 \}/);
    assert.match(kaart, /<GerechtFoto [^>]*breedte=\{fotoMaat\.breedte\} hoogte=\{fotoMaat\.hoogte\} \/>/);
    assert.doesNotMatch(index, /vulOuder|fotoZij/);
    const kolom = kaart.slice(kaart.indexOf('<View style={s.kaartInhoud}>'));
    assert.ok(kolom.indexOf('<View style={s.actieBalk}>') > kolom.indexOf('{/* WEEK-387: de sterren van het gezin achter de kooktijd'));
  });
  it('de knoppen zijn verdeeld over de kolom en passen op een smalle telefoon (4 × 38 + 3 × 4 ≤ 200)', () => {
    assert.match(index, /actieBalk: \{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4, marginTop: 8, width: '100%', maxWidth: 200 \}/);
    assert.match(index, /actieIcoon: \{ width: 38, height: 38/);
    assert.ok(4 * 38 + 3 * 4 <= 200);
  });
  it('regressie WEEK-387: de sterren blijven achter de kooktijd', () => {
    assert.match(kaart, /t\('algemeen\.minuten', \{ n: recept\.minuten \}\)\}<\/Text>\s*\{\/\* WEEK-387: de sterren van het gezin achter de kooktijd/);
  });
});
