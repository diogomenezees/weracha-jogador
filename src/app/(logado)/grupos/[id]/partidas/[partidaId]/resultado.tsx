import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Pressable, ScrollView, Share, StyleSheet, View } from "react-native";
import Svg, { Line } from "react-native-svg";
import { Text, FAMILIA_MONO } from "@/ui/Texto";
import { router, useLocalSearchParams } from "expo-router";

import { buscarDadosDoGrupo } from "@/api/grupos";
import { buscarApoioDaPartida } from "@/api/checkins";
import {
  buscarEstadoAoVivo,
  buscarGols,
  buscarLances,
  buscarResultadoAtivo,
  buscarResumoExpiracao,
  confirmarTimes,
  corrigirGols,
  editarDescricaoPartida,
  refazerSorteio,
} from "@/api/partidas";
import { buscarComentariosEmLote } from "@/api/resenha";
import { mensagemDoErro } from "@/mensagens-erro";
import { MenuAcoes, type ItemMenu } from "@/grupo/MenuAcoes";
import { ModalConectarCam } from "@/cam/ModalConectarCam";
import { PainelAdicionarJogador } from "@/partida/PainelAdicionarJogador";
import { PilulaEsporte } from "@/grupo/PilulaEsporte";
import { ModalCartao, ModalConfirmar, ModalTexto } from "@/grupo/modais";
import { TelaCarregando, TelaErro } from "@/painel/ui";
import { CardsReplay } from "@/partida/CardsReplay";
import { PainelGols } from "@/partida/PainelGols";
import { BannerCam } from "@/partida/BannerCam";
import { usePuxarParaAtualizar } from "@/ui/usePuxarParaAtualizar";
import { LinhaReplaysExpirados } from "@/partida/LinhaReplaysExpirados";
import { ReplaysDoJogadorInline } from "@/partida/ReplaysDoJogadorInline";
import { useCampanhasNoAr } from "@/resenha/BannerDoFeed";
import {
  ModalSubstituirJogador,
  type JogadorParaSubstituir,
} from "@/partida/ModalSubstituirJogador";
import { montarResultado, type JogadorNoTime, type ResultadoMontado } from "@/partida/montarResultado";
import {
  Abas,
  AvisoPartida,
  Cabecalho,
  DicaSubtitulo,
  Eyebrow,
  Rodape,
  BotaoPrimario,
  Stepper,
  TelaPartida,
  ToggleScore,
} from "@/partida/ui";
import { AvatarJogador } from "@/ui/AvatarJogador";
import {
  CardAvaliacaoDaGalera,
  useEstadoAvaliacao,
} from "@/partida/AvaliacaoGalera";
import {
  ArrowLeftRight,
  CheckCheck,
  Clock,
  EllipsisVertical,
  Goal,
  Hourglass,
  MapPin,
  NotebookPen,
  Plus,
  Radio,
  Share2,
  Shield,
  Shirt,
  Shuffle,
  Star,
  TriangleAlert,
  Trophy,
  Volleyball,
  UserCheck,
  QrCode,
  UserPlus,
  Users,
  X,
} from "@/ui/Icone";
import { buscarPartida, duracaoDaPartida, horasDoCheckin, partidasPassadas } from "@/grupos";
import { FileiraDeDatas } from "@/partida/FileiraDeDatas";
import {
  dentroDoPrazoDeEdicaoDeGols,
  formatarDiaSemanaData,
  formatarHora,
  formatarPartidaResumo,
  textoHorasAntes,
  partidaAindaNaoComecou,
  partidaEncerrada,
  PRAZO_EDICAO_GOLS_HORAS,
} from "@/partidas";
import { PRODUCAO_URL } from "@/config/links";
import { useSessao } from "@/sessao/contexto";
import { useCorrecaoDeGols } from "@/partida/CorrecaoDeGols";
import { cores, raio } from "@/tema";
import { useVoltarDoCelular } from "@/ui/useVoltarDoCelular";
import type {
  ComentarioResenha,
  ResumoExpiracaoDaPartida,
  GolComVideos,
  Grupo,
  PartidaResumo,
  EstadoProGrupo,
  PodeComentar,
  Quadra,
} from "@/contrato/tipos";
import { MODO_SEM_TIMES } from "@/contrato/tipos";

type Aba = "TIMES" | "ARTILHEIROS" | "HISTORICO" | "LANCES";

