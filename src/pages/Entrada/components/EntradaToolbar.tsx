import Button from '@components/ui/Button'
import { PRESET_ORDER_TAGS, type OrderTagDef } from '@/types/orden'
import type { Order } from '@/types'

export interface EntradaToolbarProps {
    searchTerm: string;
    setSearchTerm: (s: string) => void;
    statusFilter: string;
    setStatusFilter: (s: string) => void;
    materialFilter: string;
    setMaterialFilter: (m: string) => void;
    availableMaterials: Array<{ code: string; label: string }>;
    bobinaFilter: string;
    setBobinaFilter: (b: string) => void;
    availableBobinas: string[];
    terminacionFilter: string;
    setTerminacionFilter: (t: string) => void;
    availableServiceKeys: string[];
    onClearFilters: () => void;
    displayedOrdersCount: number;
    displayedTotals: { m2: number; ml: number };
    onNewOrder: () => void;
    tagFilter: string;
    setTagFilter: (t: string) => void;
    orders: Order[];
    baseOrders: Order[];
    viewTab: 'active' | 'history' | 'trash';
    setViewTab: (tab: 'active' | 'history' | 'trash') => void;
}

export function EntradaToolbar({
    searchTerm,
    setSearchTerm,
    statusFilter,
    setStatusFilter,
    materialFilter,
    setMaterialFilter,
    availableMaterials,
    bobinaFilter,
    setBobinaFilter,
    availableBobinas,
    terminacionFilter,
    setTerminacionFilter,
    availableServiceKeys,
    onClearFilters,
    displayedOrdersCount,
    displayedTotals,
    onNewOrder,
    tagFilter,
    setTagFilter,
    orders,
    baseOrders,
    viewTab,
    setViewTab
}: EntradaToolbarProps) {
    const activeScopeParts: string[] = [];
    if (materialFilter) activeScopeParts.push(materialFilter);
    if (bobinaFilter) activeScopeParts.push(`${bobinaFilter}m`);
    if (terminacionFilter) {
        const tLabel =
            terminacionFilter === '__laminado' ? 'Laminado'
            : terminacionFilter === '__corte' ? 'Corte'
            : terminacionFilter === '__panelizado' ? 'Panelizado'
            : terminacionFilter === '__con_terminaciones' ? 'Con Term.'
            : terminacionFilter === '__sin_terminaciones' ? 'Sin Term.'
            : terminacionFilter.replace(/^srv:/, '');
        activeScopeParts.push(tLabel);
    }
    return (
        <>
            {/* ACTION BAR */}
            <div className="filters-bar" style={{ flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', gap: '12px', flexWrap: 'wrap' }}>
                    <div className="filter-group">
                        <search className="search-wrapper">
                            <input
                                type="search"
                                placeholder="Buscar por Cliente, OT, ID, Etiqueta..."
                                aria-label="Buscar por Cliente, OT, ID o Etiqueta"
                                className="search-input"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </search>

                        <select
                            className="filter-select"
                            aria-label="Filtrar por estado"
                            value={statusFilter}
                            onChange={(e) => {
                                const val = e.target.value;
                                setStatusFilter(val);
                                if (val === 'entregado') {
                                    setViewTab('history');
                                } else if (val === 'orden' || val === 'preorden') {
                                    setViewTab('active');
                                }
                            }}
                        >
                            <option value="">Todos los Estados</option>
                            <option value="preorden">Pre-Orden (Diseño)</option>
                            <option value="orden">Para Imprimir</option>
                            <option value="impreso">Impreso</option>
                            <option value="entregado">Entregado</option>
                        </select>

                        <select
                            className="filter-select"
                            aria-label="Filtrar por material"
                            value={materialFilter}
                            onChange={(e) => setMaterialFilter(e.target.value)}
                            title="Filtrar órdenes por material"
                        >
                            <option value="">Todos los Materiales</option>
                            {availableMaterials.map(mat => (
                                <option key={mat.code} value={mat.code}>{mat.label}</option>
                            ))}
                        </select>

                        <select
                            className="filter-select"
                            aria-label="Filtrar por ancho de bobina"
                            value={bobinaFilter}
                            onChange={(e) => setBobinaFilter(e.target.value)}
                            title="Filtrar órdenes por ancho de bobina"
                            disabled={availableBobinas.length === 0}
                        >
                            <option value="">Todos los Anchos</option>
                            {availableBobinas.map(b => (
                                <option key={b} value={b}>Bobina {b}m</option>
                            ))}
                        </select>

                        <select
                            className="filter-select"
                            aria-label="Filtrar por terminaciones"
                            value={terminacionFilter}
                            onChange={(e) => setTerminacionFilter(e.target.value)}
                            title="Filtrar órdenes por terminaciones o servicios"
                        >
                            <option value="">Todas las Terminaciones</option>
                            <option value="__laminado">Con Laminado</option>
                            <option value="__corte">Con Corte (MEDC / CORT)</option>
                            <option value="__panelizado">Con Panelizado</option>
                            <option value="__con_terminaciones">Con cualquier terminación</option>
                            <option value="__sin_terminaciones">Sin terminaciones</option>
                            {availableServiceKeys.length > 0 && (
                                <optgroup label="Servicios específicos">
                                    {availableServiceKeys.map(k => (
                                        <option key={k} value={`srv:${k}`}>{k}</option>
                                    ))}
                                </optgroup>
                            )}
                        </select>

                        <Button variant="ghost" onClick={onClearFilters} size="sm">Limpiar</Button>
                    </div>

                    <div className="filter-actions">
                        <div className="results-summary-pills">
                            {activeScopeParts.length > 0 && (
                                <>
                                    <span
                                        className="summary-pill"
                                        style={{ color: 'var(--primary-color)', fontWeight: 700 }}
                                        title={`Filtro activo: ${activeScopeParts.join(' · ')}`}
                                    >
                                        {activeScopeParts.join(' · ')}
                                    </span>
                                    <span className="summary-divider">·</span>
                                </>
                            )}
                            <span className="summary-pill summary-pill-orders" title="Total de órdenes en la vista actual">
                                <strong>{displayedOrdersCount}</strong> {displayedOrdersCount === 1 ? 'orden' : 'órdenes'}
                            </span>
                            <span className="summary-divider">·</span>
                            <span className="summary-pill summary-pill-m2 font-mono" title="Total de metros cuadrados (m²)">
                                <strong>{displayedTotals.m2.toFixed(2)}</strong> <small>m²</small>
                            </span>
                            <span className="summary-divider">·</span>
                            <span className="summary-pill summary-pill-ml font-mono" title="Total de metros lineales de bobina (ml)">
                                <strong>{displayedTotals.ml.toFixed(2)}</strong> <small>ml</small>
                            </span>
                        </div>
                        <Button variant="primary" onClick={onNewOrder} size="sm">
                            + Nuevo Pedido
                        </Button>
                    </div>
                </div>

                {/* TAG FILTER CHIPS */}
                <div className="tag-filter-chips">
                    <button
                        type="button"
                        className={`tag-chip ${tagFilter === '' ? 'is-active' : ''}`}
                        aria-pressed={tagFilter === ''}
                        onClick={() => setTagFilter('')}
                    >
                        <span aria-hidden="true">🏷️</span> Todas ({orders.length})
                    </button>
                    {PRESET_ORDER_TAGS.map((tag: OrderTagDef) => {
                        const count = orders.filter(o => o.tags && o.tags.includes(tag.id)).length;
                        const isActive = tagFilter === tag.id;
                        return (
                            <button
                                key={tag.id}
                                type="button"
                                className={`tag-chip ${isActive ? 'is-active' : ''}`}
                                aria-pressed={isActive}
                                style={isActive ? { background: tag.bgColor, borderColor: tag.color, color: tag.color } : {}}
                                onClick={() => setTagFilter(isActive ? '' : tag.id)}
                            >
                                <span aria-hidden="true">{tag.icon}</span> {tag.label} {count > 0 && <span style={{ opacity: 0.85, fontSize: '0.65rem' }}>({count})</span>}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* VIEW TABS */}
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
                <button
                    type="button"
                    aria-pressed={viewTab === 'active'}
                    onClick={() => {
                        setViewTab('active');
                        if (statusFilter === 'entregado') setStatusFilter('');
                    }}
                    style={{
                        padding: '0.5rem 1.2rem', borderRadius: '8px', border: 'none', cursor: 'pointer',
                        fontWeight: viewTab === 'active' ? '700' : '400',
                        background: viewTab === 'active' ? 'var(--primary-color)' : 'var(--bg-tertiary)',
                        color: viewTab === 'active' ? '#fff' : 'var(--text-secondary)',
                        transition: 'background-color 0.15s cubic-bezier(0.23, 1, 0.32, 1), color 0.15s cubic-bezier(0.23, 1, 0.32, 1)'
                    }}
                >
                    <span aria-hidden="true">📋</span> OTs Activas ({baseOrders.filter(o => !['entregado', 'finalizado', 'eliminado'].includes(o.status)).length})
                </button>
                <button
                    type="button"
                    aria-pressed={viewTab === 'history'}
                    onClick={() => {
                        setViewTab('history');
                        if (statusFilter === 'orden' || statusFilter === 'preorden') setStatusFilter('');
                    }}
                    style={{
                        padding: '0.5rem 1.2rem', borderRadius: '8px', border: 'none', cursor: 'pointer',
                        fontWeight: viewTab === 'history' ? '700' : '400',
                        background: viewTab === 'history' ? 'var(--primary-color)' : 'var(--bg-tertiary)',
                        color: viewTab === 'history' ? '#fff' : 'var(--text-secondary)',
                        transition: 'background-color 0.15s cubic-bezier(0.23, 1, 0.32, 1), color 0.15s cubic-bezier(0.23, 1, 0.32, 1)'
                    }}
                >
                    <span aria-hidden="true">📜</span> Historial ({baseOrders.filter(o => ['impreso', 'entregado', 'finalizado', 'completo'].includes(o.status)).length})
                </button>
                <button
                    type="button"
                    aria-pressed={viewTab === 'trash'}
                    onClick={() => {
                        setViewTab('trash');
                        setStatusFilter('');
                    }}
                    style={{
                        padding: '0.5rem 1.2rem', borderRadius: '8px', border: 'none', cursor: 'pointer',
                        fontWeight: viewTab === 'trash' ? '700' : '400',
                        background: viewTab === 'trash' ? '#475569' : 'var(--bg-tertiary)',
                        color: viewTab === 'trash' ? '#fff' : 'var(--text-secondary)',
                        transition: 'background-color 0.15s cubic-bezier(0.23, 1, 0.32, 1), color 0.15s cubic-bezier(0.23, 1, 0.32, 1)'
                    }}
                >
                    <span aria-hidden="true">🗑️</span> Papelera ({baseOrders.filter(o => o.status === 'eliminado').length})
                </button>
            </div>
        </>
    );
}
