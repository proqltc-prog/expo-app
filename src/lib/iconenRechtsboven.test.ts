// WEEK-385: de iconen rechtsboven (tandwiel en uitleg) zijn groot genoeg en in dezelfde stijl als de rest van de app.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '..', '..');
const bron = (pad: string) => readFileSync(join(root, pad), 'utf8');
const ion = JSON.parse(bron('node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Ionicons.json')) as Record<string, number>;
const getal = (tekst: string, re: RegExp) => Number(tekst.match(re)?.[1]);

describe('WEEK-385: grotere iconen rechtsboven', () => {
  const gezin = bron('src/ui/gezinKnop.tsx');
  const info = bron('src/ui/uitlegHandje.tsx');
  it('het tandwiel is het echte Ionicons-icoon, geen leesteken meer', () => {
    assert.match(gezin, /<Ionicons name="settings-outline" size=\{GEZIN_ICOON_GROOTTE\}/);
    assert.ok(ion['settings-outline'] !== undefined);
    assert.ok(!gezin.includes('⚙'));
  });
  it('het tandwiel is minstens 28 groot met een tikzone van 44', () => {
    assert.ok(getal(gezin, /GEZIN_ICOON_GROOTTE = (\d+)/) >= 28);
    assert.ok(getal(gezin, /vak: \{ width: (\d+)/) >= 44);
  });
  it('het (i)-icoon is minstens 30 groot met een tikzone van 44 × 44', () => {
    assert.ok(getal(info, /INFO_ICOON_GROOTTE = (\d+)/) >= 30);
    assert.match(info, /grootte = INFO_ICOON_GROOTTE/);
    assert.match(info, /knop: \{ minHeight: 44, minWidth: 44/);
  });
  it('maar niet te groot naast de paginatitel', () => {
    assert.ok(getal(info, /INFO_ICOON_GROOTTE = (\d+)/) <= 32);
    assert.ok(getal(gezin, /GEZIN_ICOON_GROOTTE = (\d+)/) <= 32);
  });
  it('regressie WEEK-268: de oplichtende ring rond het tandwiel blijft, en het icoon wordt dan wit', () => {
    assert.match(gezin, /gezinIcoonOplichten\(profiel\)/);
    assert.match(gezin, /color=\{oplichten \? '#fff' : kleur\}/);
    assert.match(gezin, /s\.ring/);
  });
  it('regressie WEEK-384/289: het handje en het witte rondje op een foto blijven', () => {
    assert.match(info, /\{hand && <Handje /);
  });
  it('op de foto van het gezinsprofiel: de (i) en de terugpijl hebben hetzelfde rondje en icoon', () => {
    const pagina = bron('src/ui/paginaInfo.tsx');
    const terug = bron('src/ui/terugKnop.tsx');
    assert.match(pagina, /knopRond: \{ \.\.\.ROND_KNOP, minWidth: 0, minHeight: 0 \}/);
    assert.match(pagina, /marginRight: kopRandRechts\(schuifbalkBreedte\(\)\)/);
    assert.match(terug, /style=\{\{ \.\.\.ROND_KNOP, marginLeft: KOP_RAND \}\}/);
    assert.match(pagina, /grootte=\{rond \? ROND_ICOON : undefined\}/);
    assert.match(terug, /size=\{ROND_ICOON\}/);
  });
});
