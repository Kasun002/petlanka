export const getInitials = (name: string | null) =>
  (name ?? '').trim().split(/\s+/).map((n) => n.charAt(0)).join('').slice(0, 2).toUpperCase();
