// WEEK-352: op de gsm-app scant expo-camera zelf; de webcameralezer staat in webScanner.web.tsx.
export type WebScanFout = 'geen-camera' | 'geweigerd' | 'onbekend';

export function WebScanner(_: { onCode: (code: string) => void; onFout: (fout: WebScanFout) => void }) {
  return null;
}
