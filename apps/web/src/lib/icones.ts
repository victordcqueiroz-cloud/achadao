/** Ícones de traço (24x24, stroke currentColor). Cada valor é o miolo do <svg>: só formas estáticas, nunca texto de usuário. */
export const ICONES = {
  inicio: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5h13V10"/><path d="M10 19.5v-5h4v5"/>',
  categorias: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  salvos: '<path d="M12 20.5s-8-4.9-8-10.6A4.4 4.4 0 0 1 12 7.4a4.4 4.4 0 0 1 8 2.5c0 5.7-8 10.6-8 10.6Z"/>',
  cupons: '<path d="M3.5 9V7.5a1 1 0 0 1 1-1h15a1 1 0 0 1 1 1V9a3 3 0 0 0 0 6v1.5a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1V15a3 3 0 0 0 0-6Z"/><path d="M14.5 7v2M14.5 11v2M14.5 15v2"/>',
  mais: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  buscar: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  enviar: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  filtros: '<path d="M4 6.5h16M7 12h10M10 17.5h4"/>',
  ordem: '<path d="M8 5v14M4.5 15.5 8 19l3.5-3.5M16 19V5M12.5 8.5 16 5l3.5 3.5"/>',
  fechar: '<path d="m6 6 12 12M18 6 6 18"/>',
  esquerda: '<path d="m15 5.5-6.5 6.5 6.5 6.5"/>',
  direita: '<path d="m9 5.5 6.5 6.5L9 18.5"/>',
  compartilhar: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="m8.3 10.8 7.4-3.6M8.3 13.2l7.4 3.6"/>',
  escudo: '<path d="M12 3.5 19.5 6v5.8c0 4.6-3.2 7.6-7.5 8.7-4.3-1.1-7.5-4.1-7.5-8.7V6Z"/><path d="m9 12 2.2 2.2L15.2 10"/>',
  relogio: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
  lixeira: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12.5h10L18 7M9 7V4.5h6V7"/>',
} as const;

export type NomeIcone = keyof typeof ICONES;
