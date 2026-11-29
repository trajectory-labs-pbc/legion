// Draws the probe's three HTML files with the package's built stylesheet, then screenshots and
// measures them in light and dark at 960 px and 1400 px. The steps need the three installs under
// "Install" in packages/tl-dispatch/README.md: at the repository root, in packages/ui and in
// packages/tl-dispatch. Both files are only on the screenshots ref, so first run
// `git fetch origin pr-screenshots/loading`. Steps, from the repository root unless one says otherwise:
//   1. mkdir -p /tmp/loading-capture/shot /tmp/loading-capture/pw/node_modules, then
//      git show origin/pr-screenshots/loading:capture.mjs > /tmp/loading-capture/shot/capture.mjs;
//   2. git show origin/pr-screenshots/loading:capture.probe.test.tsx >
//      packages/tl-dispatch/src/features/machine-login/capture.probe.test.tsx, then from
//      packages/tl-dispatch run `bun test ./src/features/machine-login/capture.probe.test.tsx`,
//      which writes /tmp/loading-capture/shot/*.html, then delete the copy;
//   3. from packages/tl-dispatch: bunx vite build --outDir /tmp/loading-capture/dist --emptyOutDir;
//   4. from the repository root: cp -rL node_modules/.bun/playwright-core@1.64.1/node_modules/playwright-core
//      /tmp/loading-capture/pw/node_modules/ (the root install's copy; bun.lock pins 1.64.1);
//   5. docker run --rm --network none --cpus 2 --memory 4g -v /tmp/loading-capture:/tmp/loading-capture
//      mcr.microsoft.com/playwright:v1.64.1-noble node /tmp/loading-capture/shot/capture.mjs
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "/tmp/loading-capture/pw/node_modules/playwright-core/index.mjs";

const SHOT = "/tmp/loading-capture/shot";
const DIST = "/tmp/loading-capture/dist";
// The build links its fonts as /assets/…, which a file:// page reads from the disk's root.
const css = readdirSync(`${DIST}/assets`)
  .filter((name) => name.endsWith(".css") && !name.startsWith("capture-"))
  .map((name) => {
    const copy = `capture-${name}`;
    const text = readFileSync(`${DIST}/assets/${name}`, "utf8").replaceAll("url(/assets/", "url(./");
    writeFileSync(`${DIST}/assets/${copy}`, text);
    return copy;
  });
const part = (name) => readFileSync(`${SHOT}/${name}.html`, "utf8");

for (const theme of ["light", "dark"]) {
  const html = `<!doctype html><html lang="en" class="${theme === "dark" ? "dark" : ""}"><head><meta charset="utf-8">
${css.map((name) => `<link rel="stylesheet" href="./assets/${name}">`).join("\n")}
</head><body class="bg-background text-foreground">
<div class="flex flex-col gap-4 p-4">
<div class="bg-card rounded-lg p-6" id="page">${part("page")}</div>
<div class="bg-card rounded-lg p-6" id="skeleton">${part("skeleton")}</div>
<div class="bg-card rounded-lg p-6" id="loaded">${part("loaded")}</div>
</div></body></html>`;
  writeFileSync(`${DIST}/capture-${theme}.html`, html);
}

const browser = await chromium.launch();
const results = {};
for (const width of [960, 1400]) {
  for (const theme of ["light", "dark"]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: theme });
    await page.route(/^(?!file:)/, (route) => route.abort());
    await page.goto(`file://${DIST}/capture-${theme}.html`);
    await page.evaluate(async () => {
      await Promise.all([...document.fonts].map((face) => face.load().catch(() => undefined)));
      await document.fonts.ready;
    });
    await page.screenshot({ path: `${SHOT}/loading-${width}-${theme}.png`, fullPage: true });
    results[`${width}-${theme}`] = await page.evaluate(() => {
      const half = (n) => Math.round(n * 2) / 2;
      const measure = (id) => {
        const table = document.querySelector(`#${id} table`);
        const left = table.getBoundingClientRect().left;
        const rows = [...table.querySelectorAll("tbody tr")];
        const cell = rows[0].querySelector("td");
        const head = table.querySelector("thead tr");
        return {
          rows: rows.map((row) => half(row.getBoundingClientRect().height)),
          headings: [...table.querySelectorAll("thead th")].map((th) =>
            half(th.getBoundingClientRect().left - left)
          ),
          collapse: getComputedStyle(table).borderCollapse,
          rowBorders: rows.map((row) => getComputedStyle(row).borderBottomWidth),
          cellBorder: getComputedStyle(cell).borderBottomWidth,
          headRowBorder: getComputedStyle(head).borderBottomWidth,
          theadBorder: getComputedStyle(table.querySelector("thead")).borderBottomWidth,
          fonts: [...document.fonts].filter((f) => f.status === "loaded").length,
        };
      };
      return { skeleton: measure("skeleton"), loaded: measure("loaded") };
    });
    await page.close();
  }
}
await browser.close();
console.log(JSON.stringify(results));
