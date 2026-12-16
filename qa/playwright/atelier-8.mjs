import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.CODE_COULEURS_PLAYWRIGHT || 'playwright');
const { version: playwrightVersion } = require(
  process.env.CODE_COULEURS_PLAYWRIGHT
    ? path.join(process.env.CODE_COULEURS_PLAYWRIGHT, 'package.json')
    : 'playwright/package.json',
);
const [address = 'https://mmartins-heg.github.io/code-couleurs/', output, reference] = process.argv.slice(2);
const url = new URL(address);
assert(['https:', 'http:'].includes(url.protocol), 'Utiliser une URL HTTP ou HTTPS.');
assert(!url.searchParams.has('test'), 'Utiliser une URL en mode normal.');
const date = new Date().toISOString();
const directory = path.resolve(output || path.join('rapports', date.replaceAll(':', '-')));
const repo = fileURLToPath(new URL('../../', import.meta.url));
const desktop = { width: 1280, height: 900 };
const fourColors = ['Rouge', 'Bleu', 'Vert', 'Jaune'];
const violets = Array(4).fill('Violet');
const current = page => page.locator('#attempts-left').innerText();
const rows = page => page.locator('#history .filled');
const submit = page => page.getByRole('button', { name: 'Valider la proposition' });
const restart = page => page.getByRole('button', { name: 'Nouvelle partie' });
const slot = (page, position) => page.getByRole('button', { name: new RegExp(`^Position ${position} :`) });
const color = (page, name) => page.getByRole('button', { name: new RegExp(`^Choisir ${name} pour`, 'i') });

async function choose(page, colors) {
  for (const name of colors) await color(page, name).click();
}

async function play(page, colors) {
  await choose(page, colors);
  await submit(page).click();
}

async function rowColors(row) {
  return row.locator('.row-pegs .peg').evaluateAll(pegs => pegs.map(peg => peg.getAttribute('aria-label')));
}

async function revealedColors(page) {
  return page.locator('#secret .peg').evaluateAll(pegs => pegs.map(peg => peg.getAttribute('aria-label')));
}

async function rowScore(row) {
  return (await row.locator('.score-group').allTextContents()).map(text => Number(text.trim()));
}

async function tabTo(page, target) {
  for (let count = 0; count < 30; count++) {
    if (await target.evaluate(element => document.activeElement === element)) return;
    await page.keyboard.press('Tab');
  }
  assert.fail('La commande visible reste inaccessible après 30 appuis sur Tab.');
}

function mobileCase(width, height) {
  return {
    id: `mobile-${width}`,
    viewport: { width, height },
    mobile: true,
    action: 'Toucher Rouge, Bleu, Vert, Jaune, puis valider. Examiner la première ligne et ses deux indices.',
    expected: 'Les quatre pions gardent leur ordre. Les deux nombres sont visibles, sans chevauchement ni débordement horizontal. Il reste neuf essais.',
    async run(page, observe) {
      for (const name of fourColors) await color(page, name).tap();
      await submit(page).tap();
      const row = rows(page).first();
      assert.equal(await rows(page).count(), 1, 'Nombre de lignes jouées');
      const order = await rowColors(row);
      const score = await rowScore(row);
      const remaining = await current(page);
      const layout = await row.evaluate(element => {
        const pions = [...element.querySelectorAll('.row-pegs .peg')].map(peg => peg.getBoundingClientRect());
        const groups = [...element.querySelectorAll('.score-group')];
        const scores = groups.map(group => group.getBoundingClientRect());
        const overlaps = (a, b) => a.right > b.left && b.right > a.left
          && a.bottom > b.top && b.bottom > a.top;
        return {
          horizontalOverflow: document.documentElement.scrollWidth > innerWidth,
          overlaps: scores.some(score => pions.some(peg => overlaps(score, peg))),
          visible: groups.length === 2 && groups.every((group, index) => {
            const rect = scores[index];
            return group.checkVisibility() && rect.width > 0 && rect.height > 0
              && rect.left >= 0 && rect.right <= innerWidth && rect.top >= 0 && rect.bottom <= innerHeight;
          }),
        };
      });
      observe(`${order.join(', ')}. Indices ${score.join(' / ')}. ${remaining}. Les deux indices sont dans la fenêtre : ${layout.visible ? 'oui' : 'non'}. Chevauchement : ${layout.overlaps ? 'oui' : 'non'}. Débordement : ${layout.horizontalOverflow ? 'oui' : 'non'}.`);
      assert.deepEqual(order, fourColors);
      assert.equal(score.length, 2);
      assert.ok(score.every(n => Number.isInteger(n) && n >= 0 && n <= 4) && score[0] + score[1] <= 4);
      assert.equal(remaining, '9 essais restants');
      assert.ok(layout.visible, 'Deux indices dans la fenêtre');
      assert.ok(!layout.overlaps && !layout.horizontalOverflow, 'Aucun chevauchement ni débordement');
    },
  };
}

