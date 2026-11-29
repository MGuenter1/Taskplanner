import { test, expect } from '@playwright/test';

// Lesemodus über die Claude-Artifact-Laufzeit: window.claude wird nachgebildet,
// mit einem Nutzer ohne Schreibrecht (can("data.write") === false), einer Aufgabe
// und einem Mitglied, damit die Zuständig-Auswahl angezeigt wird.
test.beforeEach(async ({ page }) => {
  await page.route(/cdn\.jsdelivr\.net|fonts\.(googleapis|gstatic)\.com/, (route) => route.abort());
  await page.addInitScript(() => {
    const data: Record<string, Array<Record<string, unknown>>> = {
      tasks: [{ id: 't1', title: 'Nur ansehen', due: '', prio: 2, status: 'open', assignee: '', createdAt: 1 }],
      comments: [],
      members: [{ id: 'u1', nickname: 'Leser', joinedAt: 1, owner: false }],
    };
    const snapshot = (name: string) => ({
      metadata: { fromCache: false },
      docs: data[name].map(({ id, ...rest }) => ({ id, data: () => rest })),
    });
    const doc = () => ({ id: 'neu', set: async () => {}, update: async () => {}, delete: async () => {} });
    const collection = (name: string) => ({
      onSnapshot: (cb: (s: unknown) => void) => cb(snapshot(name)),
      add: async () => {},
      doc,
    });
    const user = {
      me: async () => ({ id: 'u1', isOwner: false }),
      can: async () => false,
      profiles: async () => ({}),
    };
    (window as any).claude = { use: async (what: string) => (what === 'db' ? { collection } : user) };
  });
  await page.goto('/');
  await expect(page.locator('body')).toHaveClass(/readonly/);
  await expect(page.locator('.card .title')).toHaveText('Nur ansehen');
});

test('Leser können Priorität und Zuständigkeit nicht bedienen, auch nicht per Tastatur', async ({ page }) => {
  await expect(page.locator('.card .prio')).toBeDisabled();
  await expect(page.locator('.card .assignee')).toBeDisabled();
});
