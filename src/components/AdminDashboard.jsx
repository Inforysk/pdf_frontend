import { useState, useEffect, useCallback } from 'react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, AreaChart, Area
} from 'recharts'
import {
  Building2, ClipboardList, TrendingUp, Users, AlertTriangle,
  FileText, Database, Activity, Loader2, RefreshCcw, ChevronDown, ChevronUp, X,
  Download, FileJson2, FileSpreadsheet, FileDown, Filter, Calendar, CreditCard, Receipt
} from 'lucide-react'
import axios from 'axios'
import toast from 'react-hot-toast'

const COLORS_PIE = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#f43f5e']
const ESTADO_LABELS = {
  pendiente: 'Pendiente', en_proceso: 'En Proceso', completada: 'Completada',
  cancelada: 'Cancelada', consulta: 'Consulta', precarga: 'Precarga'
}
const ESTADO_COLORS = {
  pendiente: '#f59e0b', en_proceso: '#3b82f6', completada: '#10b981',
  cancelada: '#9ca3af', consulta: '#8b5cf6', precarga: '#06b6d4'
}
const TRANSLATION_CLIENTS = [
  { id: 9009 },
  { id: 9055 },
  { id: 9063 },
  { id: 9004 },
]
const TRANSLATION_LANGUAGES = [
  { code: 'de', label: 'Alemán' },
  { code: 'en', label: 'Inglés' },
]
const TRANSLATION_SERIES = TRANSLATION_CLIENTS.flatMap((client, clientIndex) =>
  TRANSLATION_LANGUAGES.map((language, languageIndex) => ({
    dataKey: `cliente_${client.id}_${language.code}`,
    name: `${client.id} · ${language.label}`,
    color: COLORS_PIE[(clientIndex * TRANSLATION_LANGUAGES.length + languageIndex) % COLORS_PIE.length],
  }))
)
const MONTH_LABELS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
const MONTH_FULL_LABELS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
const TRANSLATION_YEARS = Array.from({ length: 11 }, (_, index) => String(2026 + index))

function formatReportMonth(month) {
  const [year, monthNumber] = String(month || '').slice(0, 7).split('-')
  const label = MONTH_LABELS[Number(monthNumber) - 1]
  return label ? `${label} ${year}` : month
}

function buildTranslationChartRows(rows = []) {
  const months = new Map()

  rows.forEach(row => {
    const monthKey = String(row.mes || '').slice(0, 7)
    if (!/^\d{4}-\d{2}$/.test(monthKey)) return

    if (!months.has(monthKey)) {
      const monthNumber = Number(monthKey.slice(5, 7))
      months.set(monthKey, {
        mes: MONTH_LABELS[monthNumber - 1] || monthKey,
        monthKey,
      })
    }

    const dataKey = `cliente_${Number(row.cliente_id)}_${row.idioma}`
    if (TRANSLATION_SERIES.some(series => series.dataKey === dataKey)) {
      months.get(monthKey)[dataKey] = Number(row.informes) || 0
    }
  })

  return [...months.values()]
    .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
    .map(({ monthKey, ...row }) => row)
}

function getTranslationClientStats(rows, clientId, language, selectedYear, selectedMonth) {
  const allMonths = rows
    .filter(row => Number(row.cliente_id) === clientId && row.idioma === language)
    .sort((a, b) => String(a.mes).localeCompare(String(b.mes)))
  const months = allMonths.filter(row => String(row.mes).startsWith(`${selectedYear}-`))
  const visibleMonths = selectedMonth === 'all'
    ? months
    : months.filter(row => String(row.mes).slice(5, 7) === selectedMonth)
  if (!visibleMonths.length) return null

  const max = visibleMonths.reduce((best, row) => Number(row.informes) > Number(best.informes) ? row : best)
  const min = visibleMonths.reduce((best, row) => Number(row.informes) < Number(best.informes) ? row : best)
  const current = visibleMonths[visibleMonths.length - 1]
  const currentIndex = allMonths.findIndex(row => row.mes === current.mes)
  const previous = currentIndex > 0 ? allMonths[currentIndex - 1] : null

  return {
    cliente: current.cliente,
    referencia: current.referencia,
    cliente_encontrado: current.cliente_encontrado,
    total: visibleMonths.reduce((total, row) => total + (Number(row.informes) || 0), 0),
    max,
    min,
    trend: previous ? Number(current.informes) - Number(previous.informes) : null,
    trend_month: previous?.mes,
  }
}

const DASHBOARD_FILTERS_KEY = 'adminDashboardFiltersV1'
const PERIODOS_TENDENCIA = [
  { value: '1m', label: '1M' },
  { value: '3m', label: '3M' },
  { value: '6m', label: '6M' },
  { value: '1y', label: '1A' },
]
const TIPOS_DETALLE_TENDENCIA = ['empresas_tendencia', 'actividad_diaria', 'actividad_usuarios']

function KpiCard({ icon: Icon, label, value, sub, color = 'blue', active, onClick, description }) {
  const colorMap = {
    blue: 'bg-blue-50 text-blue-600 border-blue-100',
    green: 'bg-green-50 text-green-600 border-green-100',
    amber: 'bg-amber-50 text-amber-600 border-amber-100',
    purple: 'bg-purple-50 text-purple-600 border-purple-100',
    rose: 'bg-rose-50 text-rose-600 border-rose-100',
    cyan: 'bg-cyan-50 text-cyan-600 border-cyan-100',
  }
  const ringColor = {
    blue: 'ring-blue-300', green: 'ring-green-300', amber: 'ring-amber-300',
    purple: 'ring-purple-300', rose: 'ring-rose-300', cyan: 'ring-cyan-300',
  }
  return (
    <button
      onClick={onClick}
      className={`bg-white rounded-xl border p-3 sm:p-4 flex items-start gap-3 transition-all text-left w-full ${
        onClick ? 'cursor-pointer hover:shadow-md' : 'cursor-default'
      } ${active ? `ring-2 ${ringColor[color]} shadow-md` : ''}`}
    >
      <div className={`p-2 sm:p-2.5 rounded-xl border ${colorMap[color]} flex-shrink-0`}>
        <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] sm:text-xs text-gray-500 leading-tight">{label}</p>
        <p className="text-lg sm:text-xl font-bold text-gray-900 mt-0.5">{typeof value === 'number' ? value.toLocaleString() : value}</p>
        {sub && <p className="text-[10px] text-gray-400">{sub}</p>}
        {description && <p className="text-[10px] text-gray-400 mt-0.5 leading-tight">{description}</p>}
      </div>
      {onClick && (
        <div className="flex-shrink-0 mt-1">
          {active ? <ChevronUp className="h-3.5 w-3.5 text-gray-400" /> : <ChevronDown className="h-3.5 w-3.5 text-gray-400" />}
        </div>
      )}
    </button>
  )
}

