import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  Heart, Download, ShieldCheck, CheckCircle2, ArrowRight, Award, Clock,
} from 'lucide-react'
import Button from '../components/ui/Button'
import { useAuth } from '../context/AuthContext'
import { formatMontant, totauxParDevise } from '../utils/money'
import { api, donationsAPI } from '../services/api'
import { useToast } from '../context/ToastContext'
import Skeleton from '../components/ui/Skeleton'

interface DonationRecord {
  id: number
  reference: string
  montant: number
  currency?: string
  project: string
  date_don: string
  statut: string
  recurrent?: boolean
}

export default function DonorPortal() {
  const { user } = useAuth()
  const toast = useToast()
  const [donations, setDonations] = useState<DonationRecord[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) {
      setDonations([])
      setLoading(false)
      return
    }

    // Fetch personal donations for the logged in user
    api.get('/donations/?my=true')
      .then((res) => {
        const data = Array.isArray(res.data) ? res.data : (res.data?.results || [])
        // Le serveur ne renvoie que les dons rattachés au compte connecté.
        const userDons = data
        if (userDons.length > 0) {
          const mapped = userDons.map((d: any, idx: number) => ({
            id: d.id || idx + 1,
            reference: d.reference || `RBM-${d.id || idx + 1}`,
            montant: parseFloat(d.montant) || 0,
            currency: d.devise || 'CAD',
            project: d.campagne_titre || 'Fonds général RoBomed',
            date_don: d.date_don || new Date().toISOString(),
            statut: d.statut || 'en_attente',
            recurrent: false,
          }))
          setDonations(mapped)
        } else {
          setDonations([])
        }
      })
      .catch(() => {
        setDonations([])
      })
      .finally(() => setLoading(false))
  }, [user])

  // Seuls les dons confirmés donnent lieu à un reçu ; les totaux restent séparés par devise.
  const donsConfirmes = donations.filter((d) => d.statut === 'confirme')
  const totalConfirme = totauxParDevise(donsConfirmes.map((d) => ({ montant: d.montant, devise: d.currency })))
  const nbEnAttente = donations.filter((d) => d.statut === 'en_attente').length

  const handleDownloadReceipt = async (don: DonationRecord) => {
    if (don.statut !== 'confirme') {
      toast.error('Reçu indisponible', 'Le reçu sera disponible dès que votre don aura été confirmé.')
      return
    }
    try {
      await donationsAPI.openReceipt(don.id)
    } catch {
      toast.error('Erreur', 'Impossible de télécharger le reçu pour le moment.')
    }
  }

  return (
    <div className="bg-slate-50 dark:bg-navy-950 min-h-screen py-10 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">

        {/* ──────────────── PORTAL HEADER BANNER ──────────────── */}
        <div className="relative rounded-3xl bg-gradient-to-r from-primary via-navy-700 to-navy-900 text-white p-8 sm:p-10 overflow-hidden shadow-2xl border border-white/10">
          <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
          
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs font-bold uppercase tracking-wider">
                <ShieldCheck className="w-3.5 h-3.5" /> Espace Donateur Sécurisé
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold text-white">
                Bienvenue, {user?.name || 'Généreux Donateur'}
              </h1>
              <p className="text-white/70 text-sm sm:text-base max-w-xl">
                Suivez en toute transparence l'utilisation de vos contributions humanitaires au Canada et au Tchad, et téléchargez vos reçus de don.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link to="/faire-un-don">
                <Button variant="secondary" size="md" className="gap-2 shadow-lg shadow-emerald-500/20">
                  <Heart className="w-4 h-4 text-white fill-white" /> Faire un Don
                </Button>
              </Link>
            </div>
          </div>
        </div>

        {/* ──────────────── RÉSUMÉ (montants par devise, jamais additionnés entre devises) ──────────────── */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div className="p-6 rounded-3xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-sm space-y-2">
            <div className="flex items-center justify-between text-gray-500 dark:text-gray-400">
              <span className="text-xs font-bold uppercase tracking-wider">Total confirmé</span>
              <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center">
                <Heart className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">{loading ? '…' : totalConfirme}</div>
            <div className="text-xs text-gray-500 dark:text-gray-400 font-medium">Dons reçus et confirmés par RoBomed</div>
          </div>
          <div className="p-6 rounded-3xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-sm space-y-2">
            <div className="flex items-center justify-between text-gray-500 dark:text-gray-400">
              <span className="text-xs font-bold uppercase tracking-wider">Dons confirmés</span>
              <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 flex items-center justify-center">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">{loading ? '…' : donsConfirmes.length}</div>
            <div className="text-xs text-gray-500 dark:text-gray-400 font-medium">Chacun avec son reçu de don</div>
          </div>
          <div className="p-6 rounded-3xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-sm space-y-2">
            <div className="flex items-center justify-between text-gray-500 dark:text-gray-400">
              <span className="text-xs font-bold uppercase tracking-wider">En attente</span>
              <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">{loading ? '…' : nbEnAttente}</div>
            <div className="text-xs text-gray-500 dark:text-gray-400 font-medium">En cours de confirmation par l'équipe</div>
          </div>
        </div>

        {/* ──────────────── HISTORIQUE DES DONS ET REÇUS ──────────────── */}
        <div className="rounded-3xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-sm overflow-hidden">
          <div className="p-6 sm:p-8 border-b border-gray-100 dark:border-gray-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white">
                Historique de vos dons & reçus
              </h2>
              <p className="text-gray-500 dark:text-gray-400 text-xs sm:text-sm mt-1">
                Le reçu de chaque don est disponible dès que l'équipe l'a confirmé.
              </p>
            </div>
          </div>

          {loading ? (
            <div className="p-6 space-y-4">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : donations.length === 0 ? (
            <div className="text-center py-16 px-6 bg-slate-50/50 dark:bg-gray-850/40">
              <div className="w-16 h-16 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-secondary flex items-center justify-center mx-auto mb-4 border border-emerald-100 dark:border-emerald-800">
                <Heart className="w-8 h-8 fill-secondary/20" />
              </div>
              <h3 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white mb-2 font-serif">
                Aucun don enregistré pour le moment
              </h3>
              <p className="text-gray-500 dark:text-gray-400 text-xs sm:text-sm max-w-md mx-auto mb-6 leading-relaxed">
                Vous n'avez pas encore effectué de don avec ce compte. Dès votre premier don confirmé, votre reçu de don sera disponible ici.
              </p>
              <Link to="/faire-un-don">
                <Button variant="secondary" size="md" className="gap-2 shadow-lg shadow-secondary/20">
                  <Heart className="w-4 h-4 fill-white" /> Faire mon premier don
                </Button>
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-gray-600 dark:text-gray-300">
                <thead className="bg-gray-50 dark:bg-gray-800/60 text-xs font-bold text-gray-500 uppercase tracking-wider border-b border-gray-100 dark:border-gray-800">
                  <tr>
                    <th className="px-6 py-4">Référence</th>
                    <th className="px-6 py-4">Date</th>
                    <th className="px-6 py-4">Projet Affecté</th>
                    <th className="px-6 py-4">Montant</th>
                    <th className="px-6 py-4">Statut</th>
                    <th className="px-6 py-4 text-right">Reçu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {donations.map((d) => (
                    <tr key={d.id} className="hover:bg-gray-50/70 dark:hover:bg-gray-800/40 transition-colors">
                      <td className="px-6 py-4 font-mono font-bold text-xs text-gray-900 dark:text-white">
                        {d.reference}
                      </td>
                      <td className="px-6 py-4 text-xs">
                        {new Date(d.date_don).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </td>
                      <td className="px-6 py-4 font-medium text-gray-800 dark:text-gray-200">
                        {d.project}
                      </td>
                      <td className="px-6 py-4 font-black text-gray-900 dark:text-white">
                        {formatMontant(d.montant, d.currency || 'CAD')}
                      </td>
                      <td className="px-6 py-4">
                        {/* Le statut réel du don (il était toujours affiché « Confirmé ») */}
                        {d.statut === 'confirme' ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 text-xs font-bold border border-emerald-200 dark:border-emerald-800">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Confirmé
                          </span>
                        ) : d.statut === 'annule' ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 text-xs font-bold border border-red-200 dark:border-red-800">Annulé</span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-xs font-bold border border-amber-200 dark:border-amber-800">
                            <Clock className="w-3.5 h-3.5" /> En attente
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDownloadReceipt(d)}
                          className="gap-1.5 text-xs text-gray-700 dark:text-gray-200"
                        >
                          <Download className="w-3.5 h-3.5 text-emerald-500" /> Télécharger PDF
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* ──────────────── IMPACT REPORT HIGHLIGHT ──────────────── */}
        <div className="rounded-3xl bg-emerald-900 text-white p-8 sm:p-10 relative overflow-hidden shadow-xl">
          <div className="absolute top-0 right-0 w-80 h-80 bg-emerald-400/10 rounded-full blur-2xl pointer-events-none" />
          <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-emerald-300 text-xs font-bold uppercase tracking-wider">
                <Award className="w-4 h-4" /> Rapport d'Impact Donateur 2025-2026
              </div>
              <h3 className="text-2xl sm:text-3xl font-black">
                Merci de rendre chaque goutte d'eau et chaque sourire possibles !
              </h3>
              <p className="text-white/80 text-sm max-w-2xl">
                Grâce à votre soutien continu, nos 8 jeunes fondateurs poursuivent leurs missions sur le terrain sans aucun intermédiaire commercial.
              </p>
            </div>
            <Link to="/blog">
              <Button variant="secondary" size="md" className="whitespace-nowrap gap-2">
                Lire nos récits sur le Blog <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
          </div>
        </div>

      </div>
    </div>
  )
}