export default function TelaResultado() {
  const { id, partidaId } = useLocalSearchParams<{ id: string; partidaId: string }>();
  const { chamarApi, estado: sessao } = useSessao();
  // Avaliação pós-partida: um GET só, repartido entre o card e a pílula.
  const estadoAvaliacao = useEstadoAvaliacao(chamarApi, partidaId);
  const meuId = sessao.fase === "logado" ? sessao.jogador.id : null;
  const minhaDataNasc = sessao.fase === "logado" ? sessao.jogador.dataNascimento : null;

  // Banners entre os vídeos dos replays de um jogador e da aba Lances.
  const campanhas = useCampanhasNoAr();
  const [grupo, setGrupo] = useState<Grupo | null | undefined>(undefined);
  const [partida, setPartida] = useState<PartidaResumo | null | undefined>(undefined);
  // Quadra vinculada ao grupo (já vem na mesma chamada dos dados do grupo). A pílula da
  // quadra abre o modal com nome e endereço, igual ao site.
  const [quadra, setQuadra] = useState<Quadra | null>(null);
  // Partidas do grupo com resultado ativo (vem em GET /api/v1/grupos/{id}): base da
  // fileira de datas que navega entre resultados.
  const [idsComResultado, setIdsComResultado] = useState<string[]>([]);
  const [modalQuadra, setModalQuadra] = useState(false);
  const [montado, setMontado] = useState<ResultadoMontado | null>(null);
  // false = sorteio em rascunho (sem coletes, sem Ao vivo, admin substitui quem
  // não chegou e confirma). Servidor antigo não manda o campo: confirmado.
  const [timesConfirmados, setTimesConfirmados] = useState(true);
  const [substituindo, setSubstituindo] = useState<JogadorParaSubstituir | null>(null);
  const [confirmarTimesAberto, setConfirmarTimesAberto] = useState(false);
  const [confirmandoTimes, setConfirmandoTimes] = useState(false);
  const [erroConfirmarTimes, setErroConfirmarTimes] = useState<string | null>(null);
  const [gols, setGols] = useState<GolComVideos[]>([]);
  const [lances, setLances] = useState<GolComVideos[]>([]);
  const [comentarios, setComentarios] = useState<Record<string, ComentarioResenha[]>>({});
  // Linha "X replays expiraram" (null = nada expirou).
  const [replaysExpirados, setReplaysExpirados] = useState<ResumoExpiracaoDaPartida | null>(null);
  // Do estado "ao vivo" da partida: se o We Racha Cam avisou que gravou (liga os ícones
  // de replay por gol) e quantos replays cada jogador tem. Null = não deu pra buscar.
  const [aoVivoDaPartida, setAoVivoDaPartida] = useState<{
    cameraAtiva: boolean;
    golsGravadosPorJogador: Record<string, number>;
    // Convite pro We Racha Cam (chave do /admin, sem câmera gravando). Site antigo
    // não manda o campo: banner não aparece.
    mostrarBannerCam: boolean;
    // Só a chave do /admin: libera "Conectar o We Racha Cam" no menu.
    divulgarCam: boolean;
  } | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [tentativa, setTentativa] = useState(0);

  const [aba, setAba] = useState<Aba>("TIMES");
  const [verScore, setVerScore] = useState(false);
  // Migrar / cancelar / reativar gol pelo menu da linha do tempo.
  const correcaoDeGols = useCorrecaoDeGols();
  const [menuMais, setMenuMais] = useState(false);
  const [conectarCam, setConectarCam] = useState(false);
  const [adicionandoJogador, setAdicionandoJogador] = useState(false);
  const [confirmarRefazer, setConfirmarRefazer] = useState(false);
  const [editandoDescricao, setEditandoDescricao] = useState(false);
  const [textoDescricao, setTextoDescricao] = useState("");
  const [salvandoDescricao, setSalvandoDescricao] = useState(false);
  const [erroDescricao, setErroDescricao] = useState<string | null>(null);
  const [adicionarGol, setAdicionarGol] = useState(false);
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  // Só em memória de propósito (igual ao site): some ao sair da tela.
  const [avisoGolsFechado, setAvisoGolsFechado] = useState(false);
  // Replays abertos INLINE no lugar da lista de artilheiros: os de um jogador (toque no
  // agrupado) ou só o de um gol (toque na linha do tempo).
  const [replayInline, setReplayInline] = useState<{
    jogadorId: string;
    golId?: string;
  } | null>(null);
  // Voltar do celular com replays abertos fecha eles (volta pra lista), não sai da tela.
  useVoltarDoCelular(replayInline !== null, () => setReplayInline(null));

  // Selo PRO do grupo (assinatura Pro), abaixo do cabeçalho.
  const [estadoPro, setEstadoPro] = useState<EstadoProGrupo | null>(null);

  const carregar = useCallback(async () => {
    const [dados, resultado, gs, ls, apoio, aoVivo, expirados] = await Promise.all([
      buscarDadosDoGrupo(chamarApi, id),
      buscarResultadoAtivo(chamarApi, partidaId),
      buscarGols(chamarApi, partidaId, { incluirCancelados: true }),
      buscarLances(chamarApi, partidaId),
      buscarApoioDaPartida(chamarApi, partidaId),
      buscarEstadoAoVivo(chamarApi, partidaId).catch(() => null),
      // Acessório: falha (ou site anterior à rota) só não mostra a linha.
      buscarResumoExpiracao(chamarApi, partidaId).catch(() => null),
    ]);
    setReplaysExpirados(expirados);
    setAoVivoDaPartida(
      aoVivo
        ? {
            cameraAtiva: aoVivo.cameraAtiva,
            golsGravadosPorJogador: aoVivo.golsGravadosPorJogador,
            mostrarBannerCam: aoVivo.mostrarBannerCam ?? false,
            divulgarCam: aoVivo.divulgarCam ?? false,
          }
        : null
    );
    const g = dados.grupo ?? null;
    setEstadoPro(dados.pro ?? null);
    const p = g ? buscarPartida(g, partidaId) ?? null : null;
    setGrupo(g);
    setPartida(p);
    setQuadra(dados.quadra ?? null);
    setIdsComResultado(dados.idsComResultado);
    setGols(gs);
    setLances(ls);

    if (!g || !p) return;
    if (!resultado) {
      router.replace(`/grupos/${id}/partidas/${partidaId}/configurar`);
      return;
    }
    setMontado(
      montarResultado(resultado, apoio.checkins, apoio.membros, apoio.posicoes, apoio.jogadores)
    );
    setTimesConfirmados(resultado.confirmadoEm !== null);

    const ids = [
      ...gs.map((x) => x.pedidoReplayId),
      ...ls.filter((x) => x.videos.length > 0).map((x) => x.pedidoReplayId),
    ].filter((x): x is string => !!x);
    if (ids.length > 0) {
      setComentarios(await buscarComentariosEmLote(chamarApi, ids));
    }
  }, [chamarApi, id, partidaId]);

  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        await carregar();
        if (vivo) setErro(null);
      } catch (e) {
        if (vivo) setErro(mensagemDoErro(e));
      }
    })();
    return () => {
      vivo = false;
    };
  }, [carregar, tentativa]);
  // Puxar pra atualizar: a mesma carga completa (times, gols, lances, replays e
  // comentários), sem trocar a tela por "Carregando...".
  const puxar = usePuxarParaAtualizar(carregar);

  async function salvarDescricao() {
    if (!partida) return;
    setSalvandoDescricao(true);
    setErroDescricao(null);
    try {
      await editarDescricaoPartida(chamarApi, partida.id, textoDescricao);
      setPartida({ ...partida, descricao: textoDescricao.trim() || null });
      setEditandoDescricao(false);
    } catch (e) {
      setErroDescricao(mensagemDoErro(e));
    } finally {
      setSalvandoDescricao(false);
    }
  }

  async function recarregarGols() {
    try {
      setGols(await buscarGols(chamarApi, partidaId, { incluirCancelados: true }));
    } catch {
      // mantém
    }
  }

  const souAdmin = grupo?.meuPapel === "ADMIN";
  // Admin sempre; o resto só se o grupo liberou nas Configurações (o servidor
  // manda o score dos outros null nos demais casos).
  const vejoScore = souAdmin || !!grupo?.scoreVisivelTodos;
  const encerrada =
    !!partida && !!grupo && partidaEncerrada(new Date(partida.data), duracaoDaPartida(grupo, partida));
  const podeEditarGols =
    !!souAdmin &&
    !!partida &&
    !!grupo &&
    dentroDoPrazoDeEdicaoDeGols(new Date(partida.data), duracaoDaPartida(grupo, partida));

  // Rascunho: times sorteados, ainda não confirmados pelo admin na quadra.
  // Partida que encerrou sem confirmação é tratada como confirmada (mesma regra
  // do site), pra não ficar sem coletes pra sempre.
  const rascunho = !timesConfirmados && !encerrada;

  const golsAtivos = useMemo(() => gols.filter((g) => !g.cancelado), [gols]);
  // Finalizadas (mesma regra da lista do grupo), com resultado, não canceladas, da
  // mais antiga pra mais recente. Mesmo critério do site (dadosDaTelaResultado).
  const partidasComResultado = useMemo(() => {
    if (!grupo) return [];
    const comResultado = new Set(idsComResultado);
    return partidasPassadas(grupo)
      .filter((x) => !x.cancelada && comResultado.has(x.id))
      .reverse()
      .map((x) => ({ id: x.id, data: x.data }));
  }, [grupo, idsComResultado]);
  // Fileira "Jogos" só no resultado de partida finalizada e com mais de uma pra
  // navegar. Quando ela aparece, a pílula de data/hora sai (seria repetida).
  const mostrarFileiraDeDatas = encerrada && partidasComResultado.length > 1;
  const golsPorJogador = useMemo(() => {
    const m: Record<string, number> = {};
    for (const g of golsAtivos) if (g.jogador) m[g.jogador.id] = (m[g.jogador.id] ?? 0) + 1;
    return m;
  }, [golsAtivos]);

  const todosDaPartida = useMemo(() => {
    if (!montado) return [] as { id: string; nome: string }[];
    return [...montado.times.flat(), ...montado.proximos].map((j) => ({
      id: j.jogadorId,
      nome: j.nome,
    }));
  }, [montado]);

  // Todo mundo da partida, com quantos gols já tem, pro modal "Adicionar gol": serve pra
  // quem ainda não tem gol e pra quem já tem e esqueceram de marcar mais um.
  const jogadoresParaAdicionarGol = useMemo(
    () =>
      [...todosDaPartida]
        .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
        .map((j) => ({ ...j, gols: golsPorJogador[j.id] ?? 0 })),
    [todosDaPartida, golsPorJogador]
  );

  const podeComentar: PodeComentar = minhaDataNasc ? { ok: true } : { ok: false, motivo: "sem-data-nascimento" };

  async function acaoGol(fn: () => Promise<unknown>) {
    setErroAcao(null);
    try {
      await fn();
      await recarregarGols();
    } catch (e) {
      setErroAcao(mensagemDoErro(e));
    }
  }

  async function compartilhar() {
    if (!grupo || !partida) return;
    const d = new Date(partida.data);
    // Link da partida no site de produção (desde 2026-11-30; antes ia só o texto). Mesmo
    // formato do compartilhar do site (resultado/page.tsx).
    const link = `${PRODUCAO_URL}/grupos/${grupo.id}/partidas/${partida.id}/resultado`;
    const msg = encerrada
      ? `Saiu o resultado do racha do grupo *${grupo.nome}*!\n` +
        `📅 ${formatarDiaSemanaData(d)} às ${formatarHora(d)}\n\n` +
        `Dá pra ver os times, os gols e os melhores lances no link:\n${link}`
      : `Saiu a separação dos times do racha do grupo *${grupo.nome}*!\n` +
        `📅 ${formatarDiaSemanaData(d)} às ${formatarHora(d)}\n\n` +
        `Veja quem tá no seu time no link:\n${link}`;
    try {
      await Share.share({ message: msg });
    } catch {
      // cancelou
    }
  }

  if (erro) {
    return (
      <TelaPartida voltar="Grupo">
        <TelaErro mensagem={erro} onTentar={() => {
            setErro(null);
            setTentativa((t) => t + 1);
          }} />
      </TelaPartida>
    );
  }
  if (grupo === undefined || partida === undefined) {
    return (
      <TelaPartida voltar="Grupo">
        <TelaCarregando mensagem="Carregando resultado..." />
      </TelaPartida>
    );
  }
  const g = grupo;
  const p = partida;
  if (!g || !p) {
    return (
      <TelaPartida voltar="Grupo">
        <AvisoPartida mensagem="Partida não encontrada." destino="/painel" rotuloDestino="Painel" />
      </TelaPartida>
    );
  }
  if (partidaAindaNaoComecou(new Date(p.data), duracaoDaPartida(g, p), horasDoCheckin(g))) {
    return (
      <TelaPartida voltar="Grupo">
        <AvisoPartida
          mensagem={`Essa tela abre ${textoHorasAntes(horasDoCheckin(g))} antes da partida.`}
          destino={`/grupos/${id}`}
          rotuloDestino="Grupo"
        />
      </TelaPartida>
    );
  }
  if (!montado) {
    return (
      <TelaPartida voltar="Grupo">
        <TelaCarregando mensagem="Carregando resultado..." />
      </TelaPartida>
    );
  }

  const timeQueComeca = montado.comecaComABola === 0 ? 1 : montado.comecaComABola === 1 ? 2 : null;
  // Só há "jogando"/"próximo" de verdade quando dá pra formar os 2 primeiros
  // times por completo — com só 1 time (ou nenhum), ninguém está "esperando a
  // vez" ainda. Mesmo critério do site (weracha-site .../resultado/page.tsx).
  const temPartida = montado.times.length >= 2;
  const lancesComVideo = lances.filter((l) => l.videos.length > 0);
  // As abas Artilheiros/Histórico/Lances só fazem sentido com a partida encerrada —
  // enquanto o jogo rola, o que importa aqui é ver quem está em quadra (o resto
  // é a tela "Ao vivo"). Mesma regra do site.
  const temAbaArtilheiros = encerrada && golsAtivos.length > 0;
  // Histórico = linha do tempo dos gols (inclui os cancelados) e onde o admin ajusta gols
  // (aviso das 24h, "Adicionar gol", menu ⋮ de cada gol). Por isso aparece também pro admin
  // dentro do prazo sem nenhum gol registrado: é o único caminho pra adicionar o primeiro.
  const temAbaHistorico = encerrada && (gols.length > 0 || podeEditarGols);
  const temAbaLances = encerrada && lancesComVideo.length > 0;

  // Quem entra no painel de artilheiros (elenco da partida, com o que o card do jogador
  // mostra) e quantos replays cada um tem (do servidor; sem ele, conta pelos próprios gols).
  const jogadoresDoPainel = [...montado.times.flat(), ...montado.proximos];
  const golsGravadosPorJogador: Record<string, number> =
    aoVivoDaPartida?.golsGravadosPorJogador ??
    golsAtivos.reduce<Record<string, number>>((m, x) => {
      if (x.jogador && x.videos.length > 0) m[x.jogador.id] = (m[x.jogador.id] ?? 0) + 1;
      return m;
    }, {});
  // Replays do jogador abertos no lugar do painel. Pela linha do tempo (`golId`), só o
  // gol tocado, mesmo cancelado (o vídeo é a prova de que o gol não valia). Pela lista do
  // jogador (aba Artilheiros), gol cancelado fica de fora, pra bater com o "N gravado" dele.
  const jogadorDoReplay = replayInline
    ? (gols.find((x) => x.jogador?.id === replayInline.jogadorId)?.jogador ?? {
        id: replayInline.jogadorId,
        nome: jogadoresDoPainel.find((j) => j.jogadorId === replayInline.jogadorId)?.nome ?? "Jogador",
        fotoUrl: jogadoresDoPainel.find((j) => j.jogadorId === replayInline.jogadorId)?.fotoUrl ?? null,
      })
    : null;
  const golsDoReplayInline = replayInline
    ? gols.filter(
        (x) =>
          x.jogador?.id === replayInline.jogadorId &&
          x.videos.length > 0 &&
          (replayInline.golId ? x.golId === replayInline.golId : !x.cancelado)
      )
    : [];

  const abas: { chave: Aba; rotulo: string }[] = [
    { chave: "TIMES", rotulo: montado.modoSorteio === MODO_SEM_TIMES ? "Jogadores" : "Times" },
    ...(temAbaArtilheiros ? [{ chave: "ARTILHEIROS" as Aba, rotulo: "Artilheiros" }] : []),
    ...(temAbaHistorico ? [{ chave: "HISTORICO" as Aba, rotulo: "Histórico" }] : []),
    ...(temAbaLances ? [{ chave: "LANCES" as Aba, rotulo: "Lances" }] : []),
  ];
  const abaVisivel: Aba =
    (aba === "ARTILHEIROS" && !temAbaArtilheiros) ||
    (aba === "HISTORICO" && !temAbaHistorico) ||
    (aba === "LANCES" && !temAbaLances)
      ? "TIMES"
      : aba;

  // Nome/foto/onde de um jogador do sorteio ou dos próximos, pro modal de
  // substituição.
  function descreverJogador(jogadorId: string): JogadorParaSubstituir | null {
    if (!montado) return null;
    const indiceTime = montado.times.findIndex((t) => t.some((j) => j.jogadorId === jogadorId));
    const j = [...montado.times.flat(), ...montado.proximos].find((x) => x.jogadorId === jogadorId);
    if (!j) return null;
    return {
      jogadorId,
      nome: j.nome,
      fotoUrl: j.fotoUrl,
      score: j.score,
      onde: indiceTime >= 0 ? `Time ${indiceTime + 1}` : "Próximos",
    };
  }

  async function confirmarOsTimes() {
    setConfirmandoTimes(true);
    setErroConfirmarTimes(null);
    try {
      await confirmarTimes(chamarApi, partidaId);
      setConfirmarTimesAberto(false);
    } catch (e) {
      setErroConfirmarTimes(mensagemDoErro(e));
    } finally {
      setConfirmandoTimes(false);
      // Também no erro: já confirmado por outro aparelho, a tela reflete.
      await carregar().catch(() => {});
    }
  }

  // Partida "sem times" (desde 2026-12-01): ninguém foi dividido. A aba vira
  // "Jogadores", com todo mundo do check-in num card só, sem colete.
  const semTimes = montado.modoSorteio === MODO_SEM_TIMES;
  const IconeModoSorteio = semTimes
    ? Radio
    : montado.modoSorteio === "SORTE"
      ? Shuffle
      : montado.modoSorteio === "POSICAO"
        ? Shield
        : Star;
  const rotuloModoSorteio = semTimes
    ? "Jogo livre"
    : `Sorteio por ${montado.modoSorteio === "SORTE" ? "sorte" : montado.modoSorteio === "POSICAO" ? "posição" : "score"}`;

  return (
    <TelaPartida voltar="Grupo">
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={puxar}
      >
        <Cabecalho
          titulo={encerrada ? "Resultado" : semTimes ? "Jogadores" : "Times sorteados"}
          Icone={encerrada ? Trophy : Users}
          grupoNome={g.nome}
          descricao={p.descricao}
          // Selo PRO/FREE ao lado do título (desde 2026-11-30; antes ficava nas pílulas).
          pro={estadoPro}
          meuId={sessao.fase === "logado" ? sessao.jogador.id : undefined}
          direita={
            <Pressable hitSlop={8} onPress={() => setMenuMais(true)}>
              <EllipsisVertical size={20} color={cores.slate300} />
            </Pressable>
          }
        />
        {/* Pílulas numa linha só: o que não couber rola pro lado. */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.bridges}
        >
          <PilulaEsporte esporte={g.esporte} clicavel />
          {g.quadraId ? (
            <Pressable style={[styles.esportePill, styles.quadraPill]} onPress={() => setModalQuadra(true)}>
              <MapPin size={12} color={cores.branco} />
              <Text style={styles.esportePillTexto}>{quadra?.nome ?? "Quadra não encontrada"}</Text>
            </Pressable>
          ) : null}
          {/* Com a fileira "Jogos" na tela, a data e hora já aparecem nela (na
              data aberta, em teal): a pílula repetiria e ocuparia largura. */}
          {!mostrarFileiraDeDatas && (
            <View style={styles.infoPill}>
              <Clock size={12} color={cores.zinc500} />
              <Text style={styles.infoPillTexto}>
                {formatarPartidaResumo(new Date(p.data))}
              </Text>
            </View>
          )}
          <View style={styles.infoPill}>
            <IconeModoSorteio size={12} color={cores.zinc500} />
            <Text style={styles.infoPillTexto}>{rotuloModoSorteio}</Text>
          </View>
          {/* Limite de check-ins guardado no sorteio (histórico); sem limite, some. */}
          {montado.limiteCheckins != null && (
            <View style={styles.infoPill}>
              <UserCheck size={12} color={cores.zinc500} />
              <Text style={styles.infoPillTexto}>
                Limite: {montado.limiteCheckins} jogadores
              </Text>
            </View>
          )}
        </ScrollView>
        {/* Só no resultado de partida finalizada e com mais de uma pra navegar.
            replace: o "Grupo" do topo continua indo pro grupo, sem passar por cada
            resultado visto. */}
        {mostrarFileiraDeDatas && (
          <FileiraDeDatas
            partidas={partidasComResultado}
            partidaAtualId={partidaId}
            onTrocar={(outra) => router.replace(`/grupos/${id}/partidas/${outra}/resultado`)}
          />
        )}
        {/* Avaliação pós-partida: convite pra votar ou a minha nota (parcial ou
            final), mais o craque da partida (pra todo o grupo). Some sozinho quando não se aplica. */}
        {encerrada && (
          <CardAvaliacaoDaGalera
            grupoId={id}
            partidaId={partidaId}
            estado={estadoAvaliacao}
          />
        )}
        {abas.length > 1 && (
          <Abas
            opcoes={abas}
            valor={abaVisivel}
            onChange={(nova) => {
              // Os replays inline são de uma aba só: trocar de aba volta pra lista.
              setReplayInline(null);
              setAba(nova);
            }}
          />
        )}

        {abaVisivel === "TIMES" ? (
          <View style={{ gap: 14 }}>
            {rascunho && (
              <View style={styles.avisoRascunho}>
                <Hourglass size={16} color={cores.ambar} style={{ marginTop: 2 }} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.avisoRascunhoTitulo}>Aguardando confirmação</Text>
                  <Text style={styles.avisoRascunhoTexto}>
                    {souAdmin
                      ? "Se alguém não chegou, toque nos três pontinhos ao lado do nome pra substituir."
                      : "Os times ainda podem mudar se alguém não chegar. O admin confirma na quadra."}
                  </Text>
                </View>
              </View>
            )}
            <View style={styles.timesTopo}>
              <View style={{ flexShrink: 1 }}>
                <Eyebrow>
                  {semTimes
                    ? encerrada
                      ? "Quem jogou"
                      : "Quem está jogando"
                    : encerrada
                      ? "Resultado final"
                      : "Vão jogar agora"}
                </Eyebrow>
                <DicaSubtitulo>
                  {semTimes
                    ? "Jogo livre, sem times. Cada gol fica com quem marcou."
                    : encerrada
                      ? "Os times da partida e os gols de cada jogador."
                      : "Os dois times que entram em quadra agora."}
                </DicaSubtitulo>
              </View>
              {vejoScore && (
                <View style={styles.scoreToggleGrupo}>
                  <ToggleScore ligado={verScore} onToggle={() => setVerScore((v) => !v)} />
                </View>
              )}
            </View>
            {semTimes ? (
              <CardTime
                titulo={`Jogadores (${montado.proximos.length})`}
                numero={1}
                jogadores={montado.proximos}
                mostrarScore={vejoScore && verScore}
                badge={null}
                comecaComABola={false}
                escolheLado={false}
                corHex={null}
                mostrarColete={false}
              />
            ) : montado.times.length === 0 && montado.proximos.length === 0 ? (
              <Text style={styles.avisoErro}>Não foi possível formar nem um time completo.</Text>
            ) : (
              <>
                {montado.times.map((time, i) => (
                  <CardTime
                    key={i}
                    numero={i + 1}
                    jogadores={time}
                    mostrarScore={vejoScore && verScore}
                    badge={!temPartida ? null : i < 2 ? "jogando" : "proximo"}
                    comecaComABola={temPartida && i + 1 === timeQueComeca}
                    escolheLado={temPartida && i < 2 && i + 1 !== timeQueComeca}
                    corHex={montado.coresTimes[i] ?? null}
                    mostrarColete={!rascunho}
                    onSubstituir={
                      souAdmin && rascunho
                        ? (jogadorId) => setSubstituindo(descreverJogador(jogadorId))
                        : undefined
                    }
                  />
                ))}
                {montado.timesDosProximos.map((time, i) => (
                  <CardTime
                    key={`proximo-${i}`}
                    numero={montado.times.length + i + 1}
                    jogadores={time}
                    mostrarScore={vejoScore && verScore}
                    badge="proximo"
                    comecaComABola={false}
                    escolheLado={false}
                    corHex={null}
                    mostrarColete={!rascunho}
                  />
                ))}
                {/* Legenda da camiseta riscada (ver CardTime), só quando algum
                    time aparece sem cor. */}
                {!rascunho &&
                  (montado.times.some((_, i) => !montado.coresTimes[i]) ||
                    montado.timesDosProximos.length > 0) && (
                  <View style={styles.legendaSemCor}>
                    <Shirt size={12} color={cores.slate500} />
                    <Text style={styles.legendaSemCorTexto}>
                      Camiseta riscada: o time está sem cor de colete definida.
                    </Text>
                  </View>
                )}
              </>
            )}
            {/* Banner do Cam no fim da lista de times (times confirmados, jogo
                começando). Desde 2026-11-30; antes ficava acima de "Vão jogar agora". */}
            {!rascunho && !encerrada && aoVivoDaPartida?.mostrarBannerCam && <BannerCam />}
          </View>
        ) : abaVisivel === "ARTILHEIROS" || abaVisivel === "HISTORICO" ? (
          <View style={{ gap: 10 }}>
            {abaVisivel === "HISTORICO" && souAdmin && podeEditarGols && !avisoGolsFechado && (
              <View style={styles.avisoGols}>
                <TriangleAlert size={16} color={cores.ambar} style={{ marginTop: 2 }} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.avisoGolsTexto}>
                    É possível ajustar gols até {PRAZO_EDICAO_GOLS_HORAS}h depois do fim da partida.
                  </Text>
                  <Pressable style={styles.avisoGolsAcao} onPress={() => setAdicionarGol(true)}>
                    <Plus size={14} color={cores.ambar} />
                    <Text style={styles.avisoGolsAcaoTexto}>Adicionar gol</Text>
                  </Pressable>
                </View>
                <Pressable
                  hitSlop={8}
                  accessibilityLabel="Fechar aviso"
                  onPress={() => setAvisoGolsFechado(true)}
                >
                  <X size={16} color={cores.ambar} />
                </Pressable>
              </View>
            )}
            {erroAcao && <Text style={styles.erroAcao}>{erroAcao}</Text>}

            {/* O painel fica montado (só escondido) enquanto os replays estão abertos,
                pra não perder a posição da lista ao voltar. Artilheiros = agrupado por
                jogador; Histórico = linha do tempo. */}
            <View style={replayInline ? styles.escondido : undefined}>
              {replaysExpirados && <LinhaReplaysExpirados resumo={replaysExpirados} />}
              <PainelGols
                modoFixo={abaVisivel === "HISTORICO" ? "CRONOLOGICO" : "AGRUPADO"}
                gols={gols}
                golsPorJogador={golsPorJogador}
                golsGravadosPorJogador={golsGravadosPorJogador}
                jogadores={jogadoresDoPainel}
                meuId={meuId}
                dataPartida={new Date(p.data)}
                mostrarScore={vejoScore && verScore}
                // Sessão de gravação registrada OU vídeo já chegado: partida gravada antes
                // de o Cam registrar sessão (24/08/2026) tem vídeo e nenhuma sessão.
                mostrarStatusGravacao={
                  !!aoVivoDaPartida?.cameraAtiva ||
                  gols.some((x) => x.videos.length > 0) ||
                  lances.some((x) => x.videos.length > 0)
                }
                slotDireita={
                  vejoScore ? <ToggleScore ligado={verScore} onToggle={() => setVerScore((v) => !v)} /> : undefined
                }
                podeEditarGols={podeEditarGols}
                onMenuGol={(gol) =>
                  correcaoDeGols.abrirMenu(gol, {
                    jogadores: todosDaPartida,
                    aoAlterar: recarregarGols,
                    aoErro: setErroAcao,
                  })
                }
                onAbrirReplayJogador={(jogadorId) => setReplayInline({ jogadorId })}
                onAbrirReplayGol={(golId) => {
                  const g = gols.find((x) => x.golId === golId);
                  if (g?.jogador) setReplayInline({ jogadorId: g.jogador.id, golId });
                }}
              />
            </View>

            {replayInline && jogadorDoReplay && (
              <ReplaysDoJogadorInline
                jogador={jogadorDoReplay}
                gols={golsDoReplayInline}
                apenasUmGol={!!replayInline.golId}
                campanhas={campanhas}
                posJogo={encerrada}
                comentar={{
                  chamarApi,
                  meuJogadorId: meuId,
                  podeComentar,
                  podeModerar: !!souAdmin,
                  porPedido: comentarios,
                  onComentarios: (pid, lista) =>
                    setComentarios((prev) => ({ ...prev, [pid]: lista })),
                }}
              />
            )}
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            <View>
              <Eyebrow>Lances e faltas</Eyebrow>
              <DicaSubtitulo>Jogadas marcadas durante a partida pra rever depois.</DicaSubtitulo>
            </View>
            <CardsReplay
              gols={lancesComVideo}
              vazioTexto="Nenhum lance ou falta registrado nessa partida."
              campanhas={campanhas}
              posJogo={encerrada}
              comentar={{
                chamarApi,
                meuJogadorId: meuId,
                podeComentar,
                podeModerar: !!souAdmin,
                porPedido: comentarios,
                onComentarios: (pid, lista) =>
                  setComentarios((prev) => ({ ...prev, [pid]: lista })),
              }}
            />
          </View>
        )}
      </ScrollView>

      {!encerrada && !rascunho && (
        <Rodape
          primario={
            <BotaoPrimario
              titulo="Ao vivo"
              cor="red"
              Icone={Radio}
              onPress={() => router.replace(`/grupos/${id}/partidas/${partidaId}/ao-vivo`)}
            />
          }
        />
      )}
      {/* Rascunho: o admin confirma os times; o resto só espera (sem Ao vivo). */}
      {rascunho && souAdmin && (
        <Rodape
          primario={
            <BotaoPrimario
              titulo="Confirmar times"
              cor="teal"
              Icone={CheckCheck}
              onPress={() => {
                setErroConfirmarTimes(null);
                setConfirmarTimesAberto(true);
              }}
            />
          }
        />
      )}

      <ModalSubstituirJogador
        chamarApi={chamarApi}
        partidaId={partidaId}
        sai={substituindo}
        descrever={descreverJogador}
        mostrarScore={vejoScore}
        onFechar={() => setSubstituindo(null)}
        onSubstituido={() => carregar().catch(() => {})}
      />

      <ModalConfirmar
        aberto={confirmarTimesAberto}
        Icone={CheckCheck}
        eyebrow="Confirmar times"
        titulo="Todo mundo chegou?"
        descricao="Depois de confirmar não dá mais pra substituir ninguém. Os coletes aparecem e o Ao vivo é liberado."
        confirmarLabel="Confirmar"
        ocupado={confirmandoTimes}
        erro={erroConfirmarTimes}
        onConfirmar={() => void confirmarOsTimes()}
        onFechar={() => {
          if (!confirmandoTimes) setConfirmarTimesAberto(false);
        }}
      />

      <ModalCartao aberto={modalQuadra} onFechar={() => setModalQuadra(false)}>
        <View style={styles.modalEyebrowLinha}>
          <MapPin size={16} color={cores.teal} />
          <Eyebrow>Quadra</Eyebrow>
        </View>
        <Text style={styles.modalTitulo}>{quadra?.nome ?? "Quadra não encontrada"}</Text>
        {quadra && quadra.status !== "VALIDADA" && (
          <View style={styles.pendentePill}>
            <Text style={styles.pendenteTexto}>Em validação</Text>
          </View>
        )}
        <Text style={styles.modalDesc}>{quadra?.endereco ?? "Endereço não informado."}</Text>
      </ModalCartao>

      <ModalConectarCam aberto={conectarCam} onFechar={() => setConectarCam(false)} />

      <MenuAcoes
        aberto={menuMais}
        titulo={encerrada ? "Resultado" : semTimes ? "Jogadores" : "Times sorteados"}
        itens={[
          ...(souAdmin
            ? [
                {
                  rotulo: p.descricao ? "Editar descrição" : "Adicionar descrição",
                  Icone: NotebookPen,
                  onPress: () => {
                    setTextoDescricao(p.descricao ?? "");
                    setErroDescricao(null);
                    setEditandoDescricao(true);
                  },
                } as ItemMenu,
              ]
            : []),
          // Check-in de quem chegou com o jogo rolando, sem sair da tela; entra
          // nos times dos próximos.
          ...(souAdmin && !encerrada
            ? [
                {
                  rotulo: "Adicionar jogador",
                  Icone: UserPlus,
                  onPress: () => setAdicionandoJogador(true),
                } as ItemMenu,
              ]
            : []),
          {
            rotulo: "Compartilhar resultado",
            Icone: Share2,
            cor: cores.orange,
            onPress: () => void compartilhar(),
          },
          // QR pro login do We Racha Cam (desde 2026-11-30): só com o jogo por vir e a
          // divulgação do Cam ligada no /admin.
          ...(!encerrada && aoVivoDaPartida?.divulgarCam
            ? [
                {
                  rotulo: "Conectar o We Racha Cam",
                  Icone: QrCode,
                  onPress: () => setConectarCam(true),
                } as ItemMenu,
              ]
            : []),
          ...(souAdmin && !encerrada
            ? [
                {
                  rotulo: "Refazer o sorteio",
                  Icone: Shuffle,
                  destrutivo: true,
                  onPress: () => setConfirmarRefazer(true),
                } as ItemMenu,
              ]
            : []),
        ]}
        onFechar={() => setMenuMais(false)}
      />

      {souAdmin && !encerrada && (
        <PainelAdicionarJogador
          aberto={adicionandoJogador}
          chamarApi={chamarApi}
          grupoId={g.id}
          esporte={g.esporte}
          partidaId={partidaId}
          onFechar={() => setAdicionandoJogador(false)}
          onAdicionado={() => void carregar().catch(() => {})}
        />
      )}

      <ModalTexto
        aberto={editandoDescricao}
        Icone={NotebookPen}
        eyebrow="Descrição da partida"
        titulo={p.descricao ? "Editar descrição" : "Adicionar descrição"}
        descricao="Visível pra todo mundo do grupo."
        placeholder="Ex.: hoje vamos de camiseta amarela."
        valor={textoDescricao}
        onChangeValor={setTextoDescricao}
        ocupado={salvandoDescricao}
        erro={erroDescricao}
        onSalvar={() => void salvarDescricao()}
        onFechar={() => setEditandoDescricao(false)}
      />


      {correcaoDeGols.elementos}

      <ModalConfirmar
        aberto={confirmarRefazer}
        Icone={Shuffle}
        eyebrow="Refazer sorteio"
        titulo="Refazer o sorteio?"
        descricao={
          // Mesma mensagem com ou sem gol e com ou sem times (quem está
          // experimentando faz, refaz e faz de novo). Igual no site.
          <Text style={styles.alertaRefazer}>
            Tudo o que foi registrado nessa partida vai ser apagado, e não dá pra desfazer:
            {"\n"}• os times (ou o jogo livre)
            {"\n"}• os gols e o placar
            {"\n"}• os lances e faltas
            {"\n"}• os replays do We Racha Cam, inclusive os favoritados
            {"\n"}• os comentários desses replays na Resenha
            {"\n\n"}Depois você escolhe de novo: sortear os times ou fazer um jogo livre.
          </Text>
        }
        destrutivo
        confirmarLabel="Refazer"
        onConfirmar={async () => {
          setConfirmarRefazer(false);
          try {
            await refazerSorteio(chamarApi, partidaId);
            router.replace(`/grupos/${id}/partidas/${partidaId}/configurar`);
          } catch (e) {
            setErroAcao(mensagemDoErro(e));
          }
        }}
        onFechar={() => setConfirmarRefazer(false)}
      />

      {adicionarGol && (
        <ModalAdicionarGol
          jogadores={jogadoresParaAdicionarGol}
          onFechar={() => setAdicionarGol(false)}
          onSalvar={async (jogadorId, total) => {
            setAdicionarGol(false);
            await acaoGol(() => corrigirGols(chamarApi, partidaId, jogadorId, total));
          }}
        />
      )}

    </TelaPartida>
  );
}

