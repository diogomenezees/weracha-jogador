// ─────────────────────────────────────────────────────────────────────────────
// CONTRATO COPIADO DO SITE — Nível 1. Fonte: weracha-site/docs/especificacao/16-api-v1.md
// (§2 formato de erro, §4 autenticação) + weracha-site/app/api/v1/**.
// Só os tipos que o app consome hoje. Cresce conforme cada tela entra.
// ─────────────────────────────────────────────────────────────────────────────

import type { CodigoErro } from "./codigos-erro";
import type { AtividadeGrupo } from "./atividades";

/** Corpo de TODA resposta de falha de `/api/v1/*` (16-api-v1.md §2). */
export type RespostaErro = {
  /** Enum estável. É nisso que o app decide a mensagem/idioma, nunca em `mensagem`. */
  codigo: CodigoErro;
  /** Texto em PT-BR. Só debug/telemetria/fallback. */
  mensagem: string;
  /** Valor dinâmico que antes ficava preso dentro do texto (prazos, contagens, nomes). */
  detalhe?: Record<string, unknown>;
};

/** Jogador logado, como vem no login (`POST /auth/token`). Espelha o DTO
 * `JogadorEmPartida` + telefone. Subconjunto de `MeuPerfil`. */
export type JogadorSessao = {
  id: string;
  telefone: string;
  nome: string;
  apelido: string | null;
  fotoUrl: string | null;
};

/** GET /api/v1/me — perfil do jogador autenticado. Cópia literal do shape de
 * `colunasMeuPerfil` em weracha-site/lib/jogadoresSeguro.ts. Sem credencial. */
export type MeuPerfil = {
  id: string;
  telefone: string;
  nome: string;
  apelido: string | null;
  fotoUrl: string | null;
  /** ISO, ou null se nunca concluiu/pulou o onboarding. Decide o rodapé do /painel. */
  onboardingConcluidoEm: string | null;
  email: string | null;
  emailNotificacoes: boolean;
  /** Push dos avisos do Mural (seção Autorizações do perfil). Site desde
   * 2026-11-03; perfil guardado antes disso não tem o campo (vira true). */
  muralPush: boolean;
  /** "AAAA-MM-DD" ou null. */
  dataNascimento: string | null;
};

/** GET /api/v1/mural — um aviso do dono do site. `enviadoEm` ISO. */
export type AvisoDoMural = {
  id: string;
  titulo: string;
  corpo: string;
  enviadoEm: string;
};

/** GET /api/v1/conta/exclusao — pendências + solicitação de exclusão pendente.
 * Cópia de `DadosDaTelaExclusaoConta` em
 * weracha-site/lib/services/exclusaoConta.ts. */
export type DadosDaTelaExclusaoConta = {
  pendencias: { grupos: { id: string; nome: string }[] };
  solicitacaoPendente: { criadoEm: string } | null;
};

// ── Fluxo de acesso pré-login (16-api-v1.md §4) ─────────────────────────────
// Copiado de weracha-site/lib/auth-tipos.ts. Todas as rotas abaixo são
// `rotaApiPublica` com `csrf: false` (o app chama antes de ter Bearer).

// POST /api/v1/auth/telefone/status — o que pedir a seguir pra esse telefone.
// Sem o nome do dono de propósito (evita oráculo de "de quem é esse número").
export type StatusTelefone =
  | { estado: "novo" }
  | { estado: "sem_senha"; validado: boolean }
  | { estado: "com_senha"; validado: boolean; precisaAssinarTermos: boolean };

// Sucesso das rotas que disparam SMS (telefone/codigo, senha/recuperar). Fora de
// produção o site simula o SMS: `simulado` vem true e `mensagemSimulada` traz o
// texto com o código (pra testar contra o site Local sem SMS real).
export type EnvioCodigoSms = {
  proximoCooldownSeg: number;
  simulado: boolean;
  mensagemSimulada?: string;
};

// POST /api/v1/auth/telefone/codigo
export type EnviarCodigoTelefoneRequest = { telefone: string; nome?: string };
// POST /api/v1/auth/telefone/confirmar
export type ConfirmarCodigoRequest = { telefone: string; codigo: string };
// POST /api/v1/auth/senha/recuperar
export type RecuperarSenhaRequest = { telefone: string };
// POST /api/v1/auth/senha/definir — cria a 1ª senha (conta sem senha + telefone
// já validado; `codigo` dispensado) ou redefine (conta com senha; `codigo` do
// SMS de senha/recuperar obrigatório). Nunca faz Set-Cookie.
export type DefinirSenhaRequest = { telefone: string; senha: string; codigo?: string };

// ── GET /api/v1/termos/status ──────────────────────────────────────────────
export type StatusTermos = { precisaAssinar: boolean; versaoAtual: number };

// ── Convites (16-api-v1.md §6) ─────────────────────────────────────────────
// Copiado de weracha-site/lib/services/convites.ts.
// GET /api/v1/convites/{token} — público (a tela de convite abre deslogado).
export type ConvitePublico = {
  token: string;
  grupoId: string;
  grupoNome: string;
  partidaId: string | null;
  enqueteId: string | null;
};
// POST /api/v1/convites/{token} — autenticado (o app chama logo após o login).
// `destino` é um caminho do site (/grupos/{id}, .../partidas/{id}/checkin,
// .../enquetes?enquete={id}); as rotas do app têm o mesmo formato. Ver rotaDoConvite
// em src/convites.ts.
export type ResultadoConvite = {
  ok: true;
  grupoId: string;
  destino: string;
  jaEraMembro: boolean;
};

