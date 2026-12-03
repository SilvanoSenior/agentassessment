// Catálogo de verificações do Agente de Assessment.
// Fonte única das regras: nível, ação, grau de automação e origem da medição.
// Gerado a partir da especificação publicada; alterar aqui exige nova versão.

export const CATALOGO_VERSAO = "2026.12.0";

export type Nivel = "B" | "D" | "A" | "I";
export type Automacao = "N0" | "N1" | "N2" | "N3" | "—";
export type Origem = "coletor" | "manual";

export interface Verificacao {
  id: string;
  nivel: Nivel;
  dominio: string;
  verificacao: string;
  porque: string;
  acao: string;
  quem: string;
  base: string;
  automacao: Automacao;
  origem: Origem;
  roteiro?: { responsavel: string; passos: string };
}

export const NIVEIS: Record<Nivel, { nome: string; descricao: string }> = {
  B: { nome: "Bloqueante", descricao: "A carga falha, gera dado errado ou fere obrigação legal. Precisa ser corrigido antes." },
  D: { nome: "Decisão do cliente", descricao: "O Ronda X funciona diferente. O cliente escolhe a alternativa e a decisão fica registrada." },
  A: { nome: "Atenção", descricao: "Corrigir ou configurar no projeto. Não impede a carga." },
  I: { nome: "Informativo", descricao: "Só para conhecimento do cliente e da consultoria." }
};

export const AUTOMACAO: Record<Automacao, { nome: string; descricao: string }> = {
  "N0": {
    "nome": "Só humano",
    "descricao": "O agente explica e registra; não prepara nem executa."
  },
  "N1": {
    "nome": "Agente prepara",
    "descricao": "Gera lista, planilha, roteiro ou termo; um humano executa."
  },
  "N2": {
    "nome": "Agente executa com aprovação",
    "descricao": "Executa ação do catálogo após simulação e uma aprovação."
  },
  "N3": {
    "nome": "Agente executa com dupla aprovação",
    "descricao": "Igual ao N2, com duas pessoas aprovando."
  },
  "—": {
    "nome": "Sem ação",
    "descricao": "Informativo."
  }
};

