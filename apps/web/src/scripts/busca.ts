import { buscar, type ItemBusca } from "../lib/busca";
import { formatarPreco } from "../lib/formato";

function iniciar(): void {
  const bloco = document.querySelector<HTMLElement>("[data-busca]");
  const campo = bloco?.querySelector<HTMLInputElement>("input[type=search]");
  const resultados = bloco?.querySelector<HTMLUListElement>("[data-resultados]");
  const status = bloco?.querySelector<HTMLElement>("[data-busca-status]");
  if (!bloco || !campo || !resultados || !status) return;

  bloco.hidden = false;
  let indice: Promise<ItemBusca[]> | null = null;
  const carregar = (): Promise<ItemBusca[]> => {
    indice ??= fetch("/busca.json")
      .then((r) => (r.ok ? (r.json() as Promise<ItemBusca[]>) : []))
      .catch(() => []);
    return indice;
  };

  const mostrar = async (): Promise<void> => {
    const termo = campo.value;
    const itens = buscar(await carregar(), termo);
    resultados.replaceChildren();
    for (const item of itens) {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = `/oferta/${encodeURIComponent(item.slug)}`;
      a.textContent = `${item.titulo}, ${formatarPreco(item.preco)}, ${item.loja}`;
      li.append(a);
      resultados.append(li);
    }
    resultados.hidden = itens.length === 0;
    status.textContent = termo.trim() === "" ? "" : itens.length === 0 ? "Nenhuma oferta encontrada" : `${itens.length} ${itens.length === 1 ? "resultado" : "resultados"}`;
  };

  campo.addEventListener("focus", () => void carregar(), { once: true });
  campo.addEventListener("input", () => void mostrar());
  campo.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      campo.value = "";
      void mostrar();
    } else if (e.key === "Enter") {
      e.preventDefault();
      resultados.querySelector("a")?.click();
    }
  });
  bloco.addEventListener("focusout", (e) => {
    if (!bloco.contains(e.relatedTarget as Node | null)) resultados.hidden = true;
  });
  campo.addEventListener("focus", () => {
    if (resultados.children.length > 0) resultados.hidden = false;
  });
}

iniciar();