// ── POST /api/v1/auth/token ─────────────────────────────────────────────────
// Login por telefone/senha pra cliente Bearer. NÃO cria conta nem senha.

export type LoginRequest = {
  telefone: string;
  senha: string;
  /** Rótulo do aparelho pra futura tela "meus aparelhos" (ex.: "iPhone do Diogo"). */
  nomeDispositivo?: string;
};

export type LoginResposta = {
  /** Valor cru do Bearer. Guardar; o servidor só tem o sha256. Expira em 10 dias deslizantes. */
  token: string;
  jogador: JogadorSessao;
};

// ── GET /api/v1/grupos ──────────────────────────────────────────────────────
// Grupos do jogador logado. Espelha `Grupo` de weracha-site/lib/actions/grupos.ts.

export type TipoGrupo = "RECORRENTE" | "AVULSO";
export type PapelGrupo = "ADMIN" | "MEMBRO";

export type PartidaResumo = {
  id: string;
  /** ISO. */
  data: string;
  duracaoMin: number | null;
  cancelada: boolean;
  descricao: string | null;
};

export type HorarioGrupo = {
  id: string;
  diaSemana: number | null;
  horaInicio: string;
  duracaoMin: number;
};

export type Grupo = {
  id: string;
  nome: string;
  descricao: string | null;
  tipo: TipoGrupo;
  dataAvulsa: string | null;
  horarios: HorarioGrupo[];
  esporte: string;
  quadraId: string | null;
  // Valor inicial de "jogadores por time" na tela Configurar partida.
  jogadoresPorTime: number;
  // Configurações do grupo (desde 2026-10-28). Opcionais: servidor antigo não
  // manda (vira 24h e sem limite, ver horasDoCheckin/limiteDoGrupo em
  // src/grupos.ts).
  checkinAbreHorasAntes?: number;
  limiteCheckins?: number | null;
  // true = todo membro vê o score dos outros (desde 2026-10-29; opcional).
  scoreVisivelTodos?: boolean;
  // true = cada jogador ajusta o próprio score; false = só os admins mudam e o
  // jogador vê o dele com cadeado (desde 2026-11-17; opcional, ausente = true).
  scoreEditavelPeloJogador?: boolean;
  // true = admins + quem confirmou presença na partida marcam gol no Ao vivo;
  // false = só os admins (desde 2026-11-22; opcional, ausente = true).
  confirmadosMarcamGol?: boolean;
  // LEGADO: sempre true desde 2026-11-11 (a avaliação não desliga mais).
  avaliacaoAtiva?: boolean;
  // true = todo membro vê a tela "Notas da galera" (desde 2026-11-11; opcional).
  // false/ausente = só os admins.
  notasVisiveisTodos?: boolean;
  adminId: string;
  competenciaAno: number;
  competenciaMes: number;
  partidas: PartidaResumo[];
  meuPapel: PapelGrupo;
  meuScore: number;
  meuScoreOrigem: string;
  meuPosicaoId: string | null;
  // Ainda não jogou nenhuma partida do grupo até o fim: a autoavaliação de
  // score não trava pra ele (ehNovatoNoGrupo em weracha-site/lib/partidas.ts).
  // Opcional: servidor antigo não manda (vira "não é novato").
  souNovato?: boolean;
  lembreteQuadraFechadoEm: string | null;
};

export type GruposResposta = { grupos: Grupo[] };

// POST /api/v1/grupos — body de criação de grupo.
export type HorarioRecorrenteInput = {
  diaSemana: number;
  horaInicio: string;
  duracaoMin: number;
};
export type DataAvulsaInput = { data: string; horaInicio: string; duracaoMin: number };
export type CriarGrupoRequest = {
  nome: string;
  tipo: TipoGrupo;
  esporte: string;
  quadraId?: string;
  horariosRecorrentes?: HorarioRecorrenteInput[];
  datasAvulsas?: DataAvulsaInput[];
};

// ── GET /api/v1/grupos/{grupoId} ────────────────────────────────────────────
// Agregado da tela do grupo. Espelha `DadosDaTelaGrupo` + `Quadra` de
// weracha-site/lib/actions/grupos.ts / lib/db/schema.ts.

/** Subconjunto de `quadras` que a tela do grupo renderiza. */
export type Quadra = {
  id: string;
  nome: string;
  endereco: string;
  /** "VALIDADA" | "PENDENTE". */
  status: string;
};

export type DadosDaTelaGrupo = {
  grupo?: Grupo;
  quadra?: Quadra;
  totalMembros: number;
  idsComResultado: string[];
  // Sorteio feito, times ainda não confirmados (desde 2026-11-11; servidor
  // antigo não manda): o atalho da partida vira "Ver times" em vez de "Ao vivo".
  idsAguardandoConfirmacao?: string[];
  idsComMeuCheckin: string[];
  // Partidas em que eu posso avaliar a galera agora (desde 2026-11-05; site
  // anterior não manda).
  idsComAvaliacaoAberta?: string[];
  // Assinatura Pro (desde 2026-11-20; site anterior não manda): selo e banner.
  pro?: EstadoProGrupo;
  bannerPro?: boolean;
  // Chave "Cobrança do Pro" do /admin (desde 2026-11-30; site anterior
  // não manda = desligada): mostra o atalho "Gravar gols" nos Atalhos do grupo.
  divulgarCam?: boolean;
};

