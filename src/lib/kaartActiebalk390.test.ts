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
  it('na bevestigen: één brede knop Gekookt voor elk gezinslid, met het vuilbakje (regressie WEEK-319/389)', () => {
    const balk = kaart.slice(kaart.indexOf(') : bevestigd ? ('), kaart.indexOf(') : null}'));
    assert.match(balk, /style=\{\(\{ pressed \}\) => \[s\.gekooktKnop, gedaan && s\.gekooktKnopAan/);
    assert.match(balk, /onPress=\{\(\) => wisselGedaanKnop\(index\)\}/);
    assert.match(balk, /accessibilityRole="checkbox"/);
    assert.match(balk, /naam="trash-outline"/);
    assert.match(index, /gekooktKnop: \{ flex: 1,[^}]*height: 44/);
  });
  it('de actiebalk loopt over de volle breedte, onder een dunne lijn', () => {
    assert.match(index, /actieBalk: \{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, paddingTop: 12, borderTopWidth: StyleSheet\.hairlineWidth/);
    assert.ok(kaart.indexOf('<View style={s.actieBalk}>') > kaart.indexOf('{/* WEEK-387: de sterren van het gezin achter de kooktijd'));
  });
  it('regressie WEEK-387: de sterren blijven achter de kooktijd', () => {
    assert.match(kaart, /t\('algemeen\.minuten', \{ n: recept\.minuten \}\)\}<\/Text>\s*\{\/\* WEEK-387: de sterren van het gezin achter de kooktijd/);
  });
});
