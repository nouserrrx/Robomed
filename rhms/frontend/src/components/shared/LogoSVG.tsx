// Logo RoBomed détouré (PNG transparent), en deux versions générées depuis /logo.jpeg :
// - logo-dark.png  : tracé sombre, pour les fonds clairs
// - logo-light.png : tracé blanc, pour les fonds sombres
// variant="auto" suit le thème clair / sombre du site.
type LogoVariant = 'auto' | 'light' | 'dark'

const INTRINSIC = { width: 862, height: 254 } // évite un saut de mise en page au chargement

export default function LogoSVG({
  className = 'h-10 w-auto',
  variant = 'auto',
}: {
  className?: string
  variant?: LogoVariant
}) {
  const base = `${className} object-contain select-none`

  if (variant !== 'auto') {
    return (
      <img
        src={variant === 'light' ? '/logo-light.png' : '/logo-dark.png'}
        alt="RoBomed"
        {...INTRINSIC}
        className={base}
        draggable={false}
      />
    )
  }

  return (
    <>
      <img src="/logo-dark.png" alt="RoBomed" {...INTRINSIC} className={`${base} dark:hidden`} draggable={false} />
      <img src="/logo-light.png" alt="" aria-hidden="true" {...INTRINSIC} className={`${base} hidden dark:block`} draggable={false} />
    </>
  )
}
