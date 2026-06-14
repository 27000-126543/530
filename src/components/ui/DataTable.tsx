import { ReactNode } from 'react'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import Empty from '@/components/Empty'

interface Column<T> {
  key: string
  title: string | ReactNode
  render?: (row: T, index: number) => ReactNode
}

interface DataTableProps<T> {
  columns: Column<T>[]
  data: T[]
  loading?: boolean
  onRowClick?: (row: T, index: number) => void
  className?: string
}

export default function DataTable<T extends object>({
  columns,
  data,
  loading,
  onRowClick,
  className
}: DataTableProps<T>) {
  if (loading) {
    return (
      <div className={cn('flex items-center justify-center py-16', className)}>
        <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
        <span className="ml-3 text-gray-400">加载中...</span>
      </div>
    )
  }

  if (!data || data.length === 0) {
    return <Empty />
  }

  return (
    <div className={cn('overflow-x-auto scrollbar-thin', className)}>
      <table className="data-table">
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={col.key}>{col.title}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row, rowIndex) => (
            <tr
              key={rowIndex}
              onClick={() => onRowClick?.(row, rowIndex)}
              className={cn(onRowClick && 'cursor-pointer')}
            >
              {columns.map((col) => (
                <td key={col.key}>
                  {col.render ? col.render(row, rowIndex) : String((row as Record<string, unknown>)[col.key] ?? '')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
