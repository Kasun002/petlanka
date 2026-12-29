import { readFileSync } from 'node:fs';
import { root } from './f2-pets.helpers';

/** The app's own wording, so the specs work in every language. */
export const t = (app: 'admin' | 'client', lang: string) =>
  JSON.parse(
    readFileSync(
      `${root}/apps/${app}/src/i18n/locales/${lang}/${app === 'admin' ? 'apps' : 'applications'}.json`,
      'utf8',
    ),
  );