export const CATALOGO: Verificacao[] = [
  {
    "id": "P01",
    "nivel": "B",
    "dominio": "Pessoas",
    "verificacao": "Pessoas ativas sem CPF ou documento",
    "porque": "O integrador procura a pessoa pelo documento para não duplicar; sem documento não há chave e o Ronda X trata o documento como chave do cadastro.",
    "acao": "Completar o documento na origem (HCM ou XT).",
    "quem": "Cliente (RH), antes da carga",
    "base": "código",
    "automacao": "N1",
    "origem": "coletor",
    "roteiro": {
      "responsavel": "RH",
      "passos": "Agente gera a lista de pendentes por empresa e filial (chave técnica). RH completa o CPF no HCM, que é a origem. Se a pessoa não deveria estar ativa, RH ajusta a situação. Pessoas sem vínculo no HCM (terceiros cadastrados só no XT) são corrigidas na tela do XT."
    }
  },
  {
    "id": "P02",
    "nivel": "B",
    "dominio": "Pessoas",
    "verificacao": "CPF repetido em cadastros ativos. Separar: mesma pessoa em dois vínculos (normal) × pessoas diferentes (erro).",
    "porque": "O integrador liga o segundo cadastro à pessoa que já tem o documento: duas pessoas viram uma, com credenciais e papéis somados. O retorno de marcações também rejeita PIS/CPF duplicado.",
    "acao": "Corrigir os casos de pessoas diferentes. Mesma pessoa vira informativo.",
    "quem": "Cliente (RH), antes da carga",
    "base": "código",
    "automacao": "N1",
    "origem": "coletor",
    "roteiro": {
      "responsavel": "RH e consultoria",
      "passos": "Agente separa os grupos: mesmo nome e data de nascimento sugerem a mesma pessoa em dois vínculos (fica como informativo); nomes diferentes indicam erro de digitação. Humano confirma cada grupo. Para os erros, RH corrige o CPF no HCM. Nenhuma correção automática: trocar o CPF da pessoa errada é pior do que não corrigir."
    }
  },
  {
    "id": "P03",
    "nivel": "B",
    "dominio": "Pessoas",
    "verificacao": "Visitantes com crachá ou autorização vigente e sem documento (R090VIS, R090HCH, R097AIN)",
    "porque": "Segundo o SPRD112, o Ronda X não aceita visitante sem documento.",
    "acao": "Completar documento ou encerrar a visita antes do corte.",
    "quem": "Portaria, antes da carga",
    "base": "a confirmar",
    "automacao": "N1",
    "origem": "manual",
    "roteiro": {
      "responsavel": "Portaria",
      "passos": "Agente lista visitas abertas sem documento. A portaria completa o documento na próxima entrada ou encerra a visita. Na véspera do corte, roda de novo e encerra o que sobrou, com aprovação."
    }
  },
  {
    "id": "P04",
    "nivel": "I",
    "dominio": "Pessoas",
    "verificacao": "Visitantes sem crachá ou autorização vigente",
    "porque": "Não migram: a carga só leva visitas abertas. O histórico de visitas fica no XT.",
    "acao": "Definir onde o histórico será consultado.",
    "quem": "Consultoria, no projeto",
    "base": "código",
    "automacao": "N1",
    "origem": "manual"
  },
  {
    "id": "P05",
    "nivel": "A",
    "dominio": "Pessoas",
    "verificacao": "Nomes genéricos ou de teste em cadastros ativos (ex.: \"Admissão 01/04/2005\")",
    "porque": "Cadastro fantasma vira pessoa e licença no Ronda X.",
    "acao": "Inativar ou corrigir.",
    "quem": "Cliente, antes da carga",
    "base": "SPRD112",
    "automacao": "N3",
    "origem": "manual"
  },
  {
    "id": "P06",
    "nivel": "A",
    "dominio": "Pessoas",
    "verificacao": "Alunos, responsáveis, pacientes e pessoas não gratas ativos (contagem por tipo)",
    "porque": "Migram por serviços próprios; volume e documento precisam ser conferidos.",
    "acao": "Conferir documento e volume.",
    "quem": "Consultoria, antes da carga",
    "base": "código",
    "automacao": "N1",
    "origem": "manual"
  },
  {
    "id": "P07",
    "nivel": "I",
    "dominio": "Pessoas",
    "verificacao": "Pessoas com foto (contagem e tamanho total)",
    "porque": "Fotos são enviadas ao Ronda X; volume define duração da carga.",
    "acao": "Planejar janela da carga.",
    "quem": "Consultoria",
    "base": "código",
    "automacao": "N1",
    "origem": "manual"
  },
  {
    "id": "C01",
    "nivel": "B",
    "dominio": "Credenciais",
    "verificacao": "Crachás ativos sem número físico vigente (R038HCH sem R069FIS), quando o cliente usa mais de uma tecnologia",
    "porque": "O integrador usa o número lógico como físico e aplica a \"tecnologia padrão do crachá\" da configuração. Com mais de uma tecnologia, parte dos crachás para de funcionar.",
    "acao": "Cadastrar número físico ou separar por tecnologia antes da carga.",
    "quem": "Cliente e consultoria, antes da carga",
    "base": "código",
    "automacao": "N3",
    "origem": "coletor",
    "roteiro": {
      "responsavel": "Consultoria e cliente",
      "passos": "Agente cruza crachás sem número físico com as tecnologias em uso. Se houver uma tecnologia só, vira atenção (configurar a tecnologia padrão). Se houver mais de uma, a consultoria cadastra o número físico por lote, com dupla aprovação, ou separa a carga por tecnologia."
    }
  },
  {
    "id": "C02",
    "nivel": "A",
    "dominio": "Credenciais",
    "verificacao": "Tecnologias de crachá em uso (distintos R069FIS.TECCRA)",
    "porque": "Define a \"tecnologia padrão\" a configurar no integrador.",
    "acao": "Escolher a tecnologia padrão.",
    "quem": "Consultoria",
    "base": "código",
    "automacao": "N2",
    "origem": "coletor"
  },
  {
    "id": "C03",
    "nivel": "I",
    "dominio": "Credenciais",
    "verificacao": "Crachás de colaboradores demitidos",
    "porque": "Não migram (carga filtra situação de demissão).",
    "acao": "Nenhuma.",
    "quem": "—",
    "base": "código",
    "automacao": "—",
    "origem": "coletor"
  },
  {
    "id": "C04",
    "nivel": "A",
    "dominio": "Credenciais",
    "verificacao": "Crachás provisórios em uso",
    "porque": "No Ronda X o provisório é entregue na Recepção do Gestão de Portarias.",
    "acao": "Configurar Gestão de Portarias e validade do provisório.",
    "quem": "Consultoria",
    "base": "doc",
    "automacao": "N2",
    "origem": "manual"
  },
  {
    "id": "C05",
    "nivel": "D",
    "dominio": "Credenciais",
    "verificacao": "Crachá mestre em uso",
    "porque": "Sem equivalente localizado na documentação do Ronda X.",
    "acao": "Definir alternativa (papel com acesso amplo, autorizador).",
    "quem": "Cliente",
    "base": "a confirmar",
    "automacao": "N0",
    "origem": "manual"
  },
  {
    "id": "C06",
    "nivel": "A",
    "dominio": "Credenciais",
    "verificacao": "Credenciais de veículo ativas",
    "porque": "Migram por serviço próprio; conferir placa e vínculo com visitante.",
    "acao": "Conferir.",
    "quem": "Consultoria",
    "base": "código",
    "automacao": "N1",
    "origem": "manual"
  },
  {
    "id": "C07",
    "nivel": "B",
    "dominio": "Credenciais",
    "verificacao": "Leitoras biométricas de fabricante GeoMock, LG, FaceId ou \"Outros\"",
    "porque": "O integrador cria a leitora sem fabricante biométrico, sem aviso. A biometria para de validar.",
    "acao": "Trocar equipamento ou definir driver no Ronda X antes do corte.",
    "quem": "Consultoria e cliente",
    "base": "código",
    "automacao": "N0",
    "origem": "coletor",
    "roteiro": {
      "responsavel": "Consultoria e comercial",
      "passos": "Agente lista leitoras e pessoas afetadas. A consultoria confirma se o equipamento tem driver no Ronda X. Sem driver: troca de leitora ou manter o local no XT até a troca. Decisão registrada."
    }
  },
  {
    "id": "C08",
    "nivel": "A",
    "dominio": "Credenciais",
    "verificacao": "Pessoas com biometria por fabricante de template",
    "porque": "Templates migram, mas só valem em leitora do mesmo fabricante. Define se há recadastro.",
    "acao": "Planejar recadastro onde o fabricante mudar.",
    "quem": "Consultoria",
    "base": "código",
    "automacao": "N1",
    "origem": "manual"
  },
  {
    "id": "D01",
    "nivel": "D",
    "dominio": "Dispositivos",
    "verificacao": "Dispositivos ativos de bloqueio físico, central de incêndio, partição de alarmes ou terminal de autoatendimento",
    "porque": "O integrador registra \"não será integrado\" para essas categorias.",
    "acao": "Definir destino: Security Hub, totem do Ronda X ou manter no XT.",
    "quem": "Cliente e consultoria",
    "base": "código",
    "automacao": "N0",
    "origem": "coletor"
  },
  {
    "id": "D02",
    "nivel": "B",
    "dominio": "Dispositivos",
    "verificacao": "Dispositivo cujo pai está inativo ou não integrável",
    "porque": "O filho não é integrado (\"dispositivo pai não está integrado\").",
    "acao": "Corrigir hierarquia ou ativar o pai.",
    "quem": "Consultoria, antes da carga",
    "base": "código",
    "automacao": "N2",
    "origem": "coletor",
    "roteiro": {
      "responsavel": "Consultoria",
      "passos": "Agente mostra a árvore com o pai inativo ou fora de comunicação. Consultoria ativa o pai ou move o filho para o gerenciador correto, com aprovação."
    }
  },
  {
    "id": "D03",
    "nivel": "B",
    "dominio": "Dispositivos",
    "verificacao": "Dispositivo sem local físico, ou com local físico sem associação no integrador",
    "porque": "O integrador recusa o dispositivo.",
    "acao": "Cadastrar e associar o local físico.",
    "quem": "Consultoria, antes da carga",
    "base": "código",
    "automacao": "N2",
    "origem": "coletor",
    "roteiro": {
      "responsavel": "Consultoria",
      "passos": "Agente lista dispositivos e locais sem associação. Consultoria faz a associação dos locais físicos no integrador, com aprovação, antes dos dispositivos."
    }
  },
  {
    "id": "D04",
    "nivel": "B",
    "dominio": "Dispositivos",
    "verificacao": "Leitora sem direção: sem ambiente sensível, sem direção e sem local de entrada/saída",
    "porque": "A direção chega nula ao Ronda X.",
    "acao": "Informar local de entrada e/ou saída.",
    "quem": "Consultoria, antes da carga",
    "base": "a confirmar",
    "automacao": "N2",
    "origem": "coletor",
    "roteiro": {
      "responsavel": "Consultoria",
      "passos": "Agente propõe a direção pela posição do local (entrada, saída ou ambos) a partir dos locais vizinhos. Humano confirma cada leitora; executor grava com aprovação."
    }
  },
  {
    "id": "D05",
    "nivel": "B",
    "dominio": "Dispositivos",
    "verificacao": "Leitora com tecnologia fora de barras, proximidade, smart card, biométrico ou teclado",
    "porque": "O integrador assume código de barras, sem aviso.",
    "acao": "Corrigir a tecnologia no XT.",
    "quem": "Consultoria",
    "base": "código",
    "automacao": "N2",
    "origem": "coletor",
    "roteiro": {
      "responsavel": "Consultoria",
      "passos": "Agente lista leitoras com tecnologia fora do padrão. Consultoria informa a tecnologia correta; executor grava com aprovação."
    }
  },
  {
    "id": "D06",
    "nivel": "B",
    "dominio": "Dispositivos",
    "verificacao": "Modelo ou fabricante fora da lista de homologação do Ronda X",
    "porque": "Sem driver, o dispositivo não opera. REP-P, por exemplo, só existe no Ronda X.",
    "acao": "Trocar equipamento ou planejar homologação.",
    "quem": "Comercial e cliente",
    "base": "doc",
    "automacao": "N0",
    "origem": "manual",
    "roteiro": {
      "responsavel": "Comercial e cliente",
      "passos": "Agente compara modelos instalados com a lista oficial de homologação do Ronda X e gera a relação de troca com quantidades. Sem automação: é compra."
    }
  },
  {
    "id": "D07",
    "nivel": "B",
    "dominio": "Dispositivos",
    "verificacao": "REP sem empresa, filial ou CNPJ/CPF no local físico",
    "porque": "O REP não é integrado sem essas propriedades.",
    "acao": "Completar o cadastro.",
    "quem": "Cliente",
    "base": "código",
    "automacao": "N1",
    "origem": "manual",
    "roteiro": {
      "responsavel": "Cliente (fiscal)",
      "passos": "Agente lista REPs sem empresa, filial ou CNPJ/CPF. O cliente completa o cadastro da filial; a consultoria associa o local físico."
    }
  },
  {
    "id": "D08",
    "nivel": "A",
    "dominio": "Dispositivos",
    "verificacao": "Nome de leitora com mais de 50 caracteres",
    "porque": "O nome é truncado.",
    "acao": "Encurtar no XT.",
    "quem": "Consultoria",
    "base": "código",
    "automacao": "N2",
    "origem": "coletor"
  },
  {
    "id": "D09",
    "nivel": "I",
    "dominio": "Dispositivos",
    "verificacao": "Gerenciadores Telemática",
    "porque": "O integrador cria uma leitora auxiliar abaixo do gerenciador; comportamento esperado.",
    "acao": "Explicar ao cliente.",
    "quem": "—",
    "base": "código",
    "automacao": "—",
    "origem": "coletor"
  },
  {
    "id": "D10",
    "nivel": "I",
    "dominio": "Dispositivos",
    "verificacao": "Dispositivos inativos ou fora do modo de comunicação suportado",
    "porque": "Não migram.",
    "acao": "Confirmar que estão fora de uso.",
    "quem": "Consultoria",
    "base": "código",
    "automacao": "N1",
    "origem": "coletor"
  },
  {
    "id": "D11",
    "nivel": "A",
    "dominio": "Dispositivos",
    "verificacao": "Câmeras e servidores de CFTV",
    "porque": "Migram por serviços próprios e exigem Proxy CFTV no site.",
    "acao": "Prever Proxy CFTV.",
    "quem": "Consultoria",
    "base": "doc",
    "automacao": "N1",
    "origem": "manual"
  },
  {
    "id": "L01",
    "nivel": "B",
    "dominio": "Locais e regras",
    "verificacao": "Locais físicos sem associação no integrador",
    "porque": "Dispositivos e permissões dependem do local físico associado.",
    "acao": "Associar todos os locais em uso.",
    "quem": "Consultoria, antes da carga",
    "base": "código",
    "automacao": "N2",
    "origem": "manual",
    "roteiro": {
      "responsavel": "Consultoria",
      "passos": "Agente lista locais em uso por dispositivo ou permissão e sem associação. Consultoria associa no integrador, com aprovação. Pré-requisito de D03."
    }
  },
  {
    "id": "L02",
    "nivel": "A",
    "dominio": "Locais e regras",
    "verificacao": "Permissões sem dispositivo",
    "porque": "Viram papel só quando têm dispositivo ligado.",
    "acao": "Revisar ou descartar.",
    "quem": "Consultoria",
    "base": "código",
    "automacao": "N1",
    "origem": "manual"
  },
  {
    "id": "L03",
    "nivel": "B",
    "dominio": "Locais e regras",
    "verificacao": "Permissões com faixa horária",
    "porque": "No trecho lido, a carga de permissões leva só os dispositivos. Se a faixa não migrar, a pessoa passa a ter acesso fora do horário.",
    "acao": "Reconfigurar faixa horária do local ou da pessoa no Ronda X antes do corte.",
    "quem": "Equipe do integrador confirma",
    "base": "a confirmar",
    "automacao": "N3",
    "origem": "manual",
    "roteiro": {
      "responsavel": "Consultoria e cliente",
      "passos": "Depois de confirmado o comportamento do integrador: agente gera o mapa permissão → faixa → local. Consultoria recria as faixas no Ronda X antes de liberar os dispositivos, com dupla aprovação."
    }
  },
  {
    "id": "L04",
    "nivel": "A",
    "dominio": "Locais e regras",
    "verificacao": "Colaboradores com controle de faixa (R034DAC.CONFAI > 0)",
    "porque": "Escalas migram em lote; o Ronda X devolve erros por pessoa.",
    "acao": "Tratar os erros devolvidos.",
    "quem": "Consultoria",
    "base": "código",
    "automacao": "N1",
    "origem": "coletor"
  },
  {
    "id": "L05",
    "nivel": "A",
    "dominio": "Locais e regras",
    "verificacao": "Situações de afastamento que bloqueiam acesso (R010SIT.BLOACE)",
    "porque": "Viram suspensão de papel. Situação sem a marcação não bloqueia no Ronda X.",
    "acao": "Revisar situações.",
    "quem": "Cliente (RH)",
    "base": "código",
    "automacao": "N1",
    "origem": "coletor"
  },
  {
    "id": "L06",
    "nivel": "I",
    "dominio": "Locais e regras",
    "verificacao": "Bloqueios temporários abertos (R070BLO)",
    "porque": "Migram como bloqueio da pessoa.",
    "acao": "Nenhuma.",
    "quem": "—",
    "base": "código",
    "automacao": "—",
    "origem": "coletor"
  },
  {
    "id": "L07",
    "nivel": "I",
    "dominio": "Locais e regras",
    "verificacao": "Validade de ASO e Treinamento de Segurança (R034DAC, R034PLA)",
    "porque": "Migram como validades. Corrige o item \"verifique a aderência\" do SPRD112.",
    "acao": "Nenhuma.",
    "quem": "—",
    "base": "código",
    "automacao": "—",
    "origem": "coletor"
  },
  {
    "id": "L08",
    "nivel": "A",
    "dominio": "Locais e regras",
    "verificacao": "Tipos de visita com procedimentos fora dos 8 padrão",
    "porque": "O integrador associa procedimentos pela descrição; os que não batem se perdem.",
    "acao": "Revisar procedimentos.",
    "quem": "Consultoria",
    "base": "código",
    "automacao": "N2",
    "origem": "manual"
  },
  {
    "id": "L09",
    "nivel": "A",
    "dominio": "Locais e regras",
    "verificacao": "Usuários do XT que operam o sistema",
    "porque": "São integrados; permissões precisam de revisão no Ronda X.",
    "acao": "Revisar papéis de usuário.",
    "quem": "Cliente",
    "base": "código",
    "automacao": "N3",
    "origem": "manual"
  },
  {
    "id": "K01",
    "nivel": "A",
    "dominio": "Coexistência",
    "verificacao": "Ponto e HCM que leem marcações do XT",
    "porque": "As marcações feitas no Ronda X voltam para a R070ACC do XT. O XT continua sendo a base do ponto.",
    "acao": "Manter o XT ativo para o ponto.",
    "quem": "Arquitetura do cliente",
    "base": "código",
    "automacao": "N0",
    "origem": "manual"
  },
  {
    "id": "K02",
    "nivel": "D",
    "dominio": "Coexistência",
    "verificacao": "Histórico de acessos do XT (volume e período)",
    "porque": "A carga não leva histórico de acesso para o Ronda X.",
    "acao": "Definir retenção e consulta do histórico.",
    "quem": "Cliente",
    "base": "código",
    "automacao": "N0",
    "origem": "manual"
  },
  {
    "id": "K03",
    "nivel": "I",
    "dominio": "Coexistência",
    "verificacao": "Plano de corte por dispositivo",
    "porque": "O integrador migra dispositivo a dispositivo, desligando ou desabilitando no XT.",
    "acao": "Planejar ordem do corte.",
    "quem": "Consultoria",
    "base": "código",
    "automacao": "N1",
    "origem": "manual"
  },
  {
    "id": "K04",
    "nivel": "A",
    "dominio": "Coexistência",
    "verificacao": "Versão do Ronda XT",
    "porque": "O integrador muda o tratamento de CNPJ a partir da versão 6.10.4.90.",
    "acao": "Atualizar o XT se estiver abaixo.",
    "quem": "Consultoria",
    "base": "código",
    "automacao": "N1",
    "origem": "manual"
  },
  {
    "id": "G01",
    "nivel": "D",
    "dominio": "Gap funcional",
    "verificacao": "Bloqueio por falta em uso (dias de falta configurados e pessoas controladas)",
    "porque": "Não aparece entre as validações do Ronda X.",
    "acao": "Alternativa no processo do RH, ou aceitar a perda.",
    "quem": "Cliente",
    "base": "doc",
    "automacao": "N0",
    "origem": "manual"
  },
  {
    "id": "G02",
    "nivel": "B",
    "dominio": "Gap funcional",
    "verificacao": "Recinto alfandegado (ADE Coana, Portaria RFB 143, BDCC) em uso",
    "porque": "Obrigação legal; não encontrado na documentação do Ronda X.",
    "acao": "Manter no XT até haver equivalente.",
    "quem": "Produto",
    "base": "doc",
    "automacao": "N0",
    "origem": "manual",
    "roteiro": {
      "responsavel": "Produto e cliente",
      "passos": "Sem automação. Recinto alfandegado fica no XT até existir equivalente. O agente registra a exceção e exclui esses locais da carga."
    }
  },
  {
    "id": "G03",
    "nivel": "D",
    "dominio": "Gap funcional",
    "verificacao": "Outras funções sem equivalente encontrado (ver aba Gap)",
    "porque": "Perda de função.",
    "acao": "Ver alternativa na aba Gap.",
    "quem": "Cliente",
    "base": "doc",
    "automacao": "N0",
    "origem": "manual"
  },
  {
    "id": "G04",
    "nivel": "A",
    "dominio": "Gap funcional",
    "verificacao": "E-mail por tipo de incidente configurado",
    "porque": "Não há carga de tipos de incidente; reconfigurar no Ronda X.",
    "acao": "Reconfigurar.",
    "quem": "Consultoria",
    "base": "SPRD112",
    "automacao": "N2",
    "origem": "manual"
  },
  {
    "id": "X01",
    "nivel": "D",
    "dominio": "Customização",
    "verificacao": "Regras LSP por processo",
    "porque": "Não existe LSP no Ronda X.",
    "acao": "Ver destino na aba Customizações.",
    "quem": "Cliente e consultoria",
    "base": "SPRD112",
    "automacao": "N1",
    "origem": "manual"
  },
  {
    "id": "X02",
    "nivel": "D",
    "dominio": "Customização",
    "verificacao": "Regras LSP por evento de tela",
    "porque": "Não existe LSP no Ronda X.",
    "acao": "Ver destino na aba Customizações.",
    "quem": "Cliente e consultoria",
    "base": "SPRD112",
    "automacao": "N1",
    "origem": "manual"
  },
  {
    "id": "X03",
    "nivel": "D",
    "dominio": "Customização",
    "verificacao": "Processos automáticos de regra ou SQL",
    "porque": "Não rodam no Ronda X.",
    "acao": "Ver destino na aba Customizações.",
    "quem": "Cliente e consultoria",
    "base": "doc",
    "automacao": "N1",
    "origem": "manual"
  },
  {
    "id": "X04",
    "nivel": "A",
    "dominio": "Customização",
    "verificacao": "Validação de acesso customizada (REST/SOAP) na Concentradora",
    "porque": "O Ronda X tem validação customizada por URL, com contrato próprio.",
    "acao": "Adaptar o serviço ao contrato do Ronda X.",
    "quem": "Desenvolvimento do cliente",
    "base": "doc",
    "automacao": "N1",
    "origem": "manual"
  },
  {
    "id": "X05",
    "nivel": "D",
    "dominio": "Customização",
    "verificacao": "Relatórios customizados (sem contar SPRD*)",
    "porque": "Não migram.",
    "acao": "Refazer, trocar por Analytics Ronda ou descartar.",
    "quem": "Cliente",
    "base": "SPRD112",
    "automacao": "N1",
    "origem": "manual"
  },
  {
    "id": "X06",
    "nivel": "D",
    "dominio": "Customização",
    "verificacao": "Layouts de importação/exportação customizados",
    "porque": "Não migram.",
    "acao": "Trocar por API ou descartar.",
    "quem": "Cliente",
    "base": "SPRD112",
    "automacao": "N1",
    "origem": "manual"
  },
  {
    "id": "X07",
    "nivel": "D",
    "dominio": "Customização",
    "verificacao": "Telas do Gerador de Telas (SGI) e campos de usuário",
    "porque": "Não migram; a carga lê colunas fixas.",
    "acao": "Ver destino na aba Customizações.",
    "quem": "Cliente",
    "base": "a confirmar",
    "automacao": "N1",
    "origem": "manual"
  },
  {
    "id": "X08",
    "nivel": "D",
    "dominio": "Customização",
    "verificacao": "Integrações de terceiros que leem ou gravam direto na base do XT",
    "porque": "Funcionam só enquanto o XT existir.",
    "acao": "Migrar para API do Ronda X ou manter coexistência.",
    "quem": "Arquitetura do cliente",
    "base": "a confirmar",
    "automacao": "N0",
    "origem": "manual"
  }
];

