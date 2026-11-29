import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Award, Download, ShieldX, ShieldCheck, RefreshCw, Loader2, ExternalLink, Plus, X } from 'lucide-react'
import { certificatsAPI, teamAPI, apiErrorMessage } from '../../services/api'
import { useToast } from '../../context/ToastContext'
import { useAuth } from '../../context/AuthContext'

interface Certificat {
  id: number
  numero: string
  membre: number | null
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
  const { user } = useAuth()
  const isSuperadmin = user?.role === 'superadmin' || !!user?.is_superuser

  // Émission depuis la section : choix d'un membre actif de l'équipe
  const [showEmit, setShowEmit] = useState(false)
  const [membres, setMembres] = useState<{ id: number; nom: string; role: string }[]>([])
  const [membreId, setMembreId] = useState<number | ''>('')
  const [emitting, setEmitting] = useState(false)

  const openEmit = async () => {
    setShowEmit(true)
    setMembreId('')
    try {
      const data = await teamAPI.getAll()
      const list: any[] = Array.isArray(data) ? data : (data?.results || [])
      setMembres(list.filter((m) => m.actif !== false).map((m) => ({ id: m.id, nom: m.nom || m.name, role: m.role })))
    } catch (err) {
      toastError('Erreur', apiErrorMessage(err, "Impossible de charger l'équipe."))
    }
  }

  const emettre = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!membreId) return
    setEmitting(true)
    try {
      const cert = await certificatsAPI.emettreEngagement(Number(membreId))
      setShowEmit(false)
      await load()
      await certificatsAPI.openPdf(cert.id)
      success('Certificat prêt', `N° ${cert.numero} — vérifiable par QR code.`)
    } catch (err) {
      toastError('Erreur', apiErrorMessage(err, "Impossible d'émettre le certificat."))
    } finally {
      setEmitting(false)
    }
  }

  // Membres ayant déjà une attestation valide : la réémission rouvre la même
  const dejaCertifies = new Set(certificats.filter((c) => !c.revoque && c.membre).map((c) => c.membre))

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

  useEffect(() => { if (isSuperadmin) load() }, [load, isSuperadmin])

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

  if (!isSuperadmin) {
    return (
      <div className="max-w-md mx-auto mt-16 text-center space-y-2">
        <ShieldX className="w-10 h-10 mx-auto text-gray-300 dark:text-slate-600" />
        <p className="font-bold text-gray-800 dark:text-slate-100">Section réservée aux super administrateurs</p>
        <p className="text-xs text-gray-500 dark:text-slate-400">Les certificats portent la signature de la Présidente de RoBomed.</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-gray-900 dark:text-white">Registre des certificats</h2>
          <p className="text-gray-500 dark:text-slate-400 text-xs mt-0.5">
            {valides} certificat(s) valide(s) · Attestations d'engagement émises ici ou depuis la page Équipe ; celles de bénévolat le sont à la fin d'une mission.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start">
          <button onClick={load} className="p-2.5 bg-white dark:bg-slate-800/90 border border-gray-200 dark:border-slate-700 text-gray-500 dark:text-slate-400 rounded-xl" title="Actualiser">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button onClick={openEmit} className="flex items-center gap-2 px-4 py-2.5 bg-secondary hover:bg-secondary-dark text-white rounded-xl text-xs font-bold shadow-sm">
            <Plus className="w-4 h-4" /> Émettre un certificat
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-secondary" /></div>
      ) : certificats.length === 0 ? (
        <div className="bg-white dark:bg-slate-800/90 rounded-2xl border border-dashed border-gray-200 dark:border-slate-700 py-16 text-center space-y-2">
          <Award className="w-10 h-10 mx-auto text-gray-300 dark:text-slate-600" />
          <p className="font-bold text-gray-700 dark:text-slate-200">Aucun certificat émis</p>
          <p className="text-xs text-gray-500 dark:text-slate-400">Cliquez sur « Émettre un certificat » pour créer la première attestation.</p>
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

      {showEmit && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setShowEmit(false)}>
          <form onSubmit={emettre} onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-slate-800 rounded-2xl border border-gray-100 dark:border-slate-700 shadow-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold text-gray-900 dark:text-white">Émettre un certificat</h3>
                <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">Attestation d'engagement, signée par la Présidente et vérifiable par QR code.</p>
              </div>
              <button type="button" onClick={() => setShowEmit(false)} className="p-1 text-gray-400 hover:text-gray-700 dark:hover:text-white" aria-label="Fermer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <label className="block">
              <span className="block text-xs font-bold text-gray-700 dark:text-slate-200 mb-1">Membre de l'équipe</span>
              <select value={membreId} onChange={(e) => setMembreId(e.target.value ? Number(e.target.value) : '')} required
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900/50 text-sm text-gray-900 dark:text-white">
                <option value="">Choisir un membre…</option>
                {membres.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nom} — {m.role}{dejaCertifies.has(m.id) ? ' (déjà certifié)' : ''}
                  </option>
                ))}
              </select>
            </label>
            {membreId !== '' && dejaCertifies.has(Number(membreId)) && (
              <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-xl px-3 py-2">
                Ce membre a déjà une attestation valide : elle sera rouverte, pas dupliquée. Pour la remplacer, révoquez-la d'abord.
              </p>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setShowEmit(false)} className="px-4 py-2 rounded-xl text-xs font-bold text-gray-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/70">Annuler</button>
              <button type="submit" disabled={!membreId || emitting}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-secondary hover:bg-secondary-dark text-white disabled:opacity-50 flex items-center gap-2">
                {emitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Award className="w-4 h-4" />} Émettre et ouvrir le PDF
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
