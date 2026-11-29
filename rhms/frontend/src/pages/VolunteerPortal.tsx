import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Users, Award, MapPin, Clock, CheckCircle2,
  Send, Download, ArrowRight, Sparkles, Star,
  Globe, Heart, ShieldCheck, Phone, Mail,
  Lock
} from 'lucide-react'
import Button from '../components/ui/Button'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import CertificateModal from '../components/CertificateModal'
import { api, missionsAPI, candidaturesAPI, apiErrorMessage } from '../services/api'

interface Mission {
  id: string
  title: string
  location: string
  country: 'tchad' | 'canada' | 'remote'
  type: string
  commitment: string
  description: string
  spotsTotal: number
  spotsFilled: number
  status: 'open' | 'urgent' | 'completed'
  skills: string[]
}

const openMissions: Mission[] = [
  {
    id: 'm-1',
    title: 'Atelier de Crochet & Confection de Fleurs Solidares',
    location: 'Montréal (Campus & Résidences)',
    country: 'canada',
    type: 'Soins Palliatifs',
    commitment: '2 à 4h / semaine',
    description: 'Participez à la confection de fleurs en crochet et cartes d’encouragement destinées aux personnes hospitalisées en fin de vie.',
    spotsTotal: 15,
    spotsFilled: 11,
    status: 'open',
    skills: ['Créativité', 'Patience', 'Crochet'],
  },
  {
    id: 'm-2',
    title: 'Coordination Logistique Forage Puits Solaires',
    location: "N'Djamena & Région du Chari-Baguirmi",
    country: 'tchad',
    type: 'Eau Potable & Génie',
    commitment: 'Mission Terrain 2 semaines',
    description: 'Suivi de chantier avec les techniciens locaux, contrôle de la qualité de l’eau et sensibilisation de la population à l’entretien du forage.',
    spotsTotal: 4,
    spotsFilled: 2,
    status: 'urgent',
    skills: ['Logistique', 'Génie Civil', 'Gestion de projet'],
  },
  {
    id: 'm-3',
    title: 'Distribution de Kits Scolaires & Animation Jeunesse',
    location: 'Mongo (Région du Guéra)',
    country: 'tchad',
    type: 'Éducation',
    commitment: '1 semaine',
    description: 'Remise en mains propres des manuels, cahiers et cartables aux élèves des écoles primaires rurales et ateliers de lecture.',
    spotsTotal: 8,
    spotsFilled: 5,
    status: 'open',
    skills: ['Pédagogie', 'Animation', 'Arabe / Français'],
  },
  {
    id: 'm-4',
    title: 'Ambassadeur Campus & Campagne de Dons Digitale',
    location: 'Télétravail / Tout Campus (Canada & Tchad)',
    country: 'remote',
    type: 'Communication & Plaidoyer',
    commitment: 'Flexible (1 à 3h / semaine)',
    description: 'Représentez RoBomed dans votre université ou lycée, organisez des ventes de gâteaux solidaires et relayez nos campagnes sur les réseaux.',
    spotsTotal: 30,
    spotsFilled: 18,
    status: 'open',
    skills: ['Réseaux Sociaux', 'Prise de parole', 'Mobilisation'],
  },
]