export const GAP_FUNCIONAL = [
  {
    "funcao": "Bloqueio por falta",
    "detectar": "Dias de falta para bloquear configurado; pessoas controladas",
    "situacao": "no",
    "evidencia": "Busca na doc do Ronda X; validações listadas em \"Tipos de validação de acesso\"",
    "nivel": "D",
    "alternativa": "Processo do RH; ou aceitar a perda"
  },
  {
    "funcao": "Revista aleatória",
    "detectar": "Configuração ativa e eventos de revista",
    "situacao": "no",
    "evidencia": "Busca na doc do Ronda X",
    "nivel": "D",
    "alternativa": "Procedimento manual na portaria"
  },
  {
    "funcao": "Controle de chaves (claviculário)",
    "detectar": "Movimentações de chaves no período",
    "situacao": "no",
    "evidencia": "Busca na doc do Ronda X",
    "nivel": "D",
    "alternativa": "Gestão de Rotinas, ou manter no XT"
  },
  {
    "funcao": "Guarda-volumes",
    "detectar": "Uso de guarda-volumes no período",
    "situacao": "no",
    "evidencia": "Busca na doc do Ronda X",
    "nivel": "D",
    "alternativa": "Manter no XT ou processo manual"
  },
  {
    "funcao": "Recinto alfandegado (ADE, RFB 143, BDCC)",
    "detectar": "Registros de recinto e integração BDCC",
    "situacao": "no",
    "evidencia": "Busca na doc do Ronda X",
    "nivel": "B",
    "alternativa": "Manter no XT"
  },
  {
    "funcao": "Gestão de veículos de frota",
    "detectar": "Movimentações de frota",
    "situacao": "pa",
    "evidencia": "Ronda X tem Gestão de Veículos (acesso), não frota",
    "nivel": "D",
    "alternativa": "Gestão de Veículos para o acesso; frota fora"
  },
  {
    "funcao": "Verticais hospitais e ensino",
    "detectar": "Pacientes, acompanhantes, alunos e responsáveis ativos",
    "situacao": "pa",
    "evidencia": "Cadastros migram pelo integrador; rotinas verticais não encontradas",
    "nivel": "D",
    "alternativa": "Validar rotina a rotina com PO"
  },
  {
    "funcao": "Acionamentos programados",
    "detectar": "Acionamentos cadastrados",
    "situacao": "no",
    "evidencia": "Busca na doc do Ronda X",
    "nivel": "D",
    "alternativa": "Comando manual ou automação externa"
  },
  {
    "funcao": "Bloqueio de crachá por identificador ou filial",
    "detectar": "Bloqueios ativos por identificador/filial",
    "situacao": "no",
    "evidencia": "Busca na doc do Ronda X",
    "nivel": "D",
    "alternativa": "Suspensão de papel por grupo"
  },
  {
    "funcao": "Controle de jornada (Concentradora)",
    "detectar": "Pessoas com controle de jornada",
    "situacao": "pa",
    "evidencia": "Ronda X tem interjornada; jornada completa não encontrada",
    "nivel": "D",
    "alternativa": "Interjornada + faixa da pessoa"
  },
  {
    "funcao": "Créditos de acesso (refeitório)",
    "detectar": "Créditos concedidos no período",
    "situacao": "ok",
    "evidencia": "Doc \"Créditos de acesso\" do Ronda X",
    "nivel": "I",
    "alternativa": "Reconfigurar"
  },
  {
    "funcao": "Interjornada",
    "detectar": "Liberações de interjornada",
    "situacao": "ok",
    "evidencia": "Doc \"Tipos de validação de acesso\"",
    "nivel": "I",
    "alternativa": "Reconfigurar"
  },
  {
    "funcao": "Antidupla, lotação, nível",
    "detectar": "Locais com controle ativo",
    "situacao": "ok",
    "evidencia": "Doc \"Tipos de validação de acesso\"",
    "nivel": "I",
    "alternativa": "Reconfigurar"
  },
  {
    "funcao": "Faixa horária",
    "detectar": "Faixas por permissão e por pessoa",
    "situacao": "pa",
    "evidencia": "Ronda X tem faixa do local e da pessoa; migração da faixa da permissão a confirmar",
    "nivel": "B",
    "alternativa": "Reconfigurar antes do corte"
  },
  {
    "funcao": "Notificação de acesso",
    "detectar": "Notificações configuradas",
    "situacao": "ok",
    "evidencia": "Doc \"Notificação de acesso\" do Ronda X",
    "nivel": "I",
    "alternativa": "Reconfigurar"
  },
  {
    "funcao": "Validação customizada",
    "detectar": "Leitores com endereço de validação customizada",
    "situacao": "ok",
    "evidencia": "Doc \"Validação de acesso customizada\" (XT e X)",
    "nivel": "A",
    "alternativa": "Adaptar ao contrato do Ronda X"
  },
  {
    "funcao": "Validade de ASO e treinamento",
    "detectar": "Pessoas com validade preenchida",
    "situacao": "ok",
    "evidencia": "Migra pelo integrador (R034DAC, R034PLA)",
    "nivel": "I",
    "alternativa": "Nenhuma"
  },
  {
    "funcao": "Portaria de pessoas e veículos",
    "detectar": "Visitas, carga e descarga, táxi, estacionamento",
    "situacao": "pa",
    "evidencia": "Ronda X tem Gestão de Portarias e Portaria de Veículos",
    "nivel": "A",
    "alternativa": "Validar fluxo a fluxo"
  },
  {
    "funcao": "Mapa de Ambientes (A-Map)",
    "detectar": "Plantas e alarmes configurados",
    "situacao": "pa",
    "evidencia": "Doc \"Migração A-Map x Security Hub\"",
    "nivel": "A",
    "alternativa": "Security Hub"
  },
  {
    "funcao": "Ponto (REP)",
    "detectar": "REPs ativos",
    "situacao": "ok",
    "evidencia": "Ronda X integra REP-C; REP-P só no Ronda X (KCS)",
    "nivel": "A",
    "alternativa": "Conferir homologação por modelo"
  }
] as const;

