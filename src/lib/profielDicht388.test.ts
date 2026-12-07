// WEEK-388: bij elke opening van het gezinsprofiel staan alle blokken dicht.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const profiel = readFileSync(join(__dirname, '..', '..', 'app', 'profiel.tsx'), 'utf8');

describe('WEEK-388: gezinsprofiel altijd dichtgeklapt', () => {
  it('bij de eerste opening staat niets open', () => {
    assert.match(profiel, /const \[uitgeklapt, setUitgeklapt\] = useState<Set<string>>\(new Set\(\)\);/);
  });
  it('bij het verlaten worden alle blokken toegeklapt, zodat de volgende opening ook dicht is', () => {
    const focus = profiel.slice(profiel.indexOf('useFocusEffect('), profiel.indexOf('}, [])', profiel.indexOf('useFocusEffect(')));
    assert.match(focus, /return \(\) => \{\s*onthoudVertrekUitGezinsprofiel\(\);\s*setUitgeklapt\(new Set\(\)\);\s*\};/);
  });
  it('regressie WEEK-100: het vertrek wordt nog altijd onthouden voor de weekplanner', () => {
    assert.match(profiel, /onthoudVertrekUitGezinsprofiel\(\);/);
  });
});
