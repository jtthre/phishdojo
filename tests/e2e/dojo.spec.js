// Le Dojo : deux parcours, correction des exercices, ceinture, progression gardée sur l'appareil,
// aucune requête, clavier et téléphone.
"use strict";
const { test, expect } = require("@playwright/test");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ctx = { window: {} };
vm.createContext(ctx);
for (const f of ["situations.js", "dojo-contenu.js"]) vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "..", "web", f), "utf8"), ctx);
const SITUATIONS = ctx.window.PDS_SITUATIONS;
const MESSAGES = ctx.window.PDS_DOJO.fr.messages;

function surveillerSorties(page) {
  const sorties = [];
  page.on("request", (r) => { if (!/^(http:\/\/127\.0\.0\.1:4173|data:|blob:)/.test(r.url())) sorties.push(r.url()); });
  return sorties;
}
const lancer = (page, id) => page.click(`[data-module="${id}"]`);

// joue tout le module « réflexes » ; juste(i) dit s'il faut bien répondre au i-ème exercice
async function jouerReflexes(page, juste) {
  for (let i = 0; i < SITUATIONS.length; i++) {
    await expect(page.locator("#prog-txt")).toHaveText(`Exercice ${i + 1} sur ${SITUATIONS.length}`);
    const scene = await page.locator(".scene").textContent();
    const s = SITUATIONS.find((x) => x.scene.fr === scene);
    await page.locator(".choice").nth(juste(i) ? s.bonne : (s.bonne + 1) % 3).click();
    await expect(page.locator("#verdict")).toBeVisible();
    await expect(page.locator("#verdict")).toBeFocused();
    await expect(page.locator("#verdict .method")).toContainText(s.methode.fr);
    await expect(page.locator(".choice.good")).toHaveCount(1);
    await page.click("#next");
  }
}
// message affiché : on le retrouve par son contexte
async function messageCourant(page) {
  const contexte = await page.locator(".scene").textContent();
  return MESSAGES.find((m) => m.contexte === contexte);
}

test("dojo : réflexes, score, ceinture et meilleur résultat gardé après rechargement", async ({ page }) => {
  const sorties = surveillerSorties(page);
  await page.goto("/apprendre.html");
  await expect(page.locator("h1")).toHaveText("Le Dojo");
  await expect(page.locator(".dj-ceinture strong")).toHaveText("Ceinture blanche");
  await expect(page.locator("#effacer")).toBeHidden();
  await lancer(page, "reflexes");
  await jouerReflexes(page, (i) => i !== 0);
  await expect(page.locator("#fin")).toBeVisible();
  await expect(page.locator("#score")).toHaveText("11 / 12");
  // 11 réussites sur les 21 exercices du parcours : 52 %, donc ceinture jaune
  await expect(page.locator("#fin .dj-ceinture strong")).toHaveText("Ceinture jaune");

  await page.reload();
  const ligne = page.locator(".dj-modules li", { hasText: "Les bons réflexes" });
  await expect(ligne).toContainText("meilleur résultat : 11 sur 12");
  await expect(page.locator("#accueil .dj-ceinture strong")).toHaveText("Ceinture jaune");
  // un seul nombre par module sur l'appareil, rien d'autre
  expect(await page.evaluate(() => localStorage.getItem("pds.dojo"))).toBe('{"reflexes":11}');

  page.once("dialog", (d) => d.accept());
  await page.click("#effacer");
  await expect(page.locator("#accueil .dj-ceinture strong")).toHaveText("Ceinture blanche");
  expect(await page.evaluate(() => localStorage.getItem("pds.dojo"))).toBeNull();
  expect(sorties).toEqual([]);
});