export const CUSTOMIZACOES = [
  {
    "tipo": "Regras LSP por processo",
    "detectar": "Já detectado pelo SPRD112 (lista os processos)",
    "risco": "Lógica de negócio some sem aviso",
    "caminho": "Equivalente nativo; validação customizada por URL; BPM; descartar",
    "nivel": "D"
  },
  {
    "tipo": "Regras LSP por evento de tela",
    "detectar": "Já detectado pelo SPRD112 (tela e código da regra)",
    "risco": "Validação de tela some; dado pode entrar errado",
    "caminho": "Validação no Ronda X, BPM ou API; descartar",
    "nivel": "D"
  },
  {
    "tipo": "Processos automáticos (regra e SQL)",
    "detectar": "Cadastro de processos automáticos ativos",
    "risco": "Rotina agendada para de rodar",
    "caminho": "Job externo via API do Ronda X; descartar",
    "nivel": "D"
  },
  {
    "tipo": "Validação customizada REST/SOAP",
    "detectar": "Leitores com endereço de validação customizada",
    "risco": "Acesso é liberado sem a validação",
    "caminho": "Validação customizada por URL do Ronda X (contrato diferente)",
    "nivel": "A"
  },
  {
    "tipo": "Telas do Gerador de Telas (SGI)",
    "detectar": "Formulários publicados (tabela a confirmar)",
    "risco": "Cadastro paralelo some",
    "caminho": "Tela no Senior X, BPM ou descartar",
    "nivel": "D"
  },
  {
    "tipo": "Campos de usuário",
    "detectar": "Campos USU_ nas tabelas do Ronda (tabela a confirmar)",
    "risco": "Dado não é levado pela carga",
    "caminho": "Campo em outra entidade, documento ou descartar",
    "nivel": "D"
  },
  {
    "tipo": "Relatórios .GER customizados",
    "detectar": "Já detectado pelo SPRD112; excluir SPRD*",
    "risco": "Relatório some",
    "caminho": "Analytics Ronda, relatório do Ronda X, descartar",
    "nivel": "D"
  },
  {
    "tipo": "Layouts de importação/exportação",
    "detectar": "Já detectado pelo SPRD112",
    "risco": "Integração por arquivo para",
    "caminho": "API do Ronda X",
    "nivel": "D"
  },
  {
    "tipo": "Integrações diretas na base",
    "detectar": "Usuários de banco, triggers e jobs fora do Senior (a confirmar)",
    "risco": "Para de funcionar quando o XT sair",
    "caminho": "API do Ronda X; coexistência",
    "nivel": "D"
  },
  {
    "tipo": "E-mails e notificações por regra",
    "detectar": "Uso de funções de e-mail em regras",
    "risco": "Avisos param",
    "caminho": "Notificação de acesso; e-mail por tipo de incidente",
    "nivel": "D"
  }
] as const;

