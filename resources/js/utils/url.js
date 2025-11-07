export function buildCategoryIconUrl(filename) {
    if (!filename) return null;
    const clean = String(filename).replace(/^\/+/, '');
    // jika filename sudah mengandung category_icons atau /storage atau http, handle:
    if (clean.startsWith('http')) return clean;
    if (clean.includes('category_icons') || clean.startsWith('storage/') || clean.startsWith('/storage/')) {
        // pastikan leading slash
        return `${window.location.origin}/${clean.replace(/^\/+/, '')}`;
    }
    // default: nama file => letakkan di storage/category_icons/
    return `${window.location.origin}/storage/category_icons/${clean}`;
}
