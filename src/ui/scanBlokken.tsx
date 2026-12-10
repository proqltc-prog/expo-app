// Het resultaat van een gescand product (WEEK-220): Nutri-Score en NOVA (WEEK-299: geen eigen score meer),
// de voedingstabel gegroepeerd in plus- en minpunten, en de additieven (ingeklapt, met EU-waarschuwing: WEEK-224).
// Gedeeld door het scanscherm en de productdetails in de frigo.
import { PALET } from '@/lib/thema';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { additiefWeergave, type AdditiefWeergave } from '@/data/additieven';
import { additievenMetRegel, telEuRegels, type EuStatus } from '@/data/euAdditieven';
import { Sleutel, voedingGetal } from '@/i18n';
import { isDrank, type Product } from '@/lib/openfoodfacts';
import { additievenGekend } from '@/lib/score';
import { allergeenNaam, allergenenStatus } from '@/lib/allergenen';
import { beoordeelIngredienten, novaRedenTekst } from '@/lib/ingredienten';
import { voedingstabel, type Beoordeling, type Grens, type RijSleutel, type TabelRij } from '@/lib/voedingstabel';
import { useTaal } from '@/ui/taal';

const INKT = PALET.inkt;
const MUTED = PALET.grijs;
const LIJN = PALET.rand;
const KLEUR = PALET.petrol;

// Kleuren van de officiële Nutri-Score; tekst donker op de lichte vakken voor het contrast.
const NUTRI: { letter: string; bg: string; tekst: string }[] = [
  { letter: 'a', bg: '#038141', tekst: '#fff' },
  { letter: 'b', bg: '#85BB2F', tekst: '#1c2b08' },
  { letter: 'c', bg: '#FECB02', tekst: '#3a2f00' },
  { letter: 'd', bg: '#EE8100', tekst: '#fff' },
  { letter: 'e', bg: '#E63E11', tekst: '#fff' },
];
const NOVA: { groep: number; bg: string; tekst: string }[] = [
  { groep: 1, bg: '#2e7d4f', tekst: '#fff' },
  { groep: 2, bg: '#A8C23D', tekst: '#1c2b08' },
  { groep: 3, bg: '#E8A33D', tekst: '#3a2400' },
  { groep: 4, bg: '#B3402A', tekst: '#fff' },
];

// Icoon en kleur per beoordeling in de tabel: vierkantje met icoon en een gekleurd label voor de waarde.
const STIJL: Record<Beoordeling, { icoon: keyof typeof Ionicons.glyphMap; bg: string; tekst: string }> = {
  goed: { icoon: 'checkmark', bg: '#DCEFE3', tekst: '#1D5A38' },
  gemiddeld: { icoon: 'remove', bg: '#FBEBCF', tekst: '#7A4A06' },
  teVeel: { icoon: 'arrow-up', bg: '#F8DCD3', tekst: '#8A2C14' },
  info: { icoon: 'information', bg: PALET.mist, tekst: MUTED },
};

// Additieven waar de EU-wet iets over zegt (WEEK-224): rood = niet meer toegelaten, oranje = verplichte waarschuwing.
const EU_STIJL: Record<EuStatus, { rand: string; bg: string; tekst: string }> = {
  verboden: { rand: '#B3402A', bg: '#F8DCD3', tekst: '#8A2C14' },
  waarschuwing: { rand: '#E8A33D', bg: '#FBEBCF', tekst: '#7A4A06' },
};

const LABEL: Record<RijSleutel, Sleutel> = {
  kcal: 'voeding.kcal',
  vet: 'voeding.vet',
  verzadigd: 'voeding.waarvanVerzadigd',
  koolhydraten: 'voeding.koolhydraten',
  suikers: 'voeding.waarvanSuikers',
  vezels: 'voeding.vezels',
  eiwitten: 'voeding.eiwitten',
  zout: 'voeding.zout',
};

