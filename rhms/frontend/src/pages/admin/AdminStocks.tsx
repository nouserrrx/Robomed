import { useState, useEffect } from 'react'
import { Package, Plus, Search, AlertTriangle, CheckCircle, Trash2, Download, RefreshCw, Loader2, PenLine } from 'lucide-react'
import { exportToCSV } from '../../utils/exportCsv'
import { stocksAPI, apiErrorMessage } from '../../services/api'
import { useToast } from '../../context/ToastContext'

interface StockItem {
  id: number
  produit?: number
  nom: string
  categorie: string
  quantite: number
  unite: string
  seuilAlerte: number
  location: string
  dateMiseAJour: string
}

interface MouvementItem {
  id: number
  produit: number
  produit_nom: string
  unite_mesure: string
  stock: number | null
  type_mouvement: 'entree' | 'sortie' | 'perte' | 'ajustement' | 'retour'
  quantite: number
  stock_avant: number
  stock_apres: number
  date_mouvement: string
  auteur_nom: string
  motif: string
  reference_document: string
}

export default function AdminStocks() {
  const [stocks, setStocks] = useState<StockItem[]>([])
  const [movements, setMovements] = useState<MouvementItem[]>([])
  const [activeTab, setActiveTab] = useState<'inventory' | 'movements'>('inventory')
  const [loading, setLoading] = useState(true)
  const { success, error: toastError } = useToast()
  const [search, setSearch] = useState('')
  const [catFilter, setCatFilter] = useState('Tous')
  const [locationFilter, setLocationFilter] = useState('Tous')
  const [onlyAlerts, setOnlyAlerts] = useState(false)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingStock, setEditingStock] = useState<StockItem | null>(null)

  // Modal Mouvement state
  const [isMvtModalOpen, setIsMvtModalOpen] = useState(false)
  const [mvtStockId, setMvtStockId] = useState<number | ''>('')
  const [mvtType, setMvtType] = useState<'entree' | 'perte' | 'ajustement'>('entree')
  const [mvtQuantite, setMvtQuantite] = useState('')
  const [mvtMotif, setMvtMotif] = useState('')
  const [mvtReference, setMvtReference] = useState('')

  // Form state
  const [formNom, setFormNom] = useState('')
  const [formCategorie, setFormCategorie] = useState('Éducation')
  const [formQuantite, setFormQuantite] = useState('')
  const [formUnite, setFormUnite] = useState('unités')
  const [formSeuil, setFormSeuil] = useState('50')
  const [formLocation, setFormLocation] = useState('🇹🇩 N\'Djamena (Tchad)')

  const fetchStocks = async () => {
    setLoading(true)
    try {
      const data = await stocksAPI.getAll()
      if (Array.isArray(data)) {
        const formatted: StockItem[] = data.map((item: any) => ({
          id: item.id,
          produit: item.produit,
          nom: item.produit_nom || item.nom || 'Article sans nom',
          categorie: item.categorie || 'Humanitaire',
          quantite: parseFloat(item.quantite || 0),
          unite: item.unite_mesure || 'unités',
          seuilAlerte: parseFloat(item.seuil_alerte || 10),
          location: item.location || '🇹🇩 N\'Djamena (Tchad)',
          dateMiseAJour: item.date_mise_a_jour ? item.date_mise_a_jour.split('T')[0] : new Date().toISOString().split('T')[0],
        }))
        setStocks(formatted)
      }
    } catch {
      toastError('Chargement impossible', 'Vérifiez que le serveur backend est démarré.')
    } finally {
      setLoading(false)
    }
  }

  const fetchMovements = async () => {
    try {
      const res = await stocksAPI.getMovements()
      const list = Array.isArray(res) ? res : (res?.results || [])
      setMovements(list)
    } catch {
      console.warn('Impossible de charger les mouvements de stock.')
    }
  }

  useEffect(() => {
    fetchStocks()
    fetchMovements()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const openCreateModal = () => {
    setEditingStock(null)
    setFormNom('')
    setFormCategorie('Éducation')
    setFormQuantite('')
    setFormUnite('unités')
    setFormSeuil('50')
    setFormLocation("🇹🇩 N'Djamena (Tchad)")
    setIsModalOpen(true)
  }

  const openEditModal = (item: StockItem) => {
    setEditingStock(item)
    setFormNom(item.nom)
    setFormCategorie(item.categorie || 'Éducation')
    setFormQuantite(String(item.quantite))
    setFormUnite(item.unite || 'unités')
    setFormSeuil(String(item.seuilAlerte))
    setFormLocation(item.location || "🇹🇩 N'Djamena (Tchad)")
    setIsModalOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formNom || !formQuantite) return

    try {
      const newQty = parseFloat(formQuantite)
      if (editingStock) {
        // La quantité ne se modifie pas directement : un écart devient un mouvement « ajustement »
        // inscrit au registre (avec auteur et date).
        await stocksAPI.update(editingStock.id, {
          nom: formNom,
          categorie: formCategorie,
          unite: formUnite,
          seuil_alerte: parseFloat(formSeuil),
          location: formLocation,
        })
        if (!isNaN(newQty) && newQty !== editingStock.quantite) {
          await stocksAPI.createMovement({
            produit: editingStock.produit,
            stock: editingStock.id,
            type_mouvement: 'ajustement',
            quantite: newQty,
            motif: 'Ajustement inventaire (modification de la fiche)',
          })
          await fetchMovements()
        }
        success('Stock mis à jour', `${formNom} a été modifié avec succès.`)
      } else {
        await stocksAPI.create({
          nom: formNom,
          categorie: formCategorie,
          quantite: newQty,
          unite: formUnite,
          seuil_alerte: parseFloat(formSeuil),
          location: formLocation,
        })
        success('Stock ajouté', `${formNom} a été ajouté à l'inventaire.`)
        await fetchMovements()
      }
      await fetchStocks()
    } catch (err) {
      toastError('Erreur', apiErrorMessage(err, "Impossible d'enregistrer le stock. Vérifiez le serveur."))
      return
    }

    setIsModalOpen(false)
    setEditingStock(null)
    setFormNom('')
    setFormQuantite('')
  }

  const handleMovementSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!mvtStockId || !mvtQuantite) return

    const selectedStock = stocks.find(s => s.id === mvtStockId)
    if (!selectedStock) return

    try {
      await stocksAPI.createMovement({
        produit: selectedStock.produit || selectedStock.id,
        stock: selectedStock.id,
        type_mouvement: mvtType,
        quantite: parseFloat(mvtQuantite),
        motif: mvtMotif.trim() || `Mouvement ${mvtType} manuel`,
        reference_document: mvtReference.trim() || `MVT-${Date.now().toString().slice(-6)}`
      })
      success('Mouvement enregistré', `Le stock de ${selectedStock.nom} a été actualisé.`)
      setIsMvtModalOpen(false)
      setMvtStockId('')
      setMvtQuantite('')
      setMvtMotif('')
      setMvtReference('')
      await fetchStocks()
      await fetchMovements()
    } catch (err) {
      toastError('Erreur', apiErrorMessage(err, "Impossible d'enregistrer le mouvement."))
    }
  }

  const handleDelete = async (id: number) => {
    if (!window.confirm('Voulez-vous supprimer cet article du stock ?')) return
    try {
      await stocksAPI.delete(id)
      setStocks(stocks.filter(s => s.id !== id))
      success('Article supprimé')
    } catch (err) {
      toastError('Erreur', apiErrorMessage(err, 'Impossible de supprimer cet article.'))
    }
  }

  // Boutons +10 / -10 : enregistrés comme mouvements d'entrée / de sortie dans le registre.
  const adjustQty = async (id: number, delta: number) => {
    const item = stocks.find(s => s.id === id)
    if (!item || delta === 0) return
    try {
      await stocksAPI.createMovement({
        produit: item.produit,
        stock: item.id,
        type_mouvement: delta > 0 ? 'entree' : 'sortie',
        quantite: Math.abs(delta),
        motif: delta > 0 ? `Ajout rapide (+${delta})` : `Retrait rapide (${delta})`,
      })
      await fetchStocks()
      await fetchMovements()
    } catch (err) {
      toastError('Erreur', apiErrorMessage(err, 'Impossible de mettre à jour la quantité.'))
    }
  }

  const filtered = stocks.filter(s => {
    const q = search.toLowerCase()
    const matchSearch = !q || s.nom.toLowerCase().includes(q) || s.location.toLowerCase().includes(q)
    const matchCat = catFilter === 'Tous' || s.categorie === catFilter
    const matchAlert = !onlyAlerts || s.quantite <= s.seuilAlerte
    const matchLoc =
      locationFilter === 'Tous' ||
      (locationFilter === 'tchad'
        ? s.location.toLowerCase().includes('tchad') || s.location.toLowerCase().includes("djamena")
        : s.location.toLowerCase().includes('canada') || s.location.toLowerCase().includes('montr'))
    return matchSearch && matchCat && matchAlert && matchLoc
  })

  const lowStockCount = stocks.filter(s => s.quantite <= s.seuilAlerte).length

  return (
    <div className="space-y-6">

      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">Stocks & Logistique Terrain</h2>
          <p className="text-slate-400 dark:text-slate-400 text-xs mt-0.5">
            Suivi des fournitures, matériel médical et dons en nature (Tchad & Canada)
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => exportToCSV('RoBomed_Inventaire_Stocks', stocks, [
              { key: 'nom', label: 'Nom Article' },
              { key: 'categorie', label: 'Catégorie' },
              { key: 'quantite', label: 'Quantité' },
              { key: 'unite', label: 'Unité' },
              { key: 'location', label: 'Entrepôt' },
              { key: 'seuilAlerte', label: 'Seuil Alerte' },
              { key: 'dateMiseAJour', label: 'Dernière Mise à Jour' },
            ])}
            className="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-700/60 transition-all shadow-sm cursor-pointer"
          >
            <Download className="w-4 h-4 text-slate-400" /> Exporter en CSV
          </button>
          <button
            onClick={() => {
              setMvtStockId(stocks[0]?.id || '')
              setMvtType('entree')
              setMvtQuantite('')
              setMvtMotif('')
              setMvtReference('')
              setIsMvtModalOpen(true)
            }}
            className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-700 transition-all shadow-sm cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" /> Enregistrer un Mouvement
          </button>
          <button
            onClick={openCreateModal}
            className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition-all shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Ajouter au stock
          </button>
        </div>
      </div>

      {/* Navigation Onglets */}
      <div className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 pb-2">
        <button
          onClick={() => setActiveTab('inventory')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'inventory'
              ? 'bg-[#0B2447] text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          📦 Inventaire Actuel ({stocks.length})
        </button>
        <button
          onClick={() => setActiveTab('movements')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'movements'
              ? 'bg-[#0B2447] text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          📑 Traçabilité & Mouvements ({movements.length})
        </button>
      </div>

      {/* Overview stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-800/90 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-700/60 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold text-xl shrink-0">
            <Package className="w-6 h-6" />
          </div>
          <div>
            <p className="text-slate-400 text-xs font-medium">Total Références</p>
            <h3 className="text-2xl font-extrabold text-slate-900 dark:text-white">{stocks.length} articles</h3>
            <p className="text-emerald-600 dark:text-emerald-400 text-[10px] font-semibold mt-0.5">En inventaire</p>
          </div>
        </div>

        <div
          onClick={() => setOnlyAlerts(prev => !prev)}
          className={`bg-white dark:bg-slate-800/90 rounded-2xl p-5 border transition-all duration-200 cursor-pointer shadow-sm flex items-center gap-4 ${
            onlyAlerts
              ? 'ring-2 ring-amber-500 border-amber-500 dark:border-amber-500'
              : 'border-slate-200/80 dark:border-slate-700/60 hover:shadow-md'
          }`}
        >
          <div className={`w-12 h-12 rounded-2xl ${lowStockCount > 0 ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400' : 'bg-blue-500/10 text-blue-600'} flex items-center justify-center font-bold text-xl shrink-0`}>
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <p className="text-slate-400 text-xs font-medium flex items-center gap-1">
              Alerte Réapprovisionnement {onlyAlerts && <span className="text-[10px] text-amber-500 font-bold">(Filtre actif)</span>}
            </p>
            <h3 className="text-2xl font-extrabold text-slate-900 dark:text-white">{lowStockCount} article(s)</h3>
            <p className={`${lowStockCount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-blue-600'} text-[10px] font-semibold mt-0.5`}>
              {lowStockCount > 0 ? 'Cliquez pour filtrer les alertes' : 'Stock optimal'}
            </p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800/90 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-700/60 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center font-bold text-xl shrink-0">
            📍
          </div>
          <div>
            <p className="text-slate-400 text-xs font-medium">Entrepôts & Dépôts</p>
            <h3 className="text-2xl font-extrabold text-slate-900 dark:text-white">2 Centres</h3>
            <p className="text-purple-600 dark:text-purple-400 text-[10px] font-semibold mt-0.5">N'Djamena & Montréal</p>
          </div>
        </div>
      </div>

      {/* Content based on Active Tab */}
      {activeTab === 'inventory' ? (
        <>
          {/* Filter and Search */}
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 bg-white dark:bg-slate-800/90 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-700/60 shadow-sm">
            <div className="relative w-full lg:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Rechercher par article ou entrepôt..."
                className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-xs outline-none focus:ring-2 focus:ring-emerald-500/40 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 transition-all"
              />
            </div>

            {/* Filter Pills */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Alert Toggle */}
              <button
                onClick={() => setOnlyAlerts(prev => !prev)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all border flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  onlyAlerts
                    ? 'bg-amber-500 text-white border-amber-600 shadow-sm'
                    : 'bg-white dark:bg-slate-800 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-900/50 hover:bg-amber-50 dark:hover:bg-slate-700'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>En alerte ({lowStockCount})</span>
              </button>

              {/* Location Selector */}
              <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-800">
                <button
                  onClick={() => setLocationFilter('Tous')}
                  className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-all cursor-pointer ${
                    locationFilter === 'Tous'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-200'
                  }`}
                >
                  Tous
                </button>
                <button
                  onClick={() => setLocationFilter('tchad')}
                  className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-all cursor-pointer ${
                    locationFilter === 'tchad'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-200'
                  }`}
                >
                  🇹🇩 Tchad
                </button>
                <button
                  onClick={() => setLocationFilter('canada')}
                  className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-all cursor-pointer ${
                    locationFilter === 'canada'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-200'
                  }`}
                >
                  🇨🇦 Canada
                </button>
              </div>

              {/* Categories */}
              {['Tous', 'Éducation', 'Hydratation', 'Oncologie', 'Soins Palliatifs'].map(cat => (
                <button
                  key={cat}
                  onClick={() => setCatFilter(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border shrink-0 cursor-pointer ${
                    catFilter === cat
                      ? 'bg-[#0B2447] text-white border-[#0B2447]'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/60'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Stock Table */}
          <div className="bg-white dark:bg-slate-800/90 rounded-2xl border border-slate-200/80 dark:border-slate-700/60 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50 dark:bg-slate-700/50 border-b border-slate-100 dark:border-slate-700">
                  <tr className="text-[10px] font-bold text-slate-400 dark:text-slate-300 uppercase tracking-wider">
                    <th className="px-5 py-3.5">Article</th>
                    <th className="px-5 py-3.5">Catégorie</th>
                    <th className="px-5 py-3.5">Quantité disponible</th>
                    <th className="px-5 py-3.5">Entrepôt / Dépôt</th>
                    <th className="px-5 py-3.5">Mise à jour</th>
                    <th className="px-5 py-3.5">État</th>
                    <th className="px-5 py-3.5 text-right">Ajuster Stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60 text-xs">
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-12 text-center text-slate-400">
                        <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-emerald-500" />
                        Chargement des articles en stock...
                      </td>
                    </tr>
                  ) : filtered.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-12 text-center text-slate-400">
                        Aucun article correspondant trouvé.
                      </td>
                    </tr>
                  ) : (
                    filtered.map(s => {
                      const isLow = s.quantite <= s.seuilAlerte
                      return (
                        <tr key={s.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-700/30 transition-colors">
                          <td className="px-5 py-4 font-bold text-slate-900 dark:text-white">
                            {s.nom}
                          </td>
                          <td className="px-5 py-4">
                            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                              {s.categorie}
                            </span>
                          </td>
                          <td className="px-5 py-4 font-bold text-slate-900 dark:text-white text-sm">
                            {s.quantite} <span className="text-slate-400 text-xs font-normal">{s.unite}</span>
                          </td>
                          <td className="px-5 py-4 text-slate-600 dark:text-slate-300">
                            {s.location}
                          </td>
                          <td className="px-5 py-4 text-slate-400 font-mono text-[11px]">
                            {s.dateMiseAJour}
                          </td>
                          <td className="px-5 py-4">
                            <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                              isLow
                                ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                                : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                            }`}>
                              {isLow ? <AlertTriangle className="w-3 h-3 text-amber-600 dark:text-amber-400" /> : <CheckCircle className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />}
                              {isLow ? 'Alerte stock bas' : 'En stock'}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-right space-x-1">
                            <button
                              onClick={() => adjustQty(s.id, 10)}
                              className="px-2 py-1 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-0.5 cursor-pointer"
                              title="Ajouter 10"
                            >
                              +10
                            </button>
                            <button
                              onClick={() => adjustQty(s.id, -10)}
                              className="px-2 py-1 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50 rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-0.5 cursor-pointer"
                              title="Retirer 10"
                            >
                              -10
                            </button>
                            <button
                              onClick={() => openEditModal(s)}
                              className="p-1.5 text-slate-400 hover:text-emerald-500 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors inline-block ml-1 cursor-pointer"
                              title="Modifier cet article"
                            >
                              <PenLine className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDelete(s.id)}
                              className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors inline-block ml-1 cursor-pointer"
                              title="Supprimer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        /* Movements Table */
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-gray-100 bg-slate-50/50 flex items-center justify-between">
            <p className="text-xs font-bold text-gray-700">
              Journal d'audit des flux (Entrées, Distributions, Pertes & Inventaires)
            </p>
            <span className="text-[11px] text-gray-400 font-mono">
              {movements.length} événement(s) enregistré(s)
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50 border-b border-gray-100">
                <tr className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                  <th className="px-5 py-3.5">Date & Heure</th>
                  <th className="px-5 py-3.5">Type de mouvement</th>
                  <th className="px-5 py-3.5">Article</th>
                  <th className="px-5 py-3.5">Quantité</th>
                  <th className="px-5 py-3.5">Variation Stock</th>
                  <th className="px-5 py-3.5">Auteur</th>
                  <th className="px-5 py-3.5">Motif / Référence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 text-xs">
                {movements.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-8 text-center text-gray-400">
                      Aucun mouvement de stock enregistré pour l'instant.
                    </td>
                  </tr>
                ) : (
                  movements.map(m => {
                    const badgeStyles: Record<string, string> = {
                      entree: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                      sortie: 'bg-blue-50 text-blue-700 border-blue-200',
                      perte: 'bg-red-50 text-red-700 border-red-200',
                      ajustement: 'bg-amber-50 text-amber-700 border-amber-200',
                      retour: 'bg-purple-50 text-purple-700 border-purple-200',
                    }
                    const badgeLabels: Record<string, string> = {
                      entree: 'Entrée / Don',
                      sortie: 'Distribution',
                      perte: 'Perte / Avarie',
                      ajustement: 'Ajustement',
                      retour: 'Retour',
                    }
                    return (
                      <tr key={m.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="px-5 py-4 text-gray-500 font-mono text-[11px]">
                          {new Date(m.date_mouvement).toLocaleString('fr-FR', {
                            dateStyle: 'short',
                            timeStyle: 'short'
                          })}
                        </td>
                        <td className="px-5 py-4">
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${badgeStyles[m.type_mouvement] || 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                            {badgeLabels[m.type_mouvement] || m.type_mouvement}
                          </span>
                        </td>
                        <td className="px-5 py-4 font-bold text-gray-900">
                          {m.produit_nom}
                        </td>
                        <td className="px-5 py-4 font-extrabold text-sm text-gray-900">
                          {m.type_mouvement === 'sortie' || m.type_mouvement === 'perte' ? '-' : '+'}{m.quantite} <span className="text-gray-400 text-xs font-normal">{m.unite_mesure}</span>
                        </td>
                        <td className="px-5 py-4 font-mono text-[11px] text-gray-600">
                          {m.stock_avant} → <span className="font-bold text-gray-900">{m.stock_apres}</span>
                        </td>
                        <td className="px-5 py-4 text-gray-600">
                          {m.auteur_nom}
                        </td>
                        <td className="px-5 py-4 text-gray-500">
                          <div>{m.motif || '—'}</div>
                          {m.reference_document && (
                            <div className="text-[10px] text-gray-400 font-mono">Doc: {m.reference_document}</div>
                          )}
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

      {/* Modal Add / Edit Stock */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-gray-100">
            <h3 className="text-lg font-bold text-gray-900 mb-1">
              {editingStock ? "Modifier l'article en stock" : "Ajouter un article en stock"}
            </h3>
            <p className="text-gray-400 text-xs mb-5">
              {editingStock ? "Mise à jour des informations de l'article." : "Nouveau lot ou matériel humanitaire répertorié."}
            </p>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Nom de l'article</label>
                <input
                  type="text"
                  required
                  value={formNom}
                  onChange={e => setFormNom(e.target.value)}
                  placeholder="Ex: Kits solaires, Cahiers, Friandises..."
                  className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 placeholder-gray-400 outline-none focus:ring-2 focus:ring-secondary/40 focus:border-secondary/60 transition-all"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Catégorie</label>
                  <select
                    value={formCategorie}
                    onChange={e => setFormCategorie(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 outline-none focus:ring-2 focus:ring-secondary/40 focus:border-secondary/60 transition-all"
                  >
                    <option value="Éducation">Éducation</option>
                    <option value="Hydratation">Hydratation</option>
                    <option value="Oncologie">Oncologie</option>
                    <option value="Soins Palliatifs">Soins Palliatifs</option>
                    <option value="Médical">Médical</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Entrepôt / Dépôt</label>
                  <select
                    value={formLocation}
                    onChange={e => setFormLocation(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 outline-none focus:ring-2 focus:ring-secondary/40 focus:border-secondary/60 transition-all"
                  >
                    <option value="🇹🇩 N'Djamena (Tchad)">🇹🇩 N'Djamena (Tchad)</option>
                    <option value="🇨🇦 Montréal (Canada)">🇨🇦 Montréal (Canada)</option>
                    <option value="🇨🇦 Québec (Canada)">🇨🇦 Québec (Canada)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Quantité</label>
                  <input
                    type="number"
                    required
                    value={formQuantite}
                    onChange={e => setFormQuantite(e.target.value)}
                    placeholder="100"
                    className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 placeholder-gray-400 outline-none focus:ring-2 focus:ring-secondary/40 focus:border-secondary/60 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Unité</label>
                  <input
                    type="text"
                    value={formUnite}
                    onChange={e => setFormUnite(e.target.value)}
                    placeholder="kits, unités..."
                    className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 placeholder-gray-400 outline-none focus:ring-2 focus:ring-secondary/40 focus:border-secondary/60 transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Seuil d'alerte (stock bas)</label>
                <input
                  type="number"
                  value={formSeuil}
                  onChange={e => setFormSeuil(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 outline-none focus:ring-2 focus:ring-secondary/40 focus:border-secondary/60 transition-all"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-gray-500 hover:bg-slate-100 rounded-xl transition-colors"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-secondary text-white text-xs font-bold rounded-xl hover:bg-emerald-600 transition-colors"
                >
                  {editingStock ? 'Enregistrer les modifications' : 'Ajouter au stock'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Enregistrer un Mouvement de Stock */}
      {isMvtModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-gray-100">
            <h3 className="text-lg font-bold text-gray-900 mb-1">
              Enregistrer un Mouvement de Stock
            </h3>
            <p className="text-gray-400 text-xs mb-5">
              Traçabilité officielle : réapprovisionnement, inventaire ou déclaration de perte.
            </p>

            <form onSubmit={handleMovementSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Article concerné</label>
                <select
                  required
                  value={mvtStockId}
                  onChange={e => setMvtStockId(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                >
                  <option value="">Sélectionner un article...</option>
                  {stocks.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.nom} ({s.location}) — Dispo : {s.quantite} {s.unite}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Type de mouvement</label>
                  <select
                    value={mvtType}
                    onChange={e => setMvtType(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                  >
                    <option value="entree">Entrée / Approvisionnement (+)</option>
                    <option value="perte">Perte / Avarie (-)</option>
                    <option value="ajustement">Ajustement inventaire (=)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Quantité</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={mvtQuantite}
                    onChange={e => setMvtQuantite(e.target.value)}
                    placeholder="Ex: 50"
                    className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Motif / Justificatif</label>
                <input
                  type="text"
                  required
                  value={mvtMotif}
                  onChange={e => setMvtMotif(e.target.value)}
                  placeholder="Ex: Livraison donateurs Montréal, Contrôle physique..."
                  className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">N° de document / Référence</label>
                <input
                  type="text"
                  value={mvtReference}
                  onChange={e => setMvtReference(e.target.value)}
                  placeholder="Ex: BL-2026-004, FACT-882..."
                  className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsMvtModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-gray-500 hover:bg-slate-100 rounded-xl transition-colors"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white text-xs font-bold rounded-xl hover:bg-blue-700 transition-colors"
                >
                  Valider le mouvement
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
