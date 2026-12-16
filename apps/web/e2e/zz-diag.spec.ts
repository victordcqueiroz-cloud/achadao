import { test } from "@playwright/test";

// Diagnóstico temporário: quem passa da largura da tela a 375px.
test.use({ viewport: { width: 375, height: 800 } });
test("diag largura 375", async ({ page }) => {
  await page.goto("/");
  await page.waitForTimeout(1500);
  const r = await page.evaluate(() => {
    const fora: string[] = [];
    for (const el of Array.from(document.querySelectorAll("body *"))) {
      const b = el.getBoundingClientRect();
      if (b.right > 376 && b.width > 0) {
        let p = el.parentElement, clip = false;
        while (p && p !== document.body) { const o = getComputedStyle(p).overflowX; if (o !== "visible") { clip = true; break; } p = p.parentElement; }
        if (!clip) fora.push(`${el.tagName}.${(el.getAttribute("class") ?? "").slice(0, 60)} right=${Math.round(b.right)} w=${Math.round(b.width)}`);
      }
    }
    return { sw: document.documentElement.scrollWidth, fora: fora.slice(0, 40) };
  });
  console.log("DIAG", JSON.stringify(r, null, 1));
});