function Balk({ vakken, actief }: { vakken: { sleutel: string; tekst: string; bg: string; kleur: string }[]; actief?: string }) {
  return (
    <View style={s.balk}>
      {vakken.map((v) => {
        const aan = v.sleutel === actief;
        return (
          <View
            key={v.sleutel}
            style={[s.vak, { backgroundColor: v.bg }, aan && s.vakActief, aan && { flex: 1.5 }]}
            accessibilityState={{ selected: aan }}
          >
            <Text style={[s.vakTekst, { color: v.kleur }, aan && { fontSize: 24 }]}>{v.tekst}</Text>
          </View>
        );
      })}
    </View>
  );
}

function Kaart({ titel, kant, nadruk, children }: { titel: string; kant?: string; nadruk?: boolean; children: React.ReactNode }) {
  return (
    <View style={[s.kaart, nadruk && s.kaartNadruk]}>
      <View style={s.kaartKop}>
        <Text style={s.kaartTitel}>{titel}</Text>
        {kant ? <Text style={s.kant}>{kant}</Text> : null}
      </View>
      {children}
    </View>
  );
}

export function ScanBlokken({ product: p }: { product: Product }) {
  const { t, tn, taal } = useTaal();
  // WEEK-310: de balken blijven zichtbaar; uitleg en tabellen zitten ingeklapt onder Nutri-Score en NOVA.
  // Elk nieuw product (en elke keer dat de scanner opent) begint ingeklapt: de component wordt dan opnieuw opgebouwd.
  const [nutriOpen, setNutriOpen] = useState(false);
  const [novaOpen, setNovaOpen] = useState(false);
  const telling = telEuRegels(p.additieven);
  const ernst: EuStatus | null = telling.verboden ? 'verboden' : telling.waarschuwing ? 'waarschuwing' : null;
  const drank = isDrank(p);
  const tabel = voedingstabel(p, drank);
  const g = (n: number) => voedingGetal(taal, n); // WEEK-291: geen afronding op 1 decimaal

  const waarde = (r: TabelRij) => (r.waarde === undefined ? '–' : `${g(r.waarde)} ${r.sleutel === 'kcal' ? 'kcal' : 'g'}`);
  const grensTekst = (grens: Grens) => {
    switch (grens.code) {
      case 'laag': return t('grens.laag', { max: g(grens.max) });
      case 'midden': return t('grens.midden', { min: g(grens.min), max: g(grens.max) });
      case 'hoog': return t('grens.hoog', { min: g(grens.min) });
      case 'vezels': return t('grens.vezels', { min: g(grens.min) });
      case 'eiwit': return t('grens.eiwit', { procent: grens.procent });
    }
  };

  const Rij = ({ r }: { r: TabelRij }) => {
    const stijl = STIJL[r.beoordeling];
    return (
      <View style={s.rij} accessibilityLabel={`${t(LABEL[r.sleutel])}: ${waarde(r)}${r.grens ? `, ${grensTekst(r.grens)}` : ''}`}>
        <View style={[s.icoon, { backgroundColor: stijl.bg }]}>
          <Ionicons name={stijl.icoon} size={17} color={stijl.tekst} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.rijNaam}>{t(LABEL[r.sleutel])}</Text>
          {r.grens ? <Text style={s.rijGrens}>{grensTekst(r.grens)}</Text> : null}
        </View>
        <View style={[s.waarde, r.beoordeling !== 'info' && { backgroundColor: stijl.bg }]}>
          <Text style={[s.waardeTekst, r.beoordeling !== 'info' && { color: stijl.tekst }]}>{waarde(r)}</Text>
        </View>
      </View>
    );
  };

  const groepen: { sleutel: keyof typeof tabel; titel: Sleutel; kleur: string }[] = [
    { sleutel: 'plus', titel: 'scan.groepPlus', kleur: STIJL.goed.tekst },
    { sleutel: 'min', titel: 'scan.groepMin', kleur: STIJL.teVeel.tekst },
    { sleutel: 'overig', titel: 'scan.groepOverig', kleur: MUTED },
  ];
  const zichtbaar = groepen.filter((gr) => tabel[gr.sleutel].length > 0); // een lege groep verdwijnt

  // WEEK-290: het EFSA-risico op te veel inname, in gewone taal, met de link naar het advies.
  const Efsa = ({ efsa }: { efsa: NonNullable<AdditiefWeergave['efsa']> }) => (
    <View style={s.efsa}>
      <Text style={s.efsaTekst}>{t(`efsa.${efsa.risico}`, { bron: efsa.jaar ? `EFSA (${efsa.jaar})` : 'EFSA' })}</Text>
      {efsa.url ? (
        <Pressable onPress={() => Linking.openURL(efsa.url!)} accessibilityRole="link" hitSlop={6}>
          <Text style={s.efsaLink}>{t('efsa.link')}</Text>
        </Pressable>
      ) : null}
    </View>
  );

  // Ingeklapte regel met een korte samenvatting en een pijltje; tikken toont de uitleg en de tabellen.
  const Uitklap = ({ open, onPress, tekst }: { open: boolean; onPress: () => void; tekst: string }) => (
    <Pressable style={s.uitklap} onPress={onPress} accessibilityRole="button" accessibilityState={{ expanded: open }} hitSlop={4}>
      <Text style={s.uitklapTekst}>{tekst}</Text>
      <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={KLEUR} />
    </Pressable>
  );

  // WEEK-307: wat de NOVA-groep veroorzaakt, volgens Open Food Facts.
  const novaRedenLijst = (p.novaRedenen ?? [])
    .map((r) =>
      r.soort === 'additief'
        ? [additiefWeergave(r.id, taal).code, additiefWeergave(r.id, taal).omschrijving?.split(' · ')[0]].filter(Boolean).join(' ')
        : r.soort === 'categorie'
          ? `${t('scan.novaRedenCategorie')} (${novaRedenTekst(r)})`
          : novaRedenTekst(r, p.ingredienten)
    )
    .join(', ');
  const ingr = p.ingredienten?.length ? beoordeelIngredienten(p.ingredienten, p.nova, p.novaRedenen) : null;

  return (
    <View style={s.root}>
      {/* WEEK-299: geen eigen score meer; enkel de officiële gegevens van Open Food Facts. */}
      <Kaart titel={t('scan.nutriscoreTitel')} kant={t('scan.bronOff')}>
        {p.nutriscore ? (
          <Balk
            actief={p.nutriscore}
            vakken={NUTRI.map((n) => ({ sleutel: n.letter, tekst: n.letter.toUpperCase(), bg: n.bg, kleur: n.tekst }))}
          />
        ) : (
          <Text style={s.uitleg}>{t('scan.nutriscoreOnbekend')}</Text>
        )}
        <Uitklap
          open={nutriOpen}
          onPress={() => setNutriOpen((o) => !o)}
          tekst={t('scan.nutriSamenvatting', { plus: tabel.plus.length, min: tabel.min.length })}
        />
        {nutriOpen && (
          <>
            <Text style={s.uitleg}>{t('scan.nutriscoreUitleg')}</Text>
            <Text style={s.kop}>{t(drank ? 'scan.per100ml' : 'scan.per100')}</Text>
            <View style={s.tabel}>
              {zichtbaar.map((gr, i) => (
                <View key={gr.sleutel} style={i > 0 && s.groepScheiding}>
                  <Text style={[s.groepTitel, { color: gr.kleur }]} accessibilityRole="header">{t(gr.titel)}</Text>
                  {tabel[gr.sleutel].map((r) => <Rij key={r.sleutel} r={r} />)}
                </View>
              ))}
            </View>
          </>
        )}
      </Kaart>

      <Kaart titel={t('scan.novaTitel')} kant={t('scan.bronOff')}>
        {p.nova ? (
          <Balk
            actief={String(p.nova)}
            vakken={NOVA.map((n) => ({ sleutel: String(n.groep), tekst: String(n.groep), bg: n.bg, kleur: n.tekst }))}
          />
        ) : (
          <Text style={s.uitleg}>{t('scan.novaOnbekend')}</Text>
        )}
        {/* WEEK-224: een additief waar de EU-wet iets over zegt, blijft ook ingeklapt zichtbaar. */}
        {(['verboden', 'waarschuwing'] as const).map((status) =>
          telling[status] ? (
            <View key={status} style={[s.euBalk, { backgroundColor: EU_STIJL[status].bg }]}>
              <Ionicons name="warning-outline" size={17} color={EU_STIJL[status].tekst} />
              <Text style={[s.euBalkTekst, { color: EU_STIJL[status].tekst }]}>
                {tn(status === 'verboden' ? 'scan.euVerboden' : 'scan.euWaarschuwing', telling[status])}
              </Text>
            </View>
          ) : null,
        )}
        <Uitklap
          open={novaOpen}
          onPress={() => setNovaOpen((o) => !o)}
          tekst={p.nova && novaRedenLijst ? t('scan.novaReden', { groep: p.nova, lijst: novaRedenLijst }) : t('scan.novaMeer')}
        />
        {novaOpen && (
          <>
            <Text style={s.uitleg}>{t('scan.novaUitleg')}</Text>

            {/* WEEK-308: de ingrediënten met een teller positief en negatief (eigen inschatting). */}
            <View style={s.sectie}>
              <View style={s.additievenKop}>
                <Text style={[s.kaartTitel, { flex: 1 }]}>{ingr ? t('scan.ingredienten', { n: ingr.lijst.length }) : t('scan.ingredientenTitel')}</Text>
                {ingr && (
                  <>
                    <View style={[s.teller, { backgroundColor: STIJL.goed.bg }]} accessibilityLabel={t('scan.ingredientenTeller', { plus: ingr.positief, min: ingr.negatief })}>
                      <Ionicons name="checkmark" size={14} color={STIJL.goed.tekst} />
                      <Text style={[s.tellerTekst, { color: STIJL.goed.tekst }]}>{ingr.positief}</Text>
                    </View>
                    <View style={[s.teller, { backgroundColor: STIJL.teVeel.bg, marginRight: 0 }]}>
                      <Ionicons name="close" size={14} color={STIJL.teVeel.tekst} />
                      <Text style={[s.tellerTekst, { color: STIJL.teVeel.tekst }]}>{ingr.negatief}</Text>
                    </View>
                  </>
                )}
              </View>
              {!ingr ? (
                <Text style={s.uitleg}>{t('scan.additievenOnbekend')}</Text>
              ) : (
                <>
                  {ingr.lijst.map((i, n) => {
                    const kleur = i.oordeel.soort === 'positief' ? STIJL.goed : i.oordeel.soort === 'negatief' ? STIJL.teVeel : null;
                    return (
                      <View key={`${i.id}-${n}`} style={s.ingredient}>
                        <View style={[s.ingredientIcoon, { backgroundColor: kleur?.bg ?? PALET.mist }]}>
                          <Ionicons name={i.oordeel.soort === 'positief' ? 'checkmark' : i.oordeel.soort === 'negatief' ? 'close' : 'remove'} size={14} color={kleur?.tekst ?? MUTED} />
                        </View>
                        <Text style={s.additiefTekst}>
                          {i.tekst}
                          {i.procent !== undefined ? ` ${voedingGetal(taal, i.procent)} %` : ''}
                          {i.oordeel.reden ? <Text style={[s.klein, { color: kleur?.tekst ?? MUTED }]}>{`  ${t(`ingredient.reden.${i.oordeel.reden}` as Sleutel)}`}</Text> : null}
                        </Text>
                      </View>
                    );
                  })}
                  <Text style={s.uitleg}>{t('scan.ingredientenUitleg')}</Text>
                </>
              )}
            </View>

            {/* WEEK-296: zonder ingrediëntenlijst geen "Additieven (0)": we weten het dan gewoon niet. */}
            <View style={s.sectie}>
              {!additievenGekend(p) && p.additieven.length === 0 ? (
                <>
                  <Text style={s.kaartTitel}>{t('scan.additieven')}</Text>
                  <Text style={s.uitleg}>{t('scan.additievenOnbekend')}</Text>
                </>
              ) : (
                <>
                  <Text style={s.kaartTitel}>{t('scan.additievenAantal', { n: p.additieven.length })}</Text>
                  {p.additieven.length ? (
                    additievenMetRegel(p.additieven).map(({ tag, regel }) => {
                      const { code, omschrijving, efsa } = additiefWeergave(tag, taal);
                      if (!regel) {
                        return (
                          <View key={tag} style={s.additief}>
                            <Text style={s.additiefCode}>{code}</Text>
                            <View style={{ flex: 1 }}>
                              <Text style={s.additiefTekst}>{omschrijving ?? ''}</Text>
                              {efsa && <Efsa efsa={efsa} />}
                            </View>
                          </View>
                        );
                      }
                      const stijl = EU_STIJL[regel.status];
                      return (
                        <View key={tag} style={[s.euAdditief, { backgroundColor: stijl.bg }]}>
                          <View style={[s.euIcoon, { backgroundColor: stijl.rand }]}>
                            <Ionicons name="warning-outline" size={15} color="#fff" />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={s.additiefTekst}>
                              <Text style={{ fontWeight: '800', color: PALET.oranjeTekst }}>{code} </Text>
                              {omschrijving ?? ''}
                            </Text>
                            <Text style={[s.euTekst, { color: stijl.tekst }]}>{t(`eu.${regel.status}`)}</Text>
                            <Text style={s.klein}>{t(`eu.bron.${regel.bron}` as Sleutel)}</Text>
                            {efsa && <Efsa efsa={efsa} />}
                          </View>
                        </View>
                      );
                    })
                  ) : (
                    <Text style={s.uitleg}>{t('scan.geenAdditieven')}</Text>
                  )}
                </>
              )}
            </View>
          </>
        )}
      </Kaart>

      {/* WEEK-305/310: de 14 EU-allergenen, altijd open, meteen onder NOVA. */}
      {(() => {
        const a = allergenenStatus(p);
        const lijst = (codes: Parameters<typeof allergeenNaam>[0][]) => codes.map((c) => allergeenNaam(c, taal)).join(', ');
        return (
          <View style={[s.kaart, a.soort === 'bevat' && { borderColor: EU_STIJL.waarschuwing.rand, borderWidth: 1.5 }]}>
            <View style={s.kaartKop}>
              <Text style={s.kaartTitel}>{t('scan.allergenen')}</Text>
              <Text style={s.kant}>{t('scan.bronOff')}</Text>
            </View>
            {a.soort === 'bevat' && (
              <View style={[s.euBalk, { backgroundColor: EU_STIJL.waarschuwing.bg }]}>
                <Ionicons name="warning-outline" size={17} color={EU_STIJL.waarschuwing.tekst} />
                <Text style={[s.euBalkTekst, { color: EU_STIJL.waarschuwing.tekst }]}>{t('scan.allergenenBevat', { lijst: lijst(a.bevat) })}</Text>
              </View>
            )}
            {a.soort === 'geen' && <Text style={s.additiefTekst}>{t('scan.allergenenGeen')}</Text>}
            {a.soort === 'onbekend' && <Text style={s.uitleg}>{t('scan.allergenenOnbekend')}</Text>}
            {a.soort !== 'onbekend' && a.sporen.length > 0 && <Text style={s.additiefTekst}>{t('scan.allergenenSporen', { lijst: lijst(a.sporen) })}</Text>}
            <Text style={s.uitleg}>{t('scan.allergenenUitleg')}</Text>
          </View>
        );
      })()}
    </View>
  );
}

