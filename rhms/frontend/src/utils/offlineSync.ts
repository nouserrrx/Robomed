import { beneficiariesAPI, distributionsAPI } from '../services/api'

export interface OfflineQueueItem {
  id: string
  type: 'BENEFICIAIRE_CREATE' | 'BENEFICIAIRE_UPDATE' | 'DISTRIBUTION_CREATE'
  payload: any
  timestamp: string
  retries: number
  lastError?: string
}

const STORAGE_KEY = 'robomed_offline_queue'
const CACHE_PREFIX = 'robomed_offline_cache_'

type SyncListener = () => void
const listeners = new Set<SyncListener>()

function notifyListeners() {
  listeners.forEach((listener) => {
    try {
      listener()
    } catch (e) {
      console.error('[offlineSync] Listener error:', e)
    }
  })
}

export function subscribeToSync(listener: SyncListener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function isOnline(): boolean {
  return typeof navigator !== 'undefined' ? navigator.onLine : true
}

export function getOfflineQueue(): OfflineQueueItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch (e) {
    console.error('[offlineSync] Error reading queue from storage:', e)
    return []
  }
}

function saveOfflineQueue(queue: OfflineQueueItem[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(queue))
    notifyListeners()
  } catch (e) {
    console.error('[offlineSync] Error saving queue to storage:', e)
  }
}

export function enqueueOfflineAction(
  type: OfflineQueueItem['type'],
  payload: any
): OfflineQueueItem {
  const item: OfflineQueueItem = {
    id: 'offline_' + Date.now() + '_' + Math.random().toString(36).substring(2, 9),
    type,
    payload,
    timestamp: new Date().toISOString(),
    retries: 0,
  }
  const queue = getOfflineQueue()
  queue.push(item)
  saveOfflineQueue(queue)
  return item
}

export function removeOfflineAction(id: string) {
  const queue = getOfflineQueue().filter((item) => item.id !== id)
  saveOfflineQueue(queue)
}

export function clearOfflineQueue() {
  saveOfflineQueue([])
}

export function cacheDataForOffline(key: string, data: any) {
  try {
    localStorage.setItem(CACHE_PREFIX + key, JSON.stringify(data))
  } catch (e) {
    console.warn('[offlineSync] Failed to cache data:', e)
  }
}

export function getCachedDataForOffline<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + key)
    return raw ? JSON.parse(raw) : null
  } catch (e) {
    console.warn('[offlineSync] Failed to retrieve cached data:', e)
    return null
  }
}

let isSyncing = false

export async function syncOfflineQueue(): Promise<{
  successCount: number
  errorCount: number
  errors: string[]
}> {
  if (isSyncing) {
    return { successCount: 0, errorCount: 0, errors: ['Synchronisation déjà en cours'] }
  }

  const queue = getOfflineQueue()
  if (queue.length === 0) {
    return { successCount: 0, errorCount: 0, errors: [] }
  }

  isSyncing = true
  notifyListeners()

  let successCount = 0
  let errorCount = 0
  const errors: string[] = []
  const remainingQueue: OfflineQueueItem[] = []

  for (const item of queue) {
    try {
      if (item.type === 'BENEFICIAIRE_CREATE') {
        await beneficiariesAPI.create(item.payload)
        successCount++
      } else if (item.type === 'BENEFICIAIRE_UPDATE') {
        const { id, ...data } = item.payload
        await beneficiariesAPI.update(id, data)
        successCount++
      } else if (item.type === 'DISTRIBUTION_CREATE') {
        await distributionsAPI.create(item.payload)
        successCount++
      }
    } catch (err: any) {
      console.error(`[offlineSync] Error syncing item ${item.id}:`, err)
      const errorMsg =
        err?.response?.data?.detail ||
        err?.response?.data?.quantite?.[0] ||
        err?.message ||
        'Erreur inconnue'
      errors.push(`${item.type}: ${errorMsg}`)
      errorCount++
      remainingQueue.push({
        ...item,
        retries: item.retries + 1,
        lastError: errorMsg,
      })
    }
  }

  saveOfflineQueue(remainingQueue)
  isSyncing = false
  notifyListeners()

  return { successCount, errorCount, errors }
}

export function isCurrentlySyncing(): boolean {
  return isSyncing
}

// Global window listeners to auto-sync when network returns
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    console.log('[offlineSync] Network is ONLINE - Triggering auto-sync')
    notifyListeners()
    syncOfflineQueue()
  })

  window.addEventListener('offline', () => {
    console.warn('[offlineSync] Network is OFFLINE - Switched to Humanitarian Field Mode')
    notifyListeners()
  })
}
