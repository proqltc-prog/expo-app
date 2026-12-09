// WEEK-390: de foto op de kaart in het weekmenu: 4:3, zo groot als past naast de vier knoppen.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { FOTO_MAX, FOTO_MIN, KAART_BINNEN, KAART_MARGE, KNOPPEN_BREEDTE, kaartFotoMaat } from './kaartFoto';

describe('WEEK-390: maat van de foto op de kaart', () => {
  it('altijd 4:3 (niet uitgerekt)', () => {
    for (const w of [320, 340, 360, 375, 412, 600, 1200]) {
      const { breedte, hoogte } = kaartFotoMaat(w);
      assert.ok(Math.abs(breedte / hoogte - 4 / 3) < 0.03, `${w}: ${breedte}x${hoogte}`);
    }
  });
  it('op een gewone telefoon (375) groter dan de oude 96 en de knoppen passen ernaast', () => {
    const { breedte } = kaartFotoMaat(375);
    assert.ok(breedte > 96);
    assert.ok(375 - KAART_MARGE - KAART_BINNEN - breedte >= KNOPPEN_BREEDTE);
  });
  it('tussen de grenzen, ook op heel smalle en heel brede schermen', () => {
    assert.equal(kaartFotoMaat(300).breedte, FOTO_MIN);
    assert.equal(kaartFotoMaat(1200).breedte, FOTO_MAX);
  });
});