// ── GET /api/v1/esportes ────────────────────────────────────────────────────
export type EsporteOpcao = { id: string; nome: string };

// GET /api/v1/esportes/detalhe?nome= — modal da pílula do esporte. Ver 16-api-v1.md §3.
export type DetalheEsporte = {
  esporte: { id: string; nome: string; descricao: string };
  posicoes: { id: string; nome: string; descricao: string }[];
};

// ── GET /api/v1/parceiros ───────────────────────────────────────────────────
// Parceiros ativos, já na ordem de exibição. Ver 16-api-v1.md §3.
export type Parceiro = {
  id: string;
  nome: string;
  descricao: string;
  link: string;
  fotoUrl: string;
};

// ── GET /api/v1/campanhas ───────────────────────────────────────────────────
// Cópia de weracha-site/lib/services/campanhas.ts (`CampanhaNoAr`).
export type CampanhaNoAr = {
  id: string;
  parceiroNome: string;
  parceiroFotoUrl: string;
  texto: string;
  link: string;
  // Campanha do We Racha (sem parceiro), desde 2026-12-01: ocupa os espaços do
  // Instagram no feed e o selo vira "WE RACHA".
  doWeRacha?: boolean;
};

// ── GET /api/v1/artilheiros ─────────────────────────────────────────────────
// Cópia de weracha-site/lib/artilheiros.ts (tipos e helpers puros).

/** Chave do período "desde sempre". Os outros são meses "AAAA-MM". */
export const CHAVE_GERAL = "GERAL";

export type PeriodoArtilheiros = {
  chave: string;
  rotulo: string;
  rotuloCurto: string;
  emAndamento: boolean;
};

export type StatsPeriodo = { gols: number; posicao: number };

export type JogadorArtilheiro = {
  /** Abre o modal de perfil geral (GET /api/v1/jogadores/{id}/perfil). Desde
   * 2026-11-04; opcional pra tolerar servidor antigo (sem id, não é tocável). */
  id?: string;
  nome: string;
  apelido: string | null;
  fotoUrl: string | null;
  souEu: boolean;
  porPeriodo: Record<string, StatsPeriodo>;
};

/** Linha achatada de um período (jogador + números daquele período). */
export type LinhaRanking = {
  id?: string;
  nome: string;
  apelido: string | null;
  fotoUrl: string | null;
  souEu: boolean;
  gols: number;
  posicao: number;
};

export type DadosArtilheiros = {
  escopo:
    | {
        tipo: "grupo";
        grupoNome: string;
        esporte: string;
        // Grupos do jogador pro seletor da tela global de artilheiros. Opcional:
        // site antigo não manda.
        grupoId?: string;
        gruposDisponiveis?: { id: string; nome: string }[];
      }
    | {
        tipo: "esporte";
        esporteSelecionado: string | null;
        esportesDisponiveis: string[];
      }
    // Soma de todos os grupos do jogador (chip "Geral"), só quando pedido com `?geral=1`.
    | { tipo: "geral"; gruposDisponiveis: { id: string; nome: string }[] };
  periodos: PeriodoArtilheiros[];
  periodoInicial: string;
  jogadores: JogadorArtilheiro[];
};

// ── Resenha (16-api-v1.md §13) ──────────────────────────────────────────────
// Cópia de weracha-site/lib/services/resenha.ts.

export type AutorComentario = {
  id: string;
  nome: string;
  apelido: string | null;
  fotoUrl: string | null;
};

export type ComentarioResenha = {
  id: string;
  pedidoReplayId: string;
  autor: AutorComentario;
  texto: string;
  criadoEm: string;
  // true quando EU bloqueei o autor: o servidor já trocou nome, foto e texto por
  // um aviso. Ausente no caso comum. Espelha ComentarioResenha do site.
  bloqueado?: boolean;
};

export type MotivoNaoPodeComentar = "sem-data-nascimento" | "menor" | "cancelada";
export type PodeComentar = { ok: true } | { ok: false; motivo: MotivoNaoPodeComentar };

// Vídeo de um replay. largura/altura (desde 2026-10-28): dimensões na tela que o We
// Racha Cam mandou, pro player desenhar a caixa na proporção certa. Opcionais: vídeo
// antigo vem null e servidor antigo nem manda. Ver PlayerReplay.
export type VideoDoReplay = {
  idCamera: string;
  link: string;
  largura?: number | null;
  altura?: number | null;
};

export type BlocoFeedResenha = {
  pedidoReplayId: string;
  partidaId: string;
  partidaData: string;
  tipo: "GOL" | "LANCE";
  categoria?: CategoriaLance;
  criadoEm: string;
  jogador: AutorComentario | null;
  marcadoPor: string | null;
  videos: VideoDoReplay[];
  totalComentarios: number;
  comentariosPreview: ComentarioResenha[];
  ultimaAtividade: string;
  // Selo "some em N dias" (ver GolComVideos.expiraEm).
  expiraEm?: string;
  // true = passou dos 4 meses (só na aba Favoritos de quem deu ❤): comentários
  // fechados, o card não mostra "Comentar"/"Responder".
  vencido?: boolean;
};

