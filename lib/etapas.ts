export const ETAPAS = ["Cliente e ambiente", "Autorização", "Coleta", "Verificações manuais", "Veredito e decisões", "Entrega"];

export function etapaAtual(status: string, pendentesManuais: number) {
  switch (status) {
    case "rascunho": return 1;
    case "autorizado":
    case "coletando": return 2;
    case "concluido": return pendentesManuais > 0 ? 3 : 4;
    case "entregue": return 5;
    case "aceito": return 6;
    default: return 0;
  }
}
