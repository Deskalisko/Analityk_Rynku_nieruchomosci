export function DataTable({ columns, rows, rowKey = 'id', emptyMessage = 'Brak danych.' }) {
  if (!rows || rows.length === 0) {
    return <p className="arn-field-hint">{emptyMessage}</p>
  }

  return (
    <div className="arn-table-wrap">
      <table className="arn-table">
        <thead>
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                style={col.align ? { textAlign: col.align } : undefined}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => (
            <tr key={row[rowKey] ?? idx}>
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={col.mono ? 'mono' : undefined}
                  style={{
                    textAlign: col.align || undefined,
                    whiteSpace: col.nowrap ? 'nowrap' : undefined,
                  }}
                >
                  {col.render ? col.render(row) : row[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
