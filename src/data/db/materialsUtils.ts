import type { Material } from './types';

export const DEFAULT_MATERIALES: Material[] = [
    {
        id: 13,
        codigo: "VV",
        descripcion: "Vinilo Orajet 3651",
        calidad: "ECO",
        tipo: "Sustrato",
        tipoCobro: "ml",
        precioM2: 32000,
        ancho: 1.52,
        habilitado: true,
        unidad: "M Lineal",
        stockActual: 45,
        stockMinimo: 15,
        bobinas: [
            { ancho: 1.37, precioML: 32000 },
            { ancho: 1.52, precioML: 34000 }
        ]
    },
    {
        id: 6,
        codigo: "VM",
        descripcion: "Vinilo Microperforado",
        calidad: "ECO",
        tipo: "Sustrato",
        tipoCobro: "m2",
        precioM2: 18000,
        ancho: 1.52,
        habilitado: true,
        unidad: "M Lineal",
        stockActual: 30,
        stockMinimo: 10
    },
    {
        id: 3,
        codigo: "VBB",
        descripcion: "Vinilo Adhesivo Base Blanca Brillante",
        calidad: "ECO",
        tipo: "Sustrato",
        tipoCobro: "m2",
        precioM2: 14000,
        ancho: 1.52,
        habilitado: true,
        unidad: "M Lineal",
        stockActual: 50,
        stockMinimo: 20
    },
    {
        id: 2,
        codigo: "BL",
        descripcion: "Lona Back Light 15oz",
        calidad: "ECO",
        tipo: "Sustrato",
        tipoCobro: "m2",
        precioM2: 18000,
        ancho: 3.2,
        habilitado: true,
        unidad: "M Lineal",
        stockActual: 60,
        stockMinimo: 15
    },
    {
        id: 1,
        codigo: "FL",
        descripcion: "Lona Front Light 13oz",
        calidad: "ECO",
        tipo: "Sustrato",
        tipoCobro: "m2",
        precioM2: 14000,
        ancho: 3.2,
        habilitado: true,
        unidad: "M Lineal",
        stockActual: 80,
        stockMinimo: 25
    },
    {
        id: 901,
        codigo: "INK-C",
        descripcion: "Tinta Cyan",
        calidad: "ECO",
        tipo: "tinta",
        tipoCobro: "m2",
        precioM2: 0,
        ancho: 0,
        color: "#00ffff",
        unidad: "Litros",
        habilitado: true,
        stockActual: 10,
        stockMinimo: 5
    },
    {
        id: 902,
        codigo: "INK-M",
        descripcion: "Tinta Magenta",
        calidad: "ECO",
        tipo: "tinta",
        tipoCobro: "m2",
        precioM2: 0,
        ancho: 0,
        color: "#ff00ff",
        unidad: "Litros",
        habilitado: true,
        stockActual: 10,
        stockMinimo: 5
    },
    {
        id: 903,
        codigo: "INK-Y",
        descripcion: "Tinta Yellow",
        calidad: "ECO",
        tipo: "tinta",
        tipoCobro: "m2",
        precioM2: 0,
        ancho: 0,
        color: "#ffff00",
        unidad: "Litros",
        habilitado: true,
        stockActual: 10,
        stockMinimo: 5
    },
    {
        id: 904,
        codigo: "INK-K",
        descripcion: "Tinta Black",
        calidad: "ECO",
        tipo: "tinta",
        tipoCobro: "m2",
        precioM2: 0,
        ancho: 0,
        color: "#222222",
        unidad: "Litros",
        habilitado: true,
        stockActual: 10,
        stockMinimo: 5
    },
    {
        id: 905,
        codigo: "FLS-01",
        descripcion: "Flush Limpieza",
        calidad: "ECO",
        tipo: "solvente",
        tipoCobro: "m2",
        precioM2: 0,
        ancho: 0,
        color: "#e0e0e0",
        unidad: "Litros",
        habilitado: true,
        stockActual: 5,
        stockMinimo: 2
    }
];

function normMaterialCode(code?: string): string {
    return String(code || '').trim().toUpperCase().replace(/[-_\s]/g, '');
}