export const ACOES = [
  {
    "acao": "Associar local físico",
    "fecha": "L01, D03",
    "canal": "Tela de associação do integrador",
    "aprovacao": "Simples",
    "desfazer": "Remover associação"
  },
  {
    "acao": "Corrigir direção, tecnologia ou nome de leitora",
    "fecha": "D04, D05, D08",
    "canal": "Serviço ou tela de dispositivos do XT (a confirmar)",
    "aprovacao": "Simples",
    "desfazer": "Valor anterior guardado"
  },
  {
    "acao": "Corrigir hierarquia de dispositivo",
    "fecha": "D02",
    "canal": "Serviço ou tela de dispositivos do XT (a confirmar)",
    "aprovacao": "Simples",
    "desfazer": "Valor anterior guardado"
  },
  {
    "acao": "Definir tecnologia padrão do crachá",
    "fecha": "C02",
    "canal": "Configuração do integrador",
    "aprovacao": "Simples",
    "desfazer": "Valor anterior guardado"
  },
  {
    "acao": "Configurar Gestão de Portarias e e-mail de incidente",
    "fecha": "C04, G04",
    "canal": "API do Ronda X",
    "aprovacao": "Simples",
    "desfazer": "Remover configuração"
  },
  {
    "acao": "Cadastrar número físico de crachá",
    "fecha": "C01",
    "canal": "Serviço ou tela de crachás do XT (a confirmar)",
    "aprovacao": "Dupla",
    "desfazer": "Encerrar o número físico"
  },
  {
    "acao": "Recriar faixa horária e papel",
    "fecha": "L03, L09",
    "canal": "API do Ronda X",
    "aprovacao": "Dupla",
    "desfazer": "Remover faixa ou papel"
  },
  {
    "acao": "Inativar cadastro fantasma",
    "fecha": "P05",
    "canal": "Tela do XT ou HCM",
    "aprovacao": "Dupla",
    "desfazer": "Reativar"
  },
  {
    "acao": "Gerar lista ou tarefa para o RH",
    "fecha": "P01, P02, L05",
    "canal": "Planilha e tarefa no fluxo do cliente",
    "aprovacao": "Não precisa",
    "desfazer": "—"
  },
  {
    "acao": "Gerar termo de decisão",
    "fecha": "Itens de decisão do cliente",
    "canal": "Documento e fluxo de assinatura",
    "aprovacao": "Assinatura do cliente",
    "desfazer": "Novo termo"
  }
] as const;

export const porId = (id: string) => CATALOGO.find((v) => v.id === id);
