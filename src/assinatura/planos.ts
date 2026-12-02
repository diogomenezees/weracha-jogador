import { Cloud, Smartphone, Users, Video, type LucideIcon } from "@/ui/Icone";

// Os dois planos da assinatura com a lista completa de recursos. Cópia de
// weracha-site/lib/planos.ts (mesmos textos, mesma ordem): mudou lá, muda aqui.
// Spec: weracha-site/docs/especificacao/20-assinatura-pro.md.

// `cam`: a linha do We Racha Cam no Free (some com a cobrança desligada e fora do
// modal do selo FREE). Igual ao site.
export type RecursoPlano = { texto: string; Icone?: LucideIcon; destaque?: boolean; cam?: boolean; soNoPlano?: boolean };

export type Plano = {
  nome: string;
  preco: string;
  periodo?: string;
  resumo: string;
  porJogador?: string;
  emBreve: boolean;
  recursos: RecursoPlano[];
};

export const PLANO_FREE: Plano = {
  nome: "Free",
  preco: "Grátis",
  resumo: "Tudo pra organizar o racha, com o replay guardado no celular.",
  emBreve: false,
  recursos: [
    { texto: "Sem limite de jogadores no grupo", Icone: Users, destaque: true },
    { texto: "Grupos, check-in, sorteio de times e lista de presença" },
    { texto: "Gerencie os jogadores do grupo: admins, mensalistas e avulsos" },
    { texto: "Placar ao vivo e resultado da partida" },
    { texto: "Ranking de artilheiros do grupo, mês a mês" },
    { texto: "Enquetes pra combinar horário, local e o que a galera precisar" },
    { texto: "Performance de cada jogador" },
    {
      texto: "Replays gravados pelo We Racha Cam, um app à parte num celular no tripé (1 celular por partida)",
      Icone: Smartphone,
      cam: true,
    },
  ],
};

export const PLANO_PRO: Plano = {
  nome: "Pro",
  preco: "R$ 19,90",
  periodo: "/mês",
  resumo: "Cada gol vai pra nuvem: o grupo inteiro assiste, comenta e baixa pelo app.",
  porJogador: "R$ 1,00 por jogador num grupo de 20",
  emBreve: false,
  recursos: [
    { texto: "Tudo do Free", soNoPlano: true },
    { texto: "Gols salvos na nuvem em até 5 grupos", Icone: Cloud, destaque: true, soNoPlano: true },
    { texto: "Todo mundo do grupo assiste o replay de cada gol no app" },
    { texto: "Comente os gols do racha com a galera" },
    { texto: "Baixe os seus gols e compartilhe onde quiser" },
    { texto: "Até 3 celulares gravando a mesma partida, de ângulos diferentes" },
    { texto: "Replays sem a faixa de propaganda do plano Free" },
    { texto: "Grave também lances e faltas na tela ao vivo" },
    { texto: "Os replays ficam disponíveis por 4 meses" },
    { texto: "Favorite seus gols com ❤ e eles ficam salvos por mais tempo" },
  ],
};

// Chave "Cobrança do Pro" do /admin desligada (o We Racha Cam ainda não está nas
// lojas): a gravação sai do Free e vai pro Pro "Em breve", logo depois de "Tudo do
// Free" e em destaque (desde 2026-11-30), pra quem lê ver que vem um app de câmera
// junto, o que justifica o preço. Igual a planosConforme do site.
const RECURSO_GRAVA_NO_CELULAR = "Replays gravados pelo We Racha Cam, um app à parte num celular no tripé (1 celular por partida)";

const RECURSO_CAM_NO_PRO: RecursoPlano = {
  texto: "We Racha Cam: um app à parte que grava os gols do racha num celular no tripé",
  Icone: Video,
  destaque: true,
};

export function planosConforme(cobrancaLigada: boolean): { free: Plano; pro: Plano } {
  if (cobrancaLigada) return { free: PLANO_FREE, pro: PLANO_PRO };
  const [tudoDoFree, ...outros] = PLANO_PRO.recursos;
  return {
    free: {
      ...PLANO_FREE,
      resumo: "Tudo pra organizar o racha, do check-in ao artilheiro.",
      recursos: PLANO_FREE.recursos.filter((r) => r.texto !== RECURSO_GRAVA_NO_CELULAR),
    },
    pro: { ...PLANO_PRO, emBreve: true, recursos: [tudoDoFree, RECURSO_CAM_NO_PRO, ...outros] },
  };
}