// Abas do feed da resenha do grupo (`?aba=destaques|todos`). DESTAQUES: só os
// replays já comentados, comentário mais recente no topo. TODOS: todo replay com
// vídeo, comentado ou não, da partida mais recente pra mais antiga.
export type AbaResenha = "DESTAQUES" | "TODOS";

export type FeedResenha = {
  // `aba` e `totais` são opcionais: um site anterior às abas não manda (e
  // devolve sempre o feed de Destaques).
  aba?: AbaResenha;
  blocos: BlocoFeedResenha[];
  temMais: boolean;
  totalBlocos: number;
  totais?: Record<AbaResenha, number>;
  // Filtro por mês (`?mes=YYYY-MM`, vale pras duas abas e pros totais). `meses`: os
  // meses com vídeo no grupo, do mais antigo pro mais recente, sem o "Geral" (o app
  // põe na frente). `mes`: o mês desta página, ou null = todos. Opcionais: site
  // anterior ao filtro não manda (e ignora o `?mes=`).
  meses?: PeriodoArtilheiros[];
  mes?: string | null;
  // Feed do grupo sem nada em dia, mas que já teve replay na nuvem (todos vencidos).
  temVencidos?: boolean;
  podeModerar: boolean;
  meuJogadorId: string;
  podeComentar: PodeComentar;
};

// GET /api/v1/replays?pagina=<n> — gols do próprio jogador (qualquer grupo/partida) que
// já têm vídeo, do mais recente pro mais antigo, 5 por página. Cópia de `MeuReplay` e
// `PaginaMeusReplays` em weracha-site/lib/services/aoVivo.ts. `videos` aqui é sempre
// NUVEM (o filtro do serviço só traz gol com vídeo). `grupoRemovido`: o jogador saiu do
// grupo — o replay continua visível, sem os atalhos pro grupo/resultado nem a resenha.
// `totalComentarios` + `comentariosPreview` (últimos 2) já vêm no replay, no formato do
// bloco do feed da resenha.
export type MeuReplay = {
  golId: string;
  criadoEm: string;
  pedidoReplayId: string;
  grupoId: string;
  grupoNome: string;
  esporte: string;
  partidaId: string;
  partidaData: string;
  marcadoPor: { nome: string };
  videos: VideoDoReplay[];
  grupoRemovido: boolean;
  totalComentarios: number;
  comentariosPreview: ComentarioResenha[];
  // Selo "some em N dias" (ver GolComVideos.expiraEm).
  expiraEm?: string;
};

// `?grupo=<grupoId>&mes=<YYYY-MM>` filtram (total já é do filtro). `grupos`: todo
// grupo com replay meu, por uso, igual aos Artilheiros (ignora os filtros). `meses`: meses com replay meu
// no grupo filtrado, do mais antigo pro mais recente, sem o "Geral". Opcionais: site
// anterior aos filtros não manda.
// GET /api/v1/replays/favoritos — aba "Favoritos" da tela Replays. Cópia de
// `PaginaFavoritos` em weracha-site/lib/services/favoritos.ts. Replays que o jogador
// marcou com o coração (de qualquer pessoa), só de grupos em que ele está, da partida
// mais recente pra mais antiga, 5 por página. Mesmos filtros/opções de Meus replays.
export type ItemFavorito = { grupoId: string; grupoNome: string; bloco: BlocoFeedResenha };

export type PaginaFavoritos = {
  itens: ItemFavorito[];
  temMais: boolean;
  total: number;
  grupos: { id: string; nome: string }[];
  meses: PeriodoArtilheiros[];
  podeModerar: boolean;
  meuJogadorId: string;
  podeComentar: PodeComentar;
};

export type PaginaMeusReplays = {
  replays: MeuReplay[];
  temMais: boolean;
  total: number;
  grupos?: { id: string; nome: string }[];
  meses?: PeriodoArtilheiros[];
  // Lista vazia, mas o jogador já teve gol em vídeo (todos passaram dos 4 meses).
  temVencidos?: boolean;
};

// ── Enquetes (16-api-v1.md §6) ─────────────────────────────────────────────
// Cópia de weracha-site/lib/services/enquetes.ts e lib/enquetesLivres.ts
// (TipoEnquete, PalavraNuvem, LIMITE_CARACTERES_RESPOSTA).

// OPCOES = enquete de sempre; LIVRE = cada um escreve uma resposta curta e o
// resultado vira nuvem de palavras. LIVRE só vem quando a chamada pede
// `?livres=1` (o app antigo não pede e nunca recebe).
export type TipoEnquete = "OPCOES" | "LIVRE";

export const LIMITE_CARACTERES_RESPOSTA = 20;

// Palavra da nuvem, já na ordem de exibição (as maiores no meio). `peso` 1
// (menos citada) a 5 (mais citada). `oculta` só vem true pra admin do grupo:
// pros outros, palavra escondida nem vem na lista.
export type PalavraNuvem = {
  chave: string;
  texto: string;
  contagem: number;
  peso: 1 | 2 | 3 | 4 | 5;
  oculta: boolean;
};

export type OpcaoEnquete = {
  id: string;
  texto: string;
  votos: number;
  votueiEu: boolean;
};