const s = StyleSheet.create({
  root: { gap: 12 },
  kaart: { backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: LIJN, padding: 14, gap: 10 },
  kaartNadruk: { borderWidth: 2, borderColor: INKT },
  kaartKop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  kaartTitel: { fontSize: 15, fontWeight: '700', color: INKT },
  kant: { fontSize: 12, color: MUTED },
  uitleg: { fontSize: 12, lineHeight: 17, color: MUTED },
  klein: { fontSize: 11, color: MUTED },
  balk: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 48 },
  vak: { flex: 1, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 6 },
  vakActief: { height: 48, borderRadius: 10, borderWidth: 3, borderColor: INKT },
  vakTekst: { fontWeight: '800', fontSize: 16 },
  scoreRij: { flexDirection: 'row', alignItems: 'baseline' },
  score: { fontSize: 36, fontWeight: '800', color: INKT, marginRight: 8 },
  scoreLabel: { fontSize: 14, fontWeight: '700' },
  schaalWrap: { height: 34, justifyContent: 'flex-end' },
  schaal: { flexDirection: 'row', height: 14, borderRadius: 7, overflow: 'hidden' },
  pijl: { position: 'absolute', top: 0, marginLeft: -7, fontSize: 14, color: INKT },
  schaalGetallen: { flexDirection: 'row', justifyContent: 'space-between' },
  kop: { fontSize: 16, fontWeight: '700', color: INKT, marginTop: 4 },
  tabel: { backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: LIJN, paddingBottom: 6 },
  groepScheiding: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: LIJN, marginHorizontal: 12, marginTop: 6 },
  groepTitel: { fontSize: 12, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase', paddingHorizontal: 12, paddingTop: 10, paddingBottom: 4 },
  rij: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: 12 },
  icoon: { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  rijNaam: { fontSize: 14, color: INKT },
  rijGrens: { fontSize: 11, color: MUTED, marginTop: 1 },
  waarde: { borderRadius: 999, paddingVertical: 3, paddingHorizontal: 9 },
  waardeTekst: { fontSize: 13, fontWeight: '700', color: INKT },
  additievenKop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  additief: { flexDirection: 'row', alignItems: 'baseline', gap: 10, paddingVertical: 4 },
  additiefCode: { minWidth: 64, fontWeight: '800', color: PALET.oranjeTekst },
  additiefTekst: { flex: 1, color: INKT },
  plafond: { fontSize: 13, color: INKT, fontWeight: '600' },
  onvoldoende: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', backgroundColor: '#FBEBCF', borderRadius: 10, padding: 12 },
  onvoldoendeTitel: { fontSize: 15, fontWeight: '800', color: '#7A4A06' },
  onvoldoendeTekst: { fontSize: 13, lineHeight: 19, color: '#7A4A06' },
  efsa: { marginTop: 3, gap: 2 },
  efsaTekst: { fontSize: 12, lineHeight: 17, color: '#7A4A06' },
  efsaLink: { fontSize: 12, fontWeight: '700', color: PALET.petrol, textDecorationLine: 'underline' },
  euBalk: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 8, paddingVertical: 7, paddingHorizontal: 10 },
  euBalkTekst: { flex: 1, fontSize: 13, fontWeight: '600' },
  euAdditief: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderRadius: 8, padding: 10 },
  euIcoon: { width: 24, height: 24, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  euTekst: { fontSize: 13, marginTop: 2 },
  uitklap: { flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: StyleSheet.hairlineWidth, borderColor: LIJN, paddingTop: 10 },
  uitklapTekst: { flex: 1, fontSize: 14, lineHeight: 19, color: KLEUR, fontWeight: '600' },
  sectie: { gap: 8, borderTopWidth: StyleSheet.hairlineWidth, borderColor: LIJN, paddingTop: 10 },
  teller: { flexDirection: 'row', alignItems: 'center', gap: 2, borderRadius: 999, paddingVertical: 2, paddingHorizontal: 8, marginRight: 6 },
  tellerTekst: { fontSize: 13, fontWeight: '800' },
  ingredient: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 3 },
  ingredientIcoon: { width: 22, height: 22, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
});
