// Montants des dons dans leur devise (même format que le serveur : donations/formatting.py).
export type Devise = 'CAD' | 'EUR' | 'XAF'

const SYMBOLES: Record<Devise, string> = { EUR: '€', CAD: '$ CA', XAF: 'FCFA' }

/** Libellés utilisés par le formulaire de don (€, CAD, FCFA) → code de devise du serveur. */
export const DEVISE_DEPUIS_LIBELLE: Record<string, Devise> = { '€': 'EUR', EUR: 'EUR', CAD: 'CAD', FCFA: 'XAF', XAF: 'XAF' }

/** Ex. 1 234,50 € · 1 234,50 $ CA · 5 000 FCFA */
export function formatMontant(montant: number | string, devise: string = 'CAD'): string {
  const n = Number(montant) || 0
  const sansDecimales = devise === 'XAF'
  const texte = n.toLocaleString('fr-FR', {
    minimumFractionDigits: sansDecimales ? 0 : 2,
    maximumFractionDigits: sansDecimales ? 0 : 2,
  }).replace(/[  ]/g, ' ')
  return `${texte} ${SYMBOLES[devise as Devise] ?? devise}`
}

/** Somme par devise, jamais additionnée entre devises : « 150,00 $ CA · 5 000 FCFA ». */
export function totauxParDevise(dons: { montant: number | string; devise?: string }[]): string {
  const totaux = new Map<string, number>()
  for (const d of dons) {
    const devise = d.devise || 'CAD'
    totaux.set(devise, (totaux.get(devise) || 0) + (Number(d.montant) || 0))
  }
  return [...totaux.entries()].sort().map(([devise, total]) => formatMontant(total, devise)).join(' · ') || '0'
}
