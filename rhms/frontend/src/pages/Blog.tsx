import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  ExternalLink, RefreshCw, Globe, Sparkles,
  BookOpen, ShieldCheck, ArrowRight, HeartPulse,
  Droplet, GraduationCap, Heart
} from 'lucide-react'
import { useLanguage } from '../context/LanguageContext'

/**
 * URL du blog externe.
 * Vous pouvez modifier cette constante directement ou définir VITE_BLOG_URL dans le fichier .env
 */
const BLOG_EXTERNAL_URL = import.meta.env.VITE_BLOG_URL || 'https://robomed-blog.vercel.app'

export default function Blog() {
  const { t } = useLanguage()
  const [loading, setLoading] = useState(true)
  const [iframeKey, setIframeKey] = useState(0)

  const handleRefresh = () => {
    setLoading(true)
    setIframeKey(k => k + 1)
  }

  const blogCategories = [
    { label: 'Missions de terrain', icon: Globe },
    { label: 'Santé & Pédiatrie', icon: HeartPulse },
    { label: 'Eau Potable & Forages', icon: Droplet },
    { label: 'Éducation & Jeunesse', icon: GraduationCap },
    { label: 'Témoignages & Équipe', icon: Heart },
  ]

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 pb-16 transition-colors duration-200">

      {/* ──────────────── HERO BANNER ──────────────── */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0B2447] via-[#09355E] to-[#041D3B] text-white py-14 lg:py-20 border-b border-white/10">
        <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="flex flex-col lg:flex-row lg:items-end justify-between gap-8"
          >
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-xs font-bold text-emerald-300 mb-4">
                <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                <span>RÉCITS, ARTICLES & IMPACT DE TERRAIN</span>
              </div>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight">
                {t('blogNav') || 'Le Blog'} <span className="text-secondary">RoBomed</span>
              </h1>
              <p className="mt-3 text-sm sm:text-base text-gray-200/90 leading-relaxed font-normal">
                Suivez nos missions humanitaires en direct entre le Canada et le Tchad, découvrez nos articles exclusifs, nos bilans d'actions et les témoignages de nos volontaires.
              </p>
            </div>

            {/* Quick Action Toolbar */}
            <div className="flex flex-wrap items-center gap-3">
              <a
                href={BLOG_EXTERNAL_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-secondary hover:bg-emerald-600 text-white text-xs font-extrabold shadow-lg shadow-emerald-500/20 transition-all hover:scale-[1.02] active:scale-[0.98]"
              >
                <span>Ouvrir dans un nouvel onglet</span>
                <ExternalLink className="w-4 h-4" />
              </a>

              <button
                onClick={handleRefresh}
                title="Actualiser l'affichage"
                className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold backdrop-blur-md border border-white/10 transition-colors"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Actualiser</span>
              </button>
            </div>
          </motion.div>

          {/* Category tags */}
          <div className="mt-8 pt-6 border-t border-white/10 flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-gray-300 mr-2 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-secondary" /> Thématiques :
            </span>
            {blogCategories.map((c, i) => (
              <span
                key={i}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white/5 border border-white/10 text-xs font-medium text-gray-200 hover:bg-white/10 transition-colors"
              >
                <c.icon className="w-3 h-3 text-emerald-400" />
                {c.label}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ──────────────── MAIN CONTENT / EMBEDDED BLOG VIEWER ──────────────── */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-6 relative z-20">
        
        {/* Notice & Direct Link Bar */}
        <div className="mb-4 bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-100 dark:border-gray-800 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 text-gray-600 dark:text-gray-300">
            <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
            <span>
              Portail officiel synchronisé avec <strong className="text-gray-900 dark:text-white">{BLOG_EXTERNAL_URL}</strong>
            </span>
          </div>

          <a
            href={BLOG_EXTERNAL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-secondary font-bold hover:underline shrink-0"
          >
            Accéder directement au site source <ArrowRight className="w-3.5 h-3.5" />
          </a>
        </div>

        {/* Embedded Iframe Container */}
        <div className="relative bg-white dark:bg-gray-900 rounded-3xl border border-gray-200/80 dark:border-gray-800 shadow-xl overflow-hidden min-h-[750px] lg:min-h-[850px] flex flex-col">
          
          {/* Top Frame Control Bar */}
          <div className="bg-slate-100/80 dark:bg-gray-800/80 px-4 py-3 border-b border-gray-200/80 dark:border-gray-700/80 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-red-400/80 inline-block" />
              <span className="w-3 h-3 rounded-full bg-amber-400/80 inline-block" />
              <span className="w-3 h-3 rounded-full bg-emerald-400/80 inline-block" />
              <span className="ml-2 font-mono text-[11px] text-gray-500 dark:text-gray-400 truncate max-w-xs sm:max-w-md">
                {BLOG_EXTERNAL_URL}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <a
                href={BLOG_EXTERNAL_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-white flex items-center gap-1 font-semibold transition-colors"
              >
                <span>Plein écran</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {/* Loader Overlay */}
          {loading && (
            <div className="absolute inset-0 bg-white/90 dark:bg-gray-900/90 backdrop-blur-sm z-10 flex flex-col items-center justify-center p-6 text-center">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-gray-800 text-secondary flex items-center justify-center mb-4 shadow-inner">
                <RefreshCw className="w-6 h-6 animate-spin" />
              </div>
              <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                Chargement du blog RoBomed...
              </h3>
              <p className="text-xs text-gray-400 mt-1 max-w-sm">
                Connexion sécurisée en cours vers l'espace média externe.
              </p>
            </div>
          )}

          {/* The Iframe */}
          <iframe
            key={iframeKey}
            src={BLOG_EXTERNAL_URL}
            title="Blog RoBomed"
            className="w-full flex-1 border-0 min-h-[750px] lg:min-h-[850px]"
            onLoad={() => setLoading(false)}
            sandbox="allow-same-origin allow-scripts allow-popups allow-forms"
          />

          {/* Iframe Fallback / CSP Notice Footer */}
          <div className="bg-slate-50 dark:bg-gray-800/50 p-4 border-t border-gray-100 dark:border-gray-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-500 dark:text-gray-400">
            <p>
              Note : Si le contenu ne s'affiche pas correctement en raison des politiques de sécurité de votre navigateur, cliquez sur le bouton ci-contre.
            </p>
            <a
              href={BLOG_EXTERNAL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-bold text-secondary hover:underline shrink-0"
            >
              Ouvrir directement le blog <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

        </div>

      </main>

    </div>
  )
}
