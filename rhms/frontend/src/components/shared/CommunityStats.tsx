import { useEffect, useState } from 'react'
import { Users, Clock, ShieldCheck } from 'lucide-react'
import { statsAPI } from '../../services/api'

// Chiffres réels du bénévolat (API /reports/stats/) : bénévoles inscrits, heures certifiées,
// missions terminées. Un chiffre nul n'est pas affiché ; sans aucune donnée, le bloc disparaît.
export default function CommunityStats({ withHeading = false }: { withHeading?: boolean }) {
  const [stats, setStats] = useState<any>(null)

  useEffect(() => {
    statsAPI.getImpact().then(setStats).catch(() => setStats(null))
  }, [])

  const items = [
    { label: 'Bénévoles inscrits', value: stats?.benevoles, unit: '', icon: Users, color: 'text-emerald-600 dark:text-emerald-400' },
    { label: 'Heures de bénévolat certifiées', value: stats?.heures_benevolat, unit: ' h', icon: Clock, color: 'text-amber-600 dark:text-amber-400' },
    { label: 'Missions réalisées', value: stats?.missions_realisees, unit: '', icon: ShieldCheck, color: 'text-blue-600 dark:text-blue-400' },
  ].filter((item) => (item.value ?? 0) > 0)

  if (items.length === 0) return null

  return (
    <div>
      {withHeading && (
        <div className="text-center max-w-2xl mx-auto mb-8 space-y-2">
          <span className="text-xs font-bold uppercase tracking-widest text-secondary">Notre communauté en chiffres</span>
          <h2 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">
            Les ambassadeurs déjà engagés auprès de nous
          </h2>
        </div>
      )}
      <div className={`grid grid-cols-1 gap-5 ${items.length === 3 ? 'sm:grid-cols-3' : items.length === 2 ? 'sm:grid-cols-2' : ''}`}>
        {items.map(({ label, value, unit, icon: Icon, color }) => (
          <div key={label} className="p-6 rounded-3xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-sm space-y-1">
            <div className="flex items-center justify-between text-gray-500 dark:text-gray-400">
              <span className="text-xs font-bold uppercase tracking-wider">{label}</span>
              <Icon className={`w-4 h-4 ${color}`} />
            </div>
            <div className={`text-3xl font-black ${color}`}>
              {Number(value).toLocaleString('fr-FR')}{unit}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