function ChartCard({ title, children, className = '', headerRight = null }) {
  return (
    <div className={`bg-white rounded-xl border p-4 sm:p-5 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h3 className="text-sm font-semibold text-gray-700 min-w-0">{title}</h3>
        {headerRight}
      </div>
      {children}
    </div>
  )
}

function DetailPanel({ data, title, nameKey = 'pais', valueKey = 'cantidad', valueLabel = 'Registros', onClose, source }) {
  const total = data.reduce((a, b) => a + b[valueKey], 0)
  const [downloading, setDownloading] = useState(null) // 'json' | 'csv' | 'pdf' | 'pais:Argentina:json' etc

  const handleDownload = async (format, pais = '') => {
    const key = pais ? `pais:${pais}:${format}` : format
    setDownloading(key)
    try {
      const params = new URLSearchParams({ format })
      if (pais) params.set('pais', pais)
      const res = await axios.get(`/api/admin/export/${source}?${params}`, { responseType: 'blob' })
      const url = window.URL.createObjectURL(res.data)
      const a = document.createElement('a')
      a.href = url
      a.download = res.headers['content-disposition']?.match(/filename=(.+)/)?.[1]
        || `${source}${pais ? '_' + pais : ''}.${format}`
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
      toast.success(`${format.toUpperCase()} descargado`)
    } catch {
      toast.error('Error al descargar')
    } finally {
      setDownloading(null)
    }
  }

  const DownloadBtns = ({ pais = '', size = 'sm' }) => {
    const btnBase = size === 'sm'
      ? 'p-1 rounded hover:bg-gray-200 transition-colors'
      : 'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border hover:bg-gray-50 transition-colors text-xs font-medium'
    return (
      <div className="flex items-center gap-1">
        <button onClick={() => handleDownload('json', pais)} title="Descargar JSON"
          className={`${btnBase} text-amber-600`}
          disabled={!!downloading}>
          {downloading === (pais ? `pais:${pais}:json` : 'json')
            ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
            : <><FileJson2 className="h-3.5 w-3.5" />{size !== 'sm' && <span>JSON</span>}</>}
        </button>
        <button onClick={() => handleDownload('csv', pais)} title="Descargar CSV (Excel)"
          className={`${btnBase} text-green-600`}
          disabled={!!downloading}>
          {downloading === (pais ? `pais:${pais}:csv` : 'csv')
            ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
            : <><FileSpreadsheet className="h-3.5 w-3.5" />{size !== 'sm' && <span>Excel</span>}</>}
        </button>
        <button onClick={() => handleDownload('pdf', pais)} title="Descargar PDF"
          className={`${btnBase} text-red-600`}
          disabled={!!downloading}>
          {downloading === (pais ? `pais:${pais}:pdf` : 'pdf')
            ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
            : <><FileDown className="h-3.5 w-3.5" />{size !== 'sm' && <span>PDF</span>}</>}
        </button>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-4 sm:px-5 py-3 bg-gray-50 border-b">
        <h3 className="text-sm font-semibold text-gray-700">{title}</h3>
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-1 text-[11px] text-gray-400 mr-1">
            <Download className="h-3 w-3" /> Descargar todo:
          </div>
          <DownloadBtns size="md" />
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-gray-200 text-gray-400 ml-1"><X className="h-4 w-4" /></button>
        </div>
      </div>
      <div className="p-4 sm:p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2">
          {data.map((item, i) => {
            const pct = total > 0 ? (item[valueKey] / total * 100) : 0
            return (
              <div key={i} className="group flex items-center gap-3 p-3 rounded-lg bg-gray-50 hover:bg-blue-50 transition-colors">
                <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: COLORS_PIE[i % COLORS_PIE.length] }} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-gray-800 truncate">{item[nameKey]}</p>
                  <p className="text-xs text-gray-500">{item[valueKey].toLocaleString()} {valueLabel} · {pct.toFixed(1)}%</p>
                </div>
                <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                  <DownloadBtns pais={item[nameKey]} />
                </div>
              </div>
            )
          })}
        </div>
        <div className="mt-3 pt-3 border-t flex items-center justify-between text-sm">
          <span className="text-gray-500">Total</span>
          <span className="font-bold text-gray-800">{total.toLocaleString()} {valueLabel}</span>
        </div>
      </div>
    </div>
  )
}

function DashboardDetalleModal({
  open,
  title,
  tipo,
  rows,
  loading,
  onClose,
  onExport,
  exporting,
  desde,
  hasta,
  onChangeDesde,
  onChangeHasta,
  onApplyFiltro,
  onClearFiltro,
  page,
  onChangePage,
}) {
  if (!open) return null

  const columnsByTipo = {
    solicitudes: [
      { key: 'id', label: 'ID' },
      { key: 'cliente', label: 'Cliente' },
      { key: 'razon_social', label: 'Empresa' },
      { key: 'cuit', label: 'CUIT' },
      { key: 'estado', label: 'Estado' },
      { key: 'prioridad', label: 'Prioridad' },
      { key: 'created_at', label: 'Fecha' },
    ],
    empresas_pais: [
      { key: 'id', label: 'ID' },
      { key: 'razon_social', label: 'Empresa' },
      { key: 'cuit', label: 'CUIT' },
      { key: 'pais', label: 'Pais' },
      { key: 'codigo_pais', label: 'Codigo' },
      { key: 'tipo_identificacion', label: 'Tipo ID' },
      { key: 'created_at', label: 'Fecha' },
    ],
    empresas_tendencia: [
      { key: 'id', label: 'ID' },
      { key: 'razon_social', label: 'Empresa' },
      { key: 'cuit', label: 'CUIT' },
      { key: 'created_at', label: 'Fecha de ingreso' },
    ],
    actividad_diaria: [
      { key: 'dia', label: 'Día' },
      { key: 'acciones', label: 'Acciones' },
    ],
    actividad_usuarios: [
      { key: 'username', label: 'Usuario' },
      { key: 'acciones', label: 'Acciones' },
    ],
    top_clientes: [
      { key: 'id', label: 'ID' },
      { key: 'cliente', label: 'Cliente' },
      { key: 'razon_social', label: 'Empresa' },
      { key: 'cuit', label: 'CUIT' },
      { key: 'estado', label: 'Estado' },
      { key: 'prioridad', label: 'Prioridad' },
      { key: 'precio_eur', label: 'Precio EUR' },
      { key: 'created_at', label: 'Fecha' },
    ],
  }

  const columns = columnsByTipo[tipo] || []
  const paginable = TIPOS_DETALLE_TENDENCIA.includes(tipo)
  const pageSize = 15
  const totalPages = paginable ? Math.max(1, Math.ceil(rows.length / pageSize)) : 1
  const currentPage = Math.min(page, totalPages)
  const visibleRows = paginable
    ? rows.slice((currentPage - 1) * pageSize, currentPage * pageSize)
    : rows
  const firstVisibleRow = rows.length > 0 ? ((currentPage - 1) * pageSize) + 1 : 0
  const lastVisibleRow = Math.min(currentPage * pageSize, rows.length)
  const centerContent = paginable

  const formatCell = (key, value) => {
    if (value == null) return ''
    if (key === 'created_at') {
      const d = new Date(value)
      if (!Number.isNaN(d.getTime())) return d.toLocaleDateString('es-AR')
    }
    if (key === 'precio_eur') {
      return `€${Number(value || 0).toFixed(2)}`
    }
    return String(value)
  }

  return (
    <div className="fixed inset-0 z-[70] bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border shadow-2xl w-full max-w-6xl max-h-[88vh] overflow-hidden">
        <div className="px-4 py-3 border-b bg-gradient-to-r from-slate-50 to-blue-50 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-gray-800">{title}</h3>
            <p className="text-xs text-gray-500">Total: {rows.length} registros</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onExport}
              disabled={loading || exporting}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-green-700 bg-green-50 border border-green-100 rounded-lg hover:bg-green-100 disabled:opacity-60"
            >
              {exporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileSpreadsheet className="h-3.5 w-3.5" />}
              Descargar Excel
            </button>
            <button onClick={onClose} className="p-1 rounded-lg hover:bg-gray-200 text-gray-500">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="px-4 py-3 border-b bg-white flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-gray-500">Rango fecha:</span>
          <input
            type="date"
            value={desde}
            onChange={(e) => onChangeDesde(e.target.value)}
            className="text-xs border rounded-md px-2 py-1"
          />
          <span className="text-xs text-gray-400">a</span>
          <input
            type="date"
            value={hasta}
            onChange={(e) => onChangeHasta(e.target.value)}
            className="text-xs border rounded-md px-2 py-1"
          />
          <button
            onClick={onApplyFiltro}
            disabled={loading}
            className="px-2 py-1 text-xs font-medium text-blue-700 bg-blue-50 rounded-md hover:bg-blue-100 disabled:opacity-60"
          >
            Aplicar
          </button>
          <button
            onClick={onClearFiltro}
            disabled={loading}
            className="px-2 py-1 text-xs font-medium text-gray-600 bg-gray-100 rounded-md hover:bg-gray-200 disabled:opacity-60"
          >
            Limpiar
          </button>
        </div>

        <div className={`overflow-y-auto overflow-x-hidden ${paginable && rows.length > pageSize ? 'max-h-[calc(72vh-3rem)]' : 'max-h-[72vh]'}`}>
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
            </div>
          ) : rows.length === 0 ? (
            <div className="text-center py-16 text-sm text-gray-500">No hay registros para este filtro.</div>
          ) : (
            <table className="w-full table-fixed text-xs">
              <thead className="bg-gray-100 sticky top-0">
                <tr>
                  {columns.map(col => (
                    <th key={col.key} className={`${centerContent ? 'text-center' : 'text-left'} px-2 py-2 font-semibold text-gray-700 break-words`}>{col.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {visibleRows.map((row, idx) => (
                  <tr key={`${row.id || idx}-${idx}`} className="hover:bg-blue-50/40">
                    {columns.map(col => (
                      <td key={col.key} className={`${centerContent ? 'text-center' : 'text-left'} px-2 py-2 text-gray-700 align-top break-words`}>
                        {formatCell(col.key, row[col.key])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        {paginable && rows.length > pageSize && !loading && (
          <div className="flex items-center justify-between gap-3 px-4 py-3 border-t bg-white text-xs">
            <span className="text-gray-500">
              Mostrando {firstVisibleRow}-{lastVisibleRow} de {rows.length}
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => onChangePage(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1}
                className="px-2.5 py-1 border rounded-md text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Anterior
              </button>
              <span className="text-gray-600">Página {currentPage} de {totalPages}</span>
              <button
                onClick={() => onChangePage(Math.min(totalPages, currentPage + 1))}
                disabled={currentPage === totalPages}
                className="px-2.5 py-1 border rounded-md text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Siguiente
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white rounded-lg shadow-lg border px-3 py-2 text-xs">
      <p className="font-medium text-gray-700">{label}</p>
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color }}>
          {p.name}: <span className="font-semibold">{typeof p.value === 'number' ? p.value.toLocaleString() : p.value}</span>
        </p>
      ))}
    </div>
  )
}

const EmpresasPaisTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  const point = payload[0]?.payload || {}
  const detalleOtros = Array.isArray(point.detalle_otros) ? point.detalle_otros : []

  return (
    <div className="bg-white rounded-lg shadow-lg border px-3 py-2 text-xs max-w-xs">
      <p className="font-medium text-gray-700">{label}</p>
      <p style={{ color: payload[0]?.color || '#111827' }}>
        Empresas: <span className="font-semibold">{Number(payload[0]?.value || 0).toLocaleString()}</span>
      </p>
      {label === 'Otros' && detalleOtros.length > 0 && (
        <div className="mt-2 pt-2 border-t border-gray-100">
          <p className="text-[11px] font-semibold text-gray-600 mb-1">Incluye:</p>
          <div className="space-y-0.5 max-h-40 overflow-auto">
            {detalleOtros.map((it, idx) => (
              <p key={`${it.pais}-${idx}`} className="text-[11px] text-gray-600">
                {it.pais}: <span className="font-medium text-gray-800">{Number(it.cantidad || 0).toLocaleString()}</span>
              </p>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default function AdminDashboard() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [translationDownloads, setTranslationDownloads] = useState([])
  const [translationLoading, setTranslationLoading] = useState(true)
  const [translationError, setTranslationError] = useState('')
  const [translationYearFilter, setTranslationYearFilter] = useState('')
  const [translationMonthFilter, setTranslationMonthFilter] = useState('all')
  const [expandedKpi, setExpandedKpi] = useState(null) // 'empresas' | 'precarga' | 'solicitudes' | 'informes' | null
  const [solicitudesActivas, setSolicitudesActivas] = useState(null)
  const [informesMes, setInformesMes] = useState(null)
  const [loadingDetail, setLoadingDetail] = useState(false)
  
  // Filtros para solicitudes activas
  const [filtroEstado, setFiltroEstado] = useState('')
  const [filtroPrioridad, setFiltroPrioridad] = useState('')
  
  // Filtros para informes
  const [filtroDesde, setFiltroDesde] = useState('')
  const [filtroHasta, setFiltroHasta] = useState('')
  
  // Estado de descarga
  const [downloading, setDownloading] = useState(null)
  
  // Filtro de período para gráfica de facturación
  const [periodoFacturacion, setPeriodoFacturacion] = useState(6)
  const [monedaFacturacion, setMonedaFacturacion] = useState('EUR')
  const [periodoTendencias, setPeriodoTendencias] = useState('6m')
  const [periodoResumenEmpresas, setPeriodoResumenEmpresas] = useState('6m')
  const [periodoResumenSolicitudes, setPeriodoResumenSolicitudes] = useState('6m')
  const [periodoResumenClientes, setPeriodoResumenClientes] = useState('6m')
  const [dashboardDesde, setDashboardDesde] = useState('')
  const [dashboardHasta, setDashboardHasta] = useState('')

  const [dashboardDetalleOpen, setDashboardDetalleOpen] = useState(false)
  const [dashboardDetalleTitle, setDashboardDetalleTitle] = useState('Detalle')
  const [dashboardDetalleTipo, setDashboardDetalleTipo] = useState('solicitudes')
  const [dashboardDetalleRows, setDashboardDetalleRows] = useState([])
  const [dashboardDetallePage, setDashboardDetallePage] = useState(1)
  const [dashboardDetalleFiltros, setDashboardDetalleFiltros] = useState({})
  const [dashboardDetalleDesde, setDashboardDetalleDesde] = useState('')
  const [dashboardDetalleHasta, setDashboardDetalleHasta] = useState('')
  const [dashboardDetalleLoading, setDashboardDetalleLoading] = useState(false)
  const [dashboardDetalleExporting, setDashboardDetalleExporting] = useState(false)


  const PERIODOS_RESUMEN = [
    { value: 'day', label: 'D' },
    { value: '1m', label: '1M' },
    { value: '3m', label: '3M' },
    { value: '6m', label: '6M' },
    { value: '1y', label: '1A' },
  ]

  const RESUMEN_LABELS = {
    day: 'Hoy',
    '1m': 'Este mes',
    '3m': 'Últimos 3 meses',
    '6m': 'Últimos 6 meses',
    '1y': 'Último año',
  }

  const formatDateInput = (dateObj) => {
    const year = dateObj.getFullYear()
    const month = String(dateObj.getMonth() + 1).padStart(2, '0')
    const day = String(dateObj.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }

  const getDateRangeForPeriod = (period) => {
    const now = new Date()
    const today = formatDateInput(now)
    const from = new Date(now)

    if (period === 'day') {
      return { desde: today, hasta: today }
    }
    if (period === '1m') {
      from.setDate(1)
      return { desde: formatDateInput(from), hasta: today }
    }
    if (period === '3m') {
      from.setMonth(from.getMonth() - 3)
      return { desde: formatDateInput(from), hasta: today }
    }
    if (period === '1y') {
      from.setFullYear(from.getFullYear() - 1)
      return { desde: formatDateInput(from), hasta: today }
    }

    from.setMonth(from.getMonth() - 6)
    return { desde: formatDateInput(from), hasta: today }
  }

  const getCalendarDateRangeForPeriod = (period) => {
    const months = { '1m': 1, '3m': 3, '6m': 6, '1y': 12 }[period] || 6
    const today = new Date()
    const from = new Date(today.getFullYear(), today.getMonth() - months + 1, 1)
    return { desde: formatDateInput(from), hasta: formatDateInput(today) }
  }

  const loadSolicitudesActivas = async (estado = '', prioridad = '') => {
    setLoadingDetail(true)
    try {
      const params = new URLSearchParams()
      if (estado) params.set('estado', estado)
      if (prioridad) params.set('prioridad', prioridad)
      const res = await axios.get(`/api/admin/dashboard/solicitudes-activas?${params}`)
      if (res.data.success) setSolicitudesActivas(res.data.data)
    } catch { toast.error('Error al cargar solicitudes') }
    finally { setLoadingDetail(false) }
  }

  const loadInformesMes = async (desde = '', hasta = '') => {
    setLoadingDetail(true)
    try {
      const params = new URLSearchParams()
      if (desde) params.set('desde', desde)
      if (hasta) params.set('hasta', hasta)
      const res = await axios.get(`/api/admin/dashboard/informes-mes?${params}`)
      if (res.data.success) setInformesMes(res.data.data)
    } catch { toast.error('Error al cargar informes') }
    finally { setLoadingDetail(false) }
  }

  const handleDownloadSolicitudes = async (format) => {
    setDownloading(`sol-${format}`)
    try {
      const params = new URLSearchParams({ format })
      if (filtroEstado) params.set('estado', filtroEstado)
      if (filtroPrioridad) params.set('prioridad', filtroPrioridad)
      const res = await axios.get(`/api/admin/dashboard/solicitudes-activas?${params}`, { responseType: 'blob' })
      const url = window.URL.createObjectURL(res.data)
      const a = document.createElement('a')
      a.href = url
      a.download = res.headers['content-disposition']?.match(/filename=(.+)/)?.[1] || `solicitudes_activas.${format}`
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
      toast.success(`${format.toUpperCase()} descargado`)
    } catch { toast.error('Error al descargar') }
    finally { setDownloading(null) }
  }

  const handleDownloadInformes = async (format) => {
    setDownloading(`inf-${format}`)
    try {
      const params = new URLSearchParams({ format })
      if (filtroDesde) params.set('desde', filtroDesde)
      if (filtroHasta) params.set('hasta', filtroHasta)
      const res = await axios.get(`/api/admin/dashboard/informes-mes?${params}`, { responseType: 'blob' })
      const url = window.URL.createObjectURL(res.data)
      const a = document.createElement('a')
      a.href = url
      a.download = res.headers['content-disposition']?.match(/filename=(.+)/)?.[1] || `informes.${format}`
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
      toast.success(`${format.toUpperCase()} descargado`)
    } catch { toast.error('Error al descargar') }
    finally { setDownloading(null) }
  }

  const toggleKpi = async (key) => {
    if (expandedKpi === key) {
      setExpandedKpi(null)
      return
    }
    setExpandedKpi(key)
    
    // Cargar datos detallados si es necesario
    if (key === 'solicitudes' && !solicitudesActivas) {
      loadSolicitudesActivas()
    }
    if (key === 'informes' && !informesMes) {
      loadInformesMes()
    }
  }

  const getDashboardDetalleBaseFiltros = (tipo) => {
    if (tipo === 'solicitudes') {
      return { periodo: periodoResumenSolicitudes }
    }
    if (tipo === 'empresas_pais') {
      return { periodo: periodoResumenEmpresas }
    }
    if (tipo === 'top_clientes') {
      return { periodo: periodoResumenClientes }
    }
    if (TIPOS_DETALLE_TENDENCIA.includes(tipo)) {
      return { periodo: periodoTendencias }
    }
    return {}
  }

  const openDashboardDetalle = async (tipo, title, filtros = {}, dateOptions = {}) => {
    const baseFiltros = getDashboardDetalleBaseFiltros(tipo)
    const esTendencia = TIPOS_DETALLE_TENDENCIA.includes(tipo)
    const fallbackRange = esTendencia
      ? getCalendarDateRangeForPeriod(baseFiltros.periodo)
      : getDateRangeForPeriod(baseFiltros.periodo)
    const effectiveDesde = dateOptions.desde ?? (esTendencia ? fallbackRange.desde : dashboardDesde || fallbackRange.desde)
    const effectiveHasta = dateOptions.hasta ?? (esTendencia ? fallbackRange.hasta : dashboardHasta || fallbackRange.hasta)
    const effectiveFiltros = {
      ...baseFiltros,
      ...filtros,
    }
    setDashboardDetalleTipo(tipo)
    setDashboardDetalleTitle(title)
    setDashboardDetalleRows([])
    setDashboardDetallePage(1)
    setDashboardDetalleFiltros(effectiveFiltros)
    setDashboardDetalleDesde(effectiveDesde || '')
    setDashboardDetalleHasta(effectiveHasta || '')
    setDashboardDetalleOpen(true)
    setDashboardDetalleLoading(true)
    try {
      const params = {
        tipo,
        ...effectiveFiltros,
      }
      if (effectiveDesde) params.desde = effectiveDesde
      if (effectiveHasta) params.hasta = effectiveHasta
      const res = await axios.get('/api/admin/dashboard/detalle', { params })
      if (res.data?.success) {
        setDashboardDetalleRows(res.data.data?.rows || [])
      } else {
        toast.error(res.data?.error || 'No se pudo cargar el detalle')
      }
    } catch {
      toast.error('Error al cargar detalle')
    } finally {
      setDashboardDetalleLoading(false)
    }
  }

  const exportDashboardDetalle = async (tipo, filtros = {}, filenameBase = 'dashboard_detalle') => {
    setDashboardDetalleExporting(true)
    try {
      const baseFiltros = getDashboardDetalleBaseFiltros(tipo)
      const esTendencia = TIPOS_DETALLE_TENDENCIA.includes(tipo)
      const fallbackRange = esTendencia
        ? getCalendarDateRangeForPeriod(baseFiltros.periodo)
        : getDateRangeForPeriod(baseFiltros.periodo)
      const effectiveFiltros = {
        ...baseFiltros,
        ...filtros,
      }
      const params = {
        tipo,
        format: 'csv',
        ...effectiveFiltros,
      }
      if (!params.desde) params.desde = esTendencia ? fallbackRange.desde : dashboardDesde || fallbackRange.desde
      if (!params.hasta) params.hasta = esTendencia ? fallbackRange.hasta : dashboardHasta || fallbackRange.hasta

      const res = await axios.get('/api/admin/dashboard/detalle', {
        params,
        responseType: 'blob',
      })
      const url = window.URL.createObjectURL(res.data)
      const a = document.createElement('a')
      a.href = url
      a.download = res.headers['content-disposition']?.match(/filename=(.+)/)?.[1]
        || `${filenameBase}.csv`
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
      toast.success('Excel descargado')
    } catch {
      toast.error('Error al descargar Excel')
    } finally {
      setDashboardDetalleExporting(false)
    }
  }

  const loadDashboard = useCallback(async (
    periodo = periodoFacturacion,
    resumenEmpresas = periodoResumenEmpresas,
    resumenSolicitudes = periodoResumenSolicitudes,
    resumenClientes = periodoResumenClientes,
    periodoTendencia = periodoTendencias,
  ) => {
    try {
      const params = {
        periodo_facturacion: periodo,
        periodo_empresas: resumenEmpresas,
        periodo_solicitudes: resumenSolicitudes,
        periodo_clientes: resumenClientes,
        periodo_tendencias: periodoTendencia,
      }
      if (dashboardDesde) params.fecha_desde = dashboardDesde
      if (dashboardHasta) params.fecha_hasta = dashboardHasta
      const res = await axios.get('/api/admin/dashboard', { params })
      if (res.data.success) setData(res.data.data)
    } catch {
      toast.error('Error al cargar dashboard')
    } finally {
      setLoading(false)
    }
  }, [periodoFacturacion, periodoResumenEmpresas, periodoResumenSolicitudes, periodoResumenClientes, periodoTendencias, dashboardDesde, dashboardHasta])

  const loadTranslationDownloads = useCallback(async () => {
    setTranslationLoading(true)
    setTranslationError('')
    try {
      const res = await axios.get('/api/admin/dashboard/descargas-traduccion')
      if (!res.data?.success) {
        throw new Error(res.data?.error || 'No se pudieron cargar las descargas traducidas')
      }
      setTranslationDownloads(res.data.data || [])
    } catch (error) {
      setTranslationError(error.response?.data?.error || error.message || 'No se pudieron cargar las descargas traducidas')
    } finally {
      setTranslationLoading(false)
    }
  }, [])
  
  const handlePeriodoChange = (nuevoPeriodo) => {
    setPeriodoFacturacion(nuevoPeriodo)
  }

  const handlePeriodoEmpresasChange = (nuevoPeriodo) => {
    setPeriodoResumenEmpresas(nuevoPeriodo)
  }

  const handlePeriodoSolicitudesChange = (nuevoPeriodo) => {
    setPeriodoResumenSolicitudes(nuevoPeriodo)
  }

  const handlePeriodoClientesChange = (nuevoPeriodo) => {
    setPeriodoResumenClientes(nuevoPeriodo)
  }

  const handlePeriodoTendenciasChange = (nuevoPeriodo) => {
    setPeriodoTendencias(nuevoPeriodo)
  }

  // Restaurar filtros persistidos del dashboard
  useEffect(() => {
    try {
      const savedRaw = localStorage.getItem(DASHBOARD_FILTERS_KEY)
      if (!savedRaw) return
      const saved = JSON.parse(savedRaw)
      if (saved.periodoFacturacion) setPeriodoFacturacion(Number(saved.periodoFacturacion))
      if (saved.periodoResumenEmpresas) setPeriodoResumenEmpresas(saved.periodoResumenEmpresas)
      if (saved.periodoResumenSolicitudes) setPeriodoResumenSolicitudes(saved.periodoResumenSolicitudes)
      if (saved.periodoResumenClientes) setPeriodoResumenClientes(saved.periodoResumenClientes)
      if (saved.dashboardDesde) setDashboardDesde(saved.dashboardDesde)
      if (saved.dashboardHasta) setDashboardHasta(saved.dashboardHasta)
    } catch {
      // Ignorar valores corruptos en localStorage
    }
  }, [])

  // Guardar filtros actuales para que no se desajusten tras recarga
  useEffect(() => {
    const payload = {
      periodoFacturacion,
      periodoResumenEmpresas,
      periodoResumenSolicitudes,
      periodoResumenClientes,
      dashboardDesde,
      dashboardHasta,
    }
    localStorage.setItem(DASHBOARD_FILTERS_KEY, JSON.stringify(payload))
  }, [periodoFacturacion, periodoResumenEmpresas, periodoResumenSolicitudes, periodoResumenClientes, dashboardDesde, dashboardHasta])

  // Auto-refresh en segundo plano, sin reemplazar el dashboard visible.
  useEffect(() => {
    let timeout
    let cancelled = false
    const refresh = async () => {
      await loadDashboard(periodoFacturacion, periodoResumenEmpresas, periodoResumenSolicitudes, periodoResumenClientes)
      if (!cancelled) {
        timeout = setTimeout(refresh, 30000)
      }
    }
    refresh()
    return () => {
      cancelled = true
      clearTimeout(timeout)
    }
  }, [loadDashboard, periodoFacturacion, periodoTendencias, periodoResumenEmpresas, periodoResumenSolicitudes, periodoResumenClientes, dashboardDesde, dashboardHasta])

  useEffect(() => {
    loadTranslationDownloads()
  }, [loadTranslationDownloads])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
      </div>
    )
  }

  if (!data) {
    return (
      <div className="text-center py-16 text-gray-500">
        <AlertTriangle className="h-10 w-10 mx-auto mb-3 text-amber-400" />
        <p>No se pudo cargar el dashboard</p>
        <button onClick={loadDashboard} className="mt-3 text-blue-600 hover:underline text-sm">Reintentar</button>
      </div>
    )
  }

  const { kpis } = data
  const eurUsd = Number(data?.eur_usd)
  const hasEurUsdRate = Number.isFinite(eurUsd) && eurUsd > 0
  const fmtDual = (eur, usd = 0) => {
    const eurAmount = Number(eur || 0)
    const usdAmount = Number(usd || 0)
    if (!hasEurUsdRate) return `€${eurAmount.toLocaleString()} | USD sin tasa`
    const totalEur = eurAmount + (usdAmount / eurUsd)
    const totalUsd = usdAmount + (eurAmount * eurUsd)
    return `€${totalEur.toLocaleString()} | $${Math.round(totalUsd).toLocaleString()}`
  }
  const facturacionPorMes = (data.facturacion_por_mes || []).map((row) => {
    const eur = Number(row.facturacion_eur || 0)
    const usd = Number(row.facturacion_usd || 0)
    return {
      ...row,
      facturacion: monedaFacturacion === 'USD'
        ? usd + (eur * (hasEurUsdRate ? eurUsd : 0))
        : eur + (hasEurUsdRate ? (usd / eurUsd) : 0),
    }
  })
  const tieneFacturacion = facturacionPorMes.some(row => Number(row.facturas) > 0)
  const currentTranslationYear = String(new Date().getFullYear())
  const defaultTranslationYear = TRANSLATION_YEARS.includes(currentTranslationYear)
    ? currentTranslationYear
    : '2026'
  const selectedTranslationYear = TRANSLATION_YEARS.includes(translationYearFilter)
    ? translationYearFilter
    : defaultTranslationYear
  const translationYearRows = translationDownloads.filter(row => String(row.mes).startsWith(`${selectedTranslationYear}-`))
  const translationYearTotal = translationYearRows.reduce((total, row) => {
    const isTrackedClient = TRANSLATION_CLIENTS.some(client => client.id === Number(row.cliente_id))
    const isTrackedLanguage = TRANSLATION_LANGUAGES.some(language => language.code === row.idioma)
    return isTrackedClient && isTrackedLanguage
      ? total + (Number(row.informes) || 0)
      : total
  }, 0)
  const translationActiveMonths = new Set(
    translationYearRows
      .filter(row =>
        TRANSLATION_CLIENTS.some(client => client.id === Number(row.cliente_id))
        && TRANSLATION_LANGUAGES.some(language => language.code === row.idioma)
        && Number(row.informes) > 0
      )
      .map(row => String(row.mes).slice(0, 7))
  )
  const translationMonthlyAverage = translationActiveMonths.size > 0
    ? translationYearTotal / translationActiveMonths.size
    : 0
  const filteredTranslationDownloads = translationMonthFilter === 'all'
    ? translationYearRows
    : translationYearRows.filter(row => String(row.mes).slice(5, 7) === translationMonthFilter)
  const translationChartRows = buildTranslationChartRows(filteredTranslationDownloads)
  const translationUnassociatedCount = filteredTranslationDownloads
    .filter(row => row.cliente_id === null || row.cliente_id === undefined)
    .reduce((total, row) => total + (Number(row.informes) || 0), 0)
  const translationPeriodLabel = translationMonthFilter === 'all'
    ? selectedTranslationYear
    : formatReportMonth(`${selectedTranslationYear}-${translationMonthFilter}`)
  const periodoTendenciaLabel = PERIODOS_TENDENCIA.find(opt => opt.value === periodoTendencias)?.label || '6M'
  const controlesTendencia = (tipo, titulo, nombreArchivo) => (
    <div className="flex flex-wrap items-center justify-end gap-1">
      <div className="flex items-center gap-0.5 bg-gray-100 rounded-lg p-0.5" role="group" aria-label="Período de la gráfica">
        {PERIODOS_TENDENCIA.map(opt => (
          <button
            key={opt.value}
            onClick={() => handlePeriodoTendenciasChange(opt.value)}
            aria-pressed={periodoTendencias === opt.value}
            className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors ${
              periodoTendencias === opt.value
                ? 'bg-white text-blue-700 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
      <button
        onClick={() => openDashboardDetalle(tipo, `${titulo} — ${periodoTendenciaLabel}`)}
        className="px-2 py-1 text-[11px] font-medium text-blue-700 bg-blue-50 rounded-md hover:bg-blue-100"
        title="Ver detalle del período seleccionado"
      >
        Ver detalle
      </button>
      <button
        onClick={() => exportDashboardDetalle(tipo, {}, `${nombreArchivo}_${periodoTendencias}`)}
        disabled={dashboardDetalleExporting}
        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-green-700 bg-green-50 rounded-md hover:bg-green-100 disabled:opacity-60"
        title="Descargar Excel del período seleccionado"
      >
        {dashboardDetalleExporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileSpreadsheet className="h-3.5 w-3.5" />}
        Excel
      </button>
    </div>
  )

  // Preparar datos de solicitudes por estado con labels legibles
  const solEstado = (data.solicitudes_por_estado || []).map(s => ({
    ...s,
    name: ESTADO_LABELS[s.estado] || s.estado,
    fill: ESTADO_COLORS[s.estado] || '#9ca3af'
  }))
  const solicitudesEstados = data.solicitudes_hoy || []
  const estadosBaseSolicitudes = ['pendiente', 'en_proceso', 'completada']
  const estadosConDetalle = ['pendiente', 'en_proceso', 'completada', 'cancelada']
  const filasSolicitudes = [
    ...estadosBaseSolicitudes.map(estado => (
      solicitudesEstados.find(item => item.estado === estado) || { estado, cantidad: 0 }
    )),
    ...solicitudesEstados.filter(item => !estadosBaseSolicitudes.includes(item.estado)),
  ]
  const totalSolicitudesPeriodo = solicitudesEstados.reduce(
    (total, item) => total + Number(item.cantidad || 0),
    0
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Dashboard Ejecutivo</h2>
          <p className="text-sm text-gray-500 mt-0.5">Vista general del sistema Inforysk</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 px-2 py-1.5 bg-white border rounded-xl">
            <Calendar className="h-3.5 w-3.5 text-gray-400" />
            <input
              type="date"
              value={dashboardDesde}
              onChange={(e) => setDashboardDesde(e.target.value)}
              className="text-xs border rounded-md px-2 py-1"
              title="Desde"
            />
            <span className="text-xs text-gray-400">a</span>
            <input
              type="date"
              value={dashboardHasta}
              onChange={(e) => setDashboardHasta(e.target.value)}
              className="text-xs border rounded-md px-2 py-1"
              title="Hasta"
            />
            <button
              onClick={() => loadDashboard(periodoFacturacion, periodoResumenEmpresas, periodoResumenSolicitudes, periodoResumenClientes)}
              className="px-2 py-1 text-xs font-medium text-blue-700 bg-blue-50 rounded-md hover:bg-blue-100"
            >
              Aplicar
            </button>
            <button
              onClick={() => { setDashboardDesde(''); setDashboardHasta('') }}
              className="px-2 py-1 text-xs font-medium text-gray-600 bg-gray-100 rounded-md hover:bg-gray-200"
            >
              Limpiar
            </button>
          </div>
          <button
            onClick={loadDashboard}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-white border rounded-xl hover:bg-gray-50 transition-colors self-start sm:self-auto"
          >
            <RefreshCcw className="h-4 w-4" />
            Actualizar
          </button>
        </div>
      </div>

      {/* ── KPIs ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <KpiCard
          icon={Building2} label="Empresas" value={kpis.total_empresas} color="blue"
          description="Informes en el sistema"
          active={expandedKpi === 'empresas'}
          onClick={() => toggleKpi('empresas')}
        />
        <KpiCard icon={ClipboardList} label="Pendientes" value={kpis.solicitudes_pendientes || 0} color="amber"
          description="⚡ Tiempo real"
          active={expandedKpi === 'solicitudes'}
          onClick={() => toggleKpi('solicitudes')}
        />
        <KpiCard icon={Activity} label="En Proceso" value={kpis.solicitudes_en_proceso || 0} color="cyan"
          description="⚡ Tiempo real"
        />
        <KpiCard icon={FileText} label="Completadas" value={kpis.solicitudes_completadas_mes || 0} color="green"
          description="Este mes"
          active={expandedKpi === 'informes'}
          onClick={() => toggleKpi('informes')}
        />
        <KpiCard icon={TrendingUp} label="Score promedio" value={kpis.score_promedio} sub="/ 100" color="purple" />
        <KpiCard
          icon={Database} label="Facturación" value={fmtDual(kpis.facturacion_mes)} color="rose"
          description="Este mes"
        />
      </div>

      {/* ── Facturación Global ── */}
      {(data.facturas_proveedores || data.facturas_clientes) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Facturación a Clientes */}
          {data.facturas_proveedores && (
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
              <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-blue-500" />
                Facturación a Clientes
              </h3>
              <p className="text-xs text-gray-500 mb-3">
                {hasEurUsdRate ? `Tasa activa: 1 EUR = ${eurUsd.toFixed(6)} USD` : 'Tasa activa EUR/USD no disponible'}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-amber-50 rounded-lg p-3 text-center">
                  <div className="text-xl font-bold text-amber-600">{data.facturas_proveedores.pendientes}</div>
                  <div className="text-xs text-amber-700">Pendientes</div>
                  <div className="text-xs text-amber-500 mt-0.5">{fmtDual(data.facturas_proveedores.total_pendiente)}</div>
                </div>
                <div className="bg-blue-50 rounded-lg p-3 text-center">
                  <div className="text-xl font-bold text-blue-600">{data.facturas_proveedores.facturadas}</div>
                  <div className="text-xs text-blue-700">Facturadas</div>
                  <div className="text-xs text-blue-500 mt-0.5">{fmtDual(data.facturas_proveedores.total_facturado, data.facturas_proveedores.total_facturado_usd)}</div>
                </div>
                <div className="bg-green-50 rounded-lg p-3 text-center">
                  <div className="text-xl font-bold text-green-600">{data.facturas_proveedores.pagadas}</div>
                  <div className="text-xs text-green-700">Pagadas</div>
                  <div className="text-xs text-green-500 mt-0.5">{fmtDual(data.facturas_proveedores.total_pagado, data.facturas_proveedores.total_pagado_usd)}</div>
                </div>
                <div className="bg-emerald-50 rounded-lg p-3 text-center">
                  <div className="text-xl font-bold text-emerald-600">{fmtDual(data.facturas_proveedores.pagado_mes, data.facturas_proveedores.pagado_mes_usd)}</div>
                  <div className="text-xs text-emerald-700">Pagado este mes</div>
                </div>
              </div>
            </div>
          )}

          {/* Facturas Clientes Planes */}
          {data.facturas_clientes && (
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
              <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                <Receipt className="h-4 w-4 text-indigo-500" />
                Facturas Clientes Planes
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-amber-50 rounded-lg p-3 text-center">
                  <div className="text-xl font-bold text-amber-600">{data.facturas_clientes.pendientes}</div>
                  <div className="text-xs text-amber-700">Pendientes</div>
                  <div className="text-xs text-amber-500 mt-0.5">{fmtDual(data.facturas_clientes.total_pendiente)}</div>
                </div>
                <div className="bg-red-50 rounded-lg p-3 text-center">
                  <div className="text-xl font-bold text-red-600">{data.facturas_clientes.vencidas}</div>
                  <div className="text-xs text-red-700">Vencidas</div>
                </div>
                <div className="bg-green-50 rounded-lg p-3 text-center">
                  <div className="text-xl font-bold text-green-600">{data.facturas_clientes.pagadas}</div>
                  <div className="text-xs text-green-700">Pagadas</div>
                  <div className="text-xs text-green-500 mt-0.5">{fmtDual(data.facturas_clientes.total_pagado)}</div>
                </div>
                <div className="bg-emerald-50 rounded-lg p-3 text-center">
                  <div className="text-xl font-bold text-emerald-600">{fmtDual(data.facturas_clientes.pagado_mes)}</div>
                  <div className="text-xs text-emerald-700">Cobrado este mes</div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Panel expandible: Empresas por país ── */}
      {expandedKpi === 'empresas' && (data.empresas_por_pais || []).length > 0 && (
        <DetailPanel
          data={data.empresas_por_pais}
          title="Empresas por País — Click en un país para descargar"
          nameKey="pais"
          valueKey="cantidad"
          valueLabel="empresas"
          onClose={() => setExpandedKpi(null)}
          source="empresas"
        />
      )}

      {/* ── Panel expandible: Solicitudes Activas ── */}
      {expandedKpi === 'solicitudes' && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between px-4 sm:px-5 py-3 bg-amber-50 border-b border-amber-100 gap-3">
            <div>
              <h3 className="text-sm font-semibold text-gray-700">Solicitudes Activas (Pendientes + En Proceso)</h3>
              {solicitudesActivas && (
                <p className="text-xs text-gray-500 mt-0.5">
                  {solicitudesActivas.resumen?.pendiente || 0} pendientes · {solicitudesActivas.resumen?.en_proceso || 0} en proceso
                </p>
              )}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {/* Filtros */}
              <div className="flex items-center gap-1">
                <Filter className="h-3.5 w-3.5 text-gray-400" />
                <select
                  value={filtroEstado}
                  onChange={(e) => { setFiltroEstado(e.target.value); loadSolicitudesActivas(e.target.value, filtroPrioridad) }}
                  className="text-xs border rounded-lg px-2 py-1.5 bg-white focus:ring-1 focus:ring-amber-300"
                >
                  <option value="">Todo Estado</option>
                  <option value="pendiente">Pendiente</option>
                  <option value="en_proceso">En Proceso</option>
                </select>
                <select
                  value={filtroPrioridad}
                  onChange={(e) => { setFiltroPrioridad(e.target.value); loadSolicitudesActivas(filtroEstado, e.target.value) }}
                  className="text-xs border rounded-lg px-2 py-1.5 bg-white focus:ring-1 focus:ring-amber-300"
                >
                  <option value="">Toda Prioridad</option>
                  <option value="urgente">Urgente</option>
                  <option value="72h">72 Horas</option>
                  <option value="normal">Normal</option>
                </select>
              </div>
              {/* Descargas */}
              <div className="flex items-center gap-1 border-l pl-2 ml-1">
                <button
                  onClick={() => handleDownloadSolicitudes('csv')}
                  disabled={!!downloading}
                  className="flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-green-700 bg-green-50 rounded-lg hover:bg-green-100 transition-colors"
                  title="Descargar Excel"
                >
                  {downloading === 'sol-csv' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileSpreadsheet className="h-3.5 w-3.5" />}
                  <span className="hidden sm:inline">Excel</span>
                </button>
                <button
                  onClick={() => handleDownloadSolicitudes('pdf')}
                  disabled={!!downloading}
                  className="flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-red-700 bg-red-50 rounded-lg hover:bg-red-100 transition-colors"
                  title="Descargar PDF"
                >
                  {downloading === 'sol-pdf' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileDown className="h-3.5 w-3.5" />}
                  <span className="hidden sm:inline">PDF</span>
                </button>
              </div>
              <button onClick={() => setExpandedKpi(null)} className="p-1 rounded-lg hover:bg-amber-100 text-gray-400 ml-1">
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="p-4 sm:p-5">
            {loadingDetail ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-amber-500" />
              </div>
            ) : solicitudesActivas?.solicitudes?.length > 0 ? (
              <div className="space-y-2">
                {solicitudesActivas.solicitudes.map((sol, i) => (
                  <div key={i} className="flex items-center gap-3 p-3 rounded-lg bg-gray-50 hover:bg-amber-50 transition-colors">
                    <div className={`w-2 h-2 rounded-full flex-shrink-0 ${sol.estado === 'pendiente' ? 'bg-amber-500' : 'bg-blue-500'}`} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-medium text-gray-800 truncate">{sol.razon_social}</p>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                          sol.estado === 'pendiente' ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-700'
                        }`}>
                          {sol.estado === 'pendiente' ? 'Pendiente' : 'En Proceso'}
                        </span>
                        {sol.prioridad === 'urgente' && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-100 text-purple-700 font-medium">Urgente</span>
                        )}
                        {sol.prioridad === '72h' && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-orange-100 text-orange-700 font-medium">72 Horas</span>
                        )}
                      </div>
                      <p className="text-xs text-gray-500">
                        {sol.cuit} · {sol.solicitado_por} · {sol.dias_pendiente > 0 ? `hace ${sol.dias_pendiente} días` : 'hoy'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-center text-gray-400 py-8">No hay solicitudes activas</p>
            )}
          </div>
        </div>
      )}

      {/* ── Panel expandible: Informes del Mes ── */}
      {expandedKpi === 'informes' && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between px-4 sm:px-5 py-3 bg-green-50 border-b border-green-100 gap-3">
            <div>
              <h3 className="text-sm font-semibold text-gray-700">Informes Completados {informesMes?.periodo || 'Este Mes'}</h3>
              {informesMes && (
                <p className="text-xs text-gray-500 mt-0.5">
                  {informesMes.total} informes · {informesMes.empresas_nuevas || 0} empresas nuevas · {informesMes.empresas_actualizadas || 0} actualizadas
                </p>
              )}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {/* Filtros de fecha */}
              <div className="flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-gray-400" />
                <input
                  type="date"
                  value={filtroDesde}
                  onChange={(e) => setFiltroDesde(e.target.value)}
                  className="text-xs border rounded-lg px-2 py-1.5 bg-white focus:ring-1 focus:ring-green-300 w-[115px]"
                  placeholder="Desde"
                />
                <span className="text-gray-400 text-xs">a</span>
                <input
                  type="date"
                  value={filtroHasta}
                  onChange={(e) => setFiltroHasta(e.target.value)}
                  className="text-xs border rounded-lg px-2 py-1.5 bg-white focus:ring-1 focus:ring-green-300 w-[115px]"
                  placeholder="Hasta"
                />
                <button
                  onClick={() => loadInformesMes(filtroDesde, filtroHasta)}
                  className="px-2 py-1.5 text-xs font-medium text-green-700 bg-green-100 rounded-lg hover:bg-green-200 transition-colors"
                >
                  Buscar
                </button>
              </div>
              {/* Descargas */}
              <div className="flex items-center gap-1 border-l pl-2 ml-1">
                <button
                  onClick={() => handleDownloadInformes('csv')}
                  disabled={!!downloading}
                  className="flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-green-700 bg-green-50 rounded-lg hover:bg-green-100 transition-colors"
                  title="Descargar Excel"
                >
                  {downloading === 'inf-csv' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileSpreadsheet className="h-3.5 w-3.5" />}
                  <span className="hidden sm:inline">Excel</span>
                </button>
                <button
                  onClick={() => handleDownloadInformes('pdf')}
                  disabled={!!downloading}
                  className="flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-red-700 bg-red-50 rounded-lg hover:bg-red-100 transition-colors"
                  title="Descargar PDF"
                >
                  {downloading === 'inf-pdf' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileDown className="h-3.5 w-3.5" />}
                  <span className="hidden sm:inline">PDF</span>
                </button>
              </div>
              <button onClick={() => setExpandedKpi(null)} className="p-1 rounded-lg hover:bg-green-100 text-gray-400 ml-1">
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="p-4 sm:p-5">
            {loadingDetail ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-green-500" />
              </div>
            ) : informesMes?.informes?.length > 0 ? (
              <div className="space-y-2">
                {informesMes.informes.map((inf, i) => (
                  <div key={i} className="flex items-center gap-3 p-3 rounded-lg bg-gray-50 hover:bg-green-50 transition-colors">
                    <div className="w-2 h-2 rounded-full flex-shrink-0 bg-green-500" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-gray-800 truncate">{inf.razon_social}</p>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-green-100 text-green-700 font-medium">
                          {inf.tipo_informe || 'Standard'}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500">
                        {inf.cuit} · {inf.solicitado_por} · {inf.created_at ? new Date(inf.created_at).toLocaleDateString() : ''}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-center text-gray-400 py-8">No hay informes completados en este período</p>
            )}
          </div>
        </div>
      )}

      {/* ── Fila 1: Empresas por país + Solicitudes por estado ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        <ChartCard
          title={`Empresas por País (${RESUMEN_LABELS[periodoResumenEmpresas] || 'Últimos 6 meses'})`}
          headerRight={
            <div className="flex items-center gap-2">
              <button
                onClick={() => openDashboardDetalle('empresas_pais', 'Detalle de Empresas por País', {})}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-blue-700 bg-blue-50 rounded-md hover:bg-blue-100"
                title="Ver detalle"
              >
                Ver detalle
              </button>
              <button
                onClick={() => exportDashboardDetalle('empresas_pais', {}, 'empresas_por_pais')}
                disabled={dashboardDetalleExporting}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-green-700 bg-green-50 rounded-md hover:bg-green-100 disabled:opacity-60"
                title="Descargar Excel"
              >
                {dashboardDetalleExporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileSpreadsheet className="h-3.5 w-3.5" />}
                Excel
              </button>
              <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-0.5">
                {PERIODOS_RESUMEN.map(opt => (
                  <button
                    key={opt.value}
                    onClick={() => handlePeriodoEmpresasChange(opt.value)}
                    className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors ${
                      periodoResumenEmpresas === opt.value
                        ? 'bg-white text-blue-700 shadow-sm'
                        : 'text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          }
        >
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.empresas_por_pais || []} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                <XAxis type="number" tick={{ fontSize: 12 }} />
                <YAxis dataKey="pais" type="category" width={110} tick={{ fontSize: 11 }} />
                <Tooltip content={<EmpresasPaisTooltip />} />
                <Bar
                  dataKey="cantidad"
                  name="Empresas"
                  radius={[0, 6, 6, 0]}
                  onClick={(row) => {
                    if (row?.pais) {
                      openDashboardDetalle('empresas_pais', `Empresas por país: ${row.pais}`, { pais: row.pais })
                    }
                  }}
                  style={{ cursor: 'pointer' }}
                >
                  {(data.empresas_por_pais || []).map((_, i) => (
                    <Cell key={i} fill={COLORS_PIE[i % COLORS_PIE.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="pt-2 border-t mt-3 flex justify-between text-sm">
            <span className="text-gray-500">Total {RESUMEN_LABELS[periodoResumenEmpresas]?.toLowerCase() || 'período'}</span>
            <span className="font-bold">{(data.empresas_por_pais || []).reduce((a, b) => a + (b.cantidad || 0), 0)}</span>
          </div>
        </ChartCard>

        <ChartCard
          title={`Solicitudes ${RESUMEN_LABELS[periodoResumenSolicitudes] || 'Últimos 6 meses'} ⚡`}
          headerRight={
            <div className="flex items-center gap-2">
              <button
                onClick={() => openDashboardDetalle('solicitudes', 'Detalle de Solicitudes (todos los estados)', {})}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-blue-700 bg-blue-50 rounded-md hover:bg-blue-100"
                title="Ver detalle"
              >
                Ver detalle
              </button>
              <button
                onClick={() => exportDashboardDetalle('solicitudes', {}, 'solicitudes')}
                disabled={dashboardDetalleExporting}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-green-700 bg-green-50 rounded-md hover:bg-green-100 disabled:opacity-60"
                title="Descargar Excel"
              >
                {dashboardDetalleExporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileSpreadsheet className="h-3.5 w-3.5" />}
                Excel
              </button>
              <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-0.5">
                {PERIODOS_RESUMEN.map(opt => (
                  <button
                    key={opt.value}
                    onClick={() => handlePeriodoSolicitudesChange(opt.value)}
                    className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors ${
                      periodoResumenSolicitudes === opt.value
                        ? 'bg-white text-blue-700 shadow-sm'
                        : 'text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          }
        >
          <div className="h-64">
            {solicitudesEstados.length > 0 ? (
              <div className="flex h-full flex-col pt-2">
                <div className="max-h-48 flex-1 space-y-3 overflow-y-auto pr-1">
                  {filasSolicitudes.map(item => {
                    const estado = item.estado
                    const cantidad = Number(item.cantidad || 0)
                    const label = ESTADO_LABELS[estado]
                      || (estado
                        ? String(estado).replace(/_/g, ' ').replace(/^\w/, letra => letra.toUpperCase())
                        : 'Sin estado')
                    const porcentaje = totalSolicitudesPeriodo
                      ? (cantidad / totalSolicitudesPeriodo * 100).toFixed(0)
                      : 0
                    const fila = (
                      <div className="flex w-full items-center gap-3 px-1 py-1 text-left">
                        <div className="w-24 shrink-0 truncate text-xs font-medium text-gray-600" title={label}>{label}</div>
                        <div className="relative h-8 flex-1 overflow-hidden rounded-lg bg-gray-100">
                          <div
                            className="h-full rounded-lg transition-all duration-500"
                            style={{ width: `${Math.max(porcentaje, 2)}%`, backgroundColor: ESTADO_COLORS[estado] || '#9ca3af' }}
                          />
                          <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-gray-700">
                            {cantidad}
                          </span>
                        </div>
                      </div>
                    )

                    return estadosConDetalle.includes(estado) ? (
                      <button
                        key={estado || 'sin_estado'}
                        type="button"
                        onClick={() => openDashboardDetalle('solicitudes', `Solicitudes ${label}`, { estado })}
                        className="w-full rounded-lg text-left hover:bg-gray-50"
                      >
                        {fila}
                      </button>
                    ) : (
                      <div key={estado || 'sin_estado'}>{fila}</div>
                    )
                  })}
                </div>
                <div className="pt-2 border-t mt-3 flex justify-between text-sm">
                  <span className="text-gray-500">Total {RESUMEN_LABELS[periodoResumenSolicitudes]?.toLowerCase() || 'período'}</span>
                  <span className="font-bold">{totalSolicitudesPeriodo}</span>
                </div>
              </div>
            ) : (
              <div className="h-full flex items-center justify-center text-gray-400 text-sm">
                Sin solicitudes en el período
              </div>
            )}
          </div>
        </ChartCard>
      </div>

      {/* ── Fila 2: Top Clientes + Facturación mensual ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        <ChartCard
          title={`Top 5 Clientes (${RESUMEN_LABELS[periodoResumenClientes] || 'Últimos 6 meses'})`}
          headerRight={
            <div className="flex items-center gap-2">
              <button
                onClick={() => openDashboardDetalle('top_clientes', 'Detalle de Top Clientes', {})}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-blue-700 bg-blue-50 rounded-md hover:bg-blue-100"
                title="Ver detalle"
              >
                Ver detalle
              </button>
              <button
                onClick={() => exportDashboardDetalle('top_clientes', {}, 'top_clientes')}
                disabled={dashboardDetalleExporting}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-green-700 bg-green-50 rounded-md hover:bg-green-100 disabled:opacity-60"
                title="Descargar Excel"
              >
                {dashboardDetalleExporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileSpreadsheet className="h-3.5 w-3.5" />}
                Excel
              </button>
              <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-0.5">
                {PERIODOS_RESUMEN.map(opt => (
                  <button
                    key={opt.value}
                    onClick={() => handlePeriodoClientesChange(opt.value)}
                    className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors ${
                      periodoResumenClientes === opt.value
                        ? 'bg-white text-blue-700 shadow-sm'
                        : 'text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          }
        >
          <div className="h-64">
            {(data.top_clientes || []).length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.top_clientes} layout="vertical" margin={{ left: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                  <XAxis type="number" tick={{ fontSize: 12 }} />
                  <YAxis dataKey="cliente" type="category" width={100} tick={{ fontSize: 11 }} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar
                    dataKey="solicitudes"
                    name="Solicitudes"
                    fill="#8b5cf6"
                    radius={[0, 6, 6, 0]}
                    onClick={(row) => {
                      if (row?.cliente) {
                        openDashboardDetalle('top_clientes', `Detalle cliente: ${row.cliente}`, { cliente: row.cliente })
                      }
                    }}
                    style={{ cursor: 'pointer' }}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-gray-400 text-sm">
                Sin datos de clientes
              </div>
            )}
          </div>
          {(data.top_clientes || []).length > 0 && (
            <div className="pt-2 border-t mt-3 flex justify-between text-sm">
              <span className="text-gray-500">Total solicitudes {RESUMEN_LABELS[periodoResumenClientes]?.toLowerCase() || 'período'}</span>
              <span className="font-bold">{(data.top_clientes || []).reduce((a, b) => a + (b.solicitudes || 0), 0)}</span>
            </div>
          )}
        </ChartCard>

        <div className="bg-white rounded-xl border p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-semibold text-gray-700">Facturación</h3>
              <p className="text-[10px] text-gray-400">Fecha de facturación · estados Facturada y Pagada</p>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-0.5" role="group" aria-label="Período de facturación">
                {[
                  { value: 1, label: '1M' },
                  { value: 3, label: '3M' },
                  { value: 6, label: '6M' },
                  { value: 12, label: '1A' },
                ].map(opt => (
                  <button
                    key={opt.value}
                    onClick={() => handlePeriodoChange(opt.value)}
                    aria-pressed={periodoFacturacion === opt.value}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                      periodoFacturacion === opt.value
                        ? 'bg-white text-green-700 shadow-sm'
                        : 'text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-0.5" role="group" aria-label="Moneda del gráfico">
                {['EUR', 'USD'].map(moneda => (
                  <button
                    key={moneda}
                    onClick={() => setMonedaFacturacion(moneda)}
                    aria-pressed={monedaFacturacion === moneda}
                    title={`Tasa aplicada: 1 EUR = ${Number(eurUsd).toFixed(4)} USD`}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                      monedaFacturacion === moneda
                        ? 'bg-white text-green-700 shadow-sm'
                        : 'text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    {moneda}
                  </button>
                ))}
              </div>
              <span className="text-[10px] text-gray-400">1 EUR = {Number(eurUsd).toFixed(4)} USD</span>
            </div>
          </div>
          <div className="h-64">
            {tieneFacturacion ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={facturacionPorMes} margin={{ top: 5, right: 10 }}>
                  <defs>
                    <linearGradient id="gradFact" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                  <XAxis dataKey="mes" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 12 }} tickFormatter={v => `${monedaFacturacion === 'USD' ? '$' : '€'}${v}`} />
                  <Tooltip content={({ active, payload, label }) => {
                    if (!active || !payload?.length) return null
                    const point = payload[0]?.payload
                    return (
                      <div className="bg-white rounded-lg shadow-lg border px-3 py-2 text-xs">
                        <p className="font-medium text-gray-700">{label}</p>
                        <p className="text-green-600">Facturación {monedaFacturacion}: <span className="font-bold">{monedaFacturacion === 'USD' ? '$' : '€'}{Number(point?.facturacion || 0).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span></p>
                        <p className="text-gray-500">Facturas: {point?.facturas}</p>
                      </div>
                    )
                  }} />
                  <Area type="monotone" dataKey="facturacion" name={`Facturación ${monedaFacturacion}`} stroke="#10b981" fill="url(#gradFact)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-gray-400 text-sm">
                Sin datos de facturación
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Fila 4: Tendencia empresas + Actividad sistema ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        <ChartCard
          title={`Empresas ingresadas — ${periodoTendenciaLabel}`}
          headerRight={controlesTendencia('empresas_tendencia', 'Detalle de empresas ingresadas', 'empresas_ingresadas')}
        >
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.empresas_por_mes || []} margin={{ top: 5, right: 10 }}>
                <defs>
                  <linearGradient id="gradEmp" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                <XAxis dataKey="mes" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip content={<CustomTooltip />} />
                <Area type="monotone" dataKey="cantidad" name="Empresas" stroke="#10b981" fill="url(#gradEmp)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title={`Actividad del sistema — ${periodoTendenciaLabel}`}
          headerRight={controlesTendencia('actividad_diaria', 'Actividad diaria del sistema', 'actividad_sistema')}
        >
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.actividad_diaria || []} margin={{ top: 5, right: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                <XAxis dataKey="dia" tick={{ fontSize: 10 }} tickFormatter={d => d.slice(5)} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip content={<CustomTooltip />} />
                <Line type="monotone" dataKey="acciones" name="Acciones" stroke="#f59e0b" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* ── Fila 5: Actividad usuarios ── */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6">
        <ChartCard
          title={`Actividad por Usuario — ${periodoTendenciaLabel}`}
          headerRight={controlesTendencia('actividad_usuarios', 'Actividad por usuario', 'actividad_por_usuario')}
        >
          {(data.actividad_usuarios || []).length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.actividad_usuarios} layout="vertical" margin={{ left: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                  <XAxis type="number" tick={{ fontSize: 12 }} />
                  <YAxis dataKey="username" type="category" width={90} tick={{ fontSize: 11 }} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="acciones" name="Acciones" fill="#06b6d4" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-gray-400 text-sm">
              Sin actividad registrada
            </div>
          )}
        </ChartCard>
      </div>

      {/* ── Descargas traducidas y resumen anual ── */}
      <div className="space-y-4 sm:space-y-6">
        <ChartCard
          title={`Descargas registradas — ${translationPeriodLabel}`}
          headerRight={
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={loadTranslationDownloads}
                disabled={translationLoading}
                className="rounded-lg border border-gray-200 bg-white p-1.5 text-gray-500 hover:bg-gray-50 disabled:opacity-50"
                title="Actualizar descargas traducidas"
                aria-label="Actualizar descargas traducidas"
              >
                <RefreshCcw className={`h-3.5 w-3.5 ${translationLoading ? 'animate-spin' : ''}`} />
              </button>
              <select
                aria-label="Filtrar por año"
                value={selectedTranslationYear}
                onChange={event => setTranslationYearFilter(event.target.value)}
                className="rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-xs text-gray-700"
              >
                {TRANSLATION_YEARS.map(year => <option key={year} value={year}>{year}</option>)}
              </select>
              <select
                aria-label="Filtrar por mes"
                value={translationMonthFilter}
                onChange={event => setTranslationMonthFilter(event.target.value)}
                className="rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-xs text-gray-700"
              >
                <option value="all">Todos los meses</option>
                {MONTH_FULL_LABELS.map((month, index) => (
                  <option key={month} value={String(index + 1).padStart(2, '0')}>{month}</option>
                ))}
              </select>
            </div>
          }
        >
          <p className="text-xs text-gray-400 mb-3">
            Clientes: 9009, 9055, 9063 y 9004. Cada descarga se cuenta por cliente e idioma (alemán o inglés); el cliente se resuelve por solicitud, aunque descargue un analista.
          </p>
          {translationError && (
            <p role="alert" className="mb-2 text-xs text-red-600">
              Error al cargar métricas: {translationError}
            </p>
          )}
          {translationLoading && translationDownloads.length === 0 ? (
            <div className="h-64 flex items-center justify-center gap-2 text-gray-400 text-sm">
              <Loader2 className="h-4 w-4 animate-spin" />
              Cargando descargas traducidas…
            </div>
          ) : translationError && translationDownloads.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-gray-500 text-sm">
              No se pudieron cargar las métricas. Usa el botón de actualizar para reintentar.
            </div>
          ) : translationChartRows.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={translationChartRows} margin={{ top: 5, right: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                  <XAxis dataKey="mes" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip content={<CustomTooltip />} />
                  {TRANSLATION_SERIES.map(series => (
                    <Bar
                      key={series.dataKey}
                      dataKey={series.dataKey}
                      name={series.name}
                      fill={series.color}
                      radius={[4, 4, 0, 0]}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-gray-400 text-sm">
              Sin registros de descarga traducida en el período
            </div>
          )}
          <p className="text-[10px] text-amber-700 mt-2">
            Descargas fuera de estos clientes o sin asociación: {translationUnassociatedCount.toLocaleString()}
          </p>
        </ChartCard>

        <ChartCard title={`Resumen — ${translationPeriodLabel}`}>
          <div className="space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
              <div className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-2">
                <p className="text-[11px] font-medium text-blue-700">Promedio mensual</p>
                <p className="text-xl font-bold text-blue-900">
                  {translationMonthlyAverage.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  <span className="ml-1 text-xs font-medium">descargas</span>
                </p>
              </div>
              <div className="rounded-lg border border-indigo-100 bg-indigo-50 px-3 py-2">
                <p className="text-[11px] font-medium text-indigo-700">Total acumulado del año</p>
                <p className="text-xl font-bold text-indigo-900">
                  {translationYearTotal.toLocaleString('es-AR')}
                  <span className="ml-1 text-xs font-medium">descargas</span>
                </p>
                <p className="text-[10px] text-indigo-700">Clientes seleccionados · alemán e inglés</p>
              </div>
            </div>
            {TRANSLATION_CLIENTS.map(client => {
              const clientRows = translationDownloads.filter(
                row => Number(row.cliente_id) === client.id
              )
              const clientInfo = clientRows.find(row => row.cliente_encontrado)

              return (
                <div key={client.id} className="border-b last:border-b-0 pb-2 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-gray-800 truncate">
                      {clientInfo?.cliente || `Cliente #${client.id}`}
                    </p>
                    <span className="text-[10px] text-gray-500 flex-shrink-0">
                      #{client.id}{clientInfo?.referencia ? ` · Abono ${clientInfo.referencia}` : ''}
                    </span>
                  </div>
                  {clientRows.length > 0 && !clientRows.some(row => row.cliente_encontrado) && (
                    <p className="text-[10px] text-amber-600 mt-1">No se encontró este usuario en la base.</p>
                  )}
                  <div className="space-y-1 mt-1">
                    {TRANSLATION_LANGUAGES.map(language => {
                      const stats = getTranslationClientStats(
                        translationDownloads,
                        client.id,
                        language.code,
                        selectedTranslationYear,
                        translationMonthFilter
                      )
                      const trend = stats?.trend
                      const trendClass = trend > 0
                        ? 'text-green-600'
                        : trend < 0 ? 'text-red-600' : 'text-gray-500'
                      const trendText = trend === null || trend === undefined
                        ? 'Sin mes anterior'
                        : `${trend > 0 ? '+' : ''}${trend} vs. ${formatReportMonth(stats.trend_month)}`

                      return (
                        <div key={language.code} className="grid grid-cols-2 sm:grid-cols-5 items-center gap-x-3 gap-y-0.5 rounded bg-gray-50 px-2 py-1 text-[11px]">
                          <p className="font-semibold text-gray-700">{language.label}</p>
                          <p className="text-gray-500">
                            Total: <strong className="text-gray-700">{(stats?.total || 0).toLocaleString()}</strong>
                          </p>
                          <p className="text-gray-500">
                            Máx.: <strong className="text-gray-700">{Number(stats?.max?.informes || 0)}</strong>
                            <span className="ml-1 text-gray-400">{stats ? formatReportMonth(stats.max.mes) : '—'}</span>
                          </p>
                          <p className="text-gray-500">
                            Mín.: <strong className="text-gray-700">{Number(stats?.min?.informes || 0)}</strong>
                            <span className="ml-1 text-gray-400">{stats ? formatReportMonth(stats.min.mes) : '—'}</span>
                          </p>
                          <p className={`col-span-2 sm:col-span-1 font-medium ${trendClass}`}>Tendencia: {trendText}</p>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
          <p className="text-[10px] text-gray-400 mt-3">
            Métricas separadas por idioma; la tendencia compara con el mes anterior.
          </p>
        </ChartCard>

      </div>

      <DashboardDetalleModal
        open={dashboardDetalleOpen}
        title={dashboardDetalleTitle}
        tipo={dashboardDetalleTipo}
        rows={dashboardDetalleRows}
        page={dashboardDetallePage}
        onChangePage={setDashboardDetallePage}
        loading={dashboardDetalleLoading}
        exporting={dashboardDetalleExporting}
        desde={dashboardDetalleDesde}
        hasta={dashboardDetalleHasta}
        onChangeDesde={setDashboardDetalleDesde}
        onChangeHasta={setDashboardDetalleHasta}
        onApplyFiltro={() => openDashboardDetalle(
          dashboardDetalleTipo,
          dashboardDetalleTitle,
          dashboardDetalleFiltros,
          { desde: dashboardDetalleDesde, hasta: dashboardDetalleHasta }
        )}
        onClearFiltro={() => {
          setDashboardDetalleDesde('')
          setDashboardDetalleHasta('')
          openDashboardDetalle(
            dashboardDetalleTipo,
            dashboardDetalleTitle,
            dashboardDetalleFiltros,
            { desde: '', hasta: '' }
          )
        }}
        onClose={() => setDashboardDetalleOpen(false)}
        onExport={() => exportDashboardDetalle(
          dashboardDetalleTipo,
          {
            ...dashboardDetalleFiltros,
            ...(dashboardDetalleDesde ? { desde: dashboardDetalleDesde } : {}),
            ...(dashboardDetalleHasta ? { hasta: dashboardDetalleHasta } : {}),
          },
          `detalle_${dashboardDetalleTipo}`
        )}
      />
    </div>
  )
}
