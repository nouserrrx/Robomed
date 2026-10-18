import { useState, useEffect } from 'react'
import {
  Wifi,
  WifiOff,
  RefreshCw,
  Clock,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Trash2,
} from 'lucide-react'
import {
  isOnline,
  getOfflineQueue,
  syncOfflineQueue,
  removeOfflineAction,
  clearOfflineQueue,
  subscribeToSync,
  isCurrentlySyncing,
  type OfflineQueueItem,
} from '../../utils/offlineSync'
import { useToast } from '../../context/ToastContext'

export default function OfflineStatusBanner() {
  const [online, setOnline] = useState(isOnline())
  const [queue, setQueue] = useState<OfflineQueueItem[]>(getOfflineQueue())
  const [syncing, setSyncing] = useState(isCurrentlySyncing())
  const [expanded, setExpanded] = useState(false)
  const { success, error: toastError, info } = useToast()

  useEffect(() => {
    const handleStatus = () => {
      setOnline(isOnline())
      setQueue(getOfflineQueue())
      setSyncing(isCurrentlySyncing())
    }

    const unsubscribe = subscribeToSync(handleStatus)
    window.addEventListener('online', handleStatus)
    window.addEventListener('offline', handleStatus)

    return () => {
      unsubscribe()
      window.removeEventListener('online', handleStatus)
      window.removeEventListener('offline', handleStatus)
    }
  }, [])

  const handleManualSync = async () => {
    if (!online) {
      toastError('Connexion indisponible', 'Vous devez être connecté à Internet pour synchroniser.')
      return
    }
    info('Synchronisation en cours...', 'Envoi des données terrain au serveur RoBomed.')
    const result = await syncOfflineQueue()
    if (result.successCount > 0) {
      success('Synchronisation terminée', `${result.successCount} action(s) synchronisée(s) avec succès.`)
    }
    if (result.errorCount > 0) {
      toastError(
        'Erreurs de synchronisation',
        `${result.errorCount} action(s) ont échoué. Vérifiez les détails.`
      )
    }
  }

  // If online and no queued items, don't show the persistent alert bar (only keep quiet state)
  if (online && queue.length === 0) {
    return null
  }

  return (
    <div className="w-full mb-4 rounded-2xl border transition-all duration-300 shadow-sm overflow-hidden text-sm">
      {/* Main Bar */}
      <div
        className={`px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${
          !online
            ? 'bg-amber-500/15 border-amber-300 dark:border-amber-700/50 text-amber-900 dark:text-amber-200'
            : 'bg-blue-500/15 border-blue-300 dark:border-blue-700/50 text-blue-900 dark:text-blue-200'
        }`}
      >
        <div className="flex items-center gap-3">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              !online
                ? 'bg-amber-500 text-white shadow-sm shadow-amber-500/30'
                : 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
            }`}
          >
            {!online ? (
              <WifiOff className="w-5 h-5 animate-pulse" />
            ) : (
              <Wifi className="w-5 h-5" />
            )}
          </div>

          <div>
            <div className="flex items-center gap-2 font-bold tracking-tight">
              {!online ? (
                <>
                  <span>Mode Terrain Hors-Ligne (Tchad / Zones Isolées)</span>
                  <span className="px-2 py-0.5 text-[10px] uppercase font-extrabold tracking-wider bg-amber-200 dark:bg-amber-900/60 text-amber-900 dark:text-amber-100 rounded-full">
                    Actif
                  </span>
                </>
              ) : (
                <>
                  <span>Connexion Rétablie</span>
                  <span className="px-2 py-0.5 text-[10px] uppercase font-extrabold tracking-wider bg-blue-200 dark:bg-blue-900/60 text-blue-900 dark:text-blue-100 rounded-full">
                    En Ligne
                  </span>
                </>
              )}
            </div>
            <p className="text-xs opacity-90 mt-0.5">
              {!online
                ? 'Vos créations de bénéficiaires et distributions sont stockées localement en toute sécurité.'
                : `${queue.length} action(s) terrain en attente de téléversement vers la base centrale.`}
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          {queue.length > 0 && (
            <button
              type="button"
              onClick={() => setExpanded(!expanded)}
              className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-white/70 dark:bg-black/20 hover:bg-white dark:hover:bg-black/40 transition-colors flex items-center gap-1.5"
            >
              <span>{queue.length} en attente</span>
              {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          )}

          {online && queue.length > 0 && (
            <button
              type="button"
              onClick={handleManualSync}
              disabled={syncing}
              className="px-3.5 py-1.5 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-700 text-white shadow-sm flex items-center gap-1.5 transition-all disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'Synchronisation...' : 'Synchroniser maintenant'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Expanded Pending Items Queue Details */}
      {expanded && queue.length > 0 && (
        <div className="bg-white dark:bg-gray-800 p-4 border-t border-gray-100 dark:border-gray-700">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
              File d'attente locale ({queue.length} élément{queue.length > 1 ? 's' : ''})
            </span>
            <button
              type="button"
              onClick={() => {
                if (window.confirm('Voulez-vous vider la file locale ? Les données non synchronisées seront perdues.')) {
                  clearOfflineQueue()
                }
              }}
              className="text-xs text-red-600 hover:text-red-700 font-semibold flex items-center gap-1"
            >
              <Trash2 className="w-3 h-3" />
              Vider la file
            </button>
          </div>

          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {queue.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between p-2.5 rounded-xl bg-gray-50 dark:bg-gray-900 border border-gray-100 dark:border-gray-800 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {item.lastError ? (
                    <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                  ) : (
                    <Clock className="w-4 h-4 text-blue-500 shrink-0" />
                  )}
                  <div className="truncate">
                    <div className="font-semibold text-gray-800 dark:text-gray-200">
                      {item.type === 'BENEFICIAIRE_CREATE' && 'Nouveau Bénéficiaire'}
                      {item.type === 'BENEFICIAIRE_UPDATE' && 'Mise à jour Bénéficiaire'}
                      {item.type === 'DISTRIBUTION_CREATE' && 'Enregistrement Distribution'}
                      <span className="ml-2 font-normal text-gray-400">
                        ({new Date(item.timestamp).toLocaleTimeString()})
                      </span>
                    </div>
                    {item.payload?.nom && (
                      <div className="text-[11px] text-gray-500 truncate">
                        Nom: {item.payload.prenom} {item.payload.nom}
                      </div>
                    )}
                    {item.payload?.lieu && (
                      <div className="text-[11px] text-gray-500 truncate">
                        Lieu: {item.payload.lieu} | Quantité: {item.payload.quantite}
                      </div>
                    )}
                    {item.lastError && (
                      <div className="text-[10px] text-red-500 font-medium">
                        Erreur : {item.lastError}
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => removeOfflineAction(item.id)}
                  title="Supprimer cet élément"
                  className="p-1 text-gray-400 hover:text-red-500 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors shrink-0 ml-2"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