const scenarios = [
  mobileCase(375, 812),
  mobileCase(320, 700),
  {
    id: 'proposition-incomplete',
    action: 'Choisir uniquement Rouge et Bleu, puis cliquer sur Valider.',
    expected: 'Un message explique le refus, aucune ligne n’est ajoutée et le compteur reste à dix.',
    async run(page, observe) {
      await choose(page, fourColors.slice(0, 2));
      await submit(page).click();
      const message = await page.getByRole('status').innerText();
      const count = await rows(page).count();
      const remaining = await current(page);
      observe(`Message « ${message} » · ${count} ligne jouée · ${remaining}.`);
      assert.match(message, /chaque position|quatre|4|compl[eéè]t/i);
      assert.equal(count, 0);
      assert.equal(remaining, '10 essais restants');
    },
  },
  {
    id: 'correction-et-doublons',
    action: 'Saisir Rouge, Bleu, Vert, Jaune. Modifier la position 2 en Rouge, puis valider.',
    expected: 'Une seule ligne affiche Rouge, Rouge, Vert, Jaune. Il reste neuf essais.',
    async run(page, observe) {
      await choose(page, fourColors);
      await slot(page, 2).click();
      await color(page, 'Rouge').click();
      await submit(page).click();
      const count = await rows(page).count();
      observe(`Lignes jouées : ${count}.`);
      assert.equal(count, 1);
      const order = await rowColors(rows(page).first());
      const remaining = await current(page);
      observe(`${order.join(', ')} · ${remaining}.`);
      assert.deepEqual(order, ['Rouge', 'Rouge', 'Vert', 'Jaune']);
      assert.equal(remaining, '9 essais restants');
    },
  },
  {
    id: 'clavier',
    action: 'Avec Tab, Entrée, Espace et Échap uniquement, ouvrir et fermer les règles, choisir les quatre couleurs, puis valider.',
    expected: 'Les règles s’ouvrent et se ferment. Une ligne enregistre les couleurs dans l’ordre et le focus revient à la première position.',
    async run(page, observe) {
      await tabTo(page, page.getByRole('button', { name: 'Comment jouer' }));
      await page.keyboard.press('Enter');
      const dialog = page.getByRole('dialog');
      const opened = await dialog.isVisible();
      await page.keyboard.press('Escape');
      const closed = !(await dialog.isVisible());
      for (const name of fourColors) {
        await tabTo(page, color(page, name));
        await page.keyboard.press('Space');
      }
      await tabTo(page, submit(page));
      await page.keyboard.press('Enter');
      const count = await rows(page).count();
      observe(`Règles ouvertes et fermées : ${opened && closed ? 'oui' : 'non'} · ${count} ligne jouée.`);
      assert.ok(opened && closed);
      assert.equal(count, 1);
      const order = await rowColors(rows(page).first());
      const focus = await slot(page, 1).evaluate(element => document.activeElement === element);
      observe(`${order.join(', ')} · focus sur la position 1 : ${focus ? 'oui' : 'non'}.`);
      assert.deepEqual(order, fourColors);
      assert.ok(focus);
    },
  },
  {
    id: 'victoire-au-dixieme',
    viewport: { width: 375, height: 812 },
    mobile: true,
    fixedDraw: true,
    action: 'Avec le tirage contrôlé Rouge, Bleu, Vert, Jaune, jouer neuf fois quatre violets, puis proposer la combinaison exacte.',
    expected: 'La combinaison est masquée avant le dernier coup. La victoire au dixième essai affiche les quatre couleurs dans l’ordre et désactive la validation.',
    async run(page, observe) {
      for (let turn = 0; turn < 9; turn++) await play(page, violets);
      assert.deepEqual(await revealedColors(page), [], 'Le code reste caché après neuf essais.');
      await play(page, fourColors);
      const count = await rows(page).count();
      const message = await page.getByRole('status').innerText();
      const last = rows(page).last();
      const order = await rowColors(last);
      const score = await rowScore(last);
      const disabled = await submit(page).isDisabled();
      const secret = await revealedColors(page);
      observe(`${message} · ${count} lignes · indices ${score.join(' / ')} · validation désactivée : ${disabled ? 'oui' : 'non'} · code affiché : ${secret.join(', ') || 'aucun'}.`);
      assert.match(message, /victoire/i);
      assert.equal(count, 10);
      assert.deepEqual(order, fourColors);
      assert.deepEqual(score, [4, 0]);
      assert.ok(disabled);
      assert.deepEqual(secret, fourColors);
      assert.ok(await page.locator('#secret-caption').isVisible());
    },
  },
  {
    id: 'defaite-et-redemarrage',
    fixedDraw: true,
    action: 'Avec le tirage contrôlé Rouge, Bleu, Vert, Jaune, jouer dix fois quatre violets, puis cliquer sur Nouvelle partie.',
    expected: 'La défaite affiche le code dans l’ordre et désactive les commandes de jeu. Nouvelle partie masque le code, remet le compteur à dix et vide l’historique.',
    async run(page, observe, capture) {
      assert.deepEqual(await revealedColors(page), [], 'Le code est masqué au démarrage.');
      for (let turn = 0; turn < 10; turn++) await play(page, violets);
      const count = await rows(page).count();
      const before = await current(page);
      const message = await page.getByRole('status').innerText();
      const disabled = await submit(page).isDisabled() && await color(page, 'Bleu').isDisabled();
      const score = await rowScore(rows(page).last());
      const secret = await revealedColors(page);
      observe(`Avant le redémarrage : ${message} · ${count} lignes · ${before} · indices ${score.join(' / ')} · commandes désactivées : ${disabled ? 'oui' : 'non'} · code affiché : ${secret.join(', ') || 'aucun'}.`);
      await capture('defaite');
      assert.match(message, /partie perdue/i);
      assert.equal(count, 10);
      assert.match(before, /^0 essai/);
      assert.deepEqual(score, [0, 0]);
      assert.ok(disabled);
      assert.deepEqual(secret, fourColors);
      await restart(page).click();
      const after = await current(page);
      const empty = await rows(page).count();
      const enabled = await submit(page).isEnabled() && await color(page, 'Bleu').isEnabled();
      observe(`Après le redémarrage : ${empty} ligne jouée · ${after} · commandes réactivées : ${enabled ? 'oui' : 'non'}.`);
      assert.equal(empty, 0);
      assert.equal(after, '10 essais restants');
      assert.ok(enabled);
      assert.deepEqual(await revealedColors(page), []);
      assert.equal(await page.locator('#secret .hidden-peg').count(), 4);
      observe('Les quatre positions du nouveau code sont masquées.');
    },
  },
];

