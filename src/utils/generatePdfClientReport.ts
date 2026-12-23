import type { Order } from '@/types'
import { XIGNUX_LOGO_LIGHT, XIGNUX_LOGO_BASE64 } from './logoBase64Light'
import { resolveMediaUrl, getMateriales } from '@/data/db'
import { getConsumption } from '@/pages/Entrada/utils/entradaCalculations'
import { formatArgDate, formatArgDateTime, getArgTodayIsoDate } from './dateTime'
import { batchOptimizePdfThumbnails } from './pdfImageOptimizer'
import { escapeHtml } from './htmlEscape'

const KNOWN_MATERIALS: Record<string, string> = {
    'VV': 'Vinilo Vehicular (VV)',
    'VVP': 'Vinilo Vehicular Promocional (VVP)',
    'FL': 'Lona Frontlight 13oz (FL)',
    'BL': 'Lona Backlight 15oz (BL)',
    'BO': 'Lona Blackout Doble Faz (BO)',
    'MESH': 'Lona Mesh Microperforada (MESH)',
    'MIC': 'Vinilo Microperforado (MIC)',
    'ESM': 'Vinilo Esmerilado (ESM)',
    'TRANS': 'Vinilo Transparente (TRANS)',
    'POLY': 'Lienzo Polycanvas (POLY)',
    'PAPEL': 'Papel Fotográfico (PAPEL)'
}

export interface ClientReportOptions {
    clienteNombre: string;
    clienteEmpresa?: string;
    clienteTelefono?: string;
    clienteEmail?: string;
    fechaDesde?: string;
    fechaHasta?: string;
    estadoFiltro?: string;
    categoriaFiltro?: string;
    materialFiltro?: string;
    tituloReporte?: string;
    mode?: 'detallado' | 'simplificado';
}

