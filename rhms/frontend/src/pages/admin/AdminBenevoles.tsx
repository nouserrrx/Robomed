import React, { useState, useEffect, useCallback } from 'react'
import {
  Users, CheckCircle2, XCircle, Search,
  Trash2, Mail, Phone, Download, RefreshCw,
  Loader2, Award, Clock
} from 'lucide-react'
import { exportToCSV } from '../../utils/exportCsv'
import { volunteersAPI, candidaturesAPI, apiErrorMessage } from '../../services/api'
import { useToast } from '../../context/ToastContext'

interface BenevoleItem {
  id: number
  nom: string
  email: string
  telephone: string
  username: string
  competences: string
  disponibilites: string
  date_inscription: string
  statut: boolean
}

export default function AdminBenevoles() {
  const [volunteers, setVolunteers] = useState<BenevoleItem[]>([])
  const [candidatures, setCandidatures] = useState<any[]>([])
  const [activeTab, setActiveTab] = useState<'dossiers' | 'candidatures'>('dossiers')
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved'>('all')
  const [actionLoading, setActionLoading] = useState<number | null>(null)
  const { success, error: toastError } = useToast()

  const downloadAttestation = async (id: number) => {
    try {
      await candidaturesAPI.openAttestation(id)
    } catch (err) {
      toastError('Attestation indisponible', apiErrorMessage(err, "Impossible de générer l'attestation."))
    }
  }

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [resVol, resCand] = await Promise.all([
        volunteersAPI.getAll(),
        candidaturesAPI.getAll(),
      ])
      if (resVol) {
        setVolunteers(Array.isArray(resVol) ? resVol : (resVol.results || []))
      }
      if (resCand) {
        setCandidatures(Array.isArray(resCand) ? resCand : (resCand.results || []))
      }
    } catch {
      toastError('Erreur', 'Impossible de charger les données.')
    } finally {
      setLoading(false)
    }
  }, [toastError])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleValidateCandidature = async (id: number) => {
    try {
      await candidaturesAPI.validate(id)
      success('Candidature validée', 'Le bénévole a été assigné et validé pour cette mission.')
      loadData()
    } catch {
      toastError('Erreur', 'Impossible de valider la candidature.')
    }
  }

  const handleRejectCandidature = async (id: number) => {
    try {
      await candidaturesAPI.reject(id)
      success('Candidature refusée', 'Le statut a été mis à jour.')
      loadData()
    } catch {
      toastError('Erreur', 'Impossible de rejeter la candidature.')
    }
  }

  const handleCompleteCandidature = async (id: number) => {
    const heures = prompt("Nombre d'heures de bénévolat accomplies à certifier :", "15")
    if (!heures || isNaN(Number(heures))) return
    try {
      await candidaturesAPI.complete(id, Number(heures))
      success('Mission certifiée', `${heures} heures de bénévolat ont été certifiées avec succès.`)
      loadData()
    } catch (err) {
      toastError('Erreur', apiErrorMessage(err, 'Impossible de valider les heures.'))
    }
  }

  const handleApprove = async (id: number, name: string) => {
    setActionLoading(id)
    try {
      await volunteersAPI.approve(id)
      success('Bénévole approuvé', `${name} peut désormais accéder aux missions et à la plateforme.`)
      setVolunteers((prev) => prev.map((v) => (v.id === id ? { ...v, statut: true } : v)))
    } catch {
      toastError('Erreur', 'Échec de l\'approbation.')
    } finally {
      setActionLoading(null)
    }
  }

  const handleReject = async (id: number, name: string) => {
    setActionLoading(id)
    try {
      await volunteersAPI.reject(id)
      success('Statut mis à jour', `Le dossier de ${name} a été suspendu ou refusé.`)
      setVolunteers((prev) => prev.map((v) => (v.id === id ? { ...v, statut: false } : v)))
    } catch {
      toastError('Erreur', 'Échec de l\'action.')
    } finally {
      setActionLoading(null)
    }
  }

  const handleDelete = async (id: number) => {
    if (!window.confirm('Voulez-vous supprimer définitivement ce dossier de bénévole ?')) return
    try {
      await volunteersAPI.delete(id)
      success('Dossier supprimé')
      setVolunteers((prev) => prev.filter((v) => v.id !== id))
    } catch {
      toastError('Erreur', 'Impossible de supprimer ce dossier.')
    }
  }

  const filtered = volunteers.filter((v) => {
    const term = search.toLowerCase()
    const matchSearch =
      (v.nom || '').toLowerCase().includes(term) ||
      (v.email || '').toLowerCase().includes(term) ||
      (v.competences || '').toLowerCase().includes(term) ||
      (v.telephone || '').toLowerCase().includes(term)

    const matchStatus =
      statusFilter === 'all' ||
      (statusFilter === 'approved' && v.statut) ||
      (statusFilter === 'pending' && !v.statut)

    return matchSearch && matchStatus
  })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-gray-800 p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 bg-blue-50 dark:bg-blue-950/40 text-blue-600 rounded-xl">
              <Users className="w-5 h-5" />
            </span>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">Candidatures & Bénévoles Terrain</h1>
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Examen des profils, validation des candidatures et gestion des compétences.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => loadData()}
            className="p-2.5 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-xl transition"
            title="Rafraîchir"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={() => exportToCSV('benevoles_robomed', filtered)}
            className="px-3 py-2 text-xs font-semibold text-gray-700 dark:text-gray-200 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-xl flex items-center gap-1.5 transition"
          >
            <Download className="w-3.5 h-3.5" /> Exporter CSV
          </button>
        </div>
      </div>

      {/* Navigation Onglets */}
      <div className="flex items-center gap-3 border-b border-gray-200 dark:border-gray-700 pb-2">
        <button
          onClick={() => setActiveTab('dossiers')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'dossiers'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800'
          }`}
        >
          👥 Bénévoles Enregistrés ({volunteers.length})
        </button>
        <button
          onClick={() => setActiveTab('candidatures')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'candidatures'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800'
          }`}
        >
          🎯 Candidatures aux Missions ({candidatures.length})
        </button>
      </div>

      {activeTab === 'dossiers' ? (
        <>
          {/* Filter / Search */}
          <div className="flex flex-col sm:flex-row gap-4 bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher par nom, email, téléphone ou compétence..."
                className="w-full pl-9 pr-4 py-2 bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-600 rounded-lg text-xs text-gray-900 dark:text-white placeholder-gray-400 outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>
            <div className="flex items-center gap-2">
              {[
                { id: 'all', label: 'Tous' },
                { id: 'pending', label: 'En attente' },
                { id: 'approved', label: 'Approuvés' },
              ].map((st) => (
                <button
                  key={st.id}
                  onClick={() => setStatusFilter(st.id as any)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    statusFilter === st.id
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          {/* Table Bénévoles */}
          <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 dark:bg-gray-700/50 text-gray-500 dark:text-gray-400 border-b border-gray-100 dark:border-gray-700 font-semibold uppercase tracking-wider">
                  <tr>
                    <th className="py-3.5 px-4">Bénévole / Candidat</th>
                    <th className="py-3.5 px-4">Coordonnées</th>
                    <th className="py-3.5 px-4">Compétences & Expérience</th>
                    <th className="py-3.5 px-4">Disponibilités</th>
                    <th className="py-3.5 px-4">Statut</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700 text-gray-700 dark:text-gray-300">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-gray-400">
                        <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-600" />
                        Chargement des dossiers de bénévoles...
                      </td>
                    </tr>
                  ) : filtered.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-gray-400">
                        Aucune candidature trouvée.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((v) => (
                      <tr key={v.id} className="hover:bg-gray-50/80 dark:hover:bg-gray-700/30 transition">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 flex items-center justify-center font-bold text-xs">
                              {v.nom ? v.nom.charAt(0).toUpperCase() : 'B'}
                            </div>
                            <div>
                              <div className="font-bold text-gray-900 dark:text-white">{v.nom}</div>
                              <div className="text-[10px] text-gray-400 font-mono">
                                Inscrit le {v.date_inscription ? v.date_inscription.split('T')[0] : 'N/A'}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 space-y-1">
                          {v.email && (
                            <a
                              href={`mailto:${v.email}`}
                              className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400 hover:underline"
                            >
                              <Mail className="w-3 h-3" /> {v.email}
                            </a>
                          )}
                          {v.telephone && (
                            <div className="flex items-center gap-1.5 text-gray-500 dark:text-gray-400">
                              <Phone className="w-3 h-3" /> {v.telephone}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 max-w-xs">
                          <p className="line-clamp-2 text-gray-800 dark:text-gray-200">
                            {v.competences || 'Non spécifié'}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-gray-500 dark:text-gray-400">
                          {v.disponibilites || 'Flexible'}
                        </td>
                        <td className="py-3.5 px-4">
                          {v.statut ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400">
                              <CheckCircle2 className="w-3 h-3" /> Approuvé
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-400">
                              <Clock className="w-3 h-3" /> En attente
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {!v.statut ? (
                              <button
                                onClick={() => handleApprove(v.id, v.nom)}
                                disabled={actionLoading === v.id}
                                className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg flex items-center gap-1 shadow-sm transition disabled:opacity-50"
                                title="Approuver la candidature"
                              >
                                <CheckCircle2 className="w-3 h-3" /> Valider
                              </button>
                            ) : (
                              <button
                                onClick={() => handleReject(v.id, v.nom)}
                                disabled={actionLoading === v.id}
                                className="px-2.5 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-300 rounded-lg flex items-center gap-1 transition disabled:opacity-50"
                                title="Suspendre ou refuser"
                              >
                                <XCircle className="w-3 h-3" /> Suspendre
                              </button>
                            )}
                            <button
                              onClick={() => handleDelete(v.id)}
                              className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition"
                              title="Supprimer le dossier"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        /* Table Candidatures aux Missions */
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 dark:bg-gray-700/50 text-gray-500 dark:text-gray-400 border-b border-gray-100 dark:border-gray-700 font-semibold uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-4">Mission Solidaire</th>
                  <th className="py-3.5 px-4">Bénévole Postulant</th>
                  <th className="py-3.5 px-4">Motivation & Dispos</th>
                  <th className="py-3.5 px-4">Statut</th>
                  <th className="py-3.5 px-4">Heures Validées</th>
                  <th className="py-3.5 px-4 text-right">Actions Coordination</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700 text-gray-700 dark:text-gray-300">
                {candidatures.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-gray-400">
                      Aucune candidature aux missions enregistrée.
                    </td>
                  </tr>
                ) : (
                  candidatures.map((c) => {
                    const statusBadge: Record<string, string> = {
                      en_attente: 'bg-amber-50 text-amber-700 border-amber-200',
                      validee: 'bg-blue-50 text-blue-700 border-blue-200',
                      terminee: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                      refusee: 'bg-red-50 text-red-700 border-red-200',
                    }
                    const statusText: Record<string, string> = {
                      en_attente: 'En attente',
                      validee: 'Validée / Inscrit',
                      terminee: 'Accomplie',
                      refusee: 'Refusée',
                    }
                    return (
                      <tr key={c.id} className="hover:bg-gray-50/80 dark:hover:bg-gray-700/30 transition">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-gray-900 dark:text-white">{c.mission_titre}</div>
                          <div className="text-[10px] text-gray-400">Projet : {c.projet_titre}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-gray-900 dark:text-white">{c.benevole_nom}</div>
                          <div className="text-[10px] text-gray-400">{c.benevole_email}</div>
                        </td>
                        <td className="py-3.5 px-4 max-w-xs">
                          <div className="line-clamp-2 text-gray-800 dark:text-gray-200">{c.motivation || '—'}</div>
                          {c.disponibilites && <div className="text-[10px] text-blue-600 mt-0.5">Dispo : {c.disponibilites}</div>}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusBadge[c.statut] || 'bg-slate-100'}`}>
                            {statusText[c.statut] || c.statut}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-bold text-gray-900 dark:text-white">
                          {c.heures_validees > 0 ? (
                            <span className="text-emerald-600 font-extrabold">{c.heures_validees} h</span>
                          ) : (
                            <span className="text-gray-400 font-normal">Non certifié</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5 flex-wrap">
                            {c.statut === 'en_attente' && (
                              <>
                                <button
                                  onClick={() => handleValidateCandidature(c.id)}
                                  className="px-2 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition shadow-sm"
                                  title="Valider la candidature"
                                >
                                  Valider
                                </button>
                                <button
                                  onClick={() => handleRejectCandidature(c.id)}
                                  className="px-2 py-1 bg-red-100 hover:bg-red-200 text-red-700 rounded-lg text-xs font-bold transition"
                                  title="Refuser"
                                >
                                  Refuser
                                </button>
                              </>
                            )}
                            {c.statut === 'validee' && (
                              <button
                                onClick={() => handleCompleteCandidature(c.id)}
                                className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition shadow-sm flex items-center gap-1"
                                title="Certifier les heures"
                              >
                                <Award className="w-3 h-3" /> Certifier Heures
                              </button>
                            )}
                            {c.statut === 'terminee' && (
                              <button
                                type="button"
                                onClick={() => downloadAttestation(c.id)}
                                className="p-1.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded-lg transition inline-flex items-center gap-1"
                                title="Télécharger l'attestation PDF"
                              >
                                <Download className="w-3.5 h-3.5" /> PDF
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
