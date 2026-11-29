import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ShieldCheck, ShieldX, Search, Loader2, Award } from 'lucide-react'
import { certificatsAPI } from '../services/api'

// Page publique de vérification d'un certificat RoBomed (cible du QR code imprimé).
// Ouverte avec /verifier/<code>, elle affiche directement le résultat ; sinon, un champ de saisie.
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
  const [code, setCode] = useState(codeUrl || '')
  const [loading, setLoading] = useState(false)
  const [resultat, setResultat] = useState<Resultat | null>(null)

  useEffect(() => {
    if (!codeUrl) { setResultat(null); return }
    setCode(codeUrl)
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

  return (
    <div className="bg-slate-50 dark:bg-navy-950 min-h-[70vh] py-14 px-4">
      <div className="max-w-xl mx-auto space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-primary/10 dark:bg-white/10 text-primary dark:text-white flex items-center justify-center">
            <Award className="w-6 h-6" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white">Vérifier un certificat</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Saisissez le code imprimé sous le QR code d'une attestation RoBomed pour contrôler son authenticité.
          </p>
        </div>

        <form onSubmit={submit} className="flex gap-2">
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Ex. 7F3A-91C2-B4"
            aria-label="Code de vérification"
            className="flex-1 px-4 py-3 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-white font-mono tracking-wider uppercase outline-none focus:ring-2 focus:ring-secondary/40"
          />
          <button type="submit" className="px-5 py-3 rounded-xl bg-primary dark:bg-secondary text-white font-bold text-sm flex items-center gap-2">
            <Search className="w-4 h-4" /> Vérifier
          </button>
        </form>

        {loading && (
          <div className="flex justify-center py-6"><Loader2 className="w-6 h-6 animate-spin text-secondary" /></div>
        )}

        {!loading && resultat?.etat === 'valide' && (
          <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800/60 bg-white dark:bg-slate-800 overflow-hidden">
            <div className="px-5 py-4 bg-emerald-50 dark:bg-emerald-950/40 flex items-center gap-3 text-emerald-800 dark:text-emerald-300">
              <ShieldCheck className="w-6 h-6 shrink-0" />
              <div>
                <p className="font-extrabold">Certificat authentique</p>
                <p className="text-xs">Émis par RoBomed et toujours valide.</p>
              </div>
            </div>
            <Details data={resultat.data} />
          </div>
        )}

        {!loading && resultat?.etat === 'revoque' && (
          <div className="rounded-2xl border border-red-200 dark:border-red-800/60 bg-white dark:bg-slate-800 overflow-hidden">
            <div className="px-5 py-4 bg-red-50 dark:bg-red-950/40 flex items-center gap-3 text-red-800 dark:text-red-300">
              <ShieldX className="w-6 h-6 shrink-0" />
              <div>
                <p className="font-extrabold">Certificat révoqué</p>
                <p className="text-xs">Ce certificat a été annulé par RoBomed le {dateFr(resultat.data.date_revocation)} et n'est plus valable.</p>
              </div>
            </div>
            <Details data={resultat.data} />
          </div>
        )}

        {!loading && resultat?.etat === 'introuvable' && (
          <div className="rounded-2xl border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/40 px-5 py-4 flex items-center gap-3 text-amber-800 dark:text-amber-300">
            <ShieldX className="w-6 h-6 shrink-0" />
            <p className="text-sm"><strong>Aucun certificat ne correspond à ce code.</strong> Vérifiez la saisie : un document dont le code est introuvable n'a pas été émis par RoBomed.</p>
          </div>
        )}

        {!loading && resultat?.etat === 'erreur' && (
          <p className="text-sm text-center text-red-600 dark:text-red-400">La vérification est momentanément indisponible. Réessayez dans quelques instants.</p>
        )}
      </div>
    </div>
  )
}

function Details({ data }: { data: any }) {
  const rows = [
    ['Titulaire', data.titulaire_nom],
    ['Document', data.type_label],
    ['Fonction', data.fonction],
    ['Branche', data.branche],
    ['Mission', data.details],
    ['Heures certifiées', data.heures ? `${data.heures} h` : ''],
    ['Date d\'émission', dateFr(data.date_emission)],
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
