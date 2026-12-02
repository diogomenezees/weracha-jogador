import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/ui/Texto";
import { Comemoracao } from "@/partida/Comemoracao";
import {
  ArrowDownAZ,
  ChevronDown,
  Crown,
  EllipsisVertical,
  Goal,
  Pause,
  Play,
  Radio,
  RotateCcw,
  QrCode,
  Timer,
  UserPlus,
  Video,
} from "@/ui/Icone";

import { buscarDadosDoGrupo } from "@/api/grupos";
import { buscarApoioDaPartida } from "@/api/checkins";
import {
  acaoCronometro,
  adicionarTrintaSegundos,
  buscarEstadoAoVivo,
  buscarGols,
  buscarLances,
  buscarResultadoAtivo,
  marcarGol,
  marcarLance,
  resetarCronometro,
  salvarConfiguracao,
} from "@/api/partidas";
import { mensagemDoErro } from "@/mensagens-erro";
import { ModalCartao, ModalConfirmar } from "@/grupo/modais";
import { MenuAcoes, type ItemMenu } from "@/grupo/MenuAcoes";
import { ModalConectarCam } from "@/cam/ModalConectarCam";
import { PainelAdicionarJogador } from "@/partida/PainelAdicionarJogador";
import { ModalPerfil } from "@/jogadores/modais";
import { TelaCarregando, TelaErro } from "@/painel/ui";
import { CardsReplay } from "@/partida/CardsReplay";
import { BannerCam } from "@/partida/BannerCam";
import { LinhaLances } from "@/partida/LinhaLances";
import { PainelGols, type JogadorDoPainel } from "@/partida/PainelGols";
import { ReplaysDoJogadorInline } from "@/partida/ReplaysDoJogadorInline";
import {
  Abas,
  AvisoPartida,
  Cabecalho,
  CardJogadorPartida,
  DicaSubtitulo,
  Eyebrow,
  Stepper,
  TelaPartida,
} from "@/partida/ui";
import { formatarMMSS, podeResetarRodada, segundosRestantesAgora } from "@/aoVivo";
import { buscarPartida, duracaoDaPartida } from "@/grupos";
import { formatarHoraCompleta, partidaEncerrada } from "@/partidas";
import { useSessao } from "@/sessao/contexto";
import { useDialogos } from "@/ui/Dialogos";
import { useCorrecaoDeGols } from "@/partida/CorrecaoDeGols";
import { cores, fontes, raio } from "@/tema";
import { useVoltarDoCelular } from "@/ui/useVoltarDoCelular";
import { usePuxarParaAtualizar } from "@/ui/usePuxarParaAtualizar";
import type {
  CategoriaLance,
  EstadoAoVivoCompleto,
  GolComVideos,
  EstadoProGrupo,
  Grupo,
  JogadorEmPartida,
  PartidaResumo,
} from "@/contrato/tipos";
import { MODO_SEM_TIMES } from "@/contrato/tipos";

const COOLDOWN_MS = 2000;
type Aba = "ARTILHEIROS" | "HISTORICO" | "LANCES";
type Ordenacao = "NOME" | "GOLS";