export type Enquete = {
  id: string;
  grupoId: string;
  criadoPor: string;
  criadoPorNome: string;
  pergunta: string;
  expiraEm: string;
  criadoEm: string;
  ativa: boolean;
  anonima: boolean;
  tipo: TipoEnquete;
  // Em LIVRE, total de respostas (inclusive as escondidas pelo admin).
  totalVotos: number;
  // Vazio em LIVRE.
  opcoes: OpcaoEnquete[];
  // Só LIVRE (vazio em OPCOES).
  nuvem: PalavraNuvem[];
  // Só LIVRE: o que eu respondi (null = ainda não respondi; não troca depois).
  minhaResposta: string | null;
};

export type VotanteEnquete = { jogadorId: string; nome: string };

// Quem respondeu o quê numa enquete LIVRE identificada. `texto` null = a
// resposta foi escondida por um admin (pra quem não é admin do grupo).
export type RespondenteEnquete = {
  jogadorId: string;
  nome: string;
  texto: string | null;
  oculta: boolean;
};

export type EnquetesDoGrupo = {
  ativas: Enquete[];
  encerradas: Enquete[];
  podeCriarEnquete: boolean;
};

export type EnqueteComGrupo = Enquete & { grupoNome: string; souAdminDoGrupo: boolean };

export type EnquetesDoJogador = {
  ativas: EnqueteComGrupo[];
  encerradas: EnqueteComGrupo[];
};

// ── Gerenciar jogadores (16-api-v1.md §3) ──────────────────────────────────
// Cópia de weracha-site/lib/actions/grupos.ts (DadosDaTelaJogadoresDoGrupo),
// lib/services/membros.ts (JogadorDoGrupo), lib/db/schema.ts (membros_grupo,
// posicoes_esporte) e lib/services/perfilJogador.ts (PerfilJogador).

export type MembroGrupo = {
  id: string;
  grupoId: string;
  jogadorId: string;
  papel: "ADMIN" | "MEMBRO";
  /** null = quem lê não é admin do grupo: o servidor só manda o score do próprio. */
  score: number | null;
  scoreOrigem: string | null;
  posicaoId: string | null;
  /** "AAAA-MM-DD" ou null. Mensalista enquanto >= hoje. */
  mensalistaAte: string | null;
  /** Quando entrou no grupo. ISO 8601. */
  criadoEm: string;
};

/** Só os campos que a tela usa (a resposta traz o row inteiro de posicoes_esporte). */
export type PosicaoEsporte = { id: string; nome: string; descricao?: string };

export type JogadorDoGrupo = {
  id: string;
  nome: string;
  apelido: string | null;
  fotoUrl: string | null;
  /** Já formatado — mascarado se o chamador não for admin. */
  telefone: string;
  exclusaoPendente: boolean;
};

export type DadosDaTelaJogadoresDoGrupo = {
  grupo?: Grupo;
  meuId: string;
  membros: MembroGrupo[];
  jogadores: JogadorDoGrupo[];
  posicoes: PosicaoEsporte[];
};

export type PerfilJogador = {
  id: string;
  nome: string;
  apelido: string | null;
  fotoUrl: string | null;
  telefone: string;
  totalGrupos: number;
  totalPartidas: number;
  totalGols: number;
  /** Últimos jogos dele neste grupo, cronológico (gráfico do modal). Site desde
   * 2026-11-03; opcional pra servidor anterior. */
  jogos?: { partidaId: string; data: string; mes: string; gols: number }[];
  /** ISO do último jogo neste grupo; null se nunca jogou. */
  ultimoJogoEm?: string | null;
};

// ── Ciclo da partida: check-in, configurar, ao vivo, resultado ──────────────
// (16-api-v1.md §8, §11, §12, §14). Cópia dos shapes de
// weracha-site/lib/services/{checkins,aoVivo}.ts e lib/db/schema.ts.

export type TipoPagamento = "MENSALISTA" | "AVULSO";
export type ModoSorteio = "SCORE" | "SORTE" | "POSICAO";
// Modo gravado no resultado (cópia de weracha-site/lib/balanceamento.ts).
// "SEM_TIMES" desde 2026-12-01: ninguém é dividido, vai direto pro Ao vivo;
// o resultado vem com `times = []`, já confirmado.
export type ModoResultado = ModoSorteio | "SEM_TIMES";
export const MODO_SEM_TIMES = "SEM_TIMES" satisfies ModoResultado;

/** Row de `checkins` (timestamps chegam como ISO string). */
export type CheckIn = {
  id: string;
  partidaId: string;
  jogadorId: string;
  tipoPagamento: TipoPagamento;
  mensalistaAteNoCheckin: string | null;
  scoreNoCheckin: number | null;
  checkinEm: string;
};

/** Colega numa partida — só nome/apelido/foto (DTO `JogadorEmPartida` do site). */
export type JogadorEmPartida = {
  id: string;
  nome: string;
  apelido: string | null;
  fotoUrl: string | null;
};

/** GET /api/v1/partidas/{id}/checkins — agregado de apoio das telas de partida. */
export type DadosDeApoioDaPartida = {
  membros: MembroGrupo[];
  checkins: CheckIn[];
  posicoes: PosicaoEsporteCompleta[];
  jogadores: JogadorEmPartida[];
};

/** `posicoes` vem completa aqui (o `ehGoleiro` importa pro aviso do modo POSICAO). */
export type PosicaoEsporteCompleta = {
  id: string;
  esporte: string;
  nome: string;
  ehGoleiro: boolean;
};

