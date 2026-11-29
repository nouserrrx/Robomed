import { useState, useRef, useEffect, useMemo, useCallback } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  MessageSquare,
  FolderHeart,
  Users,
  Heart,
  LogOut,
  Menu,
  ChevronRight,
  Bell,
  Settings,
  Globe,
  X,
  Package,
  UserCog,
  User,
  Shield,
  Sun,
  Moon,
  ExternalLink,
  Image,
  Newspaper,
  HeartHandshake,
  Truck,
  FileText,
  UserCheck,
  Coins,
  Search,
  Command,
  Crown,
  ShieldCheck,
  PanelLeftClose,
  PanelLeftOpen,
  Award,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useTheme } from '../../context/ThemeContext'
import LogoSVG from '../../components/shared/LogoSVG'
import OfflineStatusBanner from '../../components/shared/OfflineStatusBanner'
import { api } from '../../services/api'

interface NavItem {
  to: string
  label: string
  icon: any
  exact?: boolean
  adminOnly?: boolean
  superadminOnly?: boolean
  badgeKey?: string
}

interface NavSection {
  title: string
  items: NavItem[]
}

const navSections: NavSection[] = [
  {
    title: 'PILOTAGE',
    items: [
      { to: '/admin', label: "Vue d'ensemble", icon: LayoutDashboard, exact: true },
      { to: '/admin/rapports', label: 'Rapports & Exports', icon: FileText },
    ],
  },
  {
    title: 'TERRAIN & OPÉRATIONS',
    items: [
      { to: '/admin/projets', label: 'Projets', icon: FolderHeart },
      { to: '/admin/distributions', label: 'Distributions', icon: Truck },
      { to: '/admin/stocks', label: 'Stocks & Logistique', icon: Package, badgeKey: 'stocks' },
      { to: '/admin/beneficiaires', label: 'Bénéficiaires', icon: HeartHandshake },
    ],
  },
  {
    title: 'FINANCES & MOBILISATION',
    items: [
      { to: '/admin/campagnes', label: 'Campagnes', icon: Coins },
      { to: '/admin/dons', label: 'Dons & Collectes', icon: Heart },
      { to: '/admin/benevoles', label: 'Bénévoles', icon: UserCheck },
      { to: '/admin/equipe', label: 'Équipe & Conseil', icon: Users },
    ],
  },
  {
    title: 'COMMUNICATION',
    items: [
      { to: '/admin/actualites', label: 'Actualités', icon: Newspaper },
      { to: '/admin/messages', label: 'Messages', icon: MessageSquare, badgeKey: 'messages' },
      { to: '/admin/galerie', label: 'Galerie Média', icon: Image },
    ],
  },
  {
    title: 'ADMINISTRATION',
    items: [
      { to: '/admin/utilisateurs', label: 'Utilisateurs & Rôles', icon: UserCog, adminOnly: true },
      { to: '/admin/certificats', label: 'Certificats', icon: Award, superadminOnly: true },
      { to: '/admin/logs', label: 'Logs & Incidents', icon: Shield, adminOnly: true },
    ],
  },
]

const pageTitles: Record<string, { title: string; subtitle: string }> = {
  '/admin': { title: "Vue d'ensemble", subtitle: 'Synthèse des activités & KPIs en temps réel' },
  '/admin/campagnes': { title: 'Campagnes de Collecte', subtitle: 'Appels aux dons et objectifs financiers' },
  '/admin/projets': { title: 'Projets Humanitaires', subtitle: 'Suivi des actions terrain et missions' },
  '/admin/distributions': { title: 'Distributions', subtitle: 'Dotations aux bénéficiaires et décompte des stocks' },
  '/admin/stocks': { title: 'Stocks & Logistique', subtitle: 'Suivi des fournitures & inventaires terrain' },
  '/admin/beneficiaires': { title: 'Bénéficiaires', subtitle: 'Suivi des familles & personnes assistées' },
  '/admin/benevoles': { title: 'Bénévoles & Candidatures', subtitle: 'Gestion des profils et missions bénévoles' },
  '/admin/dons': { title: 'Dons & Collectes', subtitle: 'Suivi des financements solidaires' },
  '/admin/rapports': { title: 'Rapports & Exports', subtitle: 'Génération de PDF officiels et exports Excel' },
  '/admin/actualites': { title: 'Actualités & Articles', subtitle: 'Gestion et publication des articles publicables' },
  '/admin/messages': { title: 'Messages', subtitle: 'Candidatures et demandes reçues' },
  '/admin/equipe': { title: 'Équipe', subtitle: 'Membres & Conseil · Canada & Tchad' },
  '/admin/galerie': { title: 'Galerie Média', subtitle: 'Gestion des photos et vidéos publicables' },
  '/admin/utilisateurs': { title: 'Utilisateurs', subtitle: 'Gestion des comptes & rôles' },
  '/admin/logs': { title: 'Logs & Incidents', subtitle: 'Historique des événements et gestion des erreurs' },
  '/admin/certificats': { title: 'Certificats', subtitle: 'Registre des attestations émises et vérifiables' },
  '/admin/profil': { title: 'Mon Compte', subtitle: 'Informations personnelles & sécurité' },
}

