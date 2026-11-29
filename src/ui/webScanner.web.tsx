// WEEK-352: streepjescodes scannen in de webbrowser. expo-camera herkent op het web enkel QR-codes, daarom een eigen lezer:
// de BarcodeDetector van de browser (Chrome op Android, Safari 17+) als die EAN kent, anders zxing (alle andere browsers).
import { useEffect, useRef } from 'react';

export type WebScanFout = 'geen-camera' | 'geweigerd' | 'onbekend';

type Props = {
  onCode: (code: string) => void;
  onFout: (fout: WebScanFout) => void;
};

const FORMATEN = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];

type Detector = { detect: (bron: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
type DetectorKlasse = { new (o: { formats: string[] }): Detector; getSupportedFormats?: () => Promise<string[]> };

function foutVan(e: unknown): WebScanFout {
  const naam = (e as { name?: string } | null)?.name;
  if (naam === 'NotAllowedError' || naam === 'SecurityError') return 'geweigerd';
  if (naam === 'NotFoundError' || naam === 'OverconstrainedError' || naam === 'NotReadableError') return 'geen-camera';
  return 'onbekend';
}

async function browserDetector(): Promise<Detector | null> {
  const Klasse = (globalThis as unknown as { BarcodeDetector?: DetectorKlasse }).BarcodeDetector;
  if (!Klasse) return null;
  try {
    const gekend = (await Klasse.getSupportedFormats?.()) ?? [];
    if (!gekend.includes('ean_13')) return null;
    return new Klasse({ formats: FORMATEN.filter((f) => gekend.includes(f)) });
  } catch {
    return null;
  }
}

export function WebScanner({ onCode, onFout }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const codeRef = useRef(onCode);
  const foutRef = useRef(onFout);
  codeRef.current = onCode;
  foutRef.current = onFout;

  useEffect(() => {
    let gestopt = false;
    let stroom: MediaStream | null = null;
    let lus: ReturnType<typeof setTimeout> | null = null;
    let zxingStop: (() => void) | null = null;
    const el = video.current;

    (async () => {
      if (!el || !navigator.mediaDevices?.getUserMedia) {
        foutRef.current('geen-camera');
        return;
      }
      const camera: MediaStreamConstraints = { video: { facingMode: { ideal: 'environment' } }, audio: false };
      const detector = await browserDetector();
      if (gestopt) return;
      try {
        if (detector) {
          stroom = await navigator.mediaDevices.getUserMedia(camera);
          if (gestopt) return;
          el.srcObject = stroom;
          await el.play().catch(() => undefined);
          const kijk = async () => {
            if (gestopt) return;
            try {
              if (el.readyState >= 2) {
                const gevonden = await detector.detect(el);
                if (!gestopt && gevonden[0]?.rawValue) codeRef.current(gevonden[0].rawValue);
              }
            } catch {
              // één beeld dat niet lukt, is geen probleem
            }
            if (!gestopt) lus = setTimeout(kijk, 200);
          };
          kijk();
        } else {
          const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([
            import('@zxing/browser'),
            import('@zxing/library'),
          ]);
          if (gestopt) return;
          const hints = new Map();
          hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E]);
          const lezer = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 150 });
          const besturing = await lezer.decodeFromConstraints(camera, el, (resultaat) => {
            if (!gestopt && resultaat) codeRef.current(resultaat.getText());
          });
          if (gestopt) besturing.stop();
          else zxingStop = () => besturing.stop();
        }
      } catch (e) {
        if (!gestopt) foutRef.current(foutVan(e));
      }
    })();

    return () => {
      gestopt = true;
      if (lus) clearTimeout(lus);
      zxingStop?.();
      stroom?.getTracks().forEach((t) => t.stop());
      if (el) el.srcObject = null;
    };
  }, []);

  return (
    <video
      ref={video}
      muted
      playsInline
      autoPlay
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', backgroundColor: '#000' }}
    />
  );
}
