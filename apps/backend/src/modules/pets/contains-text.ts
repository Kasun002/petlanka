/** Case-insensitive substring filter. Prisma passes it to ILIKE as written: escape the wildcards. */
export const containsText = (search: string): { contains: string; mode: 'insensitive' } => ({
  contains: search.replace(/[\\%_]/g, '\\$&'),
  mode: 'insensitive',
});
