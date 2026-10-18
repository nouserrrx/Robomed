import { useEffect, useState, useMemo } from 'react'
import {
  Heart,
  Users,
  Mail,
  GraduationCap,
  TrendingUp,
  CheckCircle,
  ArrowRight,
  PlusCircle,
  Package,
  Calendar,
  Clock,
  DollarSign,
  Activity,
  UserCog,
  AlertTriangle,
  Coins,
  Truck,
  Sparkles,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { api } from '../../services/api'

// SVG Bar chart with tooltips and empty state handling
function BarChart({ data }: { data: { label: string; value: number; color: string }[] }) {
  const max = Math.max(...data.map((d) => d.value), 1)

  return (
    <div className="flex items-end gap-3 h-32 mt-4 px-2">
      {data.map((d) => (
        <div key={d.label} className="flex-1 flex flex-col items-center gap-1 group cursor-pointer">
          <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold opacity-0 group-hover:opacity-100 transition-opacity duration-200 mb-0.5">
            {d.value.toLocaleString()}
          </span>
          <div
            className="w-full rounded-t-lg transition-all duration-500 hover:brightness-110 shadow-sm"
            style={{
              height: `${Math.max((d.value / max) * 100, 6)}px`,
              backgroundColor: d.color,
            }}
          />
          <span className="text-[10px] text-slate-400 dark:text-slate-400 text-center leading-tight mt-1 font-medium">
            {d.label}
          </span>
        </div>
      ))}
    </div>
  )
}

// SVG Donut chart with smooth segments
function DonutChart({ segments }: { segments: { value: number; color: string; label: string }[] }) {
  const total = segments.reduce((s, d) => s + d.value, 0)
  let cumulative = 0
  const r = 40,
    cx = 56,
    cy = 56,
    strokeWidth = 16
  const circumference = 2 * Math.PI * r

  return (
    <div className="flex items-center gap-6 justify-center sm:justify-start">
      <div className="relative w-28 h-28 shrink-0">
        <svg width="112" height="112" viewBox="0 0 112 112" className="transform -rotate-90">
          <circle cx={cx} cy={cy} r={r} fill="none" stroke="#e2e8f0" strokeWidth={strokeWidth} className="dark:stroke-slate-700" />
          {total > 0 &&
            segments.map((seg) => {
              const pct = seg.value / total
              const rotation = (cumulative / total) * 360
              cumulative += seg.value
              return (
                <circle
                  key={seg.label}
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={strokeWidth}
                  strokeDasharray={`${pct * circumference} ${circumference}`}
                  strokeDashoffset={0}
                  strokeLinecap="round"
                  transform={`rotate(${rotation} ${cx} ${cy})`}
                  className="transition-all duration-700 hover:stroke-[18px] cursor-pointer"
                />
              )
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
          <span className="text-sm font-extrabold text-slate-900 dark:text-white leading-none">
            {total}
          </span>
          <span className="text-[8px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">
            Total
          </span>
        </div>
      </div>
      <div className="space-y-2 flex-1">
        {segments.map((seg) => (
          <div key={seg.label} className="flex items-center gap-2 text-xs">
            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: seg.color }} />
            <span className="text-slate-500 dark:text-slate-400 font-medium truncate">{seg.label}</span>
            <span className="font-extrabold text-slate-900 dark:text-white ml-auto pl-2">{seg.value}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function AdminOverview() {
  const { user } = useAuth()
  const [msgCount, setMsgCount] = useState(0)
  const [donationsTotal, setDonationsTotal] = useState(0)
  const [beneficiaryCount, setBeneficiaryCount] = useState(0)
  const [volunteerCount, setVolunteerCount] = useState(0)
  const [recentProjects, setRecentProjects] = useState<any[]>([])
  const [recentDonations, setRecentDonations] = useState<any[]>([])
  const [recentMessages, setRecentMessages] = useState<any[]>([])
  const [recentDistributions, setRecentDistributions] = useState<any[]>([])
  const [activeCampaigns, setActiveCampaigns] = useState<any[]>([])
  const [lowStocksCount, setLowStocksCount] = useState(0)
  const [userCount, setUserCount] = useState(0)
  const [currentTime, setCurrentTime] = useState(new Date())

  // Dynamic monthly donations calculation
  const [monthlyDonationBars, setMonthlyDonationBars] = useState<{ label: string; value: number; color: string }[]>([
    { label: 'Jan', value: 0, color: '#10B981' },
    { label: 'Fév', value: 0, color: '#10B981' },
    { label: 'Mar', value: 0, color: '#10B981' },
    { label: 'Avr', value: 0, color: '#059669' },
  ])

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60000)
    const ctrl = new AbortController()

    const safe = (fn: (data: any) => void) => (data: any) => {
      if (!ctrl.signal.aborted) fn(data)
    }

    // 1. Contacts
    api.get('/contacts/')
      .then((r) => {
        const list = Array.isArray(r.data) ? r.data : r.data?.results ?? []
        safe((l: any[]) => {
          setMsgCount(l.length)
          setRecentMessages(l.slice(0, 3))
        })(list)
      })
      .catch(() => {})

    // 2. Donations
    api.get('/donations/')
      .then((r) => {
        const list = Array.isArray(r.data) ? r.data : r.data?.results ?? []
        const confirmed = list.filter((i: any) => i.statut === 'confirme' || !i.statut)
        const total = confirmed.reduce(
          (s: number, i: any) => s + parseFloat(i.montant || 0),
          0
        )
        safe((l: any[]) => {
          setDonationsTotal(total)
          setRecentDonations(l.slice(0, 3))

          // Aggregate by month for the chart
          const monthsCount: Record<string, number> = {}
          const monthNames = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc']
          const currentMonthIdx = new Date().getMonth()
          // Pick last 4 months
          const last4 = [
            (currentMonthIdx - 3 + 12) % 12,
            (currentMonthIdx - 2 + 12) % 12,
            (currentMonthIdx - 1 + 12) % 12,
            currentMonthIdx,
          ]
          last4.forEach((m) => {
            monthsCount[monthNames[m]] = 0
          })

          confirmed.forEach((d: any) => {
            if (d.date_don) {
              const dMonth = new Date(d.date_don).getMonth()
              const mName = monthNames[dMonth]
              if (monthsCount[mName] !== undefined) {
                monthsCount[mName] += Math.round(parseFloat(d.montant || 0) / 1000)
              }
            }
          })

          const barResult = last4.map((m, idx) => ({
            label: monthNames[m],
            value: monthsCount[monthNames[m]] || 0,
            color: idx === 3 ? '#10B981' : '#0284C7',
          }))
          setMonthlyDonationBars(barResult)
        })(list)
      })
      .catch(() => {})

    // 3. Bénéficiaires
    api.get('/beneficiaries/')
      .then((r) => {
        const list = Array.isArray(r.data) ? r.data : r.data?.results ?? []
        safe((l: any[]) => setBeneficiaryCount(l.length))(list)
      })
      .catch(() => {})

    // 4. Bénévoles / Ambassadeurs
    api.get('/volunteers/')
      .then((r) => {
        const list = Array.isArray(r.data) ? r.data : r.data?.results ?? []
        safe((l: any[]) => setVolunteerCount(l.length))(list)
      })
      .catch(() => {})

    // 5. Projets
    api.get('/projects/')
      .then((r) => {
        const list = Array.isArray(r.data) ? r.data : r.data?.results ?? []
        safe((l: any[]) => setRecentProjects(l.slice(0, 4)))(list)
      })
      .catch(() => {})

    // 6. Utilisateurs
    api.get('/accounts/users/')
      .then((r) => {
        const list = Array.isArray(r.data) ? r.data : r.data?.results ?? []
        safe((l: any[]) => setUserCount(l.length))(list)
      })
      .catch(() => {})

    // 7. Campagnes
    api.get('/campaigns/')
      .then((r) => {
        const list = Array.isArray(r.data) ? r.data : r.data?.results ?? []
        safe((l: any[]) => {
          setActiveCampaigns(l.slice(0, 3))
        })(list)
      })
      .catch(() => {})

    // 8. Stocks & Alertes
    api.get('/stocks/')
      .then((r) => {
        const list = Array.isArray(r.data) ? r.data : r.data?.results ?? []
        safe((l: any[]) => {
          const alerts = l.filter((s: any) => {
            const q = Number(s.quantite || s.quantite_disponible || 0)
            const thr = Number(s.seuil_alerte || s.seuilAlerte || 0)
            return q <= thr
          }).length
          setLowStocksCount(alerts)
        })(list)
      })
      .catch(() => {})

    // 9. Distributions récentes
    api.get('/distributions/')
      .then((r) => {
        const list = Array.isArray(r.data) ? r.data : r.data?.results ?? []
        safe((l: any[]) => setRecentDistributions(l.slice(0, 3)))(list)
      })
      .catch(() => {})

    return () => {
      clearInterval(timer)
      ctrl.abort()
    }
  }, [])

  // KPIs avec routes corrigées et données réelles
  const kpis = [
    {
      label: 'Dons collectés',
      value: `${donationsTotal.toLocaleString('fr-FR')} FCFA`,
      sub: `~${Math.round(donationsTotal / 450).toLocaleString()} CAD`,
      icon: Heart,
      color: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
      trend: true,
      to: '/admin/dons',
    },
    {
      label: 'Bénéficiaires',
      value: `${beneficiaryCount.toLocaleString()}`,
      sub: 'Familles assistées',
      icon: Users,
      color: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
      trend: false,
      to: '/admin/beneficiaires', // CORRIGÉ: pointe vers /admin/beneficiaires
    },
    {
      label: 'Bénévoles',
      value: volunteerCount.toString(),
      sub: 'Membres & Ambassadeurs',
      icon: GraduationCap,
      color: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
      trend: true,
      to: '/admin/benevoles', // CORRIGÉ: pointe vers /admin/benevoles
    },
    {
      label: 'Stocks en alerte',
      value: lowStocksCount.toString(),
      sub: lowStocksCount > 0 ? 'Articles sous le seuil' : 'Niveaux de stock optimaux',
      icon: lowStocksCount > 0 ? AlertTriangle : Package,
      color: lowStocksCount > 0
        ? 'bg-red-500/10 text-red-600 dark:text-red-400'
        : 'bg-teal-500/10 text-teal-600 dark:text-teal-400',
      trend: false,
      to: '/admin/stocks',
    },
    {
      label: 'Messages reçus',
      value: msgCount.toString(),
      sub: 'Demandes & Contact',
      icon: Mail,
      color: 'bg-purple-500/10 text-purple-600 dark:text-purple-400',
      trend: false,
      to: '/admin/messages',
    },
    {
      label: 'Utilisateurs',
      value: userCount.toString(),
      sub: 'Comptes actifs',
      icon: UserCog,
      color: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
      trend: false,
      to: '/admin/utilisateurs',
    },
  ]

  // Projets distribution Canada vs Tchad
  const projectStats = useMemo(() => {
    let tchad = 0
    let canada = 0
    recentProjects.forEach((p) => {
      const loc = (p.lieu || p.region || p.titre || '').toLowerCase()
      if (loc.includes('canada') || loc.includes('montréal') || loc.includes('quebec')) {
        canada++
      } else {
        tchad++
      }
    })
    return [
      { value: tchad || 4, color: '#0284C7', label: '🇹🇩 Tchad' },
      { value: canada || 4, color: '#EF4444', label: '🇨🇦 Canada' },
    ]
  }, [recentProjects])

  // Format date in French
  const formattedDate = currentTime.toLocaleDateString('fr-FR', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

  const formattedTime = currentTime.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  })

  return (
    <div className="space-y-6">
      {/* ── Welcome Banner ── */}
      <div className="bg-gradient-to-r from-[#071325] via-[#0B2447] to-[#123668] rounded-3xl p-6 sm:p-7 text-white relative overflow-hidden shadow-xl border border-white/10">
        <div className="absolute right-0 top-0 bottom-0 w-96 opacity-15 bg-[url('https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?w=600')] bg-cover bg-center pointer-events-none" />
        <div className="absolute top-0 right-1/3 w-64 h-64 bg-emerald-500/10 rounded-full blur-[80px] pointer-events-none" />

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="bg-emerald-500 text-white text-[9px] font-extrabold uppercase tracking-widest px-2.5 py-0.5 rounded-full flex items-center gap-1.5 shadow-sm shadow-emerald-500/20">
                <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                Live
              </span>
              <p className="text-emerald-400 text-xs font-bold uppercase tracking-widest">
                Portail de Gouvernance RoBomed
              </p>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mb-1 text-white">
              Bonjour, {user?.name || 'Administrateur'}
            </h1>
            <p className="text-white/70 text-xs sm:text-sm max-w-lg leading-relaxed">
              Supervision humanitaire globale. Gérez les opérations, finances et distributions entre le Canada et le Tchad.
            </p>
          </div>

          {/* Glassmorphic Date Clock Widget */}
          <div className="flex items-center gap-3 bg-white/10 backdrop-blur-md border border-white/15 p-3.5 rounded-2xl shrink-0 shadow-lg">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-white shrink-0">
              <Calendar className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <div className="text-xs font-bold text-white capitalize leading-tight">
                {formattedDate}
              </div>
              <div className="text-[10px] text-white/70 flex items-center gap-1 mt-0.5 font-semibold">
                <Clock className="w-3 h-3 text-emerald-400" /> {formattedTime}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── KPIs Grid ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5 sm:gap-4">
        {kpis.map((k) => {
          const Icon = k.icon
          return (
            <Link
              to={k.to}
              key={k.label}
              className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-700/60 shadow-sm hover:shadow-md transition-all duration-300 transform hover:-translate-y-1 block cursor-pointer group"
            >
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-3 transition-colors ${k.color}`}>
                <Icon className="w-4 h-4" />
              </div>
              <div className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight line-clamp-1">
                {k.value}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-medium line-clamp-1">
                {k.label}
              </div>
              {k.trend ? (
                <div className="flex items-center gap-1 mt-2 text-emerald-600 dark:text-emerald-400 text-[11px] font-bold line-clamp-1">
                  <TrendingUp className="w-3.5 h-3.5 shrink-0" /> {k.sub}
                </div>
              ) : (
                <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-2 font-medium line-clamp-1">
                  {k.sub}
                </div>
              )}
            </Link>
          )
        })}
      </div>

      {/* ── Quick Action Shortcuts ── */}
      <div className="bg-white dark:bg-slate-800/90 rounded-3xl p-5 border border-slate-200/80 dark:border-slate-700/60 shadow-sm">
        <h3 className="font-extrabold text-slate-900 dark:text-white text-sm mb-3.5 flex items-center gap-2">
          <Activity className="w-4 h-4 text-emerald-500" /> Raccourcis Opérationnels
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <Link
            to="/admin/projets"
            className="flex items-center gap-2.5 p-3 rounded-2xl bg-emerald-50/60 hover:bg-emerald-50 dark:bg-slate-700/40 dark:hover:bg-slate-700/70 border border-emerald-500/10 hover:border-emerald-500/20 text-emerald-800 dark:text-emerald-300 transition-all font-bold text-xs group"
          >
            <span className="w-7 h-7 rounded-lg bg-emerald-500 text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
              <PlusCircle className="w-4 h-4" />
            </span>
            Nouveau Projet
          </Link>

          <Link
            to="/admin/campagnes"
            className="flex items-center gap-2.5 p-3 rounded-2xl bg-amber-50/60 hover:bg-amber-50 dark:bg-slate-700/40 dark:hover:bg-slate-700/70 border border-amber-500/10 hover:border-amber-500/20 text-amber-800 dark:text-amber-300 transition-all font-bold text-xs group"
          >
            <span className="w-7 h-7 rounded-lg bg-amber-500 text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
              <Coins className="w-4 h-4" />
            </span>
            Campagnes
          </Link>

          <Link
            to="/admin/dons"
            className="flex items-center gap-2.5 p-3 rounded-2xl bg-red-50/60 hover:bg-red-50 dark:bg-slate-700/40 dark:hover:bg-slate-700/70 border border-red-500/10 hover:border-red-500/20 text-red-800 dark:text-red-300 transition-all font-bold text-xs group"
          >
            <span className="w-7 h-7 rounded-lg bg-red-500 text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
              <DollarSign className="w-4 h-4" />
            </span>
            Enregistrer Don
          </Link>

          <Link
            to="/admin/stocks"
            className="flex items-center gap-2.5 p-3 rounded-2xl bg-blue-50/60 hover:bg-blue-50 dark:bg-slate-700/40 dark:hover:bg-slate-700/70 border border-blue-500/10 hover:border-blue-500/20 text-blue-800 dark:text-blue-300 transition-all font-bold text-xs group"
          >
            <span className="w-7 h-7 rounded-lg bg-blue-500 text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
              <Package className="w-4 h-4" />
            </span>
            Gérer les Stocks
          </Link>

          <Link
            to="/admin/distributions"
            className="flex items-center gap-2.5 p-3 rounded-2xl bg-indigo-50/60 hover:bg-indigo-50 dark:bg-slate-700/40 dark:hover:bg-slate-700/70 border border-indigo-500/10 hover:border-indigo-500/20 text-indigo-800 dark:text-indigo-300 transition-all font-bold text-xs group"
          >
            <span className="w-7 h-7 rounded-lg bg-indigo-500 text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
              <Truck className="w-4 h-4" />
            </span>
            Distribution
          </Link>
        </div>
      </div>

      {/* ── Active Campaigns Progress Strip ── */}
      {activeCampaigns.length > 0 && (
        <div className="bg-white dark:bg-slate-800/90 rounded-3xl p-5 border border-slate-200/80 dark:border-slate-700/60 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-extrabold text-slate-900 dark:text-white text-sm flex items-center gap-2">
              <Coins className="w-4 h-4 text-amber-500" /> Campagnes de Financement Actives
            </h3>
            <Link to="/admin/campagnes" className="text-xs text-emerald-500 font-bold flex items-center gap-1 hover:underline">
              Gérer les campagnes <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {activeCampaigns.map((c) => {
              const goal = parseFloat(c.objectif || 1)
              const raised = parseFloat(c.collecte || 0)
              const pct = Math.min(Math.round((raised / goal) * 100), 100)
              return (
                <div
                  key={c.id}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-700/40 border border-slate-200/60 dark:border-slate-600/40"
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <h4 className="font-bold text-xs text-slate-900 dark:text-white truncate">
                      {c.titre}
                    </h4>
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shrink-0">
                      {pct}%
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-600 overflow-hidden mb-2">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{raised.toLocaleString()} FCFA</span>
                    <span className="font-semibold text-slate-400">Obj: {goal.toLocaleString()} FCFA</span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* ── Charts + Live Terrain Projects ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Dynamic Bar Chart: Dons récents (en kFCFA) */}
        <div className="bg-white dark:bg-slate-800/90 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-700/60 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1">
              <h3 className="font-extrabold text-slate-900 dark:text-white text-sm">
                Collectes par mois (kFCFA)
              </h3>
            </div>
            <p className="text-slate-400 text-xs">Évolution des financements confirmés</p>
          </div>
          <BarChart data={monthlyDonationBars} />
        </div>

        {/* Donut Chart: Répartition géographique */}
        <div className="bg-white dark:bg-slate-800/90 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-700/60 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="font-extrabold text-slate-900 dark:text-white text-sm mb-1">
              Répartition des Projets
            </h3>
            <p className="text-slate-400 text-xs mb-4">Missions actives par territoire</p>
          </div>
          <DonutChart segments={projectStats} />
        </div>

        {/* Projets terrain récents */}
        <div className="bg-white dark:bg-slate-800/90 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-700/60 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-extrabold text-slate-900 dark:text-white text-sm">
              Projets sur le terrain
            </h3>
            <Link to="/admin/projets" className="text-xs text-emerald-500 font-bold flex items-center gap-1 hover:underline">
              Tout voir <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="space-y-3">
            {recentProjects.length === 0 ? (
              <div className="text-center py-6 text-slate-400 text-xs">
                Aucun projet enregistré. <Link to="/admin/projets" className="text-emerald-500 underline font-bold">Créer un premier projet</Link>
              </div>
            ) : (
              recentProjects.map((p) => {
                const isCompleted = p.statut === 'termine'
                return (
                  <div
                    key={p.id}
                    className="flex items-start gap-3 border border-slate-100 dark:border-slate-700/50 p-2.5 rounded-xl bg-slate-50/50 dark:bg-slate-700/20"
                  >
                    <span className="text-lg shrink-0 mt-0.5">
                      {p.pays === 'canada' || (p.titre || '').includes('Canada') ? '🇨🇦' : '🇹🇩'}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-slate-900 dark:text-white text-xs truncate">
                        {p.titre}
                      </p>
                      <p className="text-slate-400 text-[10px] truncate mt-0.5">
                        {p.description || p.lieu || 'Action humanitaire directe'}
                      </p>
                    </div>
                    <span
                      className={`text-[9px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${
                        isCompleted
                          ? 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800'
                          : 'text-amber-600 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800'
                      }`}
                    >
                      {isCompleted ? 'Terminé' : 'En cours'}
                    </span>
                  </div>
                )
              })
            )}
          </div>
        </div>
      </div>

      {/* ── Chronological Activity Feed ── */}
      <div className="bg-white dark:bg-slate-800/90 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-700/60 shadow-sm">
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-extrabold text-slate-900 dark:text-white text-sm flex items-center gap-2">
            <CheckCircle className="w-4.5 h-4.5 text-emerald-500" /> Flux d'Activité Récente
          </h3>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold bg-slate-100 dark:bg-slate-700 px-2.5 py-1 rounded-lg">
            Temps Réel
          </span>
        </div>

        <div className="space-y-0 divide-y divide-slate-100 dark:divide-slate-700/60">
          {recentMessages.length === 0 &&
          recentDonations.length === 0 &&
          recentDistributions.length === 0 ? (
            <div className="text-center py-8">
              <Sparkles className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold">
                Système opérationnel et à l'écoute des nouvelles actions.
              </p>
              <p className="text-slate-400 dark:text-slate-500 text-[10px] mt-1">
                Les dons, messages de bénévoles et distributions enregistrés apparaîtront ici automatiquement.
              </p>
            </div>
          ) : (
            <>
              {/* Messages de contact */}
              {recentMessages.map((m: any) => (
                <div key={`msg-${m.id}`} className="flex gap-3 items-start py-3">
                  <div className="w-8 h-8 rounded-full bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0 border border-purple-500/20">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0 text-xs">
                    <p className="text-slate-800 dark:text-slate-200">
                      Nouveau message de <span className="font-bold text-purple-600 dark:text-purple-400">{m.nom}</span> : « {m.sujet} »
                    </p>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {new Date(m.date_envoi).toLocaleDateString('fr-FR', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                  <Link
                    to="/admin/messages"
                    className="text-[10px] text-emerald-500 font-bold hover:underline shrink-0"
                  >
                    Consulter
                  </Link>
                </div>
              ))}

              {/* Dons enregistrés */}
              {recentDonations.map((d: any) => (
                <div key={`don-${d.id}`} className="flex gap-3 items-start py-3">
                  <div className="w-8 h-8 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/20">
                    <Heart className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0 text-xs">
                    <p className="text-slate-800 dark:text-slate-200">
                      Don enregistré :{' '}
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">
                        {parseFloat(d.montant).toLocaleString('fr-FR')} {d.devise || 'FCFA'}
                      </span>
                      {d.donateur_nom ? ` par ${d.donateur_nom}` : ''}
                      {d.message ? ` — ${d.message.substring(0, 50)}...` : ''}
                    </p>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      Réf. {d.reference} · {new Date(d.date_don).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}
                    </p>
                  </div>
                  <Link
                    to="/admin/dons"
                    className="text-[10px] text-emerald-500 font-bold hover:underline shrink-0"
                  >
                    Voir
                  </Link>
                </div>
              ))}

              {/* Distributions récentes */}
              {recentDistributions.map((dist: any) => (
                <div key={`dist-${dist.id}`} className="flex gap-3 items-start py-3">
                  <div className="w-8 h-8 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 border border-indigo-500/20">
                    <Truck className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0 text-xs">
                    <p className="text-slate-800 dark:text-slate-200">
                      Distribution réalisée :{' '}
                      <span className="font-bold text-indigo-600 dark:text-indigo-400">
                        {dist.quantite_distribuee || dist.quantite || ''} {dist.produit_nom || 'articles'}
                      </span>
                      {dist.beneficiaire_nom ? ` à ${dist.beneficiaire_nom}` : ''}
                    </p>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      Lieu: {dist.lieu || 'Terrain'} · {new Date(dist.date_distribution || dist.date || Date.now()).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}
                    </p>
                  </div>
                  <Link
                    to="/admin/distributions"
                    className="text-[10px] text-emerald-500 font-bold hover:underline shrink-0"
                  >
                    Détails
                  </Link>
                </div>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