test("dojo : indices trouvés, manqués, fausses alertes, et aucun lien dans les messages", async ({ page }) => {
  await page.goto("/apprendre.html");
  await lancer(page, "indices");
  let arnaques = 0;
  for (let i = 0; i < MESSAGES.length; i++) {
    const m = await messageCourant(page);
    await expect(page.locator(".dj-message-tete")).toContainText("Exercice · " + m.canal);
    await expect(page.locator("#exercice a")).toHaveCount(0);
    // première arnaque : on rate un indice et on ajoute une fausse alerte ; ensuite, tout juste
    const fautif = m.arnaque && arnaques++ === 0;
    const indices = m.passages.map((p, k) => (p.indice ? k : -1)).filter((k) => k >= 0);
    const sains = m.passages.map((p, k) => (p.indice ? -1 : k)).filter((k) => k >= 0);
    const coches = m.arnaque ? (fautif ? indices.slice(1).concat(sains[0]) : indices) : [];
    for (const k of coches) await page.locator("button.dj-passage").nth(k).click();
    await expect(page.locator('button.dj-passage[aria-pressed="true"]')).toHaveCount(coches.length);
    await page.getByRole("button", { name: m.arnaque ? "C'est une arnaque" : "Rien d'anormal" }).click();
    await expect(page.locator("#verdict")).toHaveClass(/good/);
    await expect(page.locator("#verdict + #exercice")).toHaveCount(1);   // verdict d'abord, puis les explications
    await expect(page.locator(".dj-trouve")).toHaveCount(fautif ? indices.length - 1 : indices.length);
    await expect(page.locator(".dj-manque")).toHaveCount(fautif ? 1 : 0);
    await expect(page.locator(".dj-fausse")).toHaveCount(fautif ? 1 : 0);
    if (fautif) {
      await expect(page.locator("#verdict")).toContainText("1 fausse alerte");
      await expect(page.locator(".dj-fausse")).toContainText(m.passages[sains[0]].pourquoi);
    }
    await page.click("#next");
  }
  await expect(page.locator("#score")).toHaveText(`${MESSAGES.length} / ${MESSAGES.length}`);
});

test("dojo : crier au loup sur un message sain est une erreur", async ({ page }) => {
  await page.goto("/apprendre.html");
  await lancer(page, "indices");
  for (let i = 0; i < MESSAGES.length; i++) {
    const m = await messageCourant(page);
    await page.getByRole("button", { name: "C'est une arnaque" }).click();
    await expect(page.locator("#verdict")).toHaveClass(/bad/);
    if (!m.arnaque) {
      await expect(page.locator("#verdict strong")).toHaveText("Ce message était pourtant sain.");
      return;
    }
    await page.click("#next");
  }
  throw new Error("aucun message sain rencontré");
});

test("dojo : stockage falsifié sans effet, et quitter ramène au module", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("pds.dojo", '{"reflexes":"<img src=x onerror=window.__xss=1>","indices":9999,"x":3}'));
  await page.goto("/apprendre.html");
  await expect(page.locator(".dj-modules li").nth(0)).toContainText("meilleur résultat : 0 sur 12");
  await expect(page.locator(".dj-modules li").nth(1)).toContainText(`meilleur résultat : ${MESSAGES.length} sur ${MESSAGES.length}`);
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();
  await lancer(page, "reflexes");
  await page.click("#quitter");
  await expect(page.locator("#accueil")).toBeVisible();
  await expect(page.locator('[data-module="reflexes"]')).toBeFocused();
  await expect(page.locator("section", { hasText: "Analyste" }).locator(".dj-etiquette")).toHaveText("En préparation");
});

test("dojo : au clavier, et sans débordement sur téléphone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/apprendre.html");
  const deborde = () => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(await deborde()).toBe(false);
  await page.locator('[data-module="indices"]').focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#jeu-titre")).toBeFocused();
  for (let i = 0; i < 2; i++) await page.keyboard.press("Tab");   // « Quitter », puis le premier passage
  await page.keyboard.press("Space");
  await expect(page.locator("button.dj-passage").first()).toHaveAttribute("aria-pressed", "true");
  expect(await deborde()).toBe(false);
  await page.getByRole("button", { name: "C'est une arnaque" }).click();
  expect(await deborde()).toBe(false);
  // cibles tactiles assez hautes
  await page.click("#next");
  for (const h of await page.$$eval("button.dj-passage, .choice", (bs) => bs.map((b) => b.getBoundingClientRect().height))) expect(h).toBeGreaterThanOrEqual(44);
});