const assets = ['index.html', 'app.js', 'game-core.js', 'style.css', 'pwa.js'];
const hash = text => createHash('sha256').update(text.replaceAll('\r\n', '\n')).digest('hex');
const served = new Map();

async function runScenario(browser, scenario) {
  const result = { ...scenario, viewport: scenario.viewport || desktop, observations: [], images: [] };
  const context = await browser.newContext({
    viewport: result.viewport, hasTouch: Boolean(scenario.mobile), isMobile: Boolean(scenario.mobile),
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  page.setDefaultTimeout(4000);
  const capture = async name => {
    const file = `${scenario.id}-${name}.png`;
    try {
      await page.screenshot({ path: path.join(directory, file), fullPage: !scenario.mobile, timeout: 5000 });
      result.images.push({ file, name });
    } catch (error) {
      result.observations.push(`Capture indisponible (${name}) : ${error.message}`);
    }
  };
  try {
    if (scenario.fixedDraw) await page.addInitScript(() => {
      const draws = [0, 0.2, 0.4, 0.6];
      let draw = 0;
      Math.random = () => draws[draw++ % draws.length];
    });
    const responses = new Map();
    if (!served.size) page.on('response', response => {
      const address = new URL(response.url());
      const name = path.posix.basename(address.pathname);
      if (address.origin === url.origin && assets.includes(name) && response.ok()) responses.set(name, response);
    });
    const navigation = await page.goto(url.href, { waitUntil: 'load', timeout: 15000 });
    if (!navigation?.ok()) throw new Error(`Adresse inaccessible, HTTP ${navigation?.status() ?? 'inconnu'}.`);
    if (!served.size) {
      responses.set('index.html', navigation);
      for (const [name, response] of responses) {
        served.set(name, hash(await response.text()));
      }
    }
    await submit(page).waitFor({ state: 'visible' });
    await scenario.run(page, message => result.observations.push(message), capture);
    result.status = 'Réussi';
  } catch (error) {
    result.status = error instanceof assert.AssertionError ? 'Écart observé' : 'Non vérifié';
    result.observations.push(error.message);
  } finally {
    if (!page.url().startsWith('about:')) await capture('resultat');
    await context.close();
  }
  return result;
}

const escape = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);

function versionEvidence() {
  if (!reference) return 'Commit non renseigné. Les empreintes identifient les fichiers reçus.';
  try {
    const matching = assets.filter(name => served.get(name) === hash(execFileSync('git',
      ['show', `${reference}:${name}`], { cwd: repo, encoding: 'utf8' })));
    return matching.length === assets.length
      ? `${reference} · les cinq fichiers chargés correspondent aux fichiers de ce commit.`
      : `${reference} · ${matching.length}/${assets.length} fichiers concordants. Version publiée non confirmée.`;
  } catch {
    return `${reference} · référence Git non vérifiable.`;
  }
}

function report(results, browserVersion) {
  const counts = ['Réussi', 'Écart observé', 'Non vérifié'].map(
    status => `${results.filter(result => result.status === status).length} · ${status}`,
  );
  const cases = results.map(result => `
  <article id="${escape(result.id)}">
    <h2>${escape(result.id.replaceAll('-', ' '))}</h2>
    <p><strong>${escape(result.status)}</strong> · ${result.viewport.width} × ${result.viewport.height} px</p>
    <dl><dt>Action</dt><dd>${escape(result.action)}</dd><dt>Attendu</dt><dd>${escape(result.expected)}</dd>
    <dt>Observé</dt><dd><ul>${result.observations.map(item => `<li>${escape(item)}</li>`).join('')}</ul></dd></dl>
    ${result.images.map(({ file, name }) => `<figure><figcaption>${escape(name)}</figcaption><a href="${file}"><img src="${file}" alt="${escape(`${result.id} · ${name}`)}" loading="lazy"></a></figure>`).join('')}
  </article>`).join('');
  return `<!doctype html><html lang="fr"><meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Code Couleurs · Rapport Playwright</title>
  <style>
    body{font:16px/1.55 system-ui,sans-serif;background:#f5f6f8;color:#172030;max-width:74rem;margin:2rem auto;padding:0 1rem}
    article{background:white;border:1px solid #d6dce5;padding:1.2rem;margin:1rem 0;border-radius:.6rem}
    h2{margin:0}dt{font-weight:700}dd{margin:0 0 .55rem}figure{display:inline-block;vertical-align:top;margin:.5rem .5rem .5rem 0}
    img{max-width:min(100%,42rem);max-height:35rem;border:1px solid #d6dce5}code{overflow-wrap:anywhere}
    figcaption{font-weight:600}li{overflow-wrap:anywhere}
  </style>
  <h1>Code Couleurs · Tests de l’interface</h1>
  <p><a href="${escape(url.href)}">${escape(url.href)}</a></p>
  <p><strong>${counts.join(' &nbsp; | &nbsp; ')}</strong></p>
  <p>Exécution ${escape(date)} · Playwright ${escape(playwrightVersion)} · Chromium ${escape(browserVersion)}.</p>
  <p>Version · ${escape(versionEvidence())}</p>
  <p>Les parcours jouent en mode normal via les commandes visibles, avec un contexte neuf et le service worker bloqué.
  Le tirage est fixé dans les deux parcours de fin de partie. Les essais sur petit écran simulent un appareil tactile.
  Un échec de navigation ou de pilotage laisse le parcours non vérifié.</p>
  <p>Limites · Smartphone physique, Safari, Firefox, installation et fonctionnement hors connexion restent à vérifier.</p>
  <nav aria-label="Parcours"><ul>${results.map(result => `<li><a href="#${result.id}">${escape(result.id.replaceAll('-', ' '))}</a> · ${escape(result.status)}</li>`).join('')}</ul></nav>
  ${cases}
  <details><summary>Empreintes SHA-256 des fichiers reçus, fins de ligne normalisées</summary>
  <ul>${[...served].map(([name, digest]) => `<li>${escape(name)} <code>${digest}</code></li>`).join('')}</ul></details></html>`;
}

await mkdir(directory, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.CODE_COULEURS_BROWSER || undefined,
  headless: process.env.CODE_COULEURS_HEADED !== '1',
});
try {
  const results = [];
  for (const scenario of scenarios) {
    const result = await runScenario(browser, scenario);
    results.push(result);
    console.log(`${result.status} · ${result.id}`);
    if (result.status !== 'Réussi') console.log(result.observations.at(-1));
  }
  const file = path.join(directory, 'rapport.html');
  await writeFile(file, report(results, browser.version()), 'utf8');
  console.log(file);
  if (results.some(result => result.status !== 'Réussi')) process.exitCode = 1;
} finally {
  await browser.close();
}