/** Row de `configuracoes_partida`. */
export type ConfiguracaoPartida = {
  partidaId: string;
  jogadoresPorTime: number;
  duracaoRodadaMin: number;
  golsParaEncerrarRodada: number;
  configuradoEm: string;
};

/** Row de `pre_alocacoes_partida`. */
export type PreAlocacaoPartida = {
  id: string;
  partidaId: string;
  jogadorId: string;
  timeIndice: number;
  criadoEm: string;
};

/** Row de `cores_grupo`. */
export type CorGrupo = {
  id: string;
  grupoId: string;
  hex: string;
  desativadaEm: string | null;
  criadoEm: string;
};

/** Row de `resultados` (sorteio salvo). `times` são listas de jogadorId. */
export type ResultadoSalvo = {
  id: string;
  grupoId: string;
  partidaId: string;
  jogadoresPorTime: number;
  times: string[][];
  coresTimes: (string | null)[] | null;
  comecaComABola: number | null;
  ladoDireito: number | null;
  modoSorteio: string;
  // Cópia do limite de check-ins do grupo quando os times fecharam (desde
  // 2026-10-28; servidor antigo não manda). null = sem limite.
  limiteCheckins?: number | null;
  // Confirmação dos times (desde 2026-11-11). null = rascunho: sem coletes, sem
  // Ao vivo, admin pode substituir quem não chegou. Servidor antigo não manda o
  // campo (undefined): tratar como confirmado.
  confirmadoEm?: string | null;
  ativo: boolean;
  criadoEm: string;
};

/** Row de `estado_ao_vivo`. */
export type EstadoAoVivo = {
  partidaId: string;
  status: "PARADO" | "RODANDO";
  segundosRestantes: number;
  atualizadoEm: string;
  rodadaIniciadaEm: string;
};

/** GET /api/v1/partidas/{id}/ao-vivo — estado completo da tela (sem wrapper). */
export type EstadoAoVivoCompleto = {
  estado: EstadoAoVivo;
  config: ConfiguracaoPartida;
  golsNaRodadaAtual: number;
  golsPorJogador: Record<string, number>;
  golsGravadosPorJogador: Record<string, number>;
  ultimoGolTemVideoPorJogador: Record<string, boolean>;
  cameraAtiva: boolean;
  /** Há quantos min nenhum celular do We Racha Cam dá sinal (só a partir de 2), ou null. Ausente em site antigo. */
  minutosSemSinalCam?: number | null;
  lancesNaPartida: number;
  lancesGravados: number;
  /** Dá pra marcar Lance/Falta agora (chave global + grupo Pro). */
  lancesImportantesHabilitado: boolean;
  /** Chave global ligada mas grupo Free: Lance/Falta aparecem com cadeado. Ausente em site antigo. */
  lancesBloqueadosPeloPlano?: boolean;
  /** Banner "Baixe o We Racha Cam" (sem câmera gravando + chave do /admin). Ausente em site antigo. */
  mostrarBannerCam?: boolean;
  /** Só a chave do /admin: libera "Conectar o We Racha Cam" no menu. Ausente em site antigo = false. */
  divulgarCam?: boolean;
  golsGravadosNuvem: number;
  lancesGravadosNuvem: number;
  /**
   * Eu posso apertar "Gol" (e segurar pra desfazer). false = esconde o botão e
   * mostra o porquê (motivoSemGol). Ausente em site antigo = pode (como antes).
   */
  possoMarcarGol?: boolean;
  /** NAO_CONFIRMADO: sem check-in e fora do sorteio. SO_ADMIN: o grupo deixou só admin. */
  motivoSemGol?: "NAO_CONFIRMADO" | "SO_ADMIN" | null;
};

/** GET /api/v1/partidas/{id}/{gols,lances} — um gol ou lance com seus vídeos. */
export type GolComVideos = {
  golId: string;
  criadoEm: string;
  pedidoReplayId: string | null;
  videos: (VideoDoReplay & { origem: "NUVEM" | "LOCAL" })[];
  tipo: "GOL" | "LANCE";
  /** Só pra LANCE: botão "Lance" ou "Falta". Ausente = Lance. */
  categoria?: CategoriaLance;
  jogador?: { id: string; nome: string; apelido: string | null; fotoUrl: string | null };
  marcadoPor?: { id: string; nome: string };
  origem?: "AO_VIVO" | "CORRECAO";
  migracao?: { deNome: string; porNome: string; em: string };
  cancelado?: { porNome: string; em: string };
  // Quando o vídeo vai ser apagado (ISO): só no último mês antes de expirar e se
  // ninguém além de quem pede deu ❤. O card mostra o selo e esconde se o próprio
  // leitor favoritar. Site anterior à expiração não manda. Ver
  // weracha-site/docs/especificacao/17-expiracao-de-replays.md.
  expiraEm?: string;
  // true = o gol teve vídeo, mas expirou: a linha do tempo mostra "Replay expirado"
  // em vez de "Sem replay". Só em /gols.
  expirado?: boolean;
  // true = passou da idade de expirar, mas o vídeo segue porque alguém deu ❤: a
  // linha do tempo mostra ampulheta + coração. Só em /gols.
  guardado?: boolean;
  // true = passou dos 4 meses e só tinha o vídeo salvo no celular (não expira): a
  // linha do tempo mantém o ícone de celular, sem o caminho. Só em /gols.
  celular?: boolean;
};

