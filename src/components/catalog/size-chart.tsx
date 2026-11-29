import type { ProductDetail } from '@/lib/catalog/types';

export function SizeChart({ chart }: { chart: NonNullable<ProductDetail['sizeChart']> }) {
  const columns = [...new Set(chart.rows.flatMap((row) => Object.keys(row)))];
  return (
    <details className="rounded-lg border">
      <summary className="cursor-pointer px-4 py-3 text-sm font-medium">Size chart</summary>
      <div className="overflow-x-auto px-4 pb-4">
        <table className="w-full text-left text-sm">
          <caption className="text-muted-foreground pb-2 text-left text-xs">
            {chart.name} (measurements in {chart.unit})
          </caption>
          <thead>
            <tr className="border-b">
              {columns.map((c) => (
                <th key={c} scope="col" className="py-2 pr-4 font-medium capitalize">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {chart.rows.map((row, i) => (
              <tr key={i} className="border-b last:border-0">
                {columns.map((c) => (
                  <td key={c} className="py-2 pr-4">
                    {row[c] ?? '–'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