export async function generatePdfClientReport(orders: Order[], options: ClientReportOptions) {
    const printWindow = window.open('', '_blank')
    if (!printWindow) {
        alert('Por favor permite las ventanas emergentes (popups) para generar el PDF del reporte.')
        return
    }

    // Mostrar pantalla de carga rápida mientras se optimiza la resolución
    printWindow.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
            <title>Optimizando Reporte PDF...</title>
            <style>
                body { margin:0; height:100vh; display:flex; flex-direction:column; align-items:center; justify-content:center; background:#1e2433; color:#f8fafc; font-family:sans-serif; }
                .spinner { width:38px; height:38px; border:4px solid #334155; border-top-color:#38bdf8; border-radius:50%; animation:spin 0.8s linear infinite; }
                @keyframes spin { to { transform: rotate(360deg); } }
            </style>
        </head>
        <body>
            <div class="spinner"></div>
            <p style="margin-top:14px; font-weight:600; font-size:13.5px; letter-spacing:0.3px;">Optimizando resolución de miniaturas y preparando PDF...</p>
        </body>
        </html>
    `)

    const fechaEmision = formatArgDateTime(new Date())

    const clienteNombre = options.clienteNombre || 'Todos los Clientes'
    const tituloReporte = options.tituloReporte || 'ESTADO DE CUENTA Y REPORTES DE TRABAJOS'
    const isSimplified = options.mode === 'simplificado'
    const pdfFilename = `Reporte_Cliente_${clienteNombre.replace(/[^a-zA-Z0-9]/g, '_')}_${getArgTodayIsoDate()}.pdf`

    const formatCurrency = (val: number) => {
        return `$${val.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    }

    const allMaterials = getMateriales() || []

    const getMaterialDetails = (matRaw?: string) => {
        const raw = (matRaw || '').trim()
        if (!raw || raw === '-') {
            return { code: 'VAR', name: 'Material Varios / Sin especificar' }
        }
        const found = allMaterials.find(m => 
            m.codigo.toLowerCase() === raw.toLowerCase() || 
            (m.descripcion && m.descripcion.toLowerCase() === raw.toLowerCase())
        )
        if (found) {
            return { code: found.codigo, name: `${found.descripcion} (${found.codigo})` }
        }
        const upper = raw.toUpperCase()
        if (KNOWN_MATERIALS[upper]) {
            return { code: upper, name: KNOWN_MATERIALS[upper] }
        }
        return { code: upper, name: raw }
    }

    const calculateOrderMl = (order: Order): number => {
        if (order.precioDetalle?.consumoML !== undefined && Number(order.precioDetalle.consumoML) > 0) {
            return Number(order.precioDetalle.consumoML)
        }
        if (order.consumoEstimado !== undefined && Number(order.consumoEstimado) > 0) {
            return Number(order.consumoEstimado)
        }
        const w = Number(order.ancho) || 0
        const h = Number(order.alto) || 0
        const c = Math.max(1, Number(order.copias) || 1)
        if (w <= 0 || h <= 0) return 0

        if (order.precioDetalle?.rotated === true) {
            return Math.round(w * c * 100) / 100
        }
        if (order.precioDetalle?.rotated === false) {
            return Math.round(h * c * 100) / 100
        }
        // Heurística de avance en rollo (útil estándar 1.515m)
        if (w <= 1.515 && h <= 1.515) {
            return Math.round(Math.min(w, h) * c * 100) / 100
        } else if (w <= 1.515) {
            return Math.round(h * c * 100) / 100
        } else if (h <= 1.515) {
            return Math.round(w * c * 100) / 100
        } else {
            return Math.round(Math.max(w, h) * c * 100) / 100
        }
    }

    // Financial calculations
    let totalGeneral = 0
    let totalSena = 0
    let totalSaldo = 0

    const mappedRows = orders.map(order => {
        const total = Number(order.total || order.subtotal || 0)
        
        // Exact deposit tracking: use actual recorded sena/deposit
        const sena = Number(order.sena ?? order.senaMonto ?? (order as any).sena_monto ?? 0)
        const saldo = order.saldoPendiente !== undefined ? Number(order.saldoPendiente) : Math.max(0, total - sena)

        totalGeneral += total
        totalSena += sena
        totalSaldo += saldo

        const otDisplay = order.ot || `OT-${order.id}`
        const fecha = order.createdAt ? formatArgDate(order.createdAt) : '-'
        
        let desc = (order.nombreTarea || order.observaciones || '').trim()
        if (!desc || desc.startsWith('Proyecto #') || desc.startsWith('Proyecto OT-')) {
            desc = order.material || 'Trabajo de Impresión'
        }
        if (order.ancho && order.alto) {
            desc += ` (${Number(order.ancho).toFixed(2)}x${Number(order.alto).toFixed(2)}m)`
        }

        const statusLabel = order.status === 'diseno' || order.status === 'preorden' ? 'Diseño' :
                           order.status === 'orden' ? 'En Impresión' :
                           order.status === 'impreso' || order.status === 'post' ? 'Impreso' :
                           order.status === 'entregado' || order.status === 'finalizado' ? 'Entregado' : order.status

        // Resolve primary thumbnail for table row
        let thumbUrl = ''
        if (order.imgMetadata?.thumbnailUrl) {
            thumbUrl = resolveMediaUrl(order.imgMetadata.thumbnailUrl)
        } else if (order.archivos && order.archivos.length > 0) {
            const firstFile = order.archivos[0]
            const ext = firstFile.split('.').pop()?.toLowerCase() || ''
            if (['jpg', 'jpeg', 'png', 'webp', 'svg', 'gif', 'bmp', 'tiff', 'tif'].includes(ext)) {
                thumbUrl = resolveMediaUrl(firstFile)
            }
        }

        // Collect all artwork files for the full visual gallery
        const files: { url: string; fileName: string }[] = []
        if (order.archivos && order.archivos.length > 0) {
            order.archivos.forEach((f, fIdx) => {
                const fOrig = order.archivosOriginales?.[fIdx] || f.split('/').pop() || `Pieza ${fIdx + 1}`
                files.push({ url: resolveMediaUrl(f), fileName: fOrig })
            })
        } else if (thumbUrl) {
            files.push({ url: thumbUrl, fileName: order.archivosOriginales?.[0] || 'Archivo cargado' })
        }

        const matInfo = getMaterialDetails(order.material)
        const w = Number(order.ancho) || 0
        const h = Number(order.alto) || 0
        const copias = Math.max(1, Number(order.copias) || 1)
        const cons = getConsumption(order, allMaterials)
        const linearMeters = cons.unit === 'ml' && cons.value > 0 ? cons.value : calculateOrderMl(order)
        const bobinaWidth = cons.bobina || (order.bobinaAsignada ? Number(order.bobinaAsignada).toFixed(2) : null)
        const m2 = Math.round(w * h * copias * 100) / 100

        return {
            ot: otDisplay,
            fecha,
            desc,
            material: order.material || '-',
            materialCode: matInfo.code,
            materialName: matInfo.name,
            bobina: bobinaWidth,
            copias,
            linearMeters,
            m2,
            status: statusLabel,
            rawStatus: order.status,
            thumbUrl,
            files,
            fileName: order.archivosOriginales?.[0] || '',
            total,
            sena,
            saldo
        }
    })

    // Sumatoria de metros lineales y metros cuadrados por material + ancho de bobina
    interface MaterialSummary {
        code: string;
        name: string;
        bobina: string | null;
        ordenesCount: number;
        copiasCount: number;
        totalLinearMeters: number;
        totalM2: number;
    }
    const materialSummaryMap: Record<string, MaterialSummary> = {}
    let totalMlSum = 0
    let totalM2Sum = 0
    let totalCopiasSum = 0

    mappedRows.forEach(row => {
        const key = `${row.materialCode || 'VAR'}|${row.bobina || ''}`
        if (!materialSummaryMap[key]) {
            materialSummaryMap[key] = {
                code: row.materialCode || 'VAR',
                name: row.materialName,
                bobina: row.bobina,
                ordenesCount: 0,
                copiasCount: 0,
                totalLinearMeters: 0,
                totalM2: 0
            }
        }
        materialSummaryMap[key].ordenesCount += 1
        materialSummaryMap[key].copiasCount += row.copias
        materialSummaryMap[key].totalLinearMeters += row.linearMeters
        materialSummaryMap[key].totalM2 += row.m2

        totalMlSum += row.linearMeters
        totalM2Sum += row.m2
        totalCopiasSum += row.copias
    })

    const materialSummaries = Object.values(materialSummaryMap).sort((a, b) => {
        const nameCmp = a.name.localeCompare(b.name)
        if (nameCmp !== 0) return nameCmp
        return (parseFloat(a.bobina || '0') || 0) - (parseFloat(b.bobina || '0') || 0)
    })

    // Flatten all artwork pieces across all orders for the visual gallery
    interface GalleryPiece {
        ot: string;
        desc: string;
        url: string;
        fileName: string;
    }
    const galleryPieces: GalleryPiece[] = []
    mappedRows.forEach(row => {
        if (row.files && row.files.length > 0) {
            row.files.forEach(f => {
                galleryPieces.push({
                    ot: row.ot,
                    desc: row.desc,
                    url: f.url,
                    fileName: f.fileName
                })
            })
        } else if (row.thumbUrl) {
            galleryPieces.push({
                ot: row.ot,
                desc: row.desc,
                url: row.thumbUrl,
                fileName: row.fileName || 'Archivo'
            })
        }
    })

    // Optimizar resolución física de todas las miniaturas en lote con timeout generoso y concurrencia controlada
    const allUrlsToOptimize = [
        ...mappedRows.map(r => r.thumbUrl),
        ...galleryPieces.map(g => g.url)
    ]
    const optimizedUrls = await batchOptimizePdfThumbnails(
        allUrlsToOptimize,
        { maxWidth: 320, maxHeight: 320, quality: 0.72, timeoutMs: 8000 }
    )
    const optimizedLogo = XIGNUX_LOGO_LIGHT

    // Reemplazar URLs en las filas de la tabla
    mappedRows.forEach((row, idx) => {
        if (optimizedUrls[idx]) {
            row.thumbUrl = optimizedUrls[idx]
        }
    })

    // Reemplazar URLs en las piezas de la galería
    const galleryOffset = mappedRows.length
    galleryPieces.forEach((piece, idx) => {
        const opt = optimizedUrls[galleryOffset + idx]
        if (opt) {
            piece.url = opt
        }
        if (!piece.url || piece.url.startsWith('data:image/svg+xml')) {
            const matchingRow = mappedRows.find(r => r.ot === piece.ot)
            if (matchingRow?.thumbUrl && !matchingRow.thumbUrl.startsWith('data:image/svg+xml')) {
                piece.url = matchingRow.thumbUrl
            }
        }
    })


    const htmlContent = `
        <!DOCTYPE html>
        <html lang="es">
        <head>
            <meta charset="utf-8">
            <title>${escapeHtml(pdfFilename)}</title>
            <style>
                @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');

                @page {
                    size: A4 portrait;
                    margin: 0;
                }

                * { box-sizing: border-box; font-family: 'DM Sans', system-ui, -apple-system, sans-serif; }

                html, body {
                    margin: 0;
                    padding: 0;
                    background: #525659;
                    color: #1e2433;
                    font-size: 12px;
                    line-height: 1.4;
                }

                /* Floating Top Action Bar */
                .no-print-bar {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    background: #1e2433;
                    color: #ffffff;
                    padding: 12px 24px;
                    width: 100%;
                    max-width: 210mm;
                    margin: 20px auto 10px auto;
                    border-radius: 8px;
                    box-shadow: 0 4px 15px rgba(0,0,0,0.3);
                }
                .btn-print {
                    background: #2563eb;
                    color: #ffffff;
                    border: none;
                    padding: 9px 22px;
                    font-size: 13px;
                    font-weight: 700;
                    border-radius: 6px;
                    cursor: pointer;
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    box-shadow: 0 2px 8px rgba(37,99,235,0.4);
                }
                .btn-print:hover { background: #1d4ed8; }

                /* Strict A4 Sheet Container */
                .a4-page {
                    width: 210mm;
                    min-height: 297mm;
                    padding: 16mm 18mm 14mm 18mm;
                    margin: 0 auto 30px auto;
                    background: #ffffff;
                    position: relative;
                    box-shadow: 0 8px 25px rgba(0,0,0,0.25);
                    display: flex;
                    flex-direction: column;
                    justify-content: space-between;
                }

                /* Header Brand */
                .header-brand {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    border-bottom: 2px solid #1e2433;
                    padding-bottom: 12px;
                    margin-bottom: 18px;
                }
                .brand-left {
                    display: flex;
                    align-items: center;
                    gap: 14px;
                }
                .brand-logo-img {
                    width: 110px;
                    height: auto;
                }
                .brand-info {
                    display: flex;
                    flex-direction: column;
                }
                .brand-title {
                    font-size: 18px;
                    font-weight: 800;
                    color: #1e2433;
                    letter-spacing: 0.5px;
                }
                .brand-sub {
                    font-size: 11px;
                    color: #475569;
                    font-weight: 500;
                }
                .header-doc-info {
                    text-align: right;
                }
                .doc-type {
                    font-size: 14px;
                    font-weight: 800;
                    color: #2563eb;
                    text-transform: uppercase;
                    letter-spacing: 0.5px;
                }
                .doc-date {
                    font-size: 11px;
                    color: #64748b;
                    margin-top: 3px;
                }

                /* Client Info Box */
                .client-box {
                    background: #f8fafc;
                    border: 1px solid #e2e8f0;
                    border-radius: 6px;
                    padding: 12px 16px;
                    display: grid;
                    grid-template-columns: 2fr 1fr 1fr;
                    gap: 12px;
                    margin-bottom: 20px;
                }
                .box-field-label {
                    font-size: 9.5px;
                    font-weight: 700;
                    color: #64748b;
                    text-transform: uppercase;
                    letter-spacing: 0.5px;
                }
                .box-field-val {
                    font-size: 13px;
                    font-weight: 700;
                    color: #1e2433;
                    margin-top: 2px;
                }

                /* Items Table */
                .items-table {
                    width: 100%;
                    border-collapse: collapse;
                    border: 1px solid #cbd5e1;
                    margin-bottom: 20px;
                }
                .items-table th {
                    background: #1e2433;
                    color: #ffffff;
                    font-size: 10.5px;
                    font-weight: 700;
                    text-transform: uppercase;
                    letter-spacing: 0.6px;
                    padding: 8px 10px;
                    text-align: left;
                }
                .items-table td {
                    padding: 9px 10px;
                    border-bottom: 1px solid #e2e8f0;
                    font-size: 11.5px;
                    color: #1e2433;
                }
                .items-table tr:nth-child(even) td {
                    background: #f8fafc;
                }
                .text-right { text-align: right; }
                .text-center { text-align: center; }

                .badge-status {
                    display: inline-block;
                    padding: 2px 6px;
                    border-radius: 4px;
                    font-size: 10px;
                    font-weight: 700;
                    background: #e2e8f0;
                    color: #334155;
                }

                /* Summary Totals Box */
                .summary-card {
                    display: flex;
                    justify-content: flex-end;
                    margin-bottom: 20px;
                }
                .totals-table {
                    width: 280px;
                    border-collapse: collapse;
                    border: 1px solid #cbd5e1;
                    border-radius: 6px;
                    overflow: hidden;
                }
                .totals-table td {
                    padding: 8px 14px;
                    font-size: 12px;
                }
                .row-sub td { background: #f8fafc; color: #475569; }
                .row-sena td { background: #f0fdf4; color: #166534; font-weight: 600; }
                .row-saldo td { background: #1e2433; color: #ffffff; font-weight: 800; font-size: 13.5px; }

                /* Footer */
                .footer-box {
                    border-top: 1px dashed #cbd5e1;
                    padding-top: 12px;
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    font-size: 10.5px;
                    color: #64748b;
                }

                /* Thumbnail gallery */
                .thumb-gallery {
                    display: grid;
                    grid-template-columns: repeat(4, minmax(0, 1fr));
                    gap: 10px;
                    width: 100%;
                }
                .thumb-card {
                    background: #f8fafc;
                    border: 1px solid #e2e8f0;
                    border-radius: 6px;
                    padding: 8px;
                    text-align: center;
                    min-width: 0;
                    overflow: hidden;
                }
                .thumb-card img {
                    width: 100%;
                    height: 90px;
                    object-fit: contain;
                    border-radius: 4px;
                    margin-bottom: 4px;
                }

                @media print {
                    .no-print-bar { display: none !important; }
                    html, body { background: #ffffff !important; }
                    .a4-page {
                        box-shadow: none !important;
                        margin: 0 auto !important;
                        width: 210mm !important;
                        max-width: 210mm !important;
                        min-width: 210mm !important;
                        min-height: auto !important;
                        height: auto !important;
                        padding: 10mm 15mm !important;
                        overflow: visible !important;
                    }
                    .items-table tr { page-break-inside: avoid; break-inside: avoid; }
                    .thumb-gallery { break-before: auto; }
                    .thumb-card { break-inside: avoid; page-break-inside: avoid; }
                    .footer-box { break-inside: avoid; page-break-inside: avoid; }
                    .summary-grid { break-inside: avoid; page-break-inside: avoid; }
                }
            </style>
        </head>
        <body>
            <div class="no-print-bar">
                <div>
                    <strong>Reporte de Cliente XignuX</strong> — Listo para guardar o imprimir en PDF
                </div>
                <button class="btn-print" onclick="window.print()">
                    🖨️ Imprimir / Guardar en PDF
                </button>
            </div>

            <div class="a4-page">
                <div>
                    <!-- Header Brand -->
                    <div class="header-brand">
                        <div class="brand-left">
                            <img src="${optimizedLogo || XIGNUX_LOGO_BASE64}" alt="XignuX Logo" class="brand-logo-img">
                            <div class="brand-info">
                                <span class="brand-sub" style="font-size: 12px; font-weight: 600; color: #334155; margin-bottom: 2px;">Servicios Gráficos e Impresión Digital Profesional</span>
                                <span class="brand-sub">José V. Cardozo 912 | Tel: 3517897667/3517717071</span>
                            </div>
                        </div>
                        <div class="header-doc-info">
                            <div class="doc-type">${escapeHtml(tituloReporte)}</div>
                            <div class="doc-date">Fecha de emisión: ${escapeHtml(fechaEmision)}</div>
                        </div>
                    </div>

                    <!-- Client & Filter Metadata -->
                    <div class="client-box">
                        <div>
                            <div class="box-field-label">Cliente</div>
                            <div class="box-field-val">${escapeHtml(clienteNombre)}</div>
                        </div>
                        <div>
                            <div class="box-field-label">Período / Filtro</div>
                            <div class="box-field-val" style="font-size: 11px;">
                                ${escapeHtml(options.fechaDesde || 'Inicio')} a ${escapeHtml(options.fechaHasta || 'Hoy')}
                            </div>
                        </div>
                        <div style="text-align: right;">
                            <div class="box-field-label">Total Trabajos</div>
                            <div class="box-field-val" style="color: #2563eb;">
                                ${orders.length} OTs ${isSimplified && totalMlSum > 0 ? `· <span style="color: #0284c7;">${totalMlSum.toFixed(2)} ml</span>` : ''}
                            </div>
                        </div>
                    </div>

                    <!-- Orders Table -->
                    <table class="items-table">
                        <thead>
                            <tr>
                                <th style="width: 14%; white-space: nowrap;">N° OT</th>
                                <th style="width: 10%; text-align: center;">Vista Previa</th>
                                <th style="width: 10%;">Fecha</th>
                                <th style="width: 33%;">Descripción del Trabajo</th>
                                <th style="width: 11%;">Estado</th>
                                ${isSimplified ? `
                                <th style="width: 8%; text-align: center;">Copias</th>
                                <th class="text-right" style="width: 14%; background: #0f172a; color: #38bdf8;">Consumo (ml)</th>
                                ` : `
                                <th class="text-right" style="width: 11%;">Importe</th>
                                <th class="text-right" style="width: 11%;">Saldo</th>
                                `}
                            </tr>
                        </thead>
                        <tbody>
                            ${mappedRows.map(row => `
                                <tr>
                                    <td style="font-weight: 700; color: #2563eb; white-space: nowrap;">${escapeHtml(row.ot)}</td>
                                    <td style="text-align: center;">
                                        ${row.thumbUrl ? `
                                            <img src="${escapeHtml(row.thumbUrl)}" alt="Arte" style="width: 38px; height: 38px; object-fit: cover; border-radius: 4px; border: 1px solid #cbd5e1; display: inline-block; vertical-align: middle;" />
                                        ` : `
                                            <div style="width: 38px; height: 38px; background: #f1f5f9; border: 1px dashed #cbd5e1; border-radius: 4px; display: inline-flex; align-items: center; justify-content: center; font-size: 14px; color: #94a3b8;">
                                                🖼️
                                            </div>
                                        `}
                                    </td>
                                    <td style="white-space: nowrap;">${escapeHtml(row.fecha)}</td>
                                    <td>
                                        <strong>${escapeHtml(row.desc)}</strong>
                                        <div style="font-size: 10px; color: #475569; margin-top: 2px;">
                                            <span style="background: #e2e8f0; padding: 1px 4px; border-radius: 3px; font-weight: 600; color: #334155;">${escapeHtml(row.materialName)}</span>
                                            ${row.bobina ? `<span style="background: #e0f2fe; padding: 1px 5px; border-radius: 3px; font-weight: 700; color: #0369a1; margin-left: 3px;">Ancho ${escapeHtml(row.bobina)}m</span>` : ''}
                                            ${row.fileName ? ` · <span>${escapeHtml(row.fileName)}</span>` : ''}
                                        </div>
                                    </td>
                                    <td><span class="badge-status">${escapeHtml(row.status)}</span></td>
                                    ${isSimplified ? `
                                    <td style="text-align: center; font-weight: 700; color: #334155;">
                                        ${row.copias} un.
                                    </td>
                                    <td class="text-right" style="font-weight: 800; color: #0284c7; font-family: monospace;">
                                        ${row.linearMeters > 0 ? `${row.linearMeters.toFixed(2)} ml` : '-'}
                                    </td>
                                    ` : `
                                    <td class="text-right" style="font-weight: 600;">${formatCurrency(row.total)}</td>
                                    <td class="text-right" style="font-weight: 700; color: ${row.saldo > 0 ? '#dc2626' : '#166534'};">
                                        ${formatCurrency(row.saldo)}
                                    </td>
                                    `}
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>

                    ${isSimplified ? `
                    <!-- Resumen de Taller: Sumatoria de Metros Lineales por Material y Ancho de Bobina -->
                    <div style="margin-bottom: 20px; page-break-inside: avoid; break-inside: avoid;">
                        <div style="background: #1e2433; color: #ffffff; padding: 10px 14px; border-radius: 6px 6px 0 0; display: flex; justify-content: space-between; align-items: center;">
                            <span style="font-weight: 800; font-size: 11.5px; letter-spacing: 0.5px; text-transform: uppercase;">
                                📦 Resumen de Taller — Metros Lineales por Material y Ancho
                            </span>
                            <span style="font-size: 11px; color: #38bdf8; font-weight: 700;">
                                ${materialSummaries.length} bobina(s) / material(es) en este lote
                            </span>
                        </div>
                        <table style="width: 100%; border-collapse: collapse; border: 1px solid #cbd5e1; border-top: none; font-size: 11.5px;">
                            <thead>
                                <tr style="background: #f1f5f9; color: #475569; font-size: 10px; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px;">
                                    <th style="padding: 7px 12px; text-align: left; border-bottom: 1px solid #cbd5e1;">Material / Sustrato</th>
                                    <th style="padding: 7px 10px; text-align: center; border-bottom: 1px solid #cbd5e1; width: 12%;">Ancho</th>
                                    <th style="padding: 7px 10px; text-align: center; border-bottom: 1px solid #cbd5e1; width: 11%;">Órdenes</th>
                                    <th style="padding: 7px 10px; text-align: center; border-bottom: 1px solid #cbd5e1; width: 11%;">Copias</th>
                                    <th style="padding: 7px 12px; text-align: right; border-bottom: 1px solid #cbd5e1; width: 16%;">Superficie (m²)</th>
                                    <th style="padding: 7px 14px; text-align: right; border-bottom: 1px solid #cbd5e1; width: 20%; background: #e0f2fe; color: #0369a1;">Metros Lineales (ml)</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${materialSummaries.map(mat => `
                                    <tr style="border-bottom: 1px solid #e2e8f0;">
                                        <td style="padding: 7px 12px; font-weight: 700; color: #1e2433;">
                                            ${escapeHtml(mat.name)}
                                        </td>
                                        <td style="padding: 7px 10px; text-align: center;">
                                            ${mat.bobina ? `<span style="background: #e0f2fe; color: #0369a1; border: 1px solid #bae6fd; padding: 2px 6px; border-radius: 4px; font-weight: 700; font-size: 10.5px; font-family: monospace;">${escapeHtml(mat.bobina)}m</span>` : '<span style="color: #94a3b8;">-</span>'}
                                        </td>
                                        <td style="padding: 7px 10px; text-align: center; color: #64748b;">
                                            ${mat.ordenesCount} OT(s)
                                        </td>
                                        <td style="padding: 7px 10px; text-align: center; font-weight: 600; color: #334155;">
                                            ${mat.copiasCount} un.
                                        </td>
                                        <td style="padding: 7px 12px; text-align: right; color: #64748b; font-family: monospace;">
                                            ${mat.totalM2.toFixed(2)} m²
                                        </td>
                                        <td style="padding: 7px 14px; text-align: right; font-weight: 800; font-size: 12.5px; color: #0284c7; background: #f0f9ff; font-family: monospace;">
                                            ${mat.totalLinearMeters.toFixed(2)} ml
                                        </td>
                                    </tr>
                                `).join('')}
                            </tbody>
                            <tfoot>
                                <tr style="background: #1e2433; color: #ffffff; font-weight: 800;">
                                    <td style="padding: 9px 12px; text-transform: uppercase;">TOTAL GENERAL DEL LOTE</td>
                                    <td style="padding: 9px 10px; text-align: center; color: #94a3b8;">—</td>
                                    <td style="padding: 9px 10px; text-align: center;">${orders.length} OTs</td>
                                    <td style="padding: 9px 10px; text-align: center;">${totalCopiasSum} un.</td>
                                    <td style="padding: 9px 12px; text-align: right; font-family: monospace;">${totalM2Sum.toFixed(2)} m²</td>
                                    <td style="padding: 9px 14px; text-align: right; color: #38bdf8; font-size: 13.5px; font-family: monospace; background: #0f172a;">
                                        ${totalMlSum.toFixed(2)} ml
                                    </td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                    ` : `
                    <!-- Summary & Commercial Notes -->
                    <div class="summary-grid" style="display: grid; grid-template-columns: 1.2fr 1fr; gap: 16px; margin-bottom: 16px;">
                        <div style="background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 6px; padding: 12px; font-size: 11.5px; color: #1e40af; line-height: 1.45;">
                            <strong style="display: block; margin-bottom: 4px; font-size: 12px;">💡 Condición de Pago y Seña</strong>
                            Para confirmar órdenes en proceso de diseño o impresión, se sugiere abonar el <strong>50% en concepto de seña</strong>. Las órdenes en estado <em>Impreso</em> o <em>Entregado</em> corresponden a trabajos formalizados.
                            <div style="margin-top: 8px; font-size: 10.5px; color: #334155; border-top: 1px dashed #cbd5e1; padding-top: 6px;">
                                <strong>CBU / Alias:</strong> <code>a.flores.24</code> · Titular: Adrian Flores
                            </div>
                        </div>

                        <div class="summary-card" style="margin-bottom: 0;">
                            <table class="totals-table" style="width: 100%;">
                                <tr class="row-sub">
                                    <td>Total Contratado:</td>
                                    <td class="text-right" style="font-weight: 700;">${formatCurrency(totalGeneral)}</td>
                                </tr>
                                <tr class="row-sena">
                                    <td>Total Abonado / Señas:</td>
                                    <td class="text-right">${formatCurrency(totalSena)}</td>
                                </tr>
                                <tr class="row-saldo">
                                    <td>SALDO PENDIENTE:</td>
                                    <td class="text-right">${formatCurrency(totalSaldo)}</td>
                                </tr>
                            </table>
                        </div>
                    </div>
                    ${totalMlSum > 0 ? `
                    <div style="margin-bottom: 18px; padding: 8px 12px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; font-size: 10.5px; page-break-inside: avoid; break-inside: avoid;">
                        <strong style="color: #1e2433; text-transform: uppercase; letter-spacing: 0.4px;">📏 Consumo por Bobina:</strong>
                        ${materialSummaries.map(mat => `
                            <span style="background: #ffffff; border: 1px solid #cbd5e1; border-radius: 4px; padding: 2px 8px; color: #334155;">
                                <strong>${escapeHtml(mat.code)}</strong>${mat.bobina ? ` · <span style="color: #0369a1; font-weight: 700;">${escapeHtml(mat.bobina)}m</span>` : ''}: <span style="font-family: monospace; font-weight: 700; color: #0f172a;">${mat.totalLinearMeters.toFixed(2)} ml</span>
                            </span>
                        `).join('')}
                    </div>
                    ` : ''}
                    `}

                    <!-- Visual Artwork Gallery Section -->
                    ${galleryPieces.length > 0 ? `
                        <div style="margin-top: 24px; padding-top: 14px; border-top: 1px solid #e2e8f0; break-inside: avoid; page-break-inside: avoid;">
                            <div style="font-size: 11px; font-weight: 800; color: #1e2433; text-transform: uppercase; letter-spacing: 0.6px; margin-bottom: 10px;">
                                🎨 Grilla Visual de Trabajos y Archivos a Imprimir (${galleryPieces.length} piezas)
                            </div>
                            <div class="thumb-gallery">
                                ${galleryPieces.map(g => `
                                    <div class="thumb-card">
                                        <img src="${escapeHtml(g.url)}" alt="${escapeHtml(g.ot)}" />
                                        <div style="font-size: 10.5px; font-weight: 700; color: #2563eb;">${escapeHtml(g.ot)}</div>
                                        <div style="font-size: 9.5px; font-weight: 600; color: #1e2433; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${escapeHtml(g.fileName)}">${escapeHtml(g.fileName)}</div>
                                        <div style="font-size: 9px; color: #64748b; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escapeHtml(g.desc)}</div>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                    ` : ''}
                </div>

                <!-- Footer -->
                <div class="footer-box">
                    <div>XignuX Gráfica — Documento de detalle de trabajos emitido electrónicamente.</div>
                    <div>${escapeHtml(fechaEmision)}</div>
                </div>
            </div>

            <script>
                (function() {
                    function waitForImagesAndPrint() {
                        var images = Array.from(document.images);
                        var promises = images.map(function(img) {
                            if (img.complete && img.naturalWidth > 0) {
                                return img.decode ? img.decode().catch(function() {}) : Promise.resolve();
                            }
                            return new Promise(function(resolve) {
                                img.onload = function() {
                                    if (img.decode) img.decode().catch(function() {}).then(resolve);
                                    else resolve();
                                };
                                img.onerror = function() { resolve(); };
                            });
                        });
                        var timeoutPromise = new Promise(function(resolve) { setTimeout(resolve, 3500); });
                        Promise.race([Promise.all(promises), timeoutPromise]).then(function() {
                            setTimeout(function() {
                                window.print();
                            }, 250);
                        });
                    }

                    if (document.readyState === 'complete') {
                        waitForImagesAndPrint();
                    } else {
                        window.addEventListener('load', waitForImagesAndPrint);
                    }
                })();
            </script>
        </body>
        </html>
    `

    printWindow.document.open()
    printWindow.document.write(htmlContent)
    printWindow.document.close()
}