// GET /api/v1/partidas/{id}/replays-expirados — linha "X replays expiraram · Y
// guardados com ❤" do resultado. Cópia de `ResumoExpiracaoDaPartida` em
// weracha-site/lib/services/expiracaoReplays.ts. `resumo: null` = nada expirou.
export type ResumoExpiracaoDaPartida = { expirados: number; guardados: number };

// ── Painel (GET /api/v1/painel) ────────────────────────────────────────────
// Cópia de weracha-site/lib/services/painel.ts (`DadosDoPainel` e tipos).

/** Grupo da lista "Seus grupos", já resolvido no servidor (sem histórico de partidas). */
export type GrupoPainel = {
  id: string;
  nome: string;
  esporte: string;
  tipo: TipoGrupo;
  papel: "DONO" | "ADMIN" | "MEMBRO";
  quadraNome: string | null;
  situacao: "ATIVO" | "AGUARDANDO_RENOVACAO" | "AGUARDANDO_NOVO_JOGO";
  proximaPartida: { data: string; checkinDisponivel: boolean } | null;
  // Grupo é Pro agora (patrocínio ou cortesia), pro selo PRO no card. Estado real,
  // com a chave "Cobrança do Pro" ligada ou não, igual ao selo da tela do grupo.
  // Desde 2026-11-28, aditivo (app antigo ignora; servidor antigo não manda).
  pro?: boolean;
};

export type ProximoJogoPainel = {
  grupoId: string;
  grupoNome: string;
  esporte: string;
  tipo: TipoGrupo;
  partidaId: string;
  data: string;
  checkinAbreEm: string;
  checkinFechaEm: string;
  quadraNome: string | null;
  confirmados: number;
  // Limite de check-ins do grupo (desde 2026-10-28; servidor antigo não manda).
  limiteCheckins?: number | null;
  euConfirmado: boolean;
  temResultado: boolean;
  // Sorteio feito, times ainda não confirmados (desde 2026-11-11; servidor
  // antigo não manda): o botão vira "Ver times" em vez de "Ao vivo".
  aguardandoConfirmacao?: boolean;
};

export type UltimoResultadoPainel = {
  grupoId: string;
  partidaId: string;
  data: string;
};

export type AtividadeRecentePainel = {
  grupoId: string;
  grupoNome: string;
  pedidoReplayId: string;
  tipo: "GOL" | "LANCE";
  categoria?: CategoriaLance;
  jogadorNome: string | null;
  totalComentarios: number;
  ultimoComentario: {
    autorNome: string;
    autorFotoUrl: string | null;
    texto: string;
    bloqueado: boolean;
    criadoEm: string;
  };
};

export type DestaquePainel = {
  jogador: JogadorEmPartida;
  /** Grupo onde ele mais jogou: o card abre o perfil por esse grupo. */
  grupoId: string;
  gols: number;
  jogos: number;
};

/** Jogador + quantas vezes ele foi o primeiro (a abrir o placar, a confirmar). */
export type DestaqueVezes = { jogador: JogadorEmPartida; grupoId: string; vezes: number };

export type DestaquesPainel = {
  artilheiro: DestaquePainel | null;
  /** Quantos jogadores foram a todos os jogos realizados do recorte. */
  fieis: { quantidade: number } | null;
  melhorConversao: DestaquePainel | null;
  /** Mais gols entre quem estreou no grupo no mês (só com recorte de mês). */
  revelacao: DestaquePainel | null;
  /** Quem mais vezes fez o primeiro gol da partida. */
  abreOPlacar: DestaqueVezes | null;
  /** Quem mais vezes foi o primeiro check-in de uma partida realizada. */
  primeiroAConfirmar: DestaqueVezes | null;
  /** Maior aumento de gols sobre o mês anterior (só com recorte de mês). */
  emAlta: {
    jogador: JogadorEmPartida;
    grupoId: string;
    gols: number;
    golsMesAnterior: number;
  } | null;
  /** Mais gols de um jogador numa única partida. */
  noiteHistorica: {
    jogador: JogadorEmPartida;
    grupoId: string;
    gols: number;
    partidaId: string;
    data: string;
  } | null;
  /** Quem mais comentou nas resenhas dos grupos. */
  resenheiro: { jogador: JogadorEmPartida; grupoId: string; comentarios: number } | null;
  /** Replay de gol com mais comentários; abre a resenha em `?video=`. */
  golMaisComentado: {
    jogador: JogadorEmPartida;
    grupoId: string;
    pedidoReplayId: string;
    comentarios: number;
    data: string;
  } | null;
};

// Votação da avaliação aberta pra mim numa partida (cópia de AvaliacaoAbertaPraMim do
// site, lib/services/avaliacoes.ts).
export type AvaliacaoAbertaPraMim = {
  grupoId: string;
  grupoNome: string;
  partidaId: string;
  data: string;
};

