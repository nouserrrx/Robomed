import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Check, X, Search, Loader2, Award, HelpCircle } from 'lucide-react'
import { certificatsAPI } from '../services/api'

// Vérification publique d'un certificat RoBomed.
// - /verifier/<code> (lien du QR code) : le verdict s'affiche directement, en grand, pensé pour mobile.
// - /verifier : saisie manuelle du code imprimé sous le QR code.
type Resultat =
  | { etat: 'valide' | 'revoque'; data: any }
  | { etat: 'introuvable' }
  | { etat: 'erreur' }

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
const dateFr = (iso?: string) => {
  if (!iso) return ''
  const d = new Date(iso)
  return `${d.getDate()} ${MOIS[d.getMonth()]} ${d.getFullYear()}`
}

export default function Verifier() {
  const { code: codeUrl } = useParams()
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [resultat, setResultat] = useState<Resultat | null>(null)

  useEffect(() => {
    if (!codeUrl) { setResultat(null); return }
    setLoading(true)
    certificatsAPI.verifier(codeUrl)
      .then((data) => setResultat({ etat: data.valide ? 'valide' : 'revoque', data }))
      .catch((err) => setResultat(err?.response?.status === 404 ? { etat: 'introuvable' } : { etat: 'erreur' }))
      .finally(() => setLoading(false))
  }, [codeUrl])

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = code.trim().toUpperCase()
    if (clean) navigate(`/verifier/${encodeURIComponent(clean)}`)
  }

  // ── Arrivée par le QR code : uniquement le verdict ──
  if (codeUrl) {
    return (
      <div className="bg-slate-50 dark:bg-navy-950 min-h-[70vh] py-8 sm:py-14 px-4">
        <div className="max-w-md mx-auto space-y-5">
          {loading || !resultat ? (
            <div className="flex flex-col items-center gap-3 py-20 text-gray-500 dark:text-gray-400">
              <Loader2 className="w-8 h-8 animate-spin text-secondary" />
              <p className="text-sm font-semibold">Vérification du certificat…</p>
            </div>
          ) : (
            <Verdict resultat={resultat} code={codeUrl} />
          )}
          <p className="text-center">
            <Link to="/verifier" className="text-xs font-semibold text-gray-500 dark:text-gray-400 underline">
              Vérifier un autre certificat
            </Link>
          </p>
        </div>
      </div>
    )
  }

  // ── Saisie manuelle ──
  return (
    <div className="bg-slate-50 dark:bg-navy-950 min-h-[70vh] py-14 px-4">
      <div className="max-w-xl mx-auto space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-primary/10 dark:bg-white/10 text-primary dark:text-white flex items-center justify-center">
            <Award className="w-6 h-6" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white">Vérifier un certificat</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Scannez le QR code d'une attestation RoBomed, ou saisissez le code imprimé juste à côté.
          </p>
        </div>
        <form onSubmit={submit} className="flex gap-2">
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Ex. 7F3A-91C2-B4"
            aria-label="Code de vérification"
            className="flex-1 min-w-0 px-4 py-3 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-white font-mono tracking-wider uppercase outline-none focus:ring-2 focus:ring-secondary/40"
          />
          <button type="submit" className="px-5 py-3 rounded-xl bg-primary dark:bg-secondary text-white font-bold text-sm flex items-center gap-2">
            <Search className="w-4 h-4" /> Vérifier
          </button>
        </form>
      </div>
    </div>
  )
}

function Verdict({ resultat, code }: { resultat: Resultat; code: string }) {
  if (resultat.etat === 'erreur') {
    return (
      <Panneau ton="neutre" icone={<HelpCircle className="w-10 h-10" />} titre="Vérification indisponible"
        texte="Le service de vérification ne répond pas pour le moment. Réessayez dans quelques instants." />
    )
  }
  if (resultat.etat === 'introuvable') {
    return (
      <Panneau ton="alerte" icone={<X className="w-10 h-10" strokeWidth={3} />} titre="Certificat non reconnu"
        texte={<>Aucun certificat RoBomed ne correspond au code <span className="font-mono font-bold">{code.toUpperCase()}</span>. Ce document n'a pas été délivré par RoBomed, ou le code a été mal saisi.</>} />
    )
  }
  const { data } = resultat
  if (resultat.etat === 'revoque') {
    return (
      <Panneau ton="alerte" icone={<X className="w-10 h-10" strokeWidth={3} />} titre="Certificat non valable"
        texte={<>Ce certificat a été délivré à <strong>{data.titulaire_nom}</strong>, mais RoBomed l'a <strong>révoqué</strong> le {dateFr(data.date_revocation)}. Il n'a plus de valeur.</>}>
        <Details data={data} />
      </Panneau>
    )
  }
  return (
    <Panneau ton="succes" icone={<Check className="w-10 h-10" strokeWidth={3} />} titre="Certificat conforme"
      texte={<>Ce document a bien été délivré par <strong>RoBomed</strong> à <strong>{data.titulaire_nom}</strong> et il est toujours valide.</>}>
      <Details data={data} />
    </Panneau>
  )
}

const TONS = {
  succes: { cadre: 'border-emerald-200 dark:border-emerald-800/60', fond: 'bg-emerald-50 dark:bg-emerald-950/40', pastille: 'bg-emerald-500 shadow-emerald-500/30', titre: 'text-emerald-800 dark:text-emerald-300' },
  alerte: { cadre: 'border-red-200 dark:border-red-800/60', fond: 'bg-red-50 dark:bg-red-950/40', pastille: 'bg-red-500 shadow-red-500/30', titre: 'text-red-800 dark:text-red-300' },
  neutre: { cadre: 'border-gray-200 dark:border-slate-700', fond: 'bg-slate-100 dark:bg-slate-900/50', pastille: 'bg-slate-400 shadow-slate-400/30', titre: 'text-gray-800 dark:text-slate-100' },
}

function Panneau({ ton, icone, titre, texte, children }: {
  ton: keyof typeof TONS; icone: React.ReactNode; titre: string; texte: React.ReactNode; children?: React.ReactNode
}) {
  const t = TONS[ton]
  return (
    <div role="status" className={`rounded-3xl border ${t.cadre} bg-white dark:bg-slate-800 overflow-hidden shadow-sm`}>
      <div className={`px-6 pt-8 pb-6 text-center ${t.fond}`}>
        <div className={`w-20 h-20 mx-auto rounded-full text-white flex items-center justify-center shadow-lg ${t.pastille}`}>
          {icone}
        </div>
        <h1 className={`mt-4 text-2xl font-extrabold ${t.titre}`}>{titre}</h1>
        <p className="mt-2 text-sm text-gray-700 dark:text-slate-200 leading-relaxed">{texte}</p>
      </div>
      {children}
    </div>
  )
}

function Details({ data }: { data: any }) {
  const rows = [
    ['Document', data.type_label],
    ['Fonction', data.fonction],
    ['Branche', data.branche],
    ['Mission', data.details],
    ['Heures certifiées', data.heures ? `${data.heures} h` : ''],
    ["Délivré le", dateFr(data.date_emission)],
    ['Numéro', data.numero],
    ['Signataire', data.signataire_nom ? `${data.signataire_nom} — ${data.signataire_titre}` : ''],
  ].filter(([, v]) => v)
  return (
    <dl className="divide-y divide-gray-100 dark:divide-slate-700">
      {rows.map(([label, value]) => (
        <div key={label} className="px-5 py-3 flex justify-between gap-4 text-sm">
          <dt className="text-gray-500 dark:text-gray-400 shrink-0">{label}</dt>
          <dd className="text-gray-900 dark:text-white font-semibold text-right">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