export default function TelaAoVivo() {
  const { id, partidaId } = useLocalSearchParams<{ id: string; partidaId: string }>();
  const { chamarApi, estado: sessao } = useSessao();
  const meuId = sessao.fase === "logado" ? sessao.jogador.id : null;

  const [grupo, setGrupo] = useState<Grupo | null | undefined>(undefined);
  // Selo do plano (PRO/FREE) ao lado do título, desde 2026-11-30.
  const [estadoPro, setEstadoPro] = useState<EstadoProGrupo | null>(null);
  const [partida, setPartida] = useState<PartidaResumo | null | undefined>(undefined);
  const [presentes, setPresentes] = useState<JogadorEmPartida[]>([]);
  // Partida sem times (desde 2026-12-01): o voltar nomeia "Jogadores" em vez de "Times".
  const [semTimes, setSemTimes] = useState(false);
  const [posicaoNome, setPosicaoNome] = useState<Map<string, string>>(new Map());
  const [aoVivo, setAoVivo] = useState<EstadoAoVivoCompleto | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  const [tentativa, setTentativa] = useState(0);

  const [agora, setAgora] = useState(() => new Date());
  const insets = useSafeAreaInsets();
  const [aba, setAba] = useState<Aba>("ARTILHEIROS");
  const [ordenacao, setOrdenacao] = useState<Ordenacao>("NOME");
  // Replays abertos INLINE no lugar do painel do Histórico: os de um jogador (toque no
  // agrupado) ou só o de um gol (toque na linha do tempo).
  const [replayInline, setReplayInline] = useState<{ jogadorId: string; golId?: string } | null>(
    null
  );
  // Voltar do celular com replays abertos fecha eles (volta pro Histórico), não sai da tela.
  useVoltarDoCelular(replayInline !== null, () => setReplayInline(null));
  const [gols, setGols] = useState<GolComVideos[] | null>(null);
  const [lances, setLances] = useState<GolComVideos[] | null>(null);
  const chaveBuscada = useRef<string | null>(null);

  const [emCooldown, setEmCooldown] = useState<Set<string>>(new Set());
  const [cooldownLance, setCooldownLance] = useState(false);
  // Toque em Lance/Falta com cadeado (grupo Free): explica que é do Pro.
  const [avisoPro, setAvisoPro] = useState(false);
  // Migrar / cancelar / reativar gol pelo menu do Histórico (só admin).
  const correcaoDeGols = useCorrecaoDeGols();
  const { avisar } = useDialogos();
  const [confirmarReset, setConfirmarReset] = useState(false);
  // Botões do cronômetro (Resetar, Play/Pause, +30s) recolhidos por padrão, como
  // no site no celular: quem só acompanha vê o tempo sem os controles.
  const [controlesAbertos, setControlesAbertos] = useState(false);
  const [modalConfig, setModalConfig] = useState(false);
  const [menuMais, setMenuMais] = useState(false);
  const [conectarCam, setConectarCam] = useState(false);
  const [adicionandoJogador, setAdicionandoJogador] = useState(false);
  const [perfilId, setPerfilId] = useState<string | null>(null);

  const [comemoracao, setComemoracao] = useState<{
    titulo: string;
    sub?: string;
    key: number;
  } | null>(null);

  const carregarAoVivo = useCallback(async () => {
    setAoVivo(await buscarEstadoAoVivo(chamarApi, partidaId));
  }, [chamarApi, partidaId]);

  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const dados = await buscarDadosDoGrupo(chamarApi, id);
        if (!vivo) return;
        const g = dados.grupo ?? null;
        setEstadoPro(dados.pro ?? null);
        const p = g ? buscarPartida(g, partidaId) ?? null : null;
        setGrupo(g);
        setPartida(p);
        if (!g || !p) return;

        const salvo = await buscarResultadoAtivo(chamarApi, partidaId);
        if (!salvo) {
          router.replace(`/grupos/${id}/partidas/${partidaId}/configurar`);
          return;
        }
        // Sem os times confirmados não tem Ao vivo (nem gol): volta pros Times,
        // onde o admin substitui quem faltou e confirma. undefined = servidor
        // antigo, sem confirmação.
        if (
          salvo.confirmadoEm === null ||
          partidaEncerrada(new Date(p.data), duracaoDaPartida(g, p))
        ) {
          router.replace(`/grupos/${id}/partidas/${partidaId}/resultado`);
          return;
        }
        setSemTimes(salvo.modoSorteio === MODO_SEM_TIMES);

        const [apoio] = await Promise.all([
          buscarApoioDaPartida(chamarApi, partidaId),
          carregarAoVivo(),
        ]);
        if (!vivo) return;
        const nomePorPos = new Map(apoio.posicoes.map((x) => [x.id, x.nome]));
        const m = new Map<string, string>();
        for (const mb of apoio.membros) {
          const n = mb.posicaoId ? nomePorPos.get(mb.posicaoId) : undefined;
          if (n) m.set(mb.jogadorId, n);
        }
        setPosicaoNome(m);
        const comCheckin = new Set(apoio.checkins.map((c) => c.jogadorId));
        setPresentes(apoio.jogadores.filter((j) => comCheckin.has(j.id)));
        setErro(null);
      } catch (e) {
        if (vivo) setErro(mensagemDoErro(e));
      }
    })();
    return () => {
      vivo = false;
    };
  }, [chamarApi, id, partidaId, carregarAoVivo, tentativa]);

  // Ticker de exibição (1s).
  useEffect(() => {
    const t = setInterval(() => setAgora(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // Polling do estado (3s, só com o app ativo).
  useEffect(() => {
    if (!partida) return;
    const t = setInterval(() => {
      if (AppState.currentState === "active") carregarAoVivo().catch(() => {});
    }, 3000);
    return () => clearInterval(t);
  }, [partida, carregarAoVivo]);

  const totMarcados = aoVivo
    ? Object.values(aoVivo.golsPorJogador).reduce((s, n) => s + n, 0)
    : 0;
  const totGravados = aoVivo
    ? Object.values(aoVivo.golsGravadosPorJogador).reduce((s, n) => s + n, 0)
    : 0;
  const totLances = aoVivo?.lancesNaPartida ?? 0;
  const totLancesGrav = aoVivo?.lancesGravados ?? 0;
  const totNuvem = (aoVivo?.golsGravadosNuvem ?? 0) + (aoVivo?.lancesGravadosNuvem ?? 0);

  // Busca as listas completas só quando os contadores do poll mudam E uma das
  // abas de replay está aberta.
  useEffect(() => {
    if ((aba !== "HISTORICO" && aba !== "LANCES") || !partida) return;
    const chave = `${totMarcados}:${totGravados}:${totLances}:${totLancesGrav}:${totNuvem}`;
    if (chaveBuscada.current === chave) return;
    Promise.all([
      buscarGols(chamarApi, partidaId, { incluirCancelados: true }),
      buscarLances(chamarApi, partidaId),
    ])
      .then(([gs, ls]) => {
        setGols(gs);
        setLances(ls);
        chaveBuscada.current = chave;
      })
      .catch(() => {});
  }, [aba, totMarcados, totGravados, totLances, totLancesGrav, totNuvem, partida, chamarApi, partidaId]);

  // Puxar pra atualizar: o placar já vem do poll de 3s, mas o gesto força tudo na hora.
  // A `tentativa` refaz a carga inicial (grupo, presentes e o redirecionamento se a
  // partida já mudou de fase); o spinner espera o estado ao vivo e, com Histórico ou
  // Lances aberto, as listas de replay.
  const puxar = usePuxarParaAtualizar(async () => {
    setTentativa((t) => t + 1);
    const comListas = aba === "HISTORICO" || aba === "LANCES";
    await Promise.all([
      carregarAoVivo(),
      comListas
        ? Promise.all([
            buscarGols(chamarApi, partidaId, { incluirCancelados: true }),
            buscarLances(chamarApi, partidaId),
          ]).then(([gs, ls]) => {
            setGols(gs);
            setLances(ls);
          })
        : null,
    ]);
  });

  const irParaTimes = () => router.replace(`/grupos/${id}/partidas/${partidaId}/resultado`);

  function comemorar(titulo: string, sub?: string) {
    // `key` incremental remonta o <Comemoracao> a cada gol/lance.
    setComemoracao((prev) => ({ titulo, sub, key: (prev?.key ?? 0) + 1 }));
  }

  async function comErroAcao(fn: () => Promise<unknown>) {
    setErroAcao(null);
    try {
      await fn();
    } catch (e) {
      setErroAcao(mensagemDoErro(e));
    }
  }

  async function handleMarcarGol(j: JogadorEmPartida) {
    if (emCooldown.has(j.id)) return;
    setEmCooldown((p) => new Set(p).add(j.id));
    setTimeout(
      () =>
        setEmCooldown((p) => {
          const n = new Set(p);
          n.delete(j.id);
          return n;
        }),
      COOLDOWN_MS
    );
    comemorar("GOOOL!", j.apelido || j.nome);
    setAoVivo((prev) =>
      prev
        ? {
            ...prev,
            golsPorJogador: {
              ...prev.golsPorJogador,
              [j.id]: (prev.golsPorJogador[j.id] ?? 0) + 1,
            },
            golsNaRodadaAtual: prev.golsNaRodadaAtual + 1,
          }
        : prev
    );
    await comErroAcao(() => marcarGol(chamarApi, partidaId, j.id));
  }

  // Depois de migrar/cancelar/reativar: a lista do Histórico (a migração não
  // muda os totais, então o cache por contagem não buscaria de novo) e os
  // contadores do ao vivo.
  async function recarregarGols() {
    setGols(await buscarGols(chamarApi, partidaId, { incluirCancelados: true }));
    await carregarAoVivo();
  }

  async function handleLance(categoria: CategoriaLance) {
    if (aoVivo?.lancesBloqueadosPeloPlano) {
      setAvisoPro(true);
      return;
    }
    if (cooldownLance) return;
    setCooldownLance(true);
    setTimeout(() => setCooldownLance(false), COOLDOWN_MS);
    comemorar(categoria === "FALTA" ? "FALTA!" : "LANCE!");
    setAoVivo((prev) => (prev ? { ...prev, lancesNaPartida: prev.lancesNaPartida + 1 } : prev));
    await comErroAcao(() => marcarLance(chamarApi, partidaId, categoria));
  }

  if (erro) {
    return (
      <TelaPartida voltar={semTimes ? "Jogadores" : "Times"} onVoltar={irParaTimes}>
        <TelaErro mensagem={erro} onTentar={() => {
            setErro(null);
            setTentativa((t) => t + 1);
          }} />
      </TelaPartida>
    );
  }
  if (grupo === undefined || partida === undefined) {
    return (
      <TelaPartida voltar={semTimes ? "Jogadores" : "Times"} onVoltar={irParaTimes}>
        <TelaCarregando mensagem="Carregando ao vivo..." />
      </TelaPartida>
    );
  }
  const g = grupo;
  const p = partida;
  if (!g || !p) {
    return (
      <TelaPartida voltar={semTimes ? "Jogadores" : "Times"} onVoltar={irParaTimes}>
        <AvisoPartida mensagem="Partida não encontrada." destino="/painel" rotuloDestino="Painel" />
      </TelaPartida>
    );
  }
  if (!aoVivo) {
    return (
      <TelaPartida voltar={semTimes ? "Jogadores" : "Times"} onVoltar={irParaTimes}>
        <TelaCarregando mensagem="Carregando ao vivo..." />
      </TelaPartida>
    );
  }

  const { estado, config, golsPorJogador, golsGravadosPorJogador } = aoVivo;
  // Site antigo não manda o campo: segue liberado, como sempre foi.
  const possoMarcarGol = aoVivo.possoMarcarGol !== false;
  const restante = segundosRestantesAgora(estado, agora);
  const zerado = restante <= 0;
  const rodando = estado.status === "RODANDO";
  const podeResetar = podeResetarRodada(
    aoVivo.golsNaRodadaAtual,
    config.golsParaEncerrarRodada,
    restante
  );
  // Aba Lances só com algum lance marcado ou gravado (desde 2026-12-02; antes
  // bastava câmera ativa, e o Free, que não marca lance, via uma aba vazia).
  const mostrarAbaLances = totLances > 0 || totLancesGrav > 0;
  const abaVisivel: Aba = !mostrarAbaLances && aba === "LANCES" ? "HISTORICO" : aba;

  const ordenados = [...presentes].sort((a, b) => {
    if (ordenacao === "GOLS") {
      const ga = golsPorJogador[a.id] ?? 0;
      const gb = golsPorJogador[b.id] ?? 0;
      if (ga !== gb) return gb - ga;
    }
    return a.nome.localeCompare(b.nome, "pt-BR");
  });

  const lancesComVideo = (lances ?? []).filter((l) => l.videos.length > 0);

  // Quem entra no painel de gols (o elenco presente). O score não aparece aqui, então 0.
  const jogadoresDoPainel: JogadorDoPainel[] = presentes.map((j) => ({
    jogadorId: j.id,
    nome: j.nome,
    score: 0,
    apelido: j.apelido,
    fotoUrl: j.fotoUrl,
    posicaoNome: posicaoNome.get(j.id) ?? null,
  }));

  // Replays do jogador abertos no lugar do painel. Pela linha do tempo (`golId`), só o gol
  // tocado; pelo agrupado, todos os do jogador (mesma regra do Resultado).
  const jogadorDoReplay = replayInline
    ? (gols?.find((x) => x.jogador?.id === replayInline.jogadorId)?.jogador ?? {
        id: replayInline.jogadorId,
        nome: presentes.find((j) => j.id === replayInline.jogadorId)?.nome ?? "Jogador",
        fotoUrl: presentes.find((j) => j.id === replayInline.jogadorId)?.fotoUrl ?? null,
      })
    : null;
  const golsDoReplayInline = replayInline
    ? (gols ?? []).filter(
        (x) =>
          x.jogador?.id === replayInline.jogadorId &&
          x.videos.length > 0 &&
          (replayInline.golId ? x.golId === replayInline.golId : !x.cancelado)
      )
    : [];

  const abas: { chave: Aba; rotulo: string }[] = [
    { chave: "ARTILHEIROS", rotulo: "Artilheiros" },
    { chave: "HISTORICO", rotulo: "Histórico" },
    ...(mostrarAbaLances ? [{ chave: "LANCES" as Aba, rotulo: "Lances" }] : []),
  ];

  // "Editar cronômetro" morava num link dentro do cartão do cronômetro; no menu
  // a tela fica mais curta. Sem cronômetro, o convite "Incluir cronômetro na
  // partida?" continua no corpo. Mesmo menu do site.
  const souAdmin = g.meuPapel === "ADMIN";
  const itensMenu: ItemMenu[] = [
    ...(config.duracaoRodadaMin > 0
      ? [{ rotulo: "Editar cronômetro", Icone: Timer, onPress: () => setModalConfig(true) }]
      : []),
    // Check-in de quem chegou com o jogo rolando, sem sair do placar; entra nos
    // times dos próximos.
    ...(souAdmin
      ? [{ rotulo: "Adicionar jogador", Icone: UserPlus, onPress: () => setAdicionandoJogador(true) }]
      : []),
    // QR pro login do We Racha Cam (desde 2026-11-30), pra qualquer membro, só com a
    // divulgação do Cam ligada no /admin (`divulgarCam`; site antigo não manda = esconde).
    ...(aoVivo.divulgarCam
      ? [{ rotulo: "Conectar o We Racha Cam", Icone: QrCode, onPress: () => setConectarCam(true) }]
      : []),
  ];

  return (
    <TelaPartida voltar={semTimes ? "Jogadores" : "Times"} onVoltar={irParaTimes}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: 24 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
        refreshControl={puxar}
      >
        <Cabecalho
          pro={estadoPro}
          meuId={meuId ?? undefined}
          titulo="Ao vivo"
          Icone={Radio}
          grupoNome={g.nome}
          // Regra da rodada ao lado do grupo, igual ao site. "ou": a rodada
          // acaba no que vier primeiro, tempo ou gols.
          aoLadoDoGrupo={
            config.duracaoRodadaMin > 0
              ? config.golsParaEncerrarRodada > 0
                ? `${config.duracaoRodadaMin} min ou ${config.golsParaEncerrarRodada} gol${config.golsParaEncerrarRodada > 1 ? "s" : ""}`
                : `Rodadas de ${config.duracaoRodadaMin} min`
              : undefined
          }
          descricao={p.descricao}
          direita={
            itensMenu.length > 0 ? (
              <Pressable
                hitSlop={8}
                accessibilityLabel="Mais opções do ao vivo"
                onPress={() => setMenuMais(true)}
              >
                <EllipsisVertical size={20} color={cores.slate300} />
              </Pressable>
            ) : undefined
          }
        />
        {config.duracaoRodadaMin > 0 ? (
          <View
            style={[
              styles.cron,
              zerado ? styles.cronZerado : rodando ? styles.cronRodando : styles.cronParado,
            ]}
          >
            <Text style={[styles.cronStatus, zerado && { color: cores.erroTexto }]}>
              {zerado ? "● Acabou" : rodando ? "● Jogando" : "● Parado"}
            </Text>
            <Pressable
              style={styles.cronToggle}
              hitSlop={10}
              onPress={() => setControlesAbertos((v) => !v)}
              accessibilityRole="button"
              accessibilityLabel={controlesAbertos ? "Ocultar controles do cronômetro" : "Ver controles do cronômetro"}
            >
              <Text style={styles.cronToggleTexto}>{controlesAbertos ? "Ocultar" : "Ver"}</Text>
              <ChevronDown
                size={16}
                color={cores.slate400}
                style={controlesAbertos ? { transform: [{ rotate: "180deg" }] } : undefined}
              />
            </Pressable>
            <Text style={[styles.cronTempo, zerado && { color: cores.erroTexto }]}>
              {formatarMMSS(restante)}
            </Text>
            <Text style={styles.cronInicio}>
              Iniciou em {formatarHoraCompleta(new Date(estado.rodadaIniciadaEm))}
            </Text>
            {controlesAbertos && (
            <View style={styles.cronBotoes}>
              <Pressable style={styles.cronBtn} onPress={() => setConfirmarReset(true)}>
                <RotateCcw size={14} color={cores.slate200} />
                <Text style={styles.cronBtnTexto}>Resetar</Text>
              </Pressable>
              <Pressable
                style={styles.cronPlay}
                onPress={() =>
                  void comErroAcao(async () => {
                    const novo = await acaoCronometro(
                      chamarApi,
                      partidaId,
                      rodando ? "pause" : "play"
                    );
                    setAoVivo((prev) => (prev ? { ...prev, estado: novo } : prev));
                  })
                }
              >
                {rodando ? (
                  <Pause size={22} color={cores.dark} fill={cores.dark} />
                ) : (
                  <Play size={22} color={cores.dark} fill={cores.dark} />
                )}
              </Pressable>
              <Pressable
                style={styles.cronBtn}
                onPress={() =>
                  void comErroAcao(async () => {
                    const novo = await adicionarTrintaSegundos(chamarApi, partidaId);
                    setAoVivo((prev) => (prev ? { ...prev, estado: novo } : prev));
                  })
                }
              >
                <Text style={styles.cronBtnTexto}>+30s</Text>
              </Pressable>
            </View>
            )}
            {erroAcao && <Text style={styles.cronErro}>{erroAcao}</Text>}
          </View>
        ) : (
          <View style={{ gap: 6 }}>
            <Pressable style={styles.semCron} onPress={() => setModalConfig(true)}>
              <Timer size={16} color={cores.slate300} />
              <Text style={styles.semCronTexto}>Incluir cronômetro na partida?</Text>
            </Pressable>
            {/* Sem o cartão do cronômetro, o erro de incluir aparece aqui. */}
            {erroAcao && <Text style={styles.cronErro}>{erroAcao}</Text>}
          </View>
        )}

        {/* Celular do We Racha Cam, acima das abas (desde 2026-12-02). */}
        {aoVivo.cameraAtiva && (
          <LinhaLances
            minutosSemSinal={aoVivo.minutosSemSinalCam ?? null}
            lances={aoVivo.lancesImportantesHabilitado || !!aoVivo.lancesBloqueadosPeloPlano}
            bloqueado={!!aoVivo.lancesBloqueadosPeloPlano}
            desativado={cooldownLance}
            onMarcar={(categoria) => void handleLance(categoria)}
            onBloqueado={() => setAvisoPro(true)}
          />
        )}

        <Abas
          opcoes={abas}
          valor={abaVisivel}
          onChange={(nova) => {
            // Os replays inline são de uma aba só: trocar de aba volta pra lista.
            setReplayInline(null);
            setAba(nova);
          }}
          compacto
        />

        {abaVisivel === "ARTILHEIROS" ? (
          <View style={{ gap: 8 }}>
            <View style={styles.tituloLinha}>
              <View style={{ flexShrink: 1 }}>
                <Eyebrow>Lista de artilheiros ({ordenados.length})</Eyebrow>
                <DicaSubtitulo>
                  {possoMarcarGol
                    ? "Toque em Gol pra marcar na hora."
                    : aoVivo.motivoSemGol === "SO_ADMIN"
                      ? "Neste grupo, só os admins marcam gol."
                      : "Só confirmados marcam gol."}
                </DicaSubtitulo>
              </View>
              <View style={styles.ordGrupo}>
                {(
                  [
                    ["NOME", ArrowDownAZ, "Ordenar por nome"],
                    ["GOLS", Goal, "Ordenar por saldo de gols"],
                  ] as const
                ).map(([v, Icone, rotulo], i) => (
                  <Pressable
                    key={v}
                    accessibilityLabel={rotulo}
                    style={[
                      styles.ordBtn,
                      i > 0 && styles.ordBtnDivisor,
                      ordenacao === v && styles.ordBtnAtivo,
                    ]}
                    onPress={() => setOrdenacao(v)}
                  >
                    <Icone size={16} color={ordenacao === v ? cores.dark : cores.slate400} />
                  </Pressable>
                ))}
              </View>
            </View>
            {ordenados.length === 0 && (
              <Text style={styles.vazio}>Ninguém fez check-in ainda.</Text>
            )}
            {ordenados.map((j) => {
              const n = golsPorJogador[j.id] ?? 0;
              const grav = golsGravadosPorJogador[j.id] ?? 0;
              return (
                <CardJogadorPartida
                  key={j.id}
                  id={j.id}
                  nome={j.nome}
                  apelido={j.apelido}
                  fotoUrl={j.fotoUrl}
                  posicaoNome={posicaoNome.get(j.id)}
                  onAbrirPerfil={() => setPerfilId(j.id)}
                  direita={
                    <View style={styles.golDireita}>
                      <View style={styles.golLinha}>
                        <Text style={styles.golN}>{n}</Text>
                        {/* Sem permissão (não confirmou presença, ou o grupo
                            deixou só admin): só acompanha. O site recusa igual. */}
                        {possoMarcarGol && (
                          <Pressable
                            style={[styles.golBtn, emCooldown.has(j.id) && styles.golBtnOff]}
                            disabled={emCooldown.has(j.id)}
                            onPress={() => void handleMarcarGol(j)}
                          >
                            <Text style={styles.golBtnTexto}>Gol</Text>
                          </Pressable>
                        )}
                      </View>
                      {grav > 0 && (
                        <View style={styles.golGravLinha}>
                          <Video size={11} color={cores.slate400} />
                          <Text style={styles.golGrav}>
                            {grav} gravado{grav > 1 ? "s" : ""}
                          </Text>
                        </View>
                      )}
                    </View>
                  }
                />
              );
            })}
            {/* Rodapé da lista de artilheiros (desde 2026-11-30; antes ficava acima
                dela): abre o QR de conectar o Cam. */}
            {aoVivo.mostrarBannerCam && <BannerCam />}
          </View>
        ) : abaVisivel === "LANCES" ? (
          lances === null ? (
            <Text style={styles.vazio}>Carregando lances...</Text>
          ) : (
            <View style={{ gap: 10 }}>
              <View>
                <Eyebrow>Lances e faltas</Eyebrow>
                <DicaSubtitulo>Jogadas marcadas durante a partida pra rever depois.</DicaSubtitulo>
              </View>
              <CardsReplay
                gols={lancesComVideo}
                vazioTexto="Nenhum lance ou falta gravado ainda."
              />
            </View>
          )
        ) : gols === null ? (
          <Text style={styles.vazio}>Carregando gols...</Text>
        ) : (
          <View style={{ gap: 10 }}>
            {/* O painel fica montado (só escondido) enquanto os replays estão abertos, pra
                não perder o formato escolhido nem a posição da lista ao voltar. Igual ao
                Resultado, só que aqui abre na linha do tempo (como o site). */}
            <View style={replayInline ? styles.escondido : undefined}>
              <PainelGols
                modoInicial="CRONOLOGICO"
                gols={gols}
                golsPorJogador={golsPorJogador}
                golsGravadosPorJogador={golsGravadosPorJogador}
                jogadores={jogadoresDoPainel}
                meuId={meuId}
                dataPartida={new Date(p.data)}
                mostrarStatusGravacao={aoVivo.cameraAtiva}
                // Admin corrige gol durante o jogo (migrar/cancelar/reativar), sem
                // precisar anotar pra fazer depois no Resultado.
                podeEditarGols={souAdmin}
                onMenuGol={(gol) =>
                  correcaoDeGols.abrirMenu(gol, {
                    jogadores: presentes.map((j) => ({ id: j.id, nome: j.nome })),
                    aoAlterar: recarregarGols,
                    aoErro: (m) => avisar("Não deu pra corrigir o gol", m),
                  })
                }
                onAbrirReplayJogador={(jogadorId) => setReplayInline({ jogadorId })}
                onAbrirReplayGol={(golId) => {
                  const gol = gols.find((x) => x.golId === golId);
                  if (gol?.jogador) setReplayInline({ jogadorId: gol.jogador.id, golId });
                }}
              />
            </View>

            {replayInline && jogadorDoReplay && (
              <ReplaysDoJogadorInline
                jogador={jogadorDoReplay}
                gols={golsDoReplayInline}
                apenasUmGol={!!replayInline.golId}
              />
            )}
          </View>
        )}
      </ScrollView>

      {comemoracao && (
        <Comemoracao
          key={comemoracao.key}
          titulo={comemoracao.titulo}
          sub={comemoracao.sub}
          onFim={() => setComemoracao(null)}
        />
      )}

      {correcaoDeGols.elementos}

      <ModalConfirmar
        aberto={confirmarReset}
        Icone={RotateCcw}
        eyebrow="Resetar cronômetro"
        titulo="Resetar o cronômetro?"
        descricao={
          !podeResetar
            ? `Essa rodada ainda não bateu a meta de gols nem o tempo zerou. Resetar volta o cronômetro pra ${config.duracaoRodadaMin} min.`
            : restante > 0
              ? `Ainda faltam ${formatarMMSS(restante)}. Resetar volta o tempo pra ${config.duracaoRodadaMin} min.`
              : `Começa a próxima rodada com ${config.duracaoRodadaMin} min.`
        }
        destrutivo={!podeResetar || restante > 0}
        confirmarLabel="Sim, resetar"
        onConfirmar={async () => {
          setConfirmarReset(false);
          await comErroAcao(async () => {
            const novo = await resetarCronometro(chamarApi, partidaId);
            setAoVivo((prev) =>
              prev ? { ...prev, estado: novo, golsNaRodadaAtual: 0 } : prev
            );
          });
        }}
        onFechar={() => setConfirmarReset(false)}
      />

      <ModalConfirmar
        aberto={avisoPro}
        Icone={Crown}
        eyebrow="Plano Pro"
        titulo="Lance e Falta são do Pro"
        descricao="No plano Free, a câmera grava os gols. Com o grupo no Pro, vocês também gravam os lances e as faltas que marcarem aqui, e os replays vão pra nuvem pra galera toda assistir."
        cancelarLabel="Agora não"
        confirmarLabel="Conhecer o Pro"
        onConfirmar={() => {
          setAvisoPro(false);
          router.push("/assinatura");
        }}
        onFechar={() => setAvisoPro(false)}
      />

      <ModalConectarCam aberto={conectarCam} onFechar={() => setConectarCam(false)} />

      <MenuAcoes
        aberto={menuMais}
        titulo="Ao vivo"
        itens={itensMenu}
        onFechar={() => setMenuMais(false)}
      />

      {souAdmin && (
        <PainelAdicionarJogador
          aberto={adicionandoJogador}
          chamarApi={chamarApi}
          grupoId={g.id}
          esporte={g.esporte}
          partidaId={partidaId}
          onFechar={() => setAdicionandoJogador(false)}
          onAdicionado={() => setTentativa((t) => t + 1)}
        />
      )}

      {modalConfig && (
        <ModalEditarCronometro
          config={config}
          onFechar={() => setModalConfig(false)}
          onSalvar={async (dados) => {
            await comErroAcao(async () => {
              await salvarConfiguracao(chamarApi, partidaId, dados);
              await carregarAoVivo();
            });
            setModalConfig(false);
          }}
        />
      )}

      {perfilId && (
        <ModalPerfil
          key={perfilId}
          aberto
          chamarApi={chamarApi}
          grupoId={id}
          jogadorId={perfilId}
          onFechar={() => setPerfilId(null)}
        />
      )}
    </TelaPartida>
  );
}

function ModalEditarCronometro({
  config,
  onFechar,
  onSalvar,
}: {
  config: EstadoAoVivoCompleto["config"];
  onFechar: () => void;
  onSalvar: (d: {
    jogadoresPorTime: number;
    duracaoRodadaMin: number;
    golsParaEncerrarRodada: number;
  }) => void;
}) {
  const [duracao, setDuracao] = useState(config.duracaoRodadaMin);
  const [golsEncerrar, setGolsEncerrar] = useState(config.golsParaEncerrarRodada);

  return (
    <ModalCartao aberto onFechar={onFechar}>
      <View style={styles.modalEyebrowLinha}>
        <Timer size={16} color={cores.teal} />
        <Eyebrow>Cronômetro</Eyebrow>
      </View>
      <Text style={styles.modalTitulo}>Duração da rodada</Text>
      <Text style={styles.modalDescricao}>
        Controla quanto tempo cada rodada dura e, se quiser, quantos gols encerram ela antes da
        hora.
      </Text>
      <View style={styles.modalLinha}>
        <View style={{ flex: 1 }}>
          <Text style={styles.modalLabel}>Minutos por rodada</Text>
        </View>
        <Stepper valor={duracao} onChange={setDuracao} min={0} max={90} />
      </View>
      <View style={styles.modalLinha}>
        <View style={{ flex: 1 }}>
          <Text style={styles.modalLabel}>Gols pra encerrar antes (0 = só tempo)</Text>
        </View>
        <Stepper valor={golsEncerrar} onChange={setGolsEncerrar} min={0} max={20} />
      </View>
      <Pressable
        style={styles.modalBotao}
        onPress={() =>
          onSalvar({
            jogadoresPorTime: config.jogadoresPorTime,
            duracaoRodadaMin: duracao,
            golsParaEncerrarRodada: golsEncerrar,
          })
        }
      >
        <Text style={styles.modalBotaoTexto}>Salvar</Text>
      </Pressable>
      {config.duracaoRodadaMin > 0 && (
        <Pressable
          style={styles.modalRemover}
          onPress={() =>
            onSalvar({
              jogadoresPorTime: config.jogadoresPorTime,
              duracaoRodadaMin: 0,
              golsParaEncerrarRodada: 0,
            })
          }
        >
          <Text style={styles.modalRemoverTexto}>Remover cronômetro</Text>
        </Pressable>
      )}
    </ModalCartao>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24, gap: 16 },
  cron: { borderRadius: raio.card, borderWidth: 1, padding: 16, paddingTop: 30, alignItems: "center", gap: 8 },
  cronParado: { borderColor: cores.cardBorda, backgroundColor: cores.cardFundo },
  cronRodando: { borderColor: "rgba(16,185,129,0.5)", backgroundColor: "rgba(16,185,129,0.1)" },
  cronZerado: { borderColor: "rgba(239,68,68,0.5)", backgroundColor: cores.erroFundo },
  // Status no canto de cima à esquerda e "Ver/Ocultar" à direita (igual ao site no
  // celular); o tempo fica sozinho no centro.
  cronStatus: { position: "absolute", top: 12, left: 14, fontSize: 13, fontWeight: "700", color: cores.slate400 },
  cronToggle: { position: "absolute", top: 10, right: 12, flexDirection: "row", alignItems: "center", gap: 2 },
  cronToggleTexto: { fontSize: 12, fontWeight: "500", color: cores.slate400 },
  cronInicio: { fontFamily: fontes.mono, fontSize: 15, color: cores.slate500, fontVariant: ["tabular-nums"] },
  cronTempo: { fontSize: 44, fontWeight: "800", color: cores.branco, fontVariant: ["tabular-nums"] },
  cronBotoes: { flexDirection: "row", alignItems: "center", gap: 12 },
  cronBtn: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: cores.campoBorda,
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  cronBtnTexto: { fontSize: 13, color: cores.slate300 },
  cronPlay: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: cores.orange,
    alignItems: "center",
    justifyContent: "center",
  },
  cronErro: { fontSize: 12, color: cores.erroTexto },
  semCron: {
    borderRadius: raio.campo,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: cores.avisoBorda,
    padding: 14,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  semCronTexto: { fontSize: 13, color: cores.slate400 },
  tituloLinha: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  ordGrupo: {
    flexDirection: "row",
    borderRadius: raio.campo,
    borderWidth: 1,
    borderColor: cores.avisoBorda,
    overflow: "hidden",
  },
  ordBtn: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  ordBtnDivisor: { borderLeftWidth: 1, borderLeftColor: cores.avisoBorda },
  ordBtnAtivo: { backgroundColor: cores.teal },
  vazio: { fontSize: 13, color: cores.slate400 },
  golDireita: { alignItems: "flex-end", gap: 3 },
  golLinha: { flexDirection: "row", alignItems: "center", gap: 8 },
  golN: { minWidth: 20, textAlign: "center", fontSize: 18, fontWeight: "800", color: cores.branco },
  golBtn: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: cores.orange,
    alignItems: "center",
    justifyContent: "center",
  },
  golBtnOff: { opacity: 0.4 },
  golBtnTexto: { fontSize: 13, fontWeight: "800", color: cores.dark },
  golGravLinha: { flexDirection: "row", alignItems: "center", gap: 4 },
  golGrav: { fontSize: 11, color: cores.slate400 },
  escondido: { display: "none" },
  modalEyebrowLinha: { flexDirection: "row", alignItems: "center", gap: 6 },
  modalTitulo: { fontSize: 18, fontWeight: "700", color: cores.branco },
  modalDescricao: { fontSize: 14, lineHeight: 20, color: cores.slate400 },
  modalLinha: { flexDirection: "row", alignItems: "center", gap: 12 },
  modalLabel: { fontSize: 13, color: cores.slate300 },
  modalBotao: {
    height: 48,
    borderRadius: raio.campo,
    backgroundColor: cores.orange,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
  },
  modalBotaoTexto: { fontSize: 15, fontWeight: "700", color: cores.dark },
  modalRemover: { height: 40, alignItems: "center", justifyContent: "center" },
  modalRemoverTexto: { fontSize: 13, fontWeight: "600", color: cores.erroTexto },
});
