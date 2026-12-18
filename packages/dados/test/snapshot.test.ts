import { describe, expect, it } from "vitest";
import { exportarSnapshot, RepositorioMemoria, type OfertaSalva } from "../src/index";

const AGORA = new Date("2026-12-05T12:00:00Z");
const dias = (n: number) => new Date(AGORA.getTime() - n * 24 * 60 * 60 * 1000);

function oferta(p: Partial<OfertaSalva> = {}): OfertaSalva {
  return {
    id: "id-interno-1",
    slug: "fone-1",
    loja: "exemplo",
    idNaLoja: "id_na_loja_secreto",
    titulo: `Fone ${p.slug ?? "fone-1"}`,
    categoria: "Eletrônicos",
    preco: 100,
    precoDe: 150,
    frete: 0,
    imagem: null,
    link: "https://example.com/a1",
    disponivel: true,
    vendedorOficial: true,
    selo: { selo: "normal", descontoReal: 5, precoTipico: 105 },
    ultimaConferencia: AGORA,
    historico: [],
    ...p,
  };
}

async function repoCom(...ofertas: OfertaSalva[]) {
  const repo = new RepositorioMemoria();
  for (const o of ofertas) await repo.salvar(o);
  return repo;
}

describe("exportarSnapshot: mesmo produto de vários vendedores", () => {
  const shopee = (p: Partial<OfertaSalva>) =>
    oferta({ loja: "shopee", link: "https://s.shopee.com.br/a", ...p });

  it("com o mesmo título, mantém só a oferta disponível de menor preço e avisa", async () => {
    const avisos: string[] = [];
    const repo = await repoCom(
      shopee({ id: "a", slug: "tenis-a", idNaLoja: "shopee:1:1", titulo: "Tênis  Esportivo", preco: 120 }),
      shopee({ id: "b", slug: "tenis-b", idNaLoja: "shopee:2:2", titulo: "tênis esportivo", preco: 90 }),
      shopee({ id: "c", slug: "tenis-c", idNaLoja: "shopee:3:3", titulo: "Tênis Esportivo", preco: 80, disponivel: false }),
      shopee({ id: "d", slug: "outro", idNaLoja: "shopee:4:4", titulo: "Outro produto", preco: 50 }),
    );
    const s = await exportarSnapshot(repo, AGORA, { avisar: (m) => avisos.push(m) });
    expect(s.ofertas.map((o) => o.slug).sort()).toEqual(["outro", "tenis-b"]);
    expect(avisos.filter((m) => m.includes("mesmo título"))).toHaveLength(1);
  });

  it("deixa de fora peça de reposição, adesivo e apostila que já estavam no banco e avisa", async () => {
    const avisos: string[] = [];
    const repo = await repoCom(
      shopee({ id: "a", slug: "botao", idNaLoja: "shopee:1:1", titulo: "2 Botões Liga Desliga Airfryer Reposição" }),
      shopee({ id: "b", slug: "adesivo", idNaLoja: "shopee:2:2", titulo: "Adesivos Personalizados Minions" }),
      shopee({ id: "c", slug: "fone", idNaLoja: "shopee:3:3", titulo: "Fone Bluetooth" }),
    );
    const s = await exportarSnapshot(repo, AGORA, { avisar: (m) => avisos.push(m) });
    expect(s.ofertas.map((o) => o.slug)).toEqual(["fone"]);
    expect(avisos.filter((m) => m.includes("2 ofertas deixadas") && m.includes("não combinar"))).toHaveLength(1);
  });

  it("empate de preço: fica sempre o mesmo (menor slug)", async () => {
    const repo = await repoCom(
      shopee({ id: "a", slug: "zeta", idNaLoja: "shopee:1:1", titulo: "Kit", preco: 10 }),
      shopee({ id: "b", slug: "alfa", idNaLoja: "shopee:2:2", titulo: "Kit", preco: 10 }),
    );
    const s = await exportarSnapshot(repo, AGORA);
    expect(s.ofertas.map((o) => o.slug)).toEqual(["alfa"]);
  });
});

