/**
 * Escapes HTML special characters to prevent XSS when interpolating
 * dynamic values into generated print/PDF HTML templates.
 */
export const escapeHtml = (value: unknown): string => {
    const str = String(value ?? '');
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
};
