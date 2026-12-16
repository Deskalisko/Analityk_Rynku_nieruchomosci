import { DataTable } from '../../components/ui/DataTable'
import { useLanguage } from '../../context/useLanguage'
import { formatRentPerM2 } from '../../utils/formatters'

export function CooperativesTable({ spoldzielnie = [] }) {
  const { t } = useLanguage()

  const columns = [
    {
      key: 'nazwa',
      label: t('home.colName'),
    },
    {
      key: 'aktualny_czynsz_m2',
      label: t('home.colRent'),
      align: 'right',
      mono: true,
      nowrap: true,
      render: (row) => formatRentPerM2(row.aktualny_czynsz_m2),
    },
    {
      key: 'ogloszenia_count',
      label: t('home.colOffers'),
      align: 'right',
      mono: true,
      nowrap: true,
      render: (row) => (typeof row.ogloszenia_count === 'number' ? row.ogloszenia_count : '—'),
    },
  ]

  return (
    <DataTable
      columns={columns}
      rows={spoldzielnie}
      emptyMessage={t('home.coopsEmpty')}
    />
  )
}
