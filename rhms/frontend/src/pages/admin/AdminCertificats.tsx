import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Award, Download, ShieldX, ShieldCheck, RefreshCw, Loader2, ExternalLink } from 'lucide-react'
import { certificatsAPI, apiErrorMessage } from '../../services/api'
import { useToast } from '../../context/ToastContext'

interface Certificat {
  id: number
  numero: string
  code: string
  type_label: string
  titulaire_nom: string
  fonction: string
  details: string
  heures: number | null
  date_emission: string
  revoque: boolean
  date_revocation: string | null
  motif_revocation: string
  emis_par_nom: string | null
}

// Registre des certificats émis : téléchargement, lien de vérification et révocation.
export default function AdminCertificats() {
  const [certificats, setCertificats] = useState<Certificat[]>([])
  const [loading, setLoading] = useState(true)
  const { success, error: toastError } = useToast()

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await certificatsAPI.getAll()
      setCertificats(Array.isArray(data) ? data : (data?.results || []))
    } catch (err) {
      toastError('Erreur', apiErrorMessage(err, 'Impossible de charger le registre.'))
    } finally {
      setLoading(false)
    }
  }, [toastError])

  useEffect(() => { load() }, [load])

  const ouvrir = async (c: Certificat) => {
    try { await certificatsAPI.openPdf(c.id) } catch (err) { toastError('Erreur', apiErrorMessage(err, 'PDF indisponible.')) }
  }

  const revoquer = async (c: Certificat) => {
    const motif = window.prompt(
      `Révoquer le certificat ${c.numero} de ${c.titulaire_nom} ?\n\nIl sera signalé comme « révoqué » à toute personne qui scanne son QR code. Cette action est définitive.\n\nMotif (facultatif) :`,
    )
    if (motif === null) return
    try {
      const maj = await certificatsAPI.revoquer(c.id, motif)
      setCertificats((prev) => prev.map((x) => (x.id === c.id ? { ...x, ...maj } : x)))
      success('Certificat révoqué', c.numero)
    } catch (err) {
      toastError('Erreur', apiErrorMessage(err, 'Révocation impossible.'))
    }
  }

  const valides = certificats.filter((c) => !c.revoque).length

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-gray-900 dark:text-white">Registre des certificats</h2>
          <p className="text-gray-500 dark:text-slate-400 text-xs mt-0.5">
            {valides} certificat(s) valide(s) · Les attestations d'engagement s'émettent depuis la page Équipe ; celles de bénévolat, à la fin d'une mission.
          </p>
        </div>
        <button onClick={load} className="p-2.5 bg-white dark:bg-slate-800/90 border border-gray-200 dark:border-slate-700 text-gray-500 dark:text-slate-400 rounded-xl self-start" title="Actualiser">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-secondary" /></div>
      ) : certificats.length === 0 ? (
        <div className="bg-white dark:bg-slate-800/90 rounded-2xl border border-dashed border-gray-200 dark:border-slate-700 py-16 text-center space-y-2">
          <Award className="w-10 h-10 mx-auto text-gray-300 dark:text-slate-600" />
          <p className="font-bold text-gray-700 dark:text-slate-200">Aucun certificat émis</p>
          <p className="text-xs text-gray-500 dark:text-slate-400">Émettez une attestation depuis la page Équipe.</p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-800/90 rounded-2xl border border-gray-100 dark:border-slate-700 overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900/50 text-gray-500 dark:text-slate-400 uppercase tracking-wider">
              <tr>
                <th className="text-left px-4 py-3">Numéro</th>
                <th className="text-left px-4 py-3">Titulaire</th>
                <th className="text-left px-4 py-3">Document</th>
                <th className="text-left px-4 py-3">Émis le</th>
                <th className="text-left px-4 py-3">Statut</th>
                <th className="text-right px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-slate-700/60">
              {certificats.map((c) => (
                <tr key={c.id} className={c.revoque ? 'opacity-60' : ''}>
                  <td className="px-4 py-3 font-mono font-bold text-gray-900 dark:text-white whitespace-nowrap">{c.numero}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-gray-900 dark:text-white">{c.titulaire_nom}</div>
                    <div className="text-gray-500 dark:text-slate-400">{c.details || c.fonction}{c.heures ? ` · ${c.heures} h` : ''}</div>
                  </td>
                  <td className="px-4 py-3 text-gray-700 dark:text-slate-200 whitespace-nowrap">{c.type_label}</td>
                  <td className="px-4 py-3 text-gray-700 dark:text-slate-200 whitespace-nowrap">
                    {new Date(c.date_emission).toLocaleDateString('fr-FR')}
                    {c.emis_par_nom && <div className="text-gray-500 dark:text-slate-400">par {c.emis_par_nom}</div>}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {c.revoque ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800/60 font-bold" title={c.motif_revocation || undefined}>
                        <ShieldX className="w-3 h-3" /> Révoqué
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60 font-bold">
                        <ShieldCheck className="w-3 h-3" /> Valide
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button onClick={() => ouvrir(c)} className="p-1.5 rounded-lg text-gray-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700/70" title="Ouvrir le PDF">
                        <Download className="w-4 h-4" />
                      </button>
                      <Link to={`/verifier/${c.code}`} target="_blank" className="p-1.5 rounded-lg text-gray-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700/70" title="Page de vérification publique">
                        <ExternalLink className="w-4 h-4" />
                      </Link>
                      {!c.revoque && (
                        <button onClick={() => revoquer(c)} className="p-1.5 rounded-lg text-gray-500 dark:text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50" title="Révoquer">
                          <ShieldX className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