export default function VolunteerPortal() {
  const { user } = useAuth()
  const toast = useToast()

  const downloadAttestation = async (id: number) => {
    try {
      await candidaturesAPI.openAttestation(id)
    } catch (err) {
      toast.error('Attestation indisponible', apiErrorMessage(err, "Impossible de générer l'attestation pour le moment."))
    }
  }

  const [missionsList, setMissionsList] = useState<Mission[]>(openMissions)
  const [selectedFilter, setSelectedFilter] = useState<'all' | 'tchad' | 'canada' | 'remote'>('all')
  const [selectedMission, setSelectedMission] = useState<Mission | null>(null)
  const [showCertModal, setShowCertModal] = useState(false)
  const [appliedMissions, setAppliedMissions] = useState<string[]>([])
  const [userCandidatures, setUserCandidatures] = useState<any[]>([])
  const [submittingApply, setSubmittingApply] = useState(false)

  const [formData, setFormData] = useState({
    motivation: '',
    phone: '',
    availability: 'weekends',
  })

  // Vérifier si l'utilisateur est un ambassadeur / bénévole officiellement retenu
  const isApprovedAmbassador = Boolean(
    user && (
      user.role === 'benevole' ||
      user.role === 'ambassadeur' ||
      user.role === 'coordinateur' ||
      user.role === 'administrateur' ||
      user.is_superuser ||
      userCandidatures.some((c: any) => c.statut === 'validee' || c.statut === 'terminee')
    )
  )

  // Charger les candidatures du bénévole connecté
  const refreshCandidatures = () => {
    if (user) {
      candidaturesAPI.getAll().then(res => {
        const list = Array.isArray(res) ? res : (res?.results || [])
        setUserCandidatures(list)
      }).catch(() => {})
    }
  }

  useEffect(() => {
    refreshCandidatures()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  // Charger les missions créées sur le backend en temps réel
  useEffect(() => {
    missionsAPI.getAll()
      .then(res => {
        const list = Array.isArray(res) ? res : (res?.results || [])
        if (list.length > 0) {
          const mapped: Mission[] = list.map((m: any) => ({
            id: String(m.id),
            title: m.titre,
            location: m.projet_titre || m.lieu || "Canada / Tchad",
            country: (m.description?.toLowerCase().includes('tchad') || m.titre?.toLowerCase().includes('tchad')) ? 'tchad' : 'canada',
            type: m.statut === 'en_cours' ? 'Mission Active' : 'Action Terrain',
            commitment: 'Flexible',
            description: m.description || 'Action humanitaire et engagement terrain.',
            spotsTotal: 10,
            spotsFilled: m.nb_candidatures || 0,
            status: m.statut === 'en_cours' ? 'urgent' : 'open',
            skills: ['Solidarité', 'Engagement'],
          }))
          setMissionsList(mapped)
        }
      })
      .catch(() => {})
  }, [])

  const filteredMissions = missionsList.filter(m => {
    if (selectedFilter === 'all') return true
    return m.country === selectedFilter
  })

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedMission) return

    setSubmittingApply(true)
    try {
      const numId = Number(selectedMission.id)
      if (!isNaN(numId) && numId > 0 && user) {
        await missionsAPI.apply(numId, {
          motivation: formData.motivation,
          disponibilites: formData.availability,
        })
      } else {
        await api.post('/volunteers/', {
          competences: `Candidature pour la mission : ${selectedMission.title}. Motivation : ${formData.motivation}`,
          disponibilites: formData.availability,
          applicant_name: user?.name || '',
          applicant_email: user?.email || '',
          applicant_phone: formData.phone,
        })
      }
      setAppliedMissions(prev => [...prev, selectedMission.id])
      toast.success('Candidature transmise avec succès !', `Votre inscription à la mission "${selectedMission.title}" a été enregistrée et transmise à la coordination.`)
      setSelectedMission(null)
      setFormData({ motivation: '', phone: '', availability: 'weekends' })
      refreshCandidatures()
    } catch {
      toast.error('Erreur', 'Impossible de transmettre la candidature. Vérifiez votre connexion.')
    } finally {
      setSubmittingApply(false)
    }
  }

  const handleCertificateClick = () => {
    if (!user) {
      toast.error('Connexion requise', 'Connectez-vous à votre espace bénévole pour générer votre certificat officiel.')
      return
    }
    setShowCertModal(true)
  }

  return (
    <div className="bg-slate-50 dark:bg-[#080D18] min-h-screen py-10 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">

        {!isApprovedAmbassador ? (
          /* ════════════════════════════════════════════════════════════════════════
             PAGE DE PRÉSENTATION & CANDIDATURE (VISITEURS & CANDIDATS NON VALIDÉS)
             ════════════════════════════════════════════════════════════════════════ */
          <>
            {/* ── 1. Hero Showcase ── */}
            <div className="relative rounded-3xl bg-gradient-to-r from-[#061B36] via-[#092B54] to-[#04162C] text-white p-8 sm:p-12 overflow-hidden shadow-2xl border border-white/10">
              <div className="absolute top-0 right-0 w-96 h-96 bg-secondary/15 rounded-full blur-3xl pointer-events-none" />
              
              <div className="relative z-10 max-w-3xl space-y-4">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-secondary/20 border border-secondary/30 text-secondary text-xs font-bold uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5" /> 100% Jeunesse & Solidarité Internationale
                </div>
                
                <h1 className="text-3xl sm:text-5xl font-black text-white leading-tight">
                  Devenez Ambassadeur Jeunesse RoBomed
                </h1>
                
                <p className="text-white/80 text-sm sm:text-base leading-relaxed">
                  L'Espace Membre actif et les certificats officiels sont réservés aux ambassadeurs retenus après examen de leur candidature. Rejoignez un mouvement international de jeunes engagés entre le Canada 🇨🇦 et le Tchad 🇹🇩 pour transformer des vies sur le terrain.
                </p>

                <div className="pt-3 flex flex-wrap items-center gap-3">
                  <Link to="/contact?type=ambassadeur">
                    <Button variant="secondary" size="md" className="gap-2 shadow-lg shadow-emerald-500/20 font-bold">
                      <Users className="w-4 h-4" /> Déposer ma Candidature d'Ambassadeur
                    </Button>
                  </Link>

                  {!user ? (
                    <Link to="/connexion">
                      <Button variant="outline" size="md" className="text-white border-white/30 hover:bg-white/10 gap-2">
                        <Lock className="w-4 h-4" /> Déjà Ambassadeur Retenu ? Connexion
                      </Button>
                    </Link>
                  ) : (
                    <span className="text-xs text-white/70 bg-white/10 px-3.5 py-2 rounded-xl border border-white/10 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-amber-400" /> Candidature en attente de validation par la coordination
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* ── 2. Statistique des ambassadeurs déjà engagés auprès de nous ── */}
            <div>
              <div className="text-center max-w-2xl mx-auto mb-8 space-y-2">
                <span className="text-xs font-bold uppercase tracking-widest text-secondary">Notre Communauté en Chiffres</span>
                <h2 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">
                  Les Ambassadeurs Déjà Engagés Auprès de Nous
                </h2>
                <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">
                  Une force vive 100% jeunesse qui agit sans intermédiaire pour apporter un secours concret.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                <div className="p-6 rounded-3xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-sm space-y-1">
                  <div className="flex items-center justify-between text-gray-500 dark:text-gray-400">
                    <span className="text-xs font-bold uppercase tracking-wider">Jeunes Mobilisés</span>
                    <Users className="w-4 h-4 text-emerald-500" />
                  </div>
                  <div className="text-3xl font-black text-gray-900 dark:text-white">120+ Ambassadeurs</div>
                  <div className="text-xs text-emerald-600 font-semibold">Canada 🇨🇦 & Tchad 🇹🇩</div>
                </div>

                <div className="p-6 rounded-3xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-sm space-y-1">
                  <div className="flex items-center justify-between text-gray-500 dark:text-gray-400">
                    <span className="text-xs font-bold uppercase tracking-wider">Établissements</span>
                    <Globe className="w-4 h-4 text-blue-500" />
                  </div>
                  <div className="text-3xl font-black text-blue-600">14+ Campus & Lycées</div>
                  <div className="text-xs text-gray-500">Réseau scolaire & universitaire</div>
                </div>

                <div className="p-6 rounded-3xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-sm space-y-1">
                  <div className="flex items-center justify-between text-gray-500 dark:text-gray-400">
                    <span className="text-xs font-bold uppercase tracking-wider">Bénévolat Réalisé</span>
                    <Clock className="w-4 h-4 text-amber-500" />
                  </div>
                  <div className="text-3xl font-black text-amber-600">1 420 Heures</div>
                  <div className="text-xs text-gray-500">Comptabilisées en 2025-2026</div>
                </div>

                <div className="p-6 rounded-3xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-sm space-y-1">
                  <div className="flex items-center justify-between text-gray-500 dark:text-gray-400">
                    <span className="text-xs font-bold uppercase tracking-wider">Missions Réalisées</span>
                    <ShieldCheck className="w-4 h-4 text-emerald-500" />
                  </div>
                  <div className="text-3xl font-black text-emerald-600">18 Missions</div>
                  <div className="text-xs text-gray-500">100% d'impact direct sans frais</div>
                </div>
              </div>
            </div>

            {/* ── 3. Les Avantages pour les Ambassadeurs ── */}
            <div className="space-y-6">
              <div className="text-center max-w-2xl mx-auto space-y-2">
                <span className="text-xs font-bold uppercase tracking-widest text-secondary">Ce Que Vous Gagnez</span>
                <h2 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">
                  Les Avantages d'Être Ambassadeur RoBomed
                </h2>
                <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">
                  Bien plus qu'un bénévolat classique : une véritable expérience humaine, certifiée et formatrice.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {[
                  {
                    icon: Award,
                    color: 'text-emerald-500 bg-emerald-50 dark:bg-emerald-950/50',
                    title: 'Certificat & Recommandation',
                    desc: 'Attestation officielle d’engagement citoyen signée par la présidence, valorisable sur votre CV, LinkedIn et vos admissions universitaires.',
                  },
                  {
                    icon: Globe,
                    color: 'text-blue-500 bg-blue-50 dark:bg-blue-950/50',
                    title: 'Réseau & Mentorat International',
                    desc: 'Échanges et coordination directe avec de jeunes leaders au Canada et en Afrique, développant une ouverture internationale unique.',
                  },
                  {
                    icon: Heart,
                    color: 'text-red-500 bg-red-50 dark:bg-red-950/50',
                    title: 'Impact Concret & Direct',
                    desc: 'Chaque heure passée se traduit par des kits scolaires distribués, des forages d\'eau suivis ou du réconfort apporté en oncologie.',
                  },
                  {
                    icon: Star,
                    color: 'text-amber-500 bg-amber-50 dark:bg-amber-950/50',
                    title: 'Leadership & Autonomie',
                    desc: 'Proposez vos propres initiatives de kermesse solidaire, confection de fleurs au crochet ou campagnes digitales dans votre établissement.',
                  },
                ].map((item, idx) => {
                  const Icon = item.icon
                  return (
                    <div key={idx} className="p-6 rounded-3xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-sm hover:shadow-md transition-all space-y-3">
                      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${item.color}`}>
                        <Icon className="w-6 h-6" />
                      </div>
                      <h3 className="font-extrabold text-base text-gray-900 dark:text-white">{item.title}</h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">{item.desc}</p>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* ── 4. Les Missions Confiées aux Ambassadeurs ── */}
            <div className="space-y-6">
              <div className="text-center max-w-2xl mx-auto space-y-2">
                <span className="text-xs font-bold uppercase tracking-widest text-secondary">Nos Actions de Terrain</span>
                <h2 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">
                  Les Missions Types Confiées aux Ambassadeurs
                </h2>
                <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">
                  Des actions adaptées à vos talents, que vous soyez au Canada, au Tchad ou à distance.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {openMissions.map((m) => (
                  <div key={m.id} className="p-6 rounded-3xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-sm flex flex-col justify-between space-y-4">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 text-xs font-bold">
                          {m.type}
                        </span>
                        <span className="text-xs font-semibold text-gray-400">
                          {m.commitment}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-gray-900 dark:text-white">{m.title}</h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">{m.description}</p>
                      <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400 pt-1">
                        <MapPin className="w-3.5 h-3.5 text-secondary" />
                        <span>{m.location}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-2 border-t border-gray-100 dark:border-gray-800">
                      {m.skills.map((s) => (
                        <span key={s} className="px-2.5 py-0.5 rounded-lg bg-gray-100 dark:bg-gray-800 text-[10px] font-bold text-gray-600 dark:text-gray-300">
                          #{s}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* ── 5. Message Chaleureux & Invitation à Postuler ── */}
            <div className="rounded-3xl bg-gradient-to-br from-[#0B2447] via-[#0A3663] to-[#041D3B] text-white p-8 sm:p-12 shadow-xl border border-white/10 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

              <div className="relative z-10 max-w-3xl mx-auto text-center space-y-6">
                <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-secondary/20 text-secondary border border-secondary/30 mx-auto">
                  <Heart className="w-7 h-7 fill-secondary" />
                </div>

                <div className="space-y-2">
                  <h3 className="text-2xl sm:text-4xl font-black">
                    Envie de Rejoindre l'Équipe des Ambassadeurs ?
                  </h3>
                  <p className="text-white/80 text-sm sm:text-base leading-relaxed max-w-2xl mx-auto">
                    Que vous souhaitiez organiser des actions dans votre école, participer aux distributions de kits ou prêter main-forte à nos projets d'eau potable, notre coordination vous accueille à bras ouverts. Chaque candidature est étudiée sous 48h.
                  </p>
                </div>

                {/* Direct Contacts Canada & Tchad */}
                <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-white/90 font-medium py-2">
                  <span className="flex items-center gap-1.5 bg-white/10 px-3.5 py-2 rounded-xl backdrop-blur-sm border border-white/10">
                    <Phone className="w-3.5 h-3.5 text-secondary" /> 🇨🇦 Canada : <strong>+1 (514) 819-4823</strong>
                  </span>
                  <span className="flex items-center gap-1.5 bg-white/10 px-3.5 py-2 rounded-xl backdrop-blur-sm border border-white/10">
                    <Phone className="w-3.5 h-3.5 text-secondary" /> 🇹🇩 Tchad : <strong>+235 60 90 90 92 / +235 91 59 98 27</strong>
                  </span>
                  <span className="flex items-center gap-1.5 bg-white/10 px-3.5 py-2 rounded-xl backdrop-blur-sm border border-white/10">
                    <Mail className="w-3.5 h-3.5 text-secondary" /> <strong>robomedx@gmail.com</strong>
                  </span>
                </div>

                <div className="pt-2 flex flex-wrap items-center justify-center gap-4">
                  <Link to="/contact?type=ambassadeur">
                    <Button variant="secondary" size="lg" className="font-extrabold shadow-xl shadow-secondary/25 gap-2">
                      <Send className="w-4 h-4" /> Contacter l'Équipe pour Être Ambassadeur
                    </Button>
                  </Link>
                  <Link to="/connexion">
                    <button className="px-6 py-3 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-bold text-sm transition-all border border-white/20">
                      Déjà ambassadeur ? Se connecter à l'Espace Membre
                    </button>
                  </Link>
                </div>
              </div>
            </div>
          </>
        ) : (
          /* ════════════════════════════════════════════════════════════════════════
             ESPACE PRIVÉ RÉSERVÉ AUX AMBASSADEURS RETENUS
             ════════════════════════════════════════════════════════════════════════ */
          <>
            {/* ──────────────── PORTAL HERO BANNER ──────────────── */}
            <div className="relative rounded-3xl bg-gradient-to-r from-[#061B36] via-[#092B54] to-[#04162C] text-white p-8 sm:p-10 overflow-hidden shadow-2xl border border-white/10">
              <div className="absolute top-0 right-0 w-96 h-96 bg-secondary/15 rounded-full blur-3xl pointer-events-none" />

              <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs font-bold uppercase tracking-wider">
                    <Award className="w-3.5 h-3.5" /> Ambassadeur Officiel Certifié
                  </div>
                  <h1 className="text-3xl sm:text-4xl font-extrabold text-white">
                    Bienvenue, {user?.name || 'Cher Ambassadeur'}
                  </h1>
                  <p className="text-white/70 text-sm sm:text-base max-w-xl">
                    Accédez à vos missions terrain prioritaires, suivez vos heures d'engagement citoyen et téléchargez vos attestations officielles certifiées par RoBomed.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    variant="secondary"
                    size="md"
                    onClick={handleCertificateClick}
                    className="gap-2 shadow-lg shadow-emerald-500/20"
                  >
                    <Award className="w-4 h-4" /> Générer mon Certificat Officiel (PDF)
                  </Button>
                </div>
              </div>
            </div>

            {/* ──────────────── VOLUNTEER METRICS ──────────────── */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              <div className="p-6 rounded-3xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-sm space-y-1">
                <div className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Réseau d'Ambassadeurs</div>
                <div className="text-3xl font-black text-gray-900 dark:text-white">120+ Ambassadeurs</div>
                <div className="text-xs text-emerald-600 font-semibold">100% Jeunesse · Canada 🇨🇦 & Tchad 🇹🇩</div>
              </div>
              <div className="p-6 rounded-3xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-sm space-y-1">
                <div className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Heures de Bénévolat</div>
                <div className="text-3xl font-black text-blue-600">1 420 Heures</div>
                <div className="text-xs text-gray-500">Comptabilisées en 2025-2026</div>
              </div>
              <div className="p-6 rounded-3xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-sm space-y-1">
                <div className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Missions Réalisées</div>
                <div className="text-3xl font-black text-emerald-600">18 Missions</div>
                <div className="text-xs text-gray-500">100% à impact direct</div>
              </div>
            </div>

            {/* ──────────────── MES CANDIDATURES & ATTESTATIONS ──────────────── */}
            {user && userCandidatures.length > 0 && (
              <div className="bg-white dark:bg-gray-900 rounded-3xl p-6 sm:p-8 border border-gray-100 dark:border-gray-800 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-black text-gray-900 dark:text-white flex items-center gap-2">
                      <Award className="w-5 h-5 text-emerald-600" /> Mes Inscriptions & Attestations Certifiées
                    </h3>
                    <p className="text-xs text-gray-400">
                      Suivi de vos participations terrain et téléchargement de vos attestations officielles.
                    </p>
                  </div>
                  <span className="text-xs font-mono px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full font-bold">
                    {userCandidatures.length} mission(s)
                  </span>
                </div>

                <div className="divide-y divide-gray-100 dark:divide-gray-800">
                  {userCandidatures.map((cand: any) => {
                    const statusStyles: Record<string, string> = {
                      en_attente: 'bg-amber-50 text-amber-700 border-amber-200',
                      validee: 'bg-blue-50 text-blue-700 border-blue-200',
                      terminee: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                      refusee: 'bg-red-50 text-red-700 border-red-200',
                    }
                    const statusLabels: Record<string, string> = {
                      en_attente: 'En examen par la coordination',
                      validee: 'Inscrit(e) / Validé(e)',
                      terminee: 'Mission accomplie & Certifiée',
                      refusee: 'Non retenue',
                    }
                    return (
                      <div key={cand.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <h4 className="font-bold text-sm text-gray-900 dark:text-white">
                            {cand.mission_titre || 'Mission humanitaire'}
                          </h4>
                          <p className="text-xs text-gray-400 mt-0.5">
                            Projet : {cand.projet_titre || 'RoBomed'} • Postulé le {new Date(cand.date_candidature).toLocaleDateString('fr-FR')}
                          </p>
                          {cand.heures_validees > 0 && (
                            <p className="text-xs text-emerald-600 font-bold mt-1">
                              🎖️ {cand.heures_validees} heures de bénévolat validées
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-3">
                          <span className={`px-3 py-1 rounded-full text-xs font-bold border ${statusStyles[cand.statut] || 'bg-slate-100'}`}>
                            {statusLabels[cand.statut] || cand.statut}
                          </span>
                          {cand.statut === 'terminee' && (
                            <button
                              type="button"
                              onClick={() => downloadAttestation(cand.id)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm"
                            >
                              <Download className="w-3.5 h-3.5" /> Attestation PDF
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {/* ──────────────── MISSIONS CATALOG (AMBASSADEURS VALIDÉS) ──────────────── */}
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-black text-gray-900 dark:text-white">
                    Missions Terrain Réservées aux Ambassadeurs
                  </h2>
                  <p className="text-gray-500 dark:text-gray-400 text-xs sm:text-sm">
                    Rejoignez les équipes de déploiement en direct.
                  </p>
                </div>

                {/* Country Filters */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => setSelectedFilter('all')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      selectedFilter === 'all'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700'
                    }`}
                  >
                    Toutes ({openMissions.length})
                  </button>
                  <button
                    onClick={() => setSelectedFilter('tchad')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      selectedFilter === 'tchad'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700'
                    }`}
                  >
                    🇹🇩 Tchad (2)
                  </button>
                  <button
                    onClick={() => setSelectedFilter('canada')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      selectedFilter === 'canada'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700'
                    }`}
                  >
                    🇨🇦 Canada (1)
                  </button>
                  <button
                    onClick={() => setSelectedFilter('remote')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      selectedFilter === 'remote'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700'
                    }`}
                  >
                    🌐 Campus / Distance (1)
                  </button>
                </div>
              </div>

              {/* Missions Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {filteredMissions.map((m) => {
                  const isApplied = appliedMissions.includes(m.id)
                  return (
                    <div
                      key={m.id}
                      className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-5"
                    >
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 text-xs font-bold">
                            {m.type}
                          </span>
                          {m.status === 'urgent' && (
                            <span className="px-2.5 py-0.5 rounded-full bg-red-50 dark:bg-red-950 text-red-600 text-xs font-bold animate-pulse">
                              Recrutement Urgent
                            </span>
                          )}
                        </div>

                        <h3 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white">
                          {m.title}
                        </h3>

                        <p className="text-gray-600 dark:text-gray-300 text-xs sm:text-sm leading-relaxed">
                          {m.description}
                        </p>

                        <div className="space-y-1.5 text-xs text-gray-500 dark:text-gray-400 pt-2">
                          <div className="flex items-center gap-2">
                            <MapPin className="w-4 h-4 text-emerald-500 shrink-0" />
                            <span>{m.location}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Clock className="w-4 h-4 text-blue-500 shrink-0" />
                            <span>Engagement : <strong>{m.commitment}</strong></span>
                          </div>
                        </div>

                        {/* Skill Tags */}
                        <div className="flex flex-wrap gap-1.5 pt-2">
                          {m.skills.map((s) => (
                            <span key={s} className="px-2.5 py-1 rounded-lg bg-gray-100 dark:bg-gray-800 text-[11px] font-semibold text-gray-700 dark:text-gray-300">
                              #{s}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="pt-4 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between">
                        <span className="text-xs text-gray-500 font-medium">
                          Places : <strong>{m.spotsFilled}/{m.spotsTotal}</strong>
                        </span>
                        {isApplied ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                            <CheckCircle2 className="w-4 h-4" /> Candidature transmise
                          </span>
                        ) : (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setSelectedMission(m)}
                            className="gap-1.5"
                          >
                            Rejoindre cette mission <ArrowRight className="w-3.5 h-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </>
        )}

        {/* ──────────────── APPLICATION MODAL ──────────────── */}
        <AnimatePresence>
          {selectedMission && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white dark:bg-gray-900 rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-gray-100 dark:border-gray-800 space-y-5"
              >
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">Candidature Bénévole</span>
                  <h3 className="text-xl font-bold text-gray-900 dark:text-white mt-1">
                    {selectedMission.title}
                  </h3>
                  <p className="text-xs text-gray-500 mt-1">
                    {selectedMission.location} · {selectedMission.commitment}
                  </p>
                </div>

                <form onSubmit={handleApply} className="space-y-4 text-left">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase mb-1">
                      Vos disponibilités
                    </label>
                    <select
                      value={formData.availability}
                      onChange={(e) => setFormData({ ...formData, availability: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm text-gray-900 dark:text-white"
                    >
                      <option value="weekends">Fins de semaine (Samedi / Dimanche)</option>
                      <option value="evenings">En soirée après les cours (17h - 20h)</option>
                      <option value="fulltime">Plein temps lors des vacances académiques</option>
                      <option value="flexible">Quelques heures flexibles par semaine</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase mb-1">
                      Numéro de téléphone / WhatsApp (Optionnel)
                    </label>
                    <input
                      type="tel"
                      placeholder="+1 (Canada) ou +235 (Tchad)"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm text-gray-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase mb-1">
                      Pourquoi souhaitez-vous rejoindre cette mission ?
                    </label>
                    <textarea
                      rows={3}
                      required
                      placeholder="Vos motivations, compétences utiles..."
                      value={formData.motivation}
                      onChange={(e) => setFormData({ ...formData, motivation: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm text-gray-900 dark:text-white"
                    />
                  </div>

                  <div className="pt-3 flex items-center justify-end gap-3">
                    <Button
                      type="button"
                      variant="outline"
                      size="md"
                      onClick={() => setSelectedMission(null)}
                    >
                      Annuler
                    </Button>
                    <Button
                      type="submit"
                      variant="secondary"
                      size="md"
                      disabled={submittingApply}
                      className="gap-2"
                    >
                      <Send className="w-4 h-4" /> {submittingApply ? 'Envoi en cours...' : 'Envoyer ma candidature'}
                    </Button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* ──────────────── OFFICIAL CERTIFICATE MODAL ──────────────── */}
        <CertificateModal
          isOpen={showCertModal}
          onClose={() => setShowCertModal(false)}
          recipientName={user?.name || 'Ambassadeur RoBomed'}
          role="Bénévole & Ambassadeur Solidaire"
          location="Canada 🇨🇦 & Tchad 🇹🇩"
        />

      </div>
    </div>
  )
}