export default function AdminLayout() {
  const [desktopCollapsed, setDesktopCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  // Live count badges
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0)
  const [lowStockAlertCount, setLowStockAlertCount] = useState(0)

  const { theme, toggleTheme } = useTheme()
  const darkMode = theme === 'dark'

  const settingsRef = useRef<HTMLDivElement>(null)
  const profileRef = useRef<HTMLDivElement>(null)

  const location = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const isSuperadmin = user?.role === 'superadmin' || !!user?.is_superuser
  const isCoordinator = user?.role === 'coordinateur'
  // adminOnly : masqué aux coordinateurs ; superadminOnly : réservé aux super administrateurs
  const isNavItemVisible = useCallback(
    (item: { adminOnly?: boolean; superadminOnly?: boolean }) =>
      item.superadminOnly ? isSuperadmin : (!item.adminOnly || !isCoordinator),
    [isSuperadmin, isCoordinator],
  )

  const isActive = (path: string, exact = false) =>
    exact ? location.pathname === path : location.pathname === path

  const currentPage = pageTitles[location.pathname] ?? pageTitles['/admin']

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  // Fetch real counts for badges (messages and stock alerts)
  useEffect(() => {
    let isMounted = true

    // Fetch unread messages
    api.get('/contacts/')
      .then((res) => {
        if (!isMounted) return
        const list = Array.isArray(res.data) ? res.data : (res.data?.results ?? [])
        // If message has `lu` or `statut`
        const unread = list.filter((m: any) => m.lu === false || m.statut === 'nouveau').length
        setUnreadMessagesCount(unread || list.length)
      })
      .catch(() => {})

    // Fetch low stock items
    api.get('/stocks/')
      .then((res) => {
        if (!isMounted) return
        const list = Array.isArray(res.data) ? res.data : (res.data?.results ?? [])
        const alerts = list.filter((s: any) => {
          const q = Number(s.quantite || s.quantite_disponible || 0)
          const threshold = Number(s.seuil_alerte || s.seuilAlerte || 10)
          return q <= threshold
        }).length
        setLowStockAlertCount(alerts)
      })
      .catch(() => {})

    return () => {
      isMounted = false
    }
  }, [location.pathname])

  // Command palette keyboard shortcut (Ctrl+K or Cmd+K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        setCommandPaletteOpen((prev) => !prev)
      } else if (e.key === 'Escape') {
        setCommandPaletteOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const handleLogout = () => {
    logout()
    navigate('/admin/login')
  }

  const initials = user?.name
    ? user.name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((n) => n[0])
        .join('')
        .toUpperCase()
    : 'AD'

  // Close dropdowns on outside click
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) setSettingsOpen(false)
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  // Flattened items for command palette search
  const allNavItems = useMemo(() => {
    const items: NavItem[] = []
    navSections.forEach((sec) => {
      sec.items.forEach((item) => {
        if (isNavItemVisible(item)) {
          items.push(item)
        }
      })
    })
    return items
  }, [isNavItemVisible])

  const filteredCommands = useMemo(() => {
    if (!searchQuery.trim()) return allNavItems
    const q = searchQuery.toLowerCase()
    return allNavItems.filter((i) => i.label.toLowerCase().includes(q) || i.to.toLowerCase().includes(q))
  }, [searchQuery, allNavItems])

  // Badge de rôle affiché sous le logo
  const roleBadge =
    user?.role === 'superadmin' || user?.is_superuser
      ? { label: 'Super administrateur', icon: Crown, className: 'bg-amber-400/10 text-amber-300 border-amber-400/25' }
      : user?.role === 'coordinateur'
      ? { label: 'Coordinateur', icon: UserCog, className: 'bg-sky-400/10 text-sky-300 border-sky-400/25' }
      : { label: 'Administrateur', icon: ShieldCheck, className: 'bg-emerald-400/10 text-emerald-300 border-emerald-400/25' }

  // ── Shared Sidebar Content ──────────────────────────────────────────────────
  const SidebarContent = ({ showLabels }: { showLabels: boolean }) => (
    <>
      {/* Logo Header */}
      {showLabels ? (
        <div className="px-4 pt-5 pb-4 border-b border-white/[0.08]">
          <div className="flex items-center justify-between gap-3">
            <Link to="/admin" className="min-w-0 flex-1" title="Vue d'ensemble">
              {/* Version blanche du logo : la barre latérale est toujours sombre */}
              <LogoSVG variant="light" className="h-9 w-auto max-w-full" />
            </Link>
            {/* Desktop collapse button */}
            <button
              onClick={() => setDesktopCollapsed(true)}
              className="hidden lg:flex shrink-0 p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
              title="Réduire le menu"
              aria-label="Réduire le menu"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
            {/* Mobile close button */}
            <button
              onClick={() => setMobileOpen(false)}
              className="flex lg:hidden shrink-0 p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
              aria-label="Fermer le menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="mt-3">
            <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg border text-xs font-bold tracking-wide whitespace-nowrap ${roleBadge.className}`}>
              <roleBadge.icon className="w-3 h-3 shrink-0" />
              {roleBadge.label}
            </span>
          </div>
        </div>
      ) : (
        <div className="h-16 flex items-center justify-center border-b border-white/[0.08]">
          <button
            onClick={() => setDesktopCollapsed(false)}
            className="p-2 rounded-lg text-white/50 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
            title="Agrandir le menu"
            aria-label="Agrandir le menu"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Nav items categorized */}
      <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto scrollbar-thin">
        {navSections.map((section, sIdx) => {
          const visibleItems = section.items.filter(
            (item) => isNavItemVisible(item)
          )
          if (visibleItems.length === 0) return null

          return (
            <div key={sIdx} className="space-y-1">
              {showLabels && (
                <p className="text-white/50 text-xs font-bold uppercase tracking-wider px-2.5 mb-1.5 font-display">
                  {section.title}
                </p>
              )}
              {visibleItems.map((item) => {
                const Icon = item.icon
                const active = isActive(item.to, item.exact)
                const badgeCount =
                  item.badgeKey === 'messages'
                    ? unreadMessagesCount
                    : item.badgeKey === 'stocks'
                    ? lowStockAlertCount
                    : 0

                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    title={!showLabels ? item.label : undefined}
                    className={`flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] font-medium transition-all relative group ${
                      active
                        ? 'bg-white/10 text-white shadow-sm font-bold'
                        : 'text-white/55 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-emerald-400' : 'text-white/60'}`} />
                    {showLabels && (
                      <>
                        <span className="flex-1 truncate">{item.label}</span>
                        {badgeCount > 0 && (
                          <span
                            className={`text-xs font-bold px-1.5 py-0.5 rounded-full shrink-0 ${
                              item.badgeKey === 'stocks'
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                : 'bg-red-500 text-white shadow-sm shadow-red-500/30'
                            }`}
                          >
                            {badgeCount}
                          </span>
                        )}
                        {active && <ChevronRight className="w-3.5 h-3.5 opacity-60 ml-auto" />}
                      </>
                    )}
                    {active && (
                      <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-emerald-400 rounded-r-full" />
                    )}
                  </Link>
                )
              })}
            </div>
          )
        })}
      </nav>

      {/* User profile + Logout Footer */}
      <div className="p-3 border-t border-white/[0.08] space-y-1.5">
        {showLabels && user && (
          <div className="flex items-center gap-2.5 px-3 py-2 bg-white/5 rounded-xl border border-white/5">
            <div className="w-8 h-8 rounded-full overflow-hidden border border-emerald-400/40 shrink-0 shadow-sm">
              {(() => {
                const photo = localStorage.getItem('robomed_admin_photo')
                return photo ? (
                  <img src={photo} alt="Profil" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-emerald-500/20 flex items-center justify-center text-emerald-400 text-xs font-bold">
                    {initials}
                  </div>
                )
              })()}
            </div>
            <div className="overflow-hidden">
              <p className="text-white text-xs font-bold truncate">{user.name}</p>
              <p className="text-white/50 text-xs truncate capitalize">
                {user.role === 'superadmin' ? 'Super Administrateur' : user.role}
              </p>
            </div>
          </div>
        )}
        <button
          onClick={handleLogout}
          className={`flex items-center gap-3 px-3 py-2 rounded-xl text-white/50 hover:text-red-400 hover:bg-red-500/10 transition-all w-full text-[13px] font-medium cursor-pointer ${
            !showLabels ? 'justify-center' : ''
          }`}
          title="Déconnexion"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {showLabels && <span>Déconnexion</span>}
        </button>
      </div>
    </>
  )

  return (
    <div
      className="flex h-screen bg-light dark:bg-navy-950 overflow-hidden text-slate-800 dark:text-slate-100 transition-colors duration-300"
      style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}
    >
      {/* ── Mobile Overlay Backdrop ── */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-30 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* ── Mobile Drawer ── */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-navy-900 flex flex-col transition-transform duration-300 ease-in-out shadow-2xl lg:hidden ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <SidebarContent showLabels={true} />
      </aside>

      {/* ── Desktop Sidebar ── */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 bg-navy-900 border-r border-white/5 transition-all duration-300 ease-in-out ${
          desktopCollapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <SidebarContent showLabels={!desktopCollapsed} />
      </aside>

      {/* ── MAIN CONTENT ── */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        {/* Topbar */}
        <header className="h-16 bg-white dark:bg-navy-900 border-b border-slate-200/80 dark:border-slate-800 flex items-center px-4 sm:px-6 shrink-0 gap-3 justify-between z-20 transition-colors">
          <div className="flex items-center gap-3 min-w-0">
            {/* Mobile hamburger */}
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
              aria-label="Ouvrir le menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Page title and subtitle */}
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                {currentPage.title}
              </h2>
              <p className="text-xs text-slate-400 dark:text-slate-400 truncate hidden sm:block">
                {currentPage.subtitle}
              </p>
            </div>
          </div>

          {/* Center search trigger button (Ctrl+K) */}
          <button
            onClick={() => setCommandPaletteOpen(true)}
            className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs bg-slate-100 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 hover:bg-slate-200/80 dark:hover:bg-slate-700/80 border border-slate-200/60 dark:border-slate-700/60 transition-all cursor-pointer"
          >
            <Search className="w-3.5 h-3.5 text-slate-400" />
            <span>Rechercher un module...</span>
            <kbd className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-xs font-bold bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400">
              <Command className="w-2.5 h-2.5" /> K
            </kbd>
          </button>

          {/* Topbar Right Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Voir le site public */}
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-emerald-500/50 hover:text-emerald-500 transition-all cursor-pointer"
              title="Voir le site public"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Voir le site</span>
              <ExternalLink className="w-3 h-3 opacity-50" />
            </a>

            {/* Bell → Messages with Live Badge */}
            <Link
              to="/admin/messages"
              className="relative p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Messages & Demandes"
            >
              <Bell className="w-4 h-4" />
              {unreadMessagesCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-500 ring-2 ring-white dark:ring-slate-900 animate-pulse" />
              )}
            </Link>

            {/* Settings dropdown */}
            <div className="relative" ref={settingsRef}>
              <button
                onClick={() => {
                  setSettingsOpen((p) => !p)
                  setProfileOpen(false)
                }}
                className="p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                title="Paramètres"
              >
                <Settings className="w-4 h-4" />
              </button>
              {settingsOpen && (
                <div className="absolute right-0 top-12 w-56 bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 z-50 overflow-hidden py-1">
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-wider px-4 py-2">
                    Préférences
                  </p>
                  <button
                    onClick={toggleTheme}
                    className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-700/60 text-xs text-slate-700 dark:text-slate-200 font-semibold transition-colors cursor-pointer"
                  >
                    {darkMode ? (
                      <Sun className="w-4 h-4 text-amber-500" />
                    ) : (
                      <Moon className="w-4 h-4 text-indigo-400" />
                    )}
                    {darkMode ? 'Mode clair' : 'Mode sombre'}
                  </button>
                  <button
                    onClick={() => {
                      setCommandPaletteOpen(true)
                      setSettingsOpen(false)
                    }}
                    className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-700/60 text-xs text-slate-700 dark:text-slate-200 font-semibold transition-colors cursor-pointer"
                  >
                    <Search className="w-4 h-4 text-purple-400" />
                    Recherche rapide (Ctrl+K)
                  </button>
                  <div className="border-t border-slate-100 dark:border-slate-700 mt-1 pt-1">
                    <button
                      onClick={() => {
                        navigate('/admin/utilisateurs')
                        setSettingsOpen(false)
                      }}
                      className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-700/60 text-xs text-slate-700 dark:text-slate-200 font-semibold transition-colors cursor-pointer"
                    >
                      <Shield className="w-4 h-4 text-emerald-500" />
                      Gérer les accès
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Profile avatar dropdown */}
            <div className="relative" ref={profileRef}>
              <button
                onClick={() => {
                  setProfileOpen((p) => !p)
                  setSettingsOpen(false)
                }}
                className="w-9 h-9 rounded-full overflow-hidden border-2 border-emerald-500/30 hover:border-emerald-500 transition-all cursor-pointer shadow-sm"
                title="Mon profil"
              >
                {(() => {
                  const photo = localStorage.getItem('robomed_admin_photo')
                  return photo ? (
                    <img src={photo} alt="Profil" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full bg-navy-900 flex items-center justify-center text-white text-xs font-bold">
                      {initials}
                    </div>
                  )
                })()}
              </button>
              {profileOpen && (
                <div className="absolute right-0 top-12 w-64 bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 z-50 overflow-hidden">
                  <div className="px-4 py-4 bg-gradient-to-br from-navy-900 to-navy-600 text-white">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-emerald-400/40 shrink-0">
                        {(() => {
                          const photo = localStorage.getItem('robomed_admin_photo')
                          return photo ? (
                            <img src={photo} alt="Profil" className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full bg-emerald-500/20 flex items-center justify-center text-emerald-400 text-sm font-bold">
                              {initials}
                            </div>
                          )
                        })()}
                      </div>
                      <div className="overflow-hidden">
                        <p className="text-sm font-bold truncate">{user?.name || 'Superadmin'}</p>
                        <p className="text-xs text-white/60 capitalize">
                          {user?.role === 'superadmin' ? 'Super Administrateur' : user?.role || 'Superadmin'}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="py-1">
                    <button
                      onClick={() => {
                        navigate('/admin/profil')
                        setProfileOpen(false)
                      }}
                      className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-700/60 text-xs text-slate-700 dark:text-slate-200 font-semibold transition-colors cursor-pointer"
                    >
                      <User className="w-4 h-4 text-slate-400" />
                      Mon profil & Sécurité
                    </button>
                    <a
                      href="/"
                      target="_blank"
                      rel="noreferrer"
                      className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-700/60 text-xs text-slate-700 dark:text-slate-200 font-semibold transition-colors cursor-pointer"
                    >
                      <Globe className="w-4 h-4 text-slate-400" />
                      Voir le site public
                    </a>
                    <div className="border-t border-slate-100 dark:border-slate-700 mt-1 pt-1">
                      <button
                        onClick={() => {
                          handleLogout()
                          setProfileOpen(false)
                        }}
                        className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-red-50 dark:hover:bg-red-500/10 text-xs text-red-600 dark:text-red-400 font-bold transition-colors cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        Se déconnecter
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 bg-light dark:bg-navy-950">
          <OfflineStatusBanner />
          <Outlet />
        </main>
      </div>

      {/* ── COMMAND PALETTE SEARCH MODAL (Ctrl+K) ── */}
      {commandPaletteOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-start justify-center pt-20 px-4"
          onClick={() => setCommandPaletteOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-white dark:bg-slate-800 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-700">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher un module, rapport, stock, don..."
                className="w-full bg-transparent text-sm font-medium focus:outline-none text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
                autoFocus
              />
              <button
                onClick={() => setCommandPaletteOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs px-1.5 py-0.5 rounded-lg border border-slate-200 dark:border-slate-700"
              >
                ESC
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto p-2 space-y-1">
              {filteredCommands.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-400">
                  Aucun résultat trouvé pour « {searchQuery} »
                </div>
              ) : (
                filteredCommands.map((item) => {
                  const Icon = item.icon
                  return (
                    <button
                      key={item.to}
                      onClick={() => {
                        navigate(item.to)
                        setCommandPaletteOpen(false)
                        setSearchQuery('')
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60 transition-colors text-left cursor-pointer"
                    >
                      <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-700 flex items-center justify-center shrink-0 text-slate-500 dark:text-slate-300">
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      <span className="flex-1 truncate">{item.label}</span>
                      <span className="text-xs text-slate-400 font-mono">{item.to}</span>
                    </button>
                  )
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