export function hydrateMaterialDefaults(item: Material): Material {
    const rawAny = item as any;
    const rawCode = (item.codigo || '').trim();
    const normCode = normMaterialCode(rawCode);
    const defMatch = DEFAULT_MATERIALES.find(d => normMaterialCode(d.codigo) === normCode);

    const rawDesc = (item.descripcion || '').trim();
    const rawNombre = typeof rawAny.nombre === 'string' ? rawAny.nombre.trim() : '';
    const isCodeOnly = !rawDesc || rawDesc.toUpperCase() === rawCode.toUpperCase();
    const descripcion = isCodeOnly
        ? ((rawNombre && rawNombre.toUpperCase() !== rawCode.toUpperCase()) ? rawNombre : (defMatch?.descripcion || rawDesc || rawCode))
        : rawDesc;

    let tipo = (item.tipo || '').trim();
    if (!tipo) {
        const cat = String(rawAny.categoria || '').trim().toLowerCase();
        if (cat === 'tinta' || cat === 'tintas' || normCode.startsWith('INK')) {
            tipo = 'tinta';
        } else if (cat === 'solvente' || cat === 'solventes' || normCode.startsWith('FLS')) {
            tipo = 'solvente';
        } else {
            tipo = defMatch?.tipo || 'Sustrato';
        }
    }

    let ancho = Number(item.ancho || 0);
    if (!ancho && !['tinta', 'solvente'].includes(tipo.toLowerCase())) {
        const maxBobina = Array.isArray(item.bobinas) && item.bobinas.length > 0
            ? Math.max(...item.bobinas.map(b => Number(b.ancho) || 0))
            : 0;
        ancho = maxBobina > 0 ? maxBobina : (defMatch?.ancho || 0);
    }

    return {
        ...item,
        descripcion,
        tipo,
        ancho,
    };
}

/** Normaliza y deduplica materiales manteniendo la entrada de referencia con precio o ID oficial. */
export function deduplicateMaterials(materials: Material[]): Material[] {
    if (!Array.isArray(materials) || materials.length === 0) return [];

    const deduped: Material[] = [];

    for (const rawItem of materials) {
        if (!rawItem) continue;
        const item = hydrateMaterialDefaults(rawItem);
        const codeKey = (item.codigo || '').trim().toUpperCase();
        const descKey = (item.descripcion || '').trim().toLowerCase();

        let existingIndex = -1;
        if (codeKey) {
            existingIndex = deduped.findIndex(d => (d.codigo || '').trim().toUpperCase() === codeKey);
        }
        if (existingIndex === -1 && descKey) {
            existingIndex = deduped.findIndex(d => (d.descripcion || '').trim().toLowerCase() === descKey);
        }

        if (existingIndex !== -1) {
            const existing = deduped[existingIndex];

            const preferCurrent = (Number(existing.precioM2 || 0) === 0 && Number(item.precioM2 || 0) > 0) ||
                                  (Number(existing.id) > 100000 && Number(item.id) < 100000);

            const base = preferCurrent ? item : existing;
            const other = preferCurrent ? existing : item;

            const combinedBobinas = (base.bobinas && base.bobinas.length > 0) ? base.bobinas : other.bobinas;
            deduped[existingIndex] = {
                ...other,
                ...base,
                id: (base.id < 100000 ? base.id : other.id) || base.id,
                stockActual: (existing.stockActual || 0) + (item.stockActual || 0),
                stockMinimo: Math.max(existing.stockMinimo || 0, item.stockMinimo || 0),
                precioM2: Number(base.precioM2 || 0) > 0 ? base.precioM2 : (other.precioM2 || 0),
                habilitado: existing.habilitado !== false && item.habilitado !== false,
                bobinas: combinedBobinas,
                unidad: base.unidad || other.unidad,
                color: base.color || other.color,
                botellasCerradas: base.botellasCerradas ?? other.botellasCerradas,
                botellasMl: base.botellasMl ?? other.botellasMl
            };
        } else {
            deduped.push({ ...item });
        }
    }

    return deduped;
}
