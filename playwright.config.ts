import { defineConfig, devices } from '@playwright/test';

const isCI = !!process.env.CI;
const PORT = 8123;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  workers: isCI ? '100%' : 2,       // lokal RAM schonen
  retries: isCI ? 2 : 0,
  reporter: isCI ? [['html'], ['github']] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    ...(isCI ? [
      { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
      { name: 'webkit',  use: { ...devices['Desktop Safari'] } },
    ] : []),
  ],
  // Kein Build nötig: index.html wird direkt statisch ausgeliefert.
  webServer: {
    command: `python3 -m http.server ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !isCI,
  },
});
