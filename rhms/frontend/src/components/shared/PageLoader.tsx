// Indicateur de chargement des pages (remplace le texte brut « Chargement… »).
// - variant="page"   : dans la mise en page publique, entre la barre de navigation et le pied de page
// - variant="screen" : plein écran sombre, pour l'administration
// L'indicateur n'apparaît qu'après 250 ms : un chargement rapide ne provoque aucun flash.
export default function PageLoader({ variant = 'page' }: { variant?: 'page' | 'screen' }) {
  const screen = variant === 'screen'
  return (
    <div
      role="status"
      aria-live="polite"
      className={
        screen
          ? 'min-h-screen bg-navy-900 flex items-center justify-center'
          : 'min-h-[60vh] flex items-center justify-center'
      }
    >
      <div className="flex flex-col items-center gap-3 opacity-0 animate-[loader-fade-in_200ms_ease-out_250ms_forwards]">
        <div
          className={`w-9 h-9 rounded-full border-[3px] animate-spin ${
            screen
              ? 'border-white/15 border-t-secondary'
              : 'border-gray-200 dark:border-white/10 border-t-secondary'
          }`}
        />
        <span className={`text-xs font-semibold tracking-wide ${screen ? 'text-white/60' : 'text-gray-500 dark:text-gray-400'}`}>
          Chargement…
        </span>
      </div>
    </div>
  )
}
