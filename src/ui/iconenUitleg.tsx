// WEEK-264: infoknop (i) die elk icoon van een weekmenukaart toont, zoals op de kaart, met uitleg.
// WEEK-384: in hetzelfde paneel als de uitleg van de andere pagina's (src/ui/infoBlad.tsx), en bij het eerste
// bezoek wijst een handje naar deze knop (enkel als ze op het scherm staat).
import { useMemo, useState } from 'react';
import { weekmenuInfoBeeld } from '@/lib/infoVensters';
import { InfoBlad } from '@/ui/infoBlad';
import { InfoKnop, useUitlegHandje } from '@/ui/uitlegHandje';

export function IconenUitleg({
  t,
  kleur,
}: {
  t: (sleutel: string) => string;
  kleur: string;
}) {
  const [open, setOpen] = useState(false);
  const { hand, opInfo } = useUitlegHandje('weekmenu');
  const titel = t('planning.iconen.titel');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const beeld = useMemo(() => weekmenuInfoBeeld(t), [titel]);
  return (
    <>
      <InfoKnop
        kleur={kleur}
        label={t('planning.iconen.knop')}
        hand={hand}
        onPress={() => {
          opInfo();
          setOpen(true);
        }}
      />
      <InfoBlad
        beeld={beeld}
        kleur={kleur}
        open={open}
        onSluit={() => setOpen(false)}
        sluitLabel={t('pagina.sluiten')}
        klaarLabel={t('info.begrepen')}
        meerLabel={t('pagina.meer')}
      />
    </>
  );
}
