import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Link } from 'react-router-dom'
import {
  Apple,
  HeartPulse,
  Droplet,
  Shirt,
  BookOpen,
  Users,
  Heart,
  UserCheck,
  Sparkles,
  MapPin,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  Sun,
  Compass,
  Filter,
} from 'lucide-react'
import Counter from '../components/shared/Counter'
import Button from '../components/ui/Button'
import ImpactMap from '../components/shared/ImpactMap'
import { actions } from '../data/actions'
import { useLanguage } from '../context/LanguageContext'

const iconMap: Record<string, React.ComponentType<{ className?: string; style?: React.CSSProperties }>> = {
  Apple,
  HeartPulse,
  Droplet,
  Shirt,
  BookOpen,
  Users,
}

type CategoryKey = 'all' | 'food' | 'health' | 'water' | 'clothing' | 'education' | 'community'

export default function Actions() {
  const { language, t } = useLanguage()
  const langKey = (language === 'en' ? 'en' : language === 'ar' ? 'ar' : 'fr') as 'fr' | 'en' | 'ar'
  const [selectedCategory, setSelectedCategory] = useState<CategoryKey>('all')

  const filterTabs: { key: CategoryKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { key: 'all', label: t('filterAllDomains') || 'Tous les domaines', icon: Filter },
    { key: 'water', label: t('filterWater') || 'Eau & Énergie', icon: Droplet },
    { key: 'health', label: t('filterHealth') || 'Santé', icon: HeartPulse },
    { key: 'food', label: t('filterFood') || 'Alimentation', icon: Apple },
    { key: 'education', label: t('filterEducation') || 'Éducation', icon: BookOpen },
    { key: 'clothing', label: t('filterClothing') || 'Vêtements', icon: Shirt },
    { key: 'community', label: t('filterCommunity') || 'Développement', icon: Users },
  ]

  const filteredActions = selectedCategory === 'all'
    ? actions
    : actions.filter((act) => act.category === selectedCategory)

  const impactChiffres = [
    { icon: Users, value: 56, suffix: '+', label: t('completedProjectsCount'), color: '#10B981', bg: 'rgba(16, 185, 129, 0.12)' },
    { icon: Heart, value: 6425000, suffix: '+', label: 'FCFA collectés', color: '#EF4444', bg: 'rgba(239, 68, 68, 0.12)' },
    { icon: MapPin, value: 12, suffix: '', label: t('impactedLocations'), color: '#0284C7', bg: 'rgba(2, 132, 199, 0.12)' },
    { icon: UserCheck, value: 320, suffix: '+', label: t('activeVolunteers'), color: '#F59E0B', bg: 'rgba(245, 158, 11, 0.12)' },
  ]

  const methodologyPillars = [
    {
      step: '01',
      icon: Compass,
      color: '#10B981',
      title: t('pillar1Title') || 'Diagnostic de Terrain Réel',
      desc: t('pillar1Desc') || 'Identification directe avec les chefs de village et sages locaux sans bureaucratie ni intermédiaire.',
    },
    {
      step: '02',
      icon: Users,
      color: '#0284C7',
      title: t('pillar2Title') || '100% Jeunesse & Bénévolat',
      desc: t('pillar2Desc') || 'Fondée et portée avec ferveur par la jeunesse engagée canadienne, tchadienne et internationale, éliminant les frais administratifs superflus.',
    },
    {
      step: '03',
      icon: Sun,
      color: '#F59E0B',
      title: t('pillar3Title') || 'Énergie Solaire & Pérennité',
      desc: t('pillar3Desc') || 'Pompes d\'eau solaires durables et formation systématique de comités villageois assurant la maintenance pérenne.',
    },
    {
      step: '04',
      icon: ShieldCheck,
      color: '#8B5CF6',
      title: t('pillar4Title') || 'Traçabilité & Transparence Totale',
      desc: t('pillar4Desc') || 'Chaque opération est documentée par des photos, vidéos et rapports détaillés accessibles à notre communauté.',
    },
  ]

  return (
    <div className="bg-slate-50 dark:bg-[#071325] text-slate-800 dark:text-slate-100 transition-colors duration-300">
      {/* ──────────────── HERO ──────────────── */}
      <section className="relative bg-[#071325] text-white overflow-hidden py-16 sm:py-24 lg:py-28">
        {/* Glow & Ambient Background Effects */}
        <div
          className="absolute inset-0 bg-cover bg-center opacity-25 mix-blend-overlay"
          style={{
            backgroundImage: "url('https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?w=1600&q=85')",
          }}
        />
        <div className="absolute top-0 right-0 w-[550px] h-[550px] bg-secondary/15 rounded-full blur-[130px] pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-blue-500/15 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#071325]/85 via-[#071325]/95 to-[#071325]" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            {/* Top Badge */}
            <motion.div
              initial={{ opacity: 0, y: -15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-emerald-300 text-xs font-bold uppercase tracking-wider backdrop-blur-md shadow-lg shadow-black/10 mb-6"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-400 animate-spin" style={{ animationDuration: '9s' }} />
              <span>🇨🇦 Canada & 🇹🇩 Tchad — 100% Jeunesse & Bénévolat</span>
            </motion.div>

            {/* Title */}
            <motion.h1
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white mb-6 leading-[1.15]"
            >
              {t('actionsPageTitle') || 'Nos Actions sur le Terrain'}
            </motion.h1>

            {/* Subtitle */}
            <motion.p
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="text-base sm:text-lg text-slate-300 leading-relaxed font-normal mb-8 max-w-2xl"
            >
              {t('actionsSubtitle') ||
                'Apporter une aide immédiate et construire des solutions durables aux populations vulnérables au Tchad et au Canada.'}
            </motion.p>

            {/* Action Buttons */}
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="flex flex-wrap items-center gap-3 sm:gap-4 pt-1"
            >
              <Link to="/faire-un-don">
                <Button
                  variant="secondary"
                  size="md"
                  className="font-extrabold shadow-xl shadow-emerald-500/20 hover:scale-105 transition-transform"
                >
                  <Heart className="w-4 h-4 fill-white animate-pulse" />
                  {t('donateBtn') || 'Faire un don'}
                </Button>
              </Link>
              <Link to="/projets">
                <Button
                  variant="outline"
                  size="md"
                  className="bg-white/10 border-white/20 text-white hover:bg-white/20 backdrop-blur-sm"
                >
                  {t('viewOurProjectsBtn') || 'Voir nos projets →'}
                </Button>
              </Link>
              <Link to="/contact">
                <button className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-white/80 hover:text-white text-sm font-semibold transition-colors cursor-pointer">
                  <UserCheck className="w-4 h-4 text-emerald-400" />
                  {t('becomeVolunteerBtn') || 'Devenir bénévole'}
                </button>
              </Link>
            </motion.div>

            {/* Quality Reassurance Strip */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.8, delay: 0.4 }}
              className="mt-10 pt-6 border-t border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs text-slate-300"
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>0 Intermédiaire</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Forages solaires pérennes</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Soutien scolaire direct</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Transparence totale</span>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ──────────────── DOMAINES D'INTERVENTION ──────────────── */}
      <section className="py-16 sm:py-20 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Section Header */}
          <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-14">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-bold uppercase tracking-wider mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              {t('ourActionsFooter') || 'Nos Actions'}
            </span>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight mb-4">
              {t('ourFieldsTitle') || "Nos domaines d'intervention"}
            </h2>
            <div className="mx-auto w-16 h-1 bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full mb-4" />
            <p className="text-slate-600 dark:text-slate-400 text-sm sm:text-base leading-relaxed">
              {t('ourFieldsSub') ||
                'Chaque action que nous menons répond à un besoin réel et contribue à améliorer durablement les conditions de vie.'}
            </p>
          </div>

          {/* Interactive Filter Pills */}
          <div className="flex items-center justify-start sm:justify-center overflow-x-auto pb-4 mb-8 sm:mb-12 gap-2 scrollbar-none">
            {filterTabs.map((tab) => {
              const TabIcon = tab.icon
              const isActive = selectedCategory === tab.key
              return (
                <button
                  key={tab.key}
                  onClick={() => setSelectedCategory(tab.key)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/25 ring-2 ring-emerald-600/30'
                      : 'bg-white dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/60'
                  }`}
                >
                  <TabIcon className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                  <span>{tab.label}</span>
                </button>
              )
            })}
          </div>

          {/* Action Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            <AnimatePresence mode="popLayout">
              {filteredActions.map((action, index) => {
                const Icon = iconMap[action.icon] || Heart
                const photo = action.image
                const titre = action.titre[langKey] || action.titre.fr
                const description = action.description[langKey] || action.description.fr
                const statLabel = action.statLabel ? action.statLabel[langKey] || action.statLabel.fr : ''
                const scope = action.scope[langKey] || action.scope.fr
                const highlights = action.highlights[langKey] || action.highlights.fr || []

                return (
                  <motion.div
                    key={action.id}
                    layout
                    initial={{ opacity: 0, scale: 0.96, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ duration: 0.4, delay: index * 0.05 }}
                    className="group bg-white dark:bg-slate-800/90 rounded-3xl border border-slate-200/80 dark:border-slate-700/60 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col overflow-hidden"
                  >
                    {/* Top Header */}
                    <div className="p-6 pb-4">
                      <div className="flex items-center justify-between gap-3 mb-3">
                        <div
                          className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-sm transition-transform duration-300 group-hover:scale-110"
                          style={{ backgroundColor: `${action.couleur}15` }}
                        >
                          <Icon className="w-6 h-6" style={{ color: action.couleur }} />
                        </div>
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-700/60 text-slate-700 dark:text-slate-300 border border-slate-200/60 dark:border-slate-600/40">
                          <MapPin className="w-3 h-3 text-emerald-500" />
                          <span>{scope}</span>
                        </span>
                      </div>

                      <h3
                        className="text-lg sm:text-xl font-bold mb-2 tracking-tight line-clamp-1"
                        style={{ color: action.couleur }}
                      >
                        {titre}
                      </h3>

                      <p className="text-slate-600 dark:text-slate-300 text-xs sm:text-sm leading-relaxed line-clamp-2">
                        {description}
                      </p>
                    </div>

                    {/* Image with Stat Overlay */}
                    <div className="relative h-48 sm:h-52 w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                      <img
                        src={photo}
                        alt={titre}
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

                      {/* Stat Badge floating on image */}
                      {action.stat && (
                        <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-white">
                          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/60 backdrop-blur-md border border-white/15 text-xs font-medium shadow-md">
                            <span className="font-extrabold text-sm sm:text-base text-emerald-400">
                              {action.stat}
                            </span>
                            <span className="text-slate-200 text-xs">{statLabel}</span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Concrete Deliverables Highlights */}
                    <div className="p-6 pt-4 flex-1 flex flex-col justify-between">
                      <div className="mb-6">
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-400 mb-2.5">
                          {t('actionCardHighlights') || 'Actions concrètes menées :'}
                        </p>
                        <ul className="space-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                          {highlights.map((h, i) => (
                            <li key={i} className="flex items-start gap-2 leading-relaxed">
                              <CheckCircle2
                                className="w-4 h-4 shrink-0 mt-0.5"
                                style={{ color: action.couleur }}
                              />
                              <span>{h}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* Bottom Action Footer */}
                      <div className="pt-4 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between gap-3">
                        <Link
                          to="/faire-un-don"
                          className="inline-flex items-center gap-1.5 text-xs font-bold hover:underline transition-all"
                          style={{ color: action.couleur }}
                        >
                          <Heart className="w-3.5 h-3.5 fill-current" />
                          <span>{t('donateForDomain') || 'Soutenir ce domaine'}</span>
                        </Link>
                        <Link
                          to="/projets"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors"
                        >
                          <span>Projets terrain</span>
                          <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                        </Link>
                      </div>
                    </div>
                  </motion.div>
                )
              })}
            </AnimatePresence>
          </div>
        </div>
      </section>

      {/* ──────────────── NOTRE DÉMARCHE EN 4 PILIERS ──────────────── */}
      <section className="py-16 sm:py-20 bg-white dark:bg-[#06101E] border-y border-slate-200/80 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-12 sm:mb-16">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 text-xs font-bold uppercase tracking-wider mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              {t('methodologyPillarsTag') || 'NOTRE DÉMARCHE DE TERRAIN'}
            </span>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight mb-4">
              {t('methodologyPillarsTitle') || 'Une Approche Directe, Éthique & Sans Intermédiaire'}
            </h2>
            <div className="mx-auto w-16 h-1 bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full mb-4" />
            <p className="text-slate-600 dark:text-slate-400 text-sm sm:text-base leading-relaxed">
              {t('methodologyPillarsSub') ||
                'Comment RoBomed assure un impact concret et durable pour chaque don et chaque heure de bénévolat engagée.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {methodologyPillars.map((pillar, index) => {
              const PillarIcon = pillar.icon
              return (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: index * 0.1, duration: 0.5 }}
                  className="relative p-6 sm:p-7 rounded-3xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/60 shadow-sm hover:shadow-md transition-all group"
                >
                  <div className="flex items-center justify-between mb-5">
                    <div
                      className="w-12 h-12 rounded-2xl flex items-center justify-center shadow-sm"
                      style={{ backgroundColor: `${pillar.color}18` }}
                    >
                      <PillarIcon className="w-6 h-6" style={{ color: pillar.color }} />
                    </div>
                    <span className="text-3xl font-extrabold text-slate-300 dark:text-slate-700 font-display">
                      {pillar.step}
                    </span>
                  </div>

                  <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mb-2 leading-snug">
                    {pillar.title}
                  </h3>

                  <p className="text-slate-600 dark:text-slate-400 text-xs sm:text-sm leading-relaxed">
                    {pillar.desc}
                  </p>
                </motion.div>
              )
            })}
          </div>
        </div>
      </section>

      {/* ──────────────── CARTE DE DÉPLOIEMENT GÉOGRAPHIQUE ──────────────── */}
      <section className="py-16 sm:py-20 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-12">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-bold uppercase tracking-wider mb-3">
              <MapPin className="w-3.5 h-3.5" />
              {t('mapSectionTag') || 'IMPACT GÉOGRAPHIQUE'}
            </span>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight mb-4">
              {t('mapSectionTitle') || 'Carte de nos Déploiements'}
            </h2>
            <div className="mx-auto w-16 h-1 bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full mb-4" />
            <p className="text-slate-600 dark:text-slate-400 text-sm sm:text-base leading-relaxed">
              {t('mapSectionSub') ||
                'Découvrez en temps réel les localités transformées par nos actions conjointes au Tchad et au Canada.'}
            </p>
          </div>

          {/* Embedded Interactive ImpactMap */}
          <div className="rounded-3xl shadow-xl overflow-hidden border border-slate-200/80 dark:border-slate-800">
            <ImpactMap />
          </div>
        </div>
      </section>

      {/* ──────────────── IMPACT COLLECTIF EN CHIFFRES ──────────────── */}
      <section className="py-12 sm:py-16 bg-white dark:bg-[#06101E] border-y border-slate-200/80 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row items-center gap-8 lg:gap-12">
            {/* Left Narrative */}
            <div className="flex items-center gap-4 lg:w-72 shrink-0 text-center lg:text-left">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 flex items-center justify-center shrink-0 mx-auto lg:mx-0">
                <Heart className="w-7 h-7 text-emerald-500" />
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 dark:text-white text-base sm:text-lg">
                  {t('ourImpactTogetherTitle') || 'Notre impact, ensemble'}
                </h3>
                <p className="text-slate-500 dark:text-slate-400 text-xs leading-relaxed mt-1">
                  {t('ourImpactTogetherSub') ||
                    'Grâce à la solidarité de nos donateurs, bénévoles et partenaires, nous transformons des vies chaque jour.'}
                </p>
              </div>
            </div>

            {/* Vertical Divider */}
            <div className="hidden lg:block w-px h-16 bg-slate-200 dark:bg-slate-700" />

            {/* Stats Counter Row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 sm:gap-8 flex-1 w-full">
              {impactChiffres.map((s, i) => {
                const StatIcon = s.icon
                return (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 15 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: i * 0.1 }}
                    className="flex items-center gap-3"
                  >
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: s.bg }}
                    >
                      <StatIcon className="w-5 h-5" style={{ color: s.color }} />
                    </div>
                    <div>
                      <div className="font-extrabold text-slate-900 dark:text-white text-lg sm:text-xl leading-tight">
                        <Counter to={s.value} suffix={s.suffix} />
                      </div>
                      <p className="text-slate-500 dark:text-slate-400 text-xs font-medium mt-0.5">{s.label}</p>
                    </div>
                  </motion.div>
                )
              })}
            </div>

            {/* Action Link */}
            <Link to="/projets" className="shrink-0 w-full sm:w-auto text-center">
              <Button variant="outline" size="sm" className="w-full sm:w-auto">
                {t('viewOurProjectsBtn') || 'Voir nos projets →'}
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* ──────────────── CTA FINAL DUAL ──────────────── */}
      <section className="bg-gradient-to-br from-[#071325] via-[#0B2447] to-[#071325] py-14 sm:py-16 text-white relative overflow-hidden">
        {/* Glow Effects */}
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-emerald-500/10 rounded-full blur-[100px] pointer-events-none" />
        <div className="absolute bottom-0 left-1/4 w-96 h-96 bg-blue-500/10 rounded-full blur-[100px] pointer-events-none" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-8 text-center lg:text-left">
            <div className="flex flex-col sm:flex-row items-center gap-5">
              <div className="w-16 h-16 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0 shadow-lg backdrop-blur-md">
                <Heart className="w-8 h-8 text-emerald-400 animate-pulse" />
              </div>
              <div className="max-w-xl">
                <h3 className="text-2xl sm:text-3xl font-extrabold text-white mb-2">
                  {t('actWithUsTitle') || 'Vous aussi, agissez avec nous !'}
                </h3>
                <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
                  {t('actWithUsSub') ||
                    'Chaque geste compte. Rejoignez notre mission bénévole ou financez une action directe sur le terrain.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-4 shrink-0">
              <Link to="/contact">
                <button className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-white/25 hover:border-white/50 bg-white/5 hover:bg-white/10 text-white font-semibold text-sm backdrop-blur-md transition-all cursor-pointer">
                  <UserCheck className="w-4 h-4 text-emerald-400" />
                  <span>{t('becomeVolunteerBtn') || 'Devenir bénévole'}</span>
                </button>
              </Link>
              <Link to="/faire-un-don">
                <Button
                  variant="secondary"
                  size="md"
                  className="font-extrabold shadow-xl shadow-emerald-500/25 hover:scale-105 transition-transform"
                >
                  <Heart className="w-4 h-4 fill-white" />
                  <span>{t('donateBtn') || 'Faire un don'}</span>
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
