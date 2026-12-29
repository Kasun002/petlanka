export const initials = (name: string): string =>
  name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase();
