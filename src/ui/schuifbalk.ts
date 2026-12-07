// WEEK-385: breedte van de schuifbalk van de browser (enkel op het web; op een telefoon 0). Eén keer gemeten.
import { Platform } from 'react-native';

let gemeten: number | undefined;

export function schuifbalkBreedte(): number {
  if (gemeten !== undefined) return gemeten;
  gemeten = 0;
  if (Platform.OS !== 'web' || typeof document === 'undefined' || !document.body) return gemeten;
  const proef = document.createElement('div');
  proef.style.cssText = 'position:absolute;top:-9999px;width:100px;height:100px;overflow:scroll;visibility:hidden';
  document.body.appendChild(proef);
  gemeten = Math.max(0, proef.offsetWidth - proef.clientWidth);
  proef.remove();
  return gemeten;
}
