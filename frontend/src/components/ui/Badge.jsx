import { useLanguage } from '../../context/useLanguage'

export function Badge({ children, variant = 'neutral', className = '' }) {
  return (
    <span className={`arn-badge arn-badge--${variant} ${className}`.trim()}>
      {children}
    </span>
  )
}

export function ClusterBadge({ klastrId, label }) {
  const { t, lang } = useLanguage()

  if (klastrId === null || klastrId === undefined) {
    return <Badge variant="neutral">{t('clusters.none')}</Badge>
  }

  const num = Number(klastrId)
  const variantMap = {
    [-1]: 'seg-anomaly',
    0: 'seg-0',
    1: 'seg-1',
    2: 'seg-2',
  }
  const keyMap = {
    [-1]: 'clusters.anomaly',
    0: 'clusters.0',
    1: 'clusters.1',
    2: 'clusters.2',
  }

  const variant = variantMap[num] || 'neutral'
  const text =
    lang === 'pl' && label
      ? label
      : keyMap[num]
        ? t(keyMap[num])
        : `${t('clusters.fallbackPrefix')} ${klastrId}`

  return <Badge variant={variant}>{text}</Badge>
}
