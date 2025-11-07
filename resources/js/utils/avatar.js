export function avatarPublicUrl(avatarPath) {
  if (!avatarPath) return null;
  if (/^https?:\/\//i.test(avatarPath)) return avatarPath;        // sudah URL lengkap
  if (avatarPath.startsWith('/storage/')) return window.location.origin + avatarPath;
  if (avatarPath.startsWith('storage/')) return window.location.origin + '/' + avatarPath;
  // default: "avatars/xxx.png" -> "/storage/avatars/xxx.png"
  return window.location.origin + '/storage/' + avatarPath.replace(/^\/+/, '');
}