describe("exportarSnapshot: frete, mistura e obsolescência", () => {
  const real = (p: Partial<OfertaSalva> = {}) =>
    oferta({ id: "r1", slug: "real-1", loja: "shopee", idNaLoja: "shopee:1:1", link: "https://s.shopee.com.br/a", ...p });

  it("mantém frete null no snapshot", async () => {
    const s = await exportarSnapshot(await repoCom(real({ frete: null })), AGORA);
    expect(s.ofertas[0]!.frete).toBeNull();
  });

  it("havendo oferta real, deixa as de exemplo de fora e registra uma linha com a contagem", async () => {
    const avisos: string[] = [];
    const repo = await repoCom(real(), oferta({ id: "e1", slug: "ex-1" }), oferta({ id: "e2", slug: "ex-2", idNaLoja: "x2" }));
    const s = await exportarSnapshot(repo, AGORA, { avisar: (m) => avisos.push(m) });
    expect(s.ofertas.map((o) => o.loja)).toEqual(["shopee"]);
    expect(avisos.filter((m) => m.includes("exemplo"))).toHaveLength(1);
    expect(avisos.join("\n")).toContain("2");
  });

  it("só com ofertas de exemplo, mantém todas (demonstração)", async () => {
    const s = await exportarSnapshot(await repoCom(oferta()), AGORA);
    expect(s.ofertas).toHaveLength(1);
  });

  const h = (n: number) => new Date(AGORA.getTime() - n * 3600_000);
  const avisos = () => {
    const l: string[] = [];
    return { l, avisar: (m: string) => l.push(m) };
  };

  it("deixa de fora oferta com mais de 72 h de diferença da conferência mais recente e registra a contagem", async () => {
    const a = avisos();
    const repo = await repoCom(
      real(),
      real({ id: "r2", slug: "real-2", idNaLoja: "shopee:1:2", ultimaConferencia: h(71) }),
      real({ id: "r3", slug: "real-3", idNaLoja: "shopee:1:3", ultimaConferencia: h(73) }),
      real({ id: "r4", slug: "real-4", idNaLoja: "shopee:1:4" }),
    );
    const s = await exportarSnapshot(repo, AGORA, { avisar: a.avisar });
    expect(s.ofertas.map((o) => o.slug).sort()).toEqual(["real-1", "real-2", "real-4"]);
    expect(a.l.some((m) => /1 oferta.*72/.test(m))).toBe(true);
  });

  it("mede pela conferência mais recente dos dados, não pelo relógio: coleta parada não esvazia o site", async () => {
    const tarde = new Date(AGORA.getTime() + 30 * 24 * 3600_000);
    const s = await exportarSnapshot(await repoCom(real({ ultimaConferencia: h(1) }), real({ id: "r2", slug: "real-2", idNaLoja: "shopee:1:2", ultimaConferencia: h(2) })), tarde);
    expect(s.ofertas).toHaveLength(2);
  });

  it("piso: se o filtro tiraria mais de 50%, mantém tudo e avisa alto", async () => {
    const a = avisos();
    const repo = await repoCom(
      real(),
      real({ id: "r2", slug: "real-2", idNaLoja: "shopee:1:2", ultimaConferencia: h(100) }),
      real({ id: "r3", slug: "real-3", idNaLoja: "shopee:1:3", ultimaConferencia: h(200) }),
    );
    const s = await exportarSnapshot(repo, AGORA, { avisar: a.avisar });
    expect(s.ofertas).toHaveLength(3);
    expect(a.l.some((m) => m.includes("ATENÇÃO"))).toBe(true);
  });

  it("piso: exatamente 50% ainda é filtrado", async () => {
    const repo = await repoCom(real(), real({ id: "r2", slug: "real-2", idNaLoja: "shopee:1:2", ultimaConferencia: h(100) }));
    expect((await exportarSnapshot(repo, AGORA)).ofertas.map((o) => o.slug)).toEqual(["real-1"]);
  });

  it("nunca esvazia: todas obsoletas entre si não zera o catálogo", async () => {
    const s = await exportarSnapshot(await repoCom(real({ ultimaConferencia: h(500) })), AGORA);
    expect(s.ofertas).toHaveLength(1);
  });

  it("haReal vale só para as frescas: oferta real obsoleta não esconde o exemplo fresco", async () => {
    const repo = await repoCom(
      real({ ultimaConferencia: h(100) }),
      oferta({ id: "e1", slug: "ex-1" }),
    );
    const s = await exportarSnapshot(repo, AGORA);
    expect(s.ofertas.map((o) => o.loja)).toEqual(["exemplo"]);
  });
});

