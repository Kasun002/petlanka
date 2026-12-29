import { expect, type Page } from '@playwright/test';
import * as h from './f3-apply.helpers';

export const INPUT = {
  photo: h.part('biscuit.png', 'image/png', h.png()),
  record: h.part('vaccination.pdf', 'application/pdf', h.pdf()),
};

export const texts = (lang: string) =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require(`../../../../apps/client/src/i18n/locales/${lang}/apply.json`);

export const fillStep1 = async (page: Page, lang: string, microchip: string, name = 'Biscuit') => {
  const t = texts(lang);
  const box = (label: string) => page.getByLabel(label);
  await box(t.pet.name).fill(name);
  await box(t.pet.breed).fill('Labrador');
  await box(t.pet.colour).fill('Golden');
  await page.locator('select[name=sex]').selectOption('Male');
  await page.locator('input[name=dob]').fill('2024-03-04');
  await page.locator('input[name=microchip]').fill(microchip);
};

export const next = (page: Page) => page.locator('form button[type=submit]').click();
export const pay = (page: Page, lang: string) =>
  page.getByRole('button', { name: texts(lang).summary.pay }).click();
export const attach = (page: Page, label: string, file: ReturnType<typeof h.part>) =>
  page.getByLabel(label, { exact: true }).setInputFiles(file);

export const toStep2 = async (page: Page, lang: string, microchip: string) => {
  await page.goto('/apply');
  await fillStep1(page, lang, microchip);
  await next(page);
  await expect(page.getByRole('heading', { name: texts(lang).steps['2'].title })).toBeVisible();
};
