// Playwright checks for v1 (docs/PLAN.md). Run: npm test
const { defineConfig } = require('@playwright/test');
// BASE_URL=https://superstarpatterns.project-mtfbwu.workers.dev npm test  → run the same checks on the live site
const live = process.env.BASE_URL;

module.exports = defineConfig({
  testDir: 'tests',
  timeout: 30_000,
  fullyParallel: true,
  reporter: [['list']],
  use: { baseURL: live || 'http://127.0.0.1:8123', serviceWorkers: 'block', trace: 'off', acceptDownloads: true },
  webServer: live ? undefined : { command: 'python3 -m http.server 8123 --bind 127.0.0.1', url: 'http://127.0.0.1:8123/index.html', reuseExistingServer: true },
  projects: [
    { name: 'desktop-1440', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'phone-390', use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } }
  ]
});