describe("exportarSnapshot", () => {
  it("catálogo vazio gera snapshot válido", async () => {
    const s = await exportarSnapshot(new RepositorioMemoria(), AGORA);
    expect(s).toEqual({ geradoEm: AGORA.toISOString(), ofertas: [], categorias: [], quedas: [] });
  });

  it("não vaza campos internos nem chaves", async () => {
    const repo = await repoCom(oferta());
    const texto = JSON.stringify(await exportarSnapshot(repo, AGORA));
    expect(texto).not.toContain("service_role");
    expect(texto).not.toContain("id_na_loja");
    expect(texto).not.toContain("idNaLoja");
    expect(texto).not.toContain("id-interno-1");
    expect(Object.keys(JSON.parse(texto).ofertas[0]).sort()).toEqual(
      [
        "categoria", "categoriaSlug", "disponivel", "frete", "historico", "imagem", "link",
        "loja", "preco", "precoDe", "selo", "slug", "titulo", "ultimaConferencia", "vendedorOficial",
      ].sort(),
    );
  });

  it("converte datas para ISO e limita o histórico a 60 dias", async () => {
    const repo = await repoCom(
      oferta({
        historico: [
          { em: dias(70), preco: 300 },
          { em: dias(59), preco: 120 },
          { em: dias(1), preco: 100 },
        ],
      }),
    );
    const [o] = (await exportarSnapshot(repo, AGORA)).ofertas;
    expect(o!.ultimaConferencia).toBe(AGORA.toISOString());
    expect(o!.historico).toEqual([
      { em: dias(59).toISOString(), preco: 120 },
      { em: dias(1).toISOString(), preco: 100 },
    ]);
  });

  it("categorias ordenadas por nome, com slug e total incluindo indisponíveis", async () => {
    const repo = await repoCom(
      oferta({ id: "1", idNaLoja: "a", slug: "a", categoria: "Moda" }),
      oferta({ id: "2", idNaLoja: "b", slug: "b", categoria: "Eletrônicos" }),
      oferta({ id: "3", idNaLoja: "c", slug: "c", categoria: "Eletrônicos", disponivel: false }),
      oferta({ id: "4", idNaLoja: "d", slug: "d", categoria: "Água" }),
    );
    const s = await exportarSnapshot(repo, AGORA);
    expect(s.categorias).toEqual([
      { slug: "agua", nome: "Água", total: 1 },
      { slug: "eletronicos", nome: "Eletrônicos", total: 2 },
      { slug: "moda", nome: "Moda", total: 1 },
    ]);
    expect(s.ofertas.find((o) => o.slug === "b")!.categoriaSlug).toBe("eletronicos");
  });

  it("ordena ofertas por descontoReal desc (nulos por último) e depois título", async () => {
    const sel = (d: number | null) => ({ selo: "normal" as const, descontoReal: d, precoTipico: null });
    const repo = await repoCom(
      oferta({ id: "1", idNaLoja: "a", slug: "a", titulo: "Z", selo: sel(10) }),
      oferta({ id: "2", idNaLoja: "b", slug: "b", titulo: "B", selo: sel(null) }),
      oferta({ id: "3", idNaLoja: "c", slug: "c", titulo: "A", selo: sel(null) }),
      oferta({ id: "4", idNaLoja: "d", slug: "d", titulo: "Y", selo: sel(30) }),
      oferta({ id: "5", idNaLoja: "e", slug: "e", titulo: "X", selo: sel(10) }),
    );
    const s = await exportarSnapshot(repo, AGORA);
    expect(s.ofertas.map((o) => o.titulo)).toEqual(["Y", "X", "Z", "A", "B"]);
  });

  it("quedas: medidas contra o preço típico, só disponíveis com selo menor_preco ou normal, mínimo 5%, maior primeiro, máx 12", async () => {
    const mk = (n: number, atual: number, extra: Partial<OfertaSalva> = {}) =>
      oferta({
        id: `q${n}`, idNaLoja: `q${n}`, slug: `q${n}`, titulo: `Q${n}`, preco: atual,
        selo: { selo: n % 2 === 0 ? "menor_preco" : "normal", descontoReal: 100 - atual, precoTipico: 100 },
        historico: [{ em: dias(1), preco: atual }],
        ...extra,
      });
    const lista: OfertaSalva[] = [];
    for (let i = 1; i <= 14; i++) lista.push(mk(i, 100 - (i + 4))); // quedas de 5% a 18%
    lista.push(mk(20, 50, { disponivel: false })); // indisponível
    lista.push(mk(21, 96)); // 4%: abaixo do mínimo
    lista.push(mk(22, 120)); // acima do típico
    lista.push(mk(23, 40, { selo: { selo: "maquiado", descontoReal: 60, precoTipico: 100, motivo: "de_inflado" } }));
    lista.push(mk(24, 40, { selo: { selo: "maquiado", descontoReal: 60, precoTipico: 100, motivo: "alta_previa" } }));
    lista.push(mk(25, 40, { selo: { selo: "formacao", descontoReal: null, precoTipico: null } }));
    // queda grande em relação ao ponto anterior, mas o preço está no típico: não é queda
    lista.push(mk(26, 100, { historico: [{ em: dias(3), preco: 200 }, { em: dias(1), preco: 100 }] }));
    const s = await exportarSnapshot(await repoCom(...lista), AGORA);
    expect(s.quedas).toHaveLength(12);
    expect(s.quedas[0]).toEqual({ slug: "q14", titulo: "Q14", preco: 82, queda: 18 });
    expect(s.quedas.map((q) => q.queda)).toEqual([18, 17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7]);
    for (const fora of ["q20", "q21", "q22", "q23", "q24", "q25", "q26"]) expect(s.quedas.map((q) => q.slug)).not.toContain(fora);
  });

  it("quedas: maquiado e formação ficam de fora mesmo sendo as maiores", async () => {
    const repo = await repoCom(
      oferta({ id: "m", idNaLoja: "m", slug: "m", preco: 40, selo: { selo: "maquiado", descontoReal: 60, precoTipico: 100, motivo: "de_inflado" } }),
      oferta({ id: "f", idNaLoja: "f", slug: "f", preco: 40, selo: { selo: "formacao", descontoReal: null, precoTipico: null } }),
      oferta({ id: "n", idNaLoja: "n", slug: "n", preco: 95, selo: { selo: "normal", descontoReal: 5, precoTipico: 100 } }),
      oferta({ id: "x", idNaLoja: "x", slug: "x", preco: 96, selo: { selo: "menor_preco", descontoReal: 4, precoTipico: 100 } }),
    );
    expect((await exportarSnapshot(repo, AGORA)).quedas).toEqual([{ slug: "n", titulo: "Fone n", preco: 95, queda: 5 }]);
  });

  it("carrega o motivo do maquiado no selo", async () => {
    const repo = await repoCom(oferta({ selo: { selo: "maquiado", descontoReal: 3, precoTipico: 103, motivo: "alta_previa" } }));
    expect((await exportarSnapshot(repo, AGORA)).ofertas[0]!.selo).toEqual({ selo: "maquiado", descontoReal: 3, precoTipico: 103, motivo: "alta_previa" });
  });

  describe("revalidação na exportação (M2)", () => {
    const avisos: string[] = [];
    const exportar = async (...lista: OfertaSalva[]) => {
      avisos.length = 0;
      return exportarSnapshot(await repoCom(...lista), AGORA, { avisar: (m) => avisos.push(m) });
    };

    it.each([
      ["javascript:", "javascript:alert(5)"],
      ["http", "http://example.com/a"],
      ["domínio de outra loja", "https://shopee.com.br/a"],
      ["domínio de golpe", "https://example.com.golpe.net/a"],
      ["acima de 500 caracteres", "https://example.com/" + "a".repeat(500)],
    ])("descarta e registra oferta com link inválido (%s)", async (_n, link) => {
      const s = await exportar(oferta({ id: "ok", idNaLoja: "ok", slug: "ok" }), oferta({ id: "x", idNaLoja: "x", slug: "ruim", link }));
      expect(s.ofertas.map((o) => o.slug)).toEqual(["ok"]);
      expect(s.categorias).toEqual([{ slug: "eletronicos", nome: "Eletrônicos", total: 1 }]);
      expect(avisos.join("\n")).toMatch(/1 oferta.*link inválido/);
      expect(avisos.join("\n")).not.toContain(link); // o log nunca mostra o endereço
    });

    it.each(["../x", "Com-Maiuscula", "", "a b", "a/b", "x".repeat(101), "ç"])("descarta e registra oferta com slug inválido (%j)", async (slug) => {
      const s = await exportar(oferta({ id: "ok", idNaLoja: "ok", slug: "ok" }), oferta({ id: "x", idNaLoja: "x", slug }));
      expect(s.ofertas.map((o) => o.slug)).toEqual(["ok"]);
      expect(avisos.join("\n")).toMatch(/1 oferta.*slug inválido/);
    });

    it("aceita slug no limite de 100 caracteres", async () => {
      const slug = "a-1".repeat(33) + "b";
      expect((await exportar(oferta({ slug }))).ofertas.map((o) => o.slug)).toEqual([slug]);
      expect(avisos).toEqual([]);
    });

    it("anula imagem inválida, mantém a oferta e registra", async () => {
      const s = await exportar(
        oferta({ id: "a", idNaLoja: "a", slug: "a", imagem: "http://tracker.evil/p.gif" }),
        oferta({ id: "b", idNaLoja: "b", slug: "b", imagem: "https://example.com/foto.jpg" }),
      );
      expect(s.ofertas.find((o) => o.slug === "a")!.imagem).toBeNull();
      expect(s.ofertas.find((o) => o.slug === "b")!.imagem).toBe("https://example.com/foto.jpg");
      expect(avisos.join("\n")).toMatch(/1 imagem.*removida/);
      expect(avisos.join("\n")).not.toContain("tracker.evil");
    });

    it("quedas e categorias não incluem ofertas descartadas", async () => {
      const s = await exportar(
        oferta({ id: "x", idNaLoja: "x", slug: "x", link: "javascript:alert(1)", categoria: "Golpe", preco: 50, selo: { selo: "normal", descontoReal: 50, precoTipico: 100 } }),
      );
      expect(s).toEqual({ geradoEm: AGORA.toISOString(), ofertas: [], categorias: [], quedas: [] });
    });

    it("sem problemas, não registra nada", async () => {
      await exportar(oferta());
      expect(avisos).toEqual([]);
    });
  });

  describe("limite de categorias (B2)", () => {
    it("no máximo 50 categorias; as menores vão para Outros", async () => {
      const lista: OfertaSalva[] = [];
      // 60 categorias: a categoria Cn tem n+1 ofertas (C59 é a maior)
      for (let c = 0; c < 60; c++)
        for (let i = 0; i <= c; i++) lista.push(oferta({ id: `${c}-${i}`, idNaLoja: `${c}-${i}`, slug: `o-${c}-${i}`, categoria: `C${c}` }));
      const s = await exportarSnapshot(await repoCom(...lista), AGORA, { avisar: () => {} });
      expect(s.categorias).toHaveLength(50);
      const outros = s.categorias.find((c) => c.nome === "Outros")!;
      // ficam as 49 maiores (C11 a C59); C0 a C10 somam 1+2+...+11 = 66 ofertas
      expect(outros).toEqual({ slug: "outros", nome: "Outros", total: 66 });
      expect(s.categorias.map((c) => c.nome)).not.toContain("C10");
      expect(s.categorias.map((c) => c.nome)).toContain("C11");
      const movida = s.ofertas.find((o) => o.slug === "o-0-0")!;
      expect([movida.categoria, movida.categoriaSlug]).toEqual(["Outros", "outros"]);
      expect(s.categorias.reduce((t, c) => t + c.total, 0)).toBe(s.ofertas.length);
    });

    it("junta com uma categoria Outros que já existia", async () => {
      const lista: OfertaSalva[] = [];
      for (let c = 0; c < 49; c++)
        for (let i = 0; i < 3; i++) lista.push(oferta({ id: `${c}-${i}`, idNaLoja: `${c}-${i}`, slug: `o-${c}-${i}`, categoria: `C${c}` }));
      lista.push(oferta({ id: "out", idNaLoja: "out", slug: "out", categoria: "Outros" }));
      lista.push(oferta({ id: "pq", idNaLoja: "pq", slug: "pq", categoria: "Pequena" }));
      const s = await exportarSnapshot(await repoCom(...lista), AGORA, { avisar: () => {} });
      expect(s.categorias).toHaveLength(50);
      expect(s.categorias.find((c) => c.nome === "Outros")!.total).toBe(2);
    });

    it("até 50 categorias, nada muda", async () => {
      const lista: OfertaSalva[] = [];
      for (let c = 0; c < 50; c++) lista.push(oferta({ id: `${c}`, idNaLoja: `${c}`, slug: `o-${c}`, categoria: `C${c}` }));
      const s = await exportarSnapshot(await repoCom(...lista), AGORA, { avisar: () => {} });
      expect(s.categorias).toHaveLength(50);
      expect(s.categorias.map((c) => c.nome)).not.toContain("Outros");
    });
  });
});
