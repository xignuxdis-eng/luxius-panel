export interface WorkshopSettings {
    nombre: string;
    cuit: string;
    direccion: string;
    telefono: string;
    email: string;
    puntoVenta: string;
    condicionIva: string;
    modoAfip: string;
}

const STORAGE_KEY = 'luxius_workshop_settings';

export function getWorkshopSettings(): WorkshopSettings {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) return JSON.parse(raw);
    } catch {}
    return {
        nombre: 'Taller Gráfico Central',
        cuit: '30-12345678-9',
        direccion: 'Av. Colón 1234, Córdoba',
        telefono: '0351-4567890',
        email: 'contacto@taller.com',
        puntoVenta: '1',
        condicionIva: 'Responsable Inscripto',
        modoAfip: 'HOMOLOGACION'
    };
}

export function saveWorkshopSettings(data: WorkshopSettings): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}
