import { test, expect, type Page } from '@playwright/test';

// Die Tests laufen im localStorage-Modus: supabase-js (CDN) wird blockiert,
// dann fällt index.html auf den Speicher im Browser zurück. So berühren die
// Tests nie die echte Supabase-Datenbank. Webfonts werden für Tempo ebenfalls blockiert.
test.beforeEach(async ({ page }) => {
  await page.route(/cdn\.jsdelivr\.net|fonts\.(googleapis|gstatic)\.com/, (route) => route.abort());
  await page.goto('/');
  await expect(page.locator('#local-note')).toBeVisible();
});

const column = (page: Page, status: 'open' | 'doing' | 'done') =>
  page.locator(`section.column[data-status="${status}"]`);

async function addTask(page: Page, title: string) {
  await page.locator('#f-title').fill(title);
  await page.getByRole('button', { name: 'Hinzufügen' }).click();
}

test('neue Aufgabe erscheint in „Offen“', async ({ page }) => {
  await addTask(page, 'Müll rausbringen');
  await expect(column(page, 'open').locator('.card')).toHaveCount(1);
  await expect(column(page, 'open').locator('.title')).toHaveText('Müll rausbringen');
  await expect(column(page, 'open').locator('.col-count')).toHaveText('1');
});

test('Status per Tastatur am Griff ändern', async ({ page }) => {
  await addTask(page, 'Einkaufen');
  const grip = page.getByRole('button', { name: /^Verschieben: Einkaufen/ });

  await grip.focus();
  await page.keyboard.press('ArrowRight');
  await expect(column(page, 'doing').locator('.title')).toHaveText('Einkaufen');

  await page.getByRole('button', { name: /^Verschieben: Einkaufen/ }).focus();
  await page.keyboard.press('ArrowRight');
  const done = column(page, 'done').locator('.card');
  await expect(done).toHaveAttribute('data-status', 'done');
  await expect(column(page, 'open').locator('.card')).toHaveCount(0);
});

test('Aufgaben bleiben nach dem Neuladen erhalten', async ({ page }) => {
  await addTask(page, 'Rasen mähen');
  await expect(column(page, 'open').locator('.title')).toHaveText('Rasen mähen');
  await page.reload();
  await expect(column(page, 'open').locator('.title')).toHaveText('Rasen mähen');
});

test('Löschen fragt nach und entfernt die Aufgabe', async ({ page }) => {
  await addTask(page, 'Fenster putzen');
  await page.getByRole('button', { name: 'Löschen: Fenster putzen' }).click();

  // Abbrechen lässt die Aufgabe stehen
  await page.getByRole('button', { name: 'Abbrechen' }).click();
  await expect(column(page, 'open').locator('.card')).toHaveCount(1);

  await page.getByRole('button', { name: 'Löschen: Fenster putzen' }).click();
  await page.getByRole('button', { name: 'Löschen', exact: true }).click();
  await expect(column(page, 'open').locator('.card')).toHaveCount(0);
});

test('Kommentar hinzufügen', async ({ page }) => {
  await addTask(page, 'Geschenk besorgen');
  await page.getByRole('button', { name: /Kommentare anzeigen/ }).click();
  await page.getByRole('textbox', { name: 'Kommentar zu Geschenk besorgen' }).fill('Bis Freitag');
  await page.getByRole('button', { name: 'Kommentieren' }).click();
  await expect(page.locator('.c-text')).toHaveText('Bis Freitag');
  await expect(page.locator('.c-toggle')).toContainText('1');
});
