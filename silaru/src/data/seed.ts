
import type { AppSettings, UploadedDoc } from '../types/bindu';

export const INITIAL_SETTINGS: AppSettings = {
  periodeAktif: 'TW 1',
  tahunAktif: '2026',
  batasKumpulISO: '2026-12-31T23:59:00+08:00',
  batasKumpulLabel: '31 Desember 2026',
  kontakWA: '',
  kontakEmail: '',
  alamatDinas: 'Kota Kupang',
  namaVerifikatorDefault: 'Admin Si LARU',
  templateReminderWA: '',
};

export function countTabAUploaded(
  tabA: Record<string, UploadedDoc>
): number {
  return Object.values(tabA).filter(
    (doc) => doc.checked && Boolean(doc.dataUrl || doc.fileName)
  ).length;
}