export type DadosDoPainel = {
  exclusaoPendente: boolean;
  grupos: GrupoPainel[];
  proximoJogo: ProximoJogoPainel | null;
  ultimoResultado: UltimoResultadoPainel | null;
  // Formato antigo (só replays comentados). O app usa `atividades`.
  atividadesRecentes: AtividadeRecentePainel[];
  // "Atividades recentes" com todos os tipos. Opcional: site anterior não manda.
  atividades?: AtividadeGrupo[];
  destaques: DestaquesPainel;
  // Card "Meus indicadores". Opcional: um site anterior a ele não manda.
  meusIndicadores?: MeusIndicadoresPainel | null;
  // Partidas com votação da avaliação aberta pra mim (mais recente primeiro): card
  // laranja "Avaliar" nas Ações rápidas (desde 2026-11-07). Opcional: site antigo não manda.
  avaliacoesAbertas?: AvaliacaoAbertaPraMim[];
  // Assinatura Pro: card acima de "Seus grupos" (desde 2026-11-20; opcional).
  assinatura?: ResumoPro;
};

// ── Meus indicadores (GET /api/v1/estatisticas + card do painel) ───────────
// Cópia de weracha-site/lib/estatisticas.ts (tipos). Os cálculos puros estão em
// src/estatisticas.ts.

// Uma partida jogada (check-in ou gol em partida com resultado ativo). `mes` =
// "AAAA-MM" da data da partida no fuso de São Paulo.
export type JogoDoJogador = {
  partidaId: string;
  grupoId: string;
  data: string;
  mes: string;
  gols: number;
  replays: number;
  comentarios: number;
  replayMaisComentado: { pedidoReplayId: string; comentarios: number } | null;
  /** Os OUTROS jogadores desse jogo: gols (não cancelados) e check-ins. */
  golsOutros: number;
  presentesOutros: number;
  /** Nota da galera desse jogo (votação fechada, com o mínimo). Desde 2026-11-05. */
  notaGalera?: number | null;
  // A nota que ele se deu nesse jogo (autoavaliação), só nos jogos com
  // `notaGalera`: linha branca do gráfico. Desde 2026-11-07. Opcional: site antigo não manda.
  minhaAutoavaliacao?: number | null;
};

export type DadosEstatisticas = {
  grupos: { id: string; nome: string }[];
  periodos: PeriodoArtilheiros[]; // sempre começa com "Geral"
  periodoInicial: string;
  jogos: JogoDoJogador[]; // ordem cronológica crescente
  partidasRealizadas: { grupoId: string; mes: string; total: number }[];
  posicoes: { grupoId: string; periodo: string; posicao: number; de: number }[];
};

// ── GET /api/v1/grupos/{grupoId}/indicadores?periodo= ──────────────────────
// Cópia de weracha-site/lib/indicadoresGrupo.ts.
export type PartidaDoGrupoNoGrafico = {
  partidaId: string;
  data: string;
  mes: string;
  gols: number;
  presentes: number;
  // Check-ins cobrados como mensalista na partida. Opcional: site antigo não manda.
  mensalistas?: number;
};

export type DadosIndicadoresDoGrupo = {
  grupo: { id: string; nome: string };
  periodos: PeriodoArtilheiros[];
  periodo: string;
  destaques: DestaquesPainel;
  partidas: PartidaDoGrupoNoGrafico[];
};

export type MeusIndicadoresPainel = {
  mesRotulo: string;
  golsNoMes: number;
  jogosNoMes: number;
  golsTotal: number;
  jogosTotal: number;
  ultimoJogo: { data: string; gols: number; mediaAntes: number | null } | null;
  sequencia: { tipo: "MARCANDO" | "JEJUM"; jogos: number } | null;
  ultimosGols: number[];
};

// ── Assinatura Pro (GET /api/v1/assinatura, /resumo) ────────────────────────
// Cópia de weracha-site/lib/services/assinatura.ts (tipos). Spec em
// weracha-site/docs/especificacao/20-assinatura-pro.md; contrato em 16-api-v1.md §16.
// Datas chegam como string ISO.

export type OrigemPro = "COBRANCA_DESLIGADA" | "PATROCINIO" | "CORTESIA";

export type EstadoProGrupo = {
  pro: boolean;
  origem: OrigemPro | null;
  // Com valor = "Pro até dd/mm"; null = sem data marcada.
  ate: string | null;
  patrocinador: { id: string; nome: string } | null;
};

export type AssinaturaDoJogador = {
  pro: boolean;
  proAte: string | null;
  renova: boolean;
  emCarencia: boolean;
  loja: string | null;
  produtoId: string | null;
  urlGerenciar: string | null;
};

export type GrupoNaAssinatura = {
  id: string;
  nome: string;
  pro: EstadoProGrupo;
  patrocinadoPorMim: boolean;
  souMembro: boolean;
  excluido: boolean;
};

export type TelaAssinatura = {
  cobrancaLigada: boolean;
  assinatura: AssinaturaDoJogador | null;
  vagas: { usadas: number; max: number };
  grupos: GrupoNaAssinatura[];
};

export type ResumoPro = {
  // Item "Assinatura" do menu: qualquer logado, com a cobrança ligada (opcional:
  // site anterior não manda; aí vale mostrarEntradas).
  mostrarMenu?: boolean;
  // Não tem o Pro de jeito nenhum (sem assinatura, sem patrocínio, sem grupo Pro).
  semPro?: boolean;
  mostrarEntradas: boolean;
  mostrarBannerGeral: boolean;
  ehPatrocinador: boolean;
  algumGrupoPro: boolean;
  vagas: { usadas: number; max: number };
};

/** Botão da tela ao vivo que gerou um replay tipo LANCE (lib/db/schema.ts do site). */
export type CategoriaLance = "LANCE" | "FALTA";