type BadgeTime = "jogando" | "proximo";

const ESTILO_BADGE_TIME: Record<
  BadgeTime,
  { cor: string; fundo: string; borda: string; label: string }
> = {
  jogando: {
    cor: "#6ee7b7",
    fundo: "rgba(16, 185, 129, 0.1)",
    borda: "rgba(16, 185, 129, 0.3)",
    label: "Em quadra",
  },
  proximo: {
    cor: cores.orange,
    fundo: cores.laranjaFundo,
    borda: cores.laranjaBorda,
    label: "Próximo",
  },
};

/** Card de um time no resultado: porte de `TimeCard` de
 * weracha-site/.../resultado/page.tsx. O card é neutro e quem mostra a cor do
 * colete é a camiseta grande à direita dos jogadores, preenchida com a cor do
 * time. Sem cor cadastrada a camiseta fica só no contorno cinza, de propósito
 * (ver comentário no site sobre não ter default bonito). */
function CardTime({
  titulo,
  numero,
  jogadores,
  mostrarScore,
  badge,
  comecaComABola,
  escolheLado,
  corHex,
  mostrarColete,
  onSubstituir,
}: {
  // Troca o "Time N" do cabeçalho (partida sem times: "Jogadores (N)").
  titulo?: string;
  numero: number;
  jogadores: JogadorNoTime[];
  mostrarScore: boolean;
  badge: BadgeTime | null;
  comecaComABola: boolean;
  escolheLado: boolean;
  corHex: string | null;
  // Rascunho do sorteio: sem colete (só aparece depois de confirmar).
  mostrarColete: boolean;
  // Admin no rascunho: ⋮ em cada jogador com "Substituir jogador…".
  onSubstituir?: (jogadorId: string) => void;
}) {
  return (
    <View style={[styles.timeCard, styles.timeCardCinza]}>
      <View style={styles.timeCabecalho}>
        <View style={{ flex: 1 }}>
          <View style={styles.timeNomeLinha}>
            {titulo ? (
              <Users size={16} color={cores.branco} />
            ) : (
              <Shield size={16} color={cores.branco} />
            )}
            <Text style={styles.timeNome}>{titulo ?? `Time ${numero}`}</Text>
          </View>
        </View>
        {badge && (
          <View
            style={[
              styles.timeBadgePill,
              {
                backgroundColor: ESTILO_BADGE_TIME[badge].fundo,
                borderColor: ESTILO_BADGE_TIME[badge].borda,
              },
            ]}
          >
            <Text style={[styles.timeBadgeTexto, { color: ESTILO_BADGE_TIME[badge].cor }]}>
              {ESTILO_BADGE_TIME[badge].label}
            </Text>
          </View>
        )}
      </View>
      {/* Jogadores à esquerda; camiseta grande na cor do colete à direita,
          centralizada na altura da lista. */}
      <View style={styles.timeCorpo}>
        <View style={styles.timeJogadores}>
          {jogadores.map((j) => (
            <LinhaJogadorTime
              key={j.jogadorId}
              jogador={j}
              mostrarScore={mostrarScore}
              onSubstituir={onSubstituir}
            />
          ))}
        </View>
        {mostrarColete && (
        <View style={styles.timeColete}>
          <View>
            <Shirt
              size={64}
              strokeWidth={1.25}
              color={corHex ? "rgba(255,255,255,0.4)" : "rgba(255,255,255,0.15)"}
              fill={corHex ?? "none"}
            />
            {/* Sem cor cadastrada: risco na diagonal, como um "sem colete". */}
            {!corHex && (
              <Svg width={64} height={64} viewBox="0 0 24 24" style={StyleSheet.absoluteFill}>
                <Line
                  x1={3}
                  y1={3}
                  x2={21}
                  y2={21}
                  stroke="rgba(255,255,255,0.3)"
                  strokeWidth={1.25}
                  strokeLinecap="round"
                />
              </Svg>
            )}
          </View>
          <Text style={styles.timeColeteTexto}>Colete</Text>
        </View>
        )}
      </View>
      {(comecaComABola || escolheLado) && (
        <View style={styles.timeRodape}>
          {comecaComABola ? (
            <Volleyball size={16} color={cores.orange} />
          ) : (
            <ArrowLeftRight size={16} color={cores.teal} />
          )}
          <Text style={styles.timeRodapeTexto}>
            {comecaComABola ? "Começa com a bola" : "Escolhe o lado da quadra"}
          </Text>
        </View>
      )}
    </View>
  );
}

