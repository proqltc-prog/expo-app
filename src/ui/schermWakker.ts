// WEEK-333: het scherm blijft aan zolang een pagina in beeld is (bv. de bereiding tijdens het koken).
// Aan bij het in beeld komen, uit bij het verlaten: het bereidingsscherm wordt hergebruikt (WEEK-210), dus niet
// enkel bij het aanmaken. Lukt het niet (bv. een browser zonder Wake Lock), dan gewoon het normale gedrag.
// WEEK-375: in de webversie laat de browser de Wake Lock los als de pagina even verborgen is; daarom vragen we
// het opnieuw aan telkens de pagina terug zichtbaar wordt.
import { useCallback } from 'react';
import { Platform } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { wakkerBijZichtbaar } from '@/lib/wakkerBijZichtbaar';

export function useSchermWakker(tag: string): void {
  useFocusEffect(
    useCallback(() => {
      const vraagAan = () => {
        activateKeepAwakeAsync(tag).catch(() => undefined);
      };
      vraagAan();
      const stopLuisteren =
        Platform.OS === 'web' && typeof document !== 'undefined' ? wakkerBijZichtbaar(document, vraagAan) : () => undefined;
      return () => {
        stopLuisteren();
        deactivateKeepAwake(tag).catch(() => undefined);
      };
    }, [tag])
  );
}
