// Banners intercalados nas listas de vídeo (Resenha, nas duas abas, e Meus
// replays): as campanhas no ar (do We Racha ou de parceiro), o aviso de que os
// replays expiram e, sem nenhuma campanha, a divulgação fixa do nosso
// Instagram. Regra pura, sem React, pra ser copiada igual no app de jogador.
//
// ONDE entra banner não depende de ter campanha: um a cada INTERVALO vídeos
// (depois do 3º, 6º, 9º…). O jogador não desce muito na lista, então o ritmo é
// curto de propósito (2026-10-22; antes era o 1º depois do 3º e depois a cada 5
// a 8). Posição fixa pra não pular a cada render nem quando o scroll infinito
// anexa uma página nova.
//
// O QUE entra em cada espaço: um a cada 3 é o aviso de que os replays expiram
// (o 2º, o 5º, o 8º…). Ele ficava num banner fixo no topo de Replays, que
// chamava atenção demais (saiu em 2026-10-27). Quem passa `comAvisoExpiracao`
// false (aba Favoritos) não tem aviso. Os outros espaços percorrem as campanhas
// do GET /api/v1/campanhas NA ORDEM EM QUE VIERAM, que é a ordem escolhida no
// /admin/campanhas, sem distinguir We Racha de parceiro (desde 2026-12-02;
// antes as do We Racha tinham espaço próprio). Acabou a lista, volta pra
// primeira. Sem nenhuma campanha no ar, esses espaços ficam com o Instagram
// fixo de MENSAGENS_BANNER_INSTAGRAM, como sempre foi.

export const INSTAGRAM_USUARIO = "weracha.app";
export const INSTAGRAM_URL = `https://www.instagram.com/${INSTAGRAM_USUARIO}`;

const INTERVALO = 3;

export type MensagemBannerInstagram = { titulo: string; texto: string };

// Alterna entre "poste marcando" e "siga a página", na ordem em que os banners
// do Instagram aparecem na lista.
export const MENSAGENS_BANNER_INSTAGRAM: MensagemBannerInstagram[] = [
  {
    titulo: "Fez golaço? Mostra pro mundo",
    texto: `Baixe o vídeo e poste no Instagram marcando @${INSTAGRAM_USUARIO}.`,
  },
  {
    titulo: "Siga a gente no Instagram",
    texto: `Os melhores lances dos rachas aparecem no @${INSTAGRAM_USUARIO}.`,
  },
  {
    titulo: "Quer seu lance no nosso perfil?",
    texto: `Posta o replay e marca @${INSTAGRAM_USUARIO} na publicação. A gente reposta os melhores.`,
  },
];

// `mensagem` indexa MENSAGENS_BANNER_INSTAGRAM; `campanha` indexa a lista
// inteira de campanhas no ar que a tela recebeu (GET /api/v1/campanhas).
export type BannerDoFeed =
  | { tipo: "instagram"; mensagem: number }
  | { tipo: "expiracao" }
  | { tipo: "campanha"; campanha: number };

// Posição do aviso no rodízio dos espaços: o 2º de cada 3.
const ESPACOS_POR_AVISO = 3;
const POSICAO_DO_AVISO = 1;

// Número (0-based) do espaço de banner logo depois do vídeo na posição
// `indice` (0-based) da lista, ou null se não vai banner ali.
// - Enquanto ainda tem página pra carregar (`listaCompleta` false), nunca põe
//   banner depois do último vídeo carregado, senão ele "pula" pra baixo quando
//   chega a próxima página.
// - Lista completa com menos vídeos que o INTERVALO (ex.: jogador com 1 ou 2
//   gols em Meus replays) mostra o banner no fim, pra ele não sumir de vez.
function espacoDeBannerDepoisDe(
  indice: number,
  totalCarregado: number,
  listaCompleta: boolean
): number | null {
  const ultimo = indice === totalCarregado - 1;
  if (ultimo && !listaCompleta) return null;
  if (ultimo && totalCarregado < INTERVALO) return 0;
  return (indice + 1) % INTERVALO === 0 ? (indice + 1) / INTERVALO - 1 : null;
}

// Banner que vai logo depois do vídeo na posição `indice` (0-based), ou null.
// `totalCampanhas` é o tamanho da lista de campanhas no ar (0 = Instagram fixo).
export function bannerDoFeedDepoisDe(
  indice: number,
  totalCarregado: number,
  listaCompleta: boolean,
  totalCampanhas: number,
  comAvisoExpiracao = true
): BannerDoFeed | null {
  const espaco = espacoDeBannerDepoisDe(indice, totalCarregado, listaCompleta);
  if (espaco === null) return null;
  // `contador` = quantos espaços sem aviso vieram antes deste: é o que anda na
  // lista de campanhas (ou nas mensagens do Instagram), sem pular nenhuma.
  let contador = espaco;
  if (comAvisoExpiracao) {
    if (espaco % ESPACOS_POR_AVISO === POSICAO_DO_AVISO) return { tipo: "expiracao" };
    const avisosAntes = Math.floor(
      (espaco + ESPACOS_POR_AVISO - 1 - POSICAO_DO_AVISO) / ESPACOS_POR_AVISO
    );
    contador = espaco - avisosAntes;
  }
  if (totalCampanhas > 0) return { tipo: "campanha", campanha: contador % totalCampanhas };
  return { tipo: "instagram", mensagem: contador % MENSAGENS_BANNER_INSTAGRAM.length };
}