/** Linha de jogador dentro de `CardTime`: porte de `JogadorLinha` do site.
 * Sem card/borda própria de propósito — já está dentro do card colorido do
 * time, uma segunda borda por jogador ficaria poluído (diferente do
 * CardJogadorPartida usado no check-in/configurar, que fica solto na tela). */
function LinhaJogadorTime({
  jogador,
  mostrarScore,
  onSubstituir,
}: {
  jogador: JogadorNoTime;
  mostrarScore: boolean;
  onSubstituir?: (jogadorId: string) => void;
}) {
  const [menu, setMenu] = useState(false);
  const itens: ReactNode[] = [];
  if (jogador.apelido) {
    itens.push(<Text style={styles.linhaTimeMetaTexto}>{jogador.apelido}</Text>);
  }
  if (jogador.posicaoNome) {
    itens.push(
      <View style={styles.linhaTimeMetaItem}>
        <Shield size={11} color={cores.slate400} />
        <Text style={styles.linhaTimeMetaTexto}>{jogador.posicaoNome}</Text>
      </View>
    );
  }
  if (mostrarScore) {
    itens.push(
      <View style={styles.linhaTimeMetaItem}>
        <Star size={11} color={cores.slate400} />
        <Text style={styles.linhaTimeMetaTexto}>Score {jogador.score}</Text>
      </View>
    );
  }
  return (
    <View style={styles.linhaTime}>
      <AvatarJogador id={jogador.jogadorId} nome={jogador.nome} fotoUrl={jogador.fotoUrl} tamanho={36} />
      <View style={{ flex: 1 }}>
        <Text style={styles.linhaTimeNome} numberOfLines={1}>
          {jogador.nome}
        </Text>
        {itens.length > 0 && (
          <View style={styles.linhaTimeMeta}>
            {itens.map((item, i) => (
              <View key={i} style={styles.linhaTimeMetaItem}>
                {i > 0 && <Text style={styles.linhaTimeMetaTexto}>·</Text>}
                {item}
              </View>
            ))}
          </View>
        )}
      </View>
      {onSubstituir && (
        <>
          <Pressable
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Opções de ${jogador.nome}`}
            onPress={() => setMenu(true)}
            style={styles.linhaTimeMenu}
          >
            <EllipsisVertical size={18} color={cores.slate400} />
          </Pressable>
          <MenuAcoes
            aberto={menu}
            titulo={jogador.nome}
            itens={[
              {
                rotulo: "Substituir jogador…",
                Icone: ArrowLeftRight,
                onPress: () => onSubstituir(jogador.jogadorId),
              },
            ]}
            onFechar={() => setMenu(false)}
          />
        </>
      )}
    </View>
  );
}

// Qualquer jogador da partida (com ou sem gol registrado). Só AUMENTA: o contador é
// "quantos gols adicionar" (mínimo 1), e a API recebe o total (o que já tem + o que
// está adicionando). Pra tirar um gol, o admin usa "Cancelar gol" no menu da linha do tempo.
function ModalAdicionarGol({
  jogadores,
  onFechar,
  onSalvar,
}: {
  jogadores: { id: string; nome: string; gols: number }[];
  onFechar: () => void;
  onSalvar: (jogadorId: string, total: number) => void;
}) {
  const [sel, setSel] = useState<string | null>(jogadores[0]?.id ?? null);
  const [adicionar, setAdicionar] = useState(1);
  const jaTem = jogadores.find((j) => j.id === sel)?.gols ?? 0;

  return (
    <ModalCartao aberto onFechar={onFechar}>
      <View style={styles.modalEyebrowLinha}>
        <Goal size={16} color={cores.teal} />
        <Eyebrow>Adicionar gol</Eyebrow>
      </View>
      <Text style={styles.modalTitulo}>Quem fez o gol?</Text>
      {jogadores.length === 0 ? (
        <Text style={styles.modalDesc}>Ninguém fez check-in nessa partida.</Text>
      ) : (
        <>
          <ScrollView style={{ maxHeight: 220 }}>
            {jogadores.map((j) => (
              <Pressable
                key={j.id}
                style={[styles.opcao, styles.opcaoLinha, sel === j.id && styles.opcaoAtiva]}
                onPress={() => {
                  setSel(j.id);
                  setAdicionar(1);
                }}
              >
                <Text style={[styles.opcaoTexto, { flex: 1 }]} numberOfLines={1}>
                  {j.nome}
                </Text>
                {j.gols > 0 && (
                  <Text style={styles.opcaoGols}>
                    {j.gols} gol{j.gols > 1 ? "s" : ""}
                  </Text>
                )}
              </Pressable>
            ))}
          </ScrollView>
          <Text style={styles.modalRotulo}>Gols a adicionar</Text>
          <View style={styles.modalStepper}>
            <Stepper valor={adicionar} onChange={setAdicionar} min={1} max={30} />
          </View>
          <Text style={[styles.modalDesc, { textAlign: "center" }]}>
            {jaTem > 0
              ? `Já tem ${jaTem} gol${jaTem > 1 ? "s" : ""}. Depois de salvar: ${jaTem + adicionar}.`
              : "Ainda não tem gol registrado."}{" "}
            Pra tirar um gol, use Cancelar gol no menu da linha do tempo.
          </Text>
          <Pressable
            style={styles.modalBotao}
            disabled={!sel}
            onPress={() => sel && onSalvar(sel, jaTem + adicionar)}
          >
            <Text style={styles.modalBotaoTexto}>Salvar</Text>
          </Pressable>
        </>
      )}
    </ModalCartao>
  );
}

const styles = StyleSheet.create({
  // Mesmo estilo da descrição padrão do ModalConfirmar (texto com a lista do Refazer).
  alertaRefazer: { fontSize: 14, lineHeight: 20, color: cores.slate400 },
  avisoRascunho: {
    flexDirection: "row",
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: cores.ambarBorda,
    backgroundColor: cores.ambarFundo,
    padding: 12,
  },
  avisoRascunhoTitulo: { fontSize: 14, fontWeight: "600", color: cores.ambar },
  avisoRascunhoTexto: { fontSize: 12, lineHeight: 17, color: cores.ambar, opacity: 0.85, marginTop: 2 },
  linhaTimeMenu: { paddingHorizontal: 4, paddingVertical: 6 },
  scroll: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 150, gap: 16 },
  bridges: { flexDirection: "row", gap: 6 },
  esportePill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: cores.tealDark,
  },
  esportePillTexto: { fontSize: 12, fontWeight: "500", color: cores.branco },
  // Pílula da quadra: mesma cor da do esporte, com o ícone de pino à frente e clicável.
  quadraPill: { flexDirection: "row", alignItems: "center", gap: 4 },
  pendentePill: {
    alignSelf: "flex-start",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: cores.ambarBorda,
    backgroundColor: cores.ambarFundo,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  pendenteTexto: { fontSize: 10, fontWeight: "700", color: cores.ambar, textTransform: "uppercase" },
  infoPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: "rgba(113, 113, 122, 0.15)",
  },
  infoPillTexto: { fontSize: 12, color: cores.zinc500 },
  timesTopo: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  scoreToggleGrupo: { flexDirection: "row", alignItems: "center", gap: 8 },
  avisoErro: {
    borderRadius: raio.campo,
    borderWidth: 1,
    borderColor: cores.erroBorda,
    backgroundColor: cores.erroFundo,
    padding: 12,
    fontSize: 13,
    color: cores.erroTexto,
  },
  timeCard: {
    borderRadius: raio.card,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  timeCardCinza: { borderColor: "rgba(255,255,255,0.12)", backgroundColor: cores.superficieSutil },
  timeCabecalho: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  timeNomeLinha: { flexDirection: "row", alignItems: "center", gap: 6 },
  timeNome: { fontSize: 13, fontWeight: "800", color: cores.branco, textTransform: "uppercase", letterSpacing: 1 },
  timeCorpo: { flexDirection: "row", alignItems: "center", gap: 12 },
  timeJogadores: { flex: 1, minWidth: 0, gap: 12 },
  timeColete: { alignItems: "center", gap: 4 },
  legendaSemCor: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendaSemCorTexto: { flexShrink: 1, fontSize: 12, color: cores.slate500 },
  timeColeteTexto: {
    fontFamily: FAMILIA_MONO,
    fontSize: 10,
    letterSpacing: 1,
    color: cores.slate500,
    textTransform: "uppercase",
  },
  timeRodape: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.1)",
    paddingTop: 12,
  },
  timeRodapeTexto: { fontSize: 14, fontWeight: "500", color: cores.slate200 },
  timeBadgePill: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 3 },
  timeBadgeTexto: {
    fontSize: 10,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  linhaTime: { flexDirection: "row", alignItems: "center", gap: 10 },
  linhaTimeNome: { fontSize: 14, fontWeight: "600", color: cores.branco },
  linhaTimeMeta: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", marginTop: 1, gap: 4 },
  linhaTimeMetaItem: { flexDirection: "row", alignItems: "center", gap: 3 },
  linhaTimeMetaTexto: { fontSize: 12, color: cores.slate400 },
  avisoGols: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    borderRadius: raio.campo,
    borderWidth: 1,
    borderColor: cores.ambarBorda,
    backgroundColor: cores.ambarFundo,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  avisoGolsTexto: { fontSize: 14, lineHeight: 20, color: cores.ambar },
  avisoGolsAcao: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 6 },
  avisoGolsAcaoTexto: { fontSize: 12, fontWeight: "700", color: cores.ambar },
  escondido: { display: "none" },
  erroAcao: { fontSize: 13, color: cores.erroTexto },
  opcao: {
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: raio.campo,
    marginBottom: 4,
    borderWidth: 1,
    borderColor: "transparent",
    backgroundColor: cores.superficieSutil,
  },
  opcaoAtiva: { borderColor: cores.teal, backgroundColor: cores.avisoFundo },
  opcaoTexto: { fontSize: 15, color: cores.branco },
  opcaoLinha: { flexDirection: "row", alignItems: "center", gap: 8 },
  opcaoGols: { fontSize: 12, color: cores.slate400 },
  modalEyebrowLinha: { flexDirection: "row", alignItems: "center", gap: 6 },
  modalRotulo: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.2,
    color: cores.slate400,
    textAlign: "center",
    textTransform: "uppercase",
    marginTop: 4,
  },
  modalStepper: { alignItems: "center", marginVertical: 6 },
  modalTitulo: { fontSize: 18, fontWeight: "700", color: cores.branco },
  modalDesc: { fontSize: 13, lineHeight: 19, color: cores.slate400 },
  modalBotao: {
    height: 48,
    borderRadius: raio.campo,
    backgroundColor: cores.orange,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
  },
  modalBotaoTexto: { fontSize: 15, fontWeight: "700", color: cores.dark },
});
