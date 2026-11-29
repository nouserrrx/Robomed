import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Award, Download, ShieldX, ShieldCheck, RefreshCw, Loader2, ExternalLink, Plus, X,
  Search, FileBadge, HeartHandshake, Files,
} from 'lucide-react'
import { certificatsAPI, teamAPI, apiErrorMessage } from '../../services/api'
import { useToast } from '../../context/ToastContext'
import { useAuth } from '../../context/AuthContext'

interface Certificat {
  id: number
  numero: string
  membre: number | null
  code: string
  type: 'engagement' | 'benevolat'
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

type Onglet = 'engagement' | 'benevolat'
type FiltreStatut = 'tous' | 'valides' | 'revoques'

const ONGLETS: { id: Onglet; label: string; icon: typeof FileBadge; aide: string }[] = [
  { id: 'engagement', label: "Attestations d'engagement", icon: FileBadge, aide: "Membres de l'équipe — émises par un superadmin." },
  { id: 'benevolat', label: 'Attestations de bénévolat', icon: HeartHandshake, aide: 'Bénévoles — émises automatiquement à la fin d’une mission (heures certifiées).' },
]

const initiales = (nom: string) =>
  nom.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('')

const dateCourte = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('fr-FR') : '')

// Registre des certificats (superadmins) : émission, téléchargement, vérification et révocation.
export default function AdminCertificats() {
  const [certificats, setCertificats] = useState<Certificat[]>([])
  const [loading, setLoading] = useState(true)
  const [onglet, setOnglet] = useState<Onglet>('engagement')
  const [statut, setStatut] = useState<FiltreStatut>('tous')
  const [recherche, setRecherche] = useState('')
  const { success, error: toastError } = useToast()
  const { user } = useAuth()
  const isSuperadmin = user?.role === 'superadmin' || !!user?.is_superuser

  // Émission depuis la section : choix d'un membre actif de l'équipe
  const [showEmit, setShowEmit] = useState(false)
  const [membres, setMembres] = useState<{ id: number; nom: string; role: string }[]>([])
  const [membreId, setMembreId] = useState<number | ''>('')
  const [emitting, setEmitting] = useState(false)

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

  const stats = useMemo(() => ({
    total: certificats.length,
    valides: certificats.filter((c) => !c.revoque).length,
    revoques: certificats.filter((c) => c.revoque).length,
    parType: {
      engagement: certificats.filter((c) => c.type === 'engagement').length,
      benevolat: certificats.filter((c) => c.type === 'benevolat').length,
    } as Record<Onglet, number>,
  }), [certificats])

  const visibles = useMemo(() => {
    const q = recherche.trim().toLowerCase()
    return certificats
      .filter((c) => c.type === onglet)
      .filter((c) => statut === 'tous' || (statut === 'valides' ? !c.revoque : c.revoque))
      .filter((c) => !q || [c.titulaire_nom, c.numero, c.code, c.fonction, c.details].some((v) => (v || '').toLowerCase().includes(q)))
  }, [certificats, onglet, statut, recherche])

  // Membres ayant déjà une attestation valide : la réémission rouvre la même
  const dejaCertifies = useMemo(
    () => new Set(certificats.filter((c) => !c.revoque && c.membre).map((c) => c.membre)),
    [certificats],
  )

  const ouvrir = async (c: Certificat) => {
    try { await certificatsAPI.openPdf(c.id) } catch (err) { toastError('Erreur', apiErrorMessage(err, 'PDF indisponible.')) }
  }

  const revoquer = async (c: Certificat) => {
    const motif = window.prompt(
      `Révoquer le certificat ${c.numero} de ${c.titulaire_nom} ?\n\nIl sera signalé comme « non valable » à toute personne qui scanne son QR code. Cette action est définitive.\n\nMotif (facultatif) :`,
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
      setOnglet('engagement')
      await load()
      await certificatsAPI.openPdf(cert.id)
      success('Certificat prêt', `N° ${cert.numero} — vérifiable par QR code.`)
    } catch (err) {
      toastError('Erreur', apiErrorMessage(err, "Impossible d'émettre le certificat."))
    } finally {
      setEmitting(false)
    }
  }

  if (!isSuperadmin) {
    return (
      <div className="max-w-md mx-auto mt-16 text-center space-y-2">
        <ShieldX className="w-10 h-10 mx-auto text-gray-300 dark:text-slate-600" />
        <p className="font-bold text-gray-800 dark:text-slate-100">Section réservée aux super administrateurs</p>
        <p className="text-xs text-gray-500 dark:text-slate-400">Les certificats portent la signature de la Présidente de RoBomed.</p>
      </div>
    )
  }

  const ongletActif = ONGLETS.find((o) => o.id === onglet)!

  return (
    <div className="space-y-6">
      {/* ── En-tête ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-gray-900 dark:text-white">Registre des certificats</h2>
          <p className="text-gray-500 dark:text-slate-400 text-xs mt-0.5">
            Attestations signées par la Présidente, vérifiables par QR code. Un certificat ne se supprime pas : il se révoque.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start">
          <button onClick={load} className="p-2.5 bg-white dark:bg-slate-800/90 border border-gray-200 dark:border-slate-700 text-gray-500 dark:text-slate-400 rounded-xl" title="Actualiser" aria-label="Actualiser">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button onClick={openEmit} className="flex items-center gap-2 px-4 py-2.5 bg-secondary hover:bg-secondary-dark text-white rounded-xl text-xs font-bold shadow-sm">
            <Plus className="w-4 h-4" /> Émettre un certificat
          </button>
        </div>
      </div>

      {/* ── Compteurs ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: 'Certificats émis', value: stats.total, icon: Files, tone: 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-300' },
          { label: 'Valides', value: stats.valides, icon: ShieldCheck, tone: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-300' },
          { label: 'Révoqués', value: stats.revoques, icon: ShieldX, tone: 'bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-300' },
        ].map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className="bg-white dark:bg-slate-800/90 rounded-2xl p-5 border border-gray-100 dark:border-slate-700 shadow-sm flex items-center gap-4">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${tone}`}>
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xl font-extrabold text-gray-900 dark:text-white leading-none">{value}</p>
              <p className="text-xs text-gray-500 dark:text-slate-400 font-medium mt-1">{label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Registre ── */}
      <div className="bg-white dark:bg-slate-800/90 rounded-2xl border border-gray-100 dark:border-slate-700 shadow-sm overflow-hidden">
        {/* Onglets par type */}
        <div className="flex border-b border-gray-100 dark:border-slate-700 overflow-x-auto overflow-y-hidden">
          {ONGLETS.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => setOnglet(id)}
              className={`flex items-center gap-2 px-5 py-3.5 text-xs font-bold whitespace-nowrap border-b-2 -mb-px transition-colors ${
                onglet === id
                  ? 'border-secondary text-gray-900 dark:text-white'
                  : 'border-transparent text-gray-500 dark:text-slate-400 hover:text-gray-800 dark:hover:text-slate-200'
              }`}>
              <Icon className="w-4 h-4" /> {label}
              <span className={`px-1.5 py-0.5 rounded-md text-xs ${onglet === id ? 'bg-secondary/15 text-emerald-700 dark:text-emerald-300' : 'bg-slate-100 dark:bg-slate-700/50'}`}>
                {stats.parType[id]}
              </span>
            </button>
          ))}
        </div>

        {/* Barre d'outils */}
        <div className="p-4 flex flex-col md:flex-row md:items-center gap-3 border-b border-gray-100 dark:border-slate-700">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-gray-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Rechercher un nom, un numéro ou un code…"
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 text-xs text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-secondary/30" />
          </div>
          <div className="flex items-center gap-1.5">
            {([['tous', 'Tous'], ['valides', 'Valides'], ['revoques', 'Révoqués']] as [FiltreStatut, string][]).map(([id, label]) => (
              <button key={id} onClick={() => setStatut(id)}
                className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
                  statut === id
                    ? 'bg-primary text-white border-primary dark:bg-white dark:text-navy-900 dark:border-white'
                    : 'bg-white dark:bg-slate-800/90 text-gray-600 dark:text-slate-300 border-gray-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/40'
                }`}>
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Contenu */}
        {loading ? (
          <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-secondary" /></div>
        ) : visibles.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-2">
            <ongletActif.icon className="w-10 h-10 mx-auto text-gray-300 dark:text-slate-600" />
            <p className="font-bold text-gray-700 dark:text-slate-200">
              {stats.parType[onglet] === 0 ? `Aucune ${ongletActif.label.toLowerCase().replace('attestations', 'attestation')} émise` : 'Aucun certificat ne correspond à ces critères'}
            </p>
            <p className="text-xs text-gray-500 dark:text-slate-400">{ongletActif.aide}</p>
          </div>
        ) : (
          <>
            {/* Tableau (écrans larges) */}
            <table className="w-full text-xs hidden md:table">
              <thead className="text-gray-500 dark:text-slate-400 uppercase tracking-wider bg-slate-50 dark:bg-slate-900/50">
                <tr>
                  <th className="text-left font-bold px-5 py-3">Titulaire</th>
                  <th className="text-left font-bold px-5 py-3">Certificat</th>
                  <th className="text-left font-bold px-5 py-3">Émission</th>
                  <th className="text-left font-bold px-5 py-3">Statut</th>
                  <th className="text-right font-bold px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-slate-700/60">
                {visibles.map((c) => (
                  <tr key={c.id} className={`hover:bg-slate-50/70 dark:hover:bg-slate-700/20 ${c.revoque ? 'opacity-60' : ''}`}>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-primary/10 dark:bg-white/10 text-primary dark:text-white font-extrabold flex items-center justify-center shrink-0">
                          {initiales(c.titulaire_nom)}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-gray-900 dark:text-white truncate">{c.titulaire_nom}</p>
                          <p className="text-gray-500 dark:text-slate-400 truncate">
                            {c.type === 'benevolat' ? `${c.details}${c.heures ? ` · ${c.heures} h` : ''}` : c.fonction}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <p className="font-mono font-bold text-gray-900 dark:text-white">{c.numero}</p>
                      <p className="font-mono text-gray-400 dark:text-slate-500" title="Code de vérification">{c.code}</p>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <p className="text-gray-800 dark:text-slate-100">{dateCourte(c.date_emission)}</p>
                      {c.emis_par_nom && <p className="text-gray-500 dark:text-slate-400">par {c.emis_par_nom}</p>}
                    </td>
                    <td className="px-5 py-3.5"><Statut c={c} /></td>
                    <td className="px-5 py-3.5"><Actions c={c} ouvrir={ouvrir} revoquer={revoquer} /></td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Cartes (mobile) */}
            <div className="md:hidden divide-y divide-gray-100 dark:divide-slate-700/60">
              {visibles.map((c) => (
                <div key={c.id} className={`p-4 space-y-3 ${c.revoque ? 'opacity-60' : ''}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-gray-900 dark:text-white">{c.titulaire_nom}</p>
                      <p className="text-xs text-gray-500 dark:text-slate-400">{c.type === 'benevolat' ? c.details : c.fonction}</p>
                    </div>
                    <Statut c={c} />
                  </div>
                  <div className="flex items-center justify-between text-xs text-gray-500 dark:text-slate-400">
                    <span className="font-mono font-bold text-gray-800 dark:text-slate-100">{c.numero}</span>
                    <span>{dateCourte(c.date_emission)}</span>
                  </div>
                  <Actions c={c} ouvrir={ouvrir} revoquer={revoquer} />
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* ── Fenêtre d'émission ── */}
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

function Statut({ c }: { c: Certificat }) {
  return c.revoque ? (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800/60 font-bold text-xs whitespace-nowrap"
      title={c.motif_revocation ? `Motif : ${c.motif_revocation}` : undefined}>
      <ShieldX className="w-3 h-3" /> Révoqué le {dateCourte(c.date_revocation)}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60 font-bold text-xs whitespace-nowrap">
      <ShieldCheck className="w-3 h-3" /> Valide
    </span>
  )
}

function Actions({ c, ouvrir, revoquer }: { c: Certificat; ouvrir: (c: Certificat) => void; revoquer: (c: Certificat) => void }) {
  const btn = 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors'
  return (
    <div className="flex items-center md:justify-end gap-1.5 flex-wrap">
      <button onClick={() => ouvrir(c)} className={`${btn} border-gray-200 dark:border-slate-700 text-gray-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/40`}>
        <Download className="w-3.5 h-3.5" /> PDF
      </button>
      <Link to={`/verifier/${c.code}`} target="_blank" className={`${btn} border-gray-200 dark:border-slate-700 text-gray-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/40`}>
        <ExternalLink className="w-3.5 h-3.5" /> Vérifier
      </Link>
      {!c.revoque && (
        <button onClick={() => revoquer(c)} className={`${btn} border-red-200 dark:border-red-800/60 text-red-600 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/50`}>
          <ShieldX className="w-3.5 h-3.5" /> Révoquer
        </button>
      )}
    </div>
  )
}
