import { Fragment, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "@/ui/Texto";

import type { OpcoesRequisicao } from "@/api/cliente";
import { bannerDoFeedDepoisDe } from "@/contrato/bannersDoFeed";
import { BannerDoFeed } from "@/resenha/BannerDoFeed";
import { RespostaReplay } from "@/resenha/RespostaReplay";
import { AvatarJogador } from "@/ui/AvatarJogador";
import { Ban, Clock, Flag, Goal, Smartphone, Sparkles, VideoOff } from "@/ui/Icone";
import { rotuloLance } from "@/partida/lances";
import { BotaoBaixarVideoIcone } from "@/replay/BotaoBaixarVideo";
import { nomeArquivoReplay } from "@/replay/baixarReplay";
import { BotaoFavorito, SeloExpiracao } from "@/replay/BotaoFavorito";
import { PlayerReplay } from "@/replay/PlayerReplay";
import { SeletorCamera } from "@/replay/SeletorCamera";
import { formatarHora } from "@/partidas";
import { cores, raio } from "@/tema";
import type {
  CampanhaNoAr,
  ComentarioResenha,
  GolComVideos,
  PodeComentar,
} from "@/contrato/tipos";

type ChamarApi = <T>(caminho: string, opcoes?: OpcoesRequisicao) => Promise<T>;

function formatarHoraCompleta(d: Date): string {
  return `${formatarHora(d)}:${String(d.getSeconds()).padStart(2, "0")}`;
}

// Lista vertical de replays (lances ou gols de um jogador) no formato do `GolCard` do
// site (weracha-site/components/gols-pager.tsx): cabeçalho com quem/tipo + horário
// completo + ❤ + ícone de baixar, vídeo, chips de câmera (SeletorCamera, à direita —
// "Registrado por" fica só na aba Histórico) e a resenha embaixo. O site mostra um por tela num pager de Stories; aqui é uma lista vertical
// (o app abandonou o pager, ver memória weracha_pager_replay_scroll_snap) e o vídeo toca
// embutido no card (`PlayerReplay`, expo-video), igual ao <video> do site.
export function CardsReplay({
  gols,
  vazioTexto,
  comentar,
  ocultarJogador = false,
  campanhas,
  posJogo = false,
}: {
  gols: GolComVideos[];
  /** Só usado no card de lance (sem jogador vinculado). */
  vazioTexto: string;
  comentar?: {
    chamarApi: ChamarApi;
    meuJogadorId: string | null;
    podeComentar: PodeComentar;
    podeModerar: boolean;
    porPedido: Record<string, ComentarioResenha[]>;
    onComentarios: (pedidoReplayId: string, lista: ComentarioResenha[]) => void;
  };
  /** Replays de um jogador só (ReplaysDoJogadorInline): o cabeçalho já mostra foto e nome. */
  ocultarJogador?: boolean;
  /**
   * Quando passado (tela de resultado), intercala os banners do feed (Instagram, aviso de
   * expiração e campanhas) entre os vídeos, com a mesma regra da Resenha e de Meus
   * replays. A lista vem inteira, sem paginação.
   */
  campanhas?: CampanhaNoAr[];
  /**
   * A partida já acabou (só o Resultado de partida encerrada passa true): libera o
   * pedido de avaliação da loja ao favoritar/baixar. No Ao vivo fica false.
   */
  posJogo?: boolean;
}) {
  if (gols.length === 0) {
    return (
      <View style={styles.vazio}>
        <Text style={styles.vazioTexto}>{vazioTexto}</Text>
      </View>
    );
  }

  return (
    <View style={{ gap: 12 }}>
      {gols.map((g, i) => {
        const banner = campanhas
          ? bannerDoFeedDepoisDe(i, gols.length, true, campanhas.length)
          : null;
        return (
          <Fragment key={g.golId}>
            <CardReplay
              gol={g}
              comentar={comentar}
              ocultarJogador={ocultarJogador}
              posJogo={posJogo}
            />
            {banner !== null && campanhas && <BannerDoFeed banner={banner} campanhas={campanhas} />}
          </Fragment>
        );
      })}
    </View>
  );
}

function CardReplay({
  gol,
  comentar,
  ocultarJogador,
  posJogo,
}: {
  gol: GolComVideos;
  comentar?: Parameters<typeof CardsReplay>[0]["comentar"];
  ocultarJogador: boolean;
  posJogo: boolean;
}) {
  const [cam, setCam] = useState(0);
  // Trocar de câmera depois de já ter dado play continua tocando (o site faz igual).
  const [jaTocou, setJaTocou] = useState(false);

  // Só vídeo NUVEM tem player; replay que o Cam só salvou no celular (origem LOCAL) vira
  // o aviso "salvo no celular" com o nome do arquivo.
  const videosNuvem = gol.videos.filter((v) => v.origem === "NUVEM");
  const temVideoNuvem = videosNuvem.length > 0;
  const videoLocal = temVideoNuvem ? undefined : gol.videos.find((v) => v.origem === "LOCAL");
  const partesLocal = videoLocal?.link.split("/") ?? [];
  const nomeLocal = partesLocal.at(-1) ?? "";
  const pastaLocal = partesLocal.slice(0, -1).join("/");
  const videoAtual = videosNuvem[cam] ?? videosNuvem[0];

  // Nunca inferir o tipo por `!gol.jogador`: a lista de replays de um jogador é sempre GOL
  // mas pode vir sem `jogador` preenchido.
  const ehLance = gol.tipo === "LANCE";
  // Gol cancelado só chega aqui quando a linha do tempo do resultado abre o replay dele
  // (prova de que o gol não era do jogador ou foi marcado errado). Ele não conta pra
  // nada, e o servidor recusa comentário nele, então o card não mostra a resenha.
  const cancelado = !!gol.cancelado;
  const tituloResenha = ehLance
    ? rotuloLance(gol.categoria)
    : gol.jogador
      ? `Gol de ${gol.jogador.nome}`
      : "Gol";

  return (
    <View style={[styles.card, cancelado && styles.cardCancelado]}>
      <View style={styles.cabecalho}>
        {/* Ícone grande ocupando as duas linhas (título + hora), igual ao avatar do
            card da Resenha; a hora saiu da direita pra deixar só ❤ e baixar lá. */}
        <View
          style={[
            styles.iconeTipo,
            {
              backgroundColor: cancelado
                ? "rgba(239, 68, 68, 0.1)"
                : ehLance
                  ? cores.laranjaFundo
                  : cores.avisoFundo,
            },
          ]}
        >
          {cancelado ? (
            <Ban size={20} color={cores.erroTexto} />
          ) : ehLance && gol.categoria === "FALTA" ? (
            <Flag size={20} color={cores.orange} />
          ) : ehLance ? (
            <Sparkles size={20} color={cores.orange} />
          ) : (
            <Goal size={20} color={cores.teal} />
          )}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.titulo}>
            {cancelado ? "Gol cancelado" : ehLance ? rotuloLance(gol.categoria) : "Gol marcado"}
          </Text>
          <View style={styles.horaLinha}>
            <Clock size={13} color={cores.slate400} />
            <Text style={styles.hora}>{formatarHoraCompleta(new Date(gol.criadoEm))}</Text>
          </View>
          {/* Lance não tem jogador; o nome do grupo saiu (a tela já é do grupo). */}
          {!ehLance && gol.jogador && !ocultarJogador && (
            <View style={styles.subLinha}>
              <AvatarJogador
                id={gol.jogador.id}
                nome={gol.jogador.nome}
                fotoUrl={gol.jogador.fotoUrl}
                tamanho={20}
              />
              <Text style={[styles.subTexto, { color: cores.slate300 }]} numberOfLines={1}>
                {gol.jogador.apelido || gol.jogador.nome}
              </Text>
            </View>
          )}
        </View>
        <View style={styles.acoes}>
          {/* Favoritar: só replay com vídeo na nuvem (gol cancelado não conta pra nada). */}
          {temVideoNuvem && gol.pedidoReplayId && !cancelado && (
            <View style={styles.favorito}>
              <BotaoFavorito pedidoReplayId={gol.pedidoReplayId} pedirAvaliacao={posJogo} />
            </View>
          )}
          {/* Baixar depois do ❤ (mesmo padrão da Resenha); vale até pro gol cancelado. */}
          {temVideoNuvem && (
            <View style={styles.favorito}>
              <BotaoBaixarVideoIcone
                link={videoAtual.link}
                nomeArquivo={nomeArquivoReplay(gol.tipo, gol.criadoEm, videoAtual.idCamera, gol.categoria)}
                pedirAvaliacao={posJogo}
              />
            </View>
          )}
        </View>
      </View>

      {gol.cancelado && (
        <View style={styles.avisoCancelado}>
          <Ban size={14} color={cores.erroTexto} style={{ marginTop: 1 }} />
          <Text style={styles.avisoCanceladoTexto}>
            Cancelado por <Text style={styles.avisoCanceladoNome}>{gol.cancelado.porNome}</Text>. Esse
            gol não conta no placar nem no ranking. O replay fica aqui só como registro.
          </Text>
        </View>
      )}

      {temVideoNuvem && !cancelado && (
        <SeloExpiracao pedidoReplayId={gol.pedidoReplayId} expiraEm={gol.expiraEm} />
      )}

      {temVideoNuvem ? (
        <View style={styles.corpo}>
          <PlayerReplay
            key={videoAtual.link}
            link={videoAtual.link}
            largura={videoAtual.largura}
            altura={videoAtual.altura}
            legenda="Toque pra ver o replay"
            autoIniciar={jaTocou}
            aoIniciar={() => setJaTocou(true)}
          />
          {/* No lugar do antigo "Registrado por" (que segue na aba Histórico do resultado,
              o lugar de auditoria de quem marcou): a troca de câmera, à direita. */}
          <SeletorCamera
            videos={videosNuvem}
            ativo={cam}
            onTrocar={(i) => {
              setCam(i);
              setJaTocou(true);
            }}
          />
          {gol.migracao && (
            <Text style={styles.migracao}>
              Movido de {gol.migracao.deNome} por {gol.migracao.porNome}
            </Text>
          )}
        </View>
      ) : videoLocal ? (
        <View style={[styles.aviso, styles.avisoTeal]}>
          <Smartphone size={20} color={cores.teal} />
          <Text style={styles.avisoTexto}>Salvo no celular que gravou</Text>
          <View style={{ alignItems: "center", paddingHorizontal: 12 }}>
            {pastaLocal ? <Text style={styles.arquivoPasta}>{pastaLocal}/</Text> : null}
            <Text style={styles.arquivoNome}>{nomeLocal}</Text>
          </View>
        </View>
      ) : gol.origem === "CORRECAO" ? (
        <View style={[styles.aviso, styles.avisoAmbar]}>
          <VideoOff size={20} color="rgba(245, 158, 11, 0.7)" />
          <Text style={[styles.avisoTexto, { color: cores.ambar }]}>
            Gol adicionado pelo admin depois da partida. Não tem replay.
          </Text>
        </View>
      ) : (
        <View style={[styles.aviso, styles.avisoTeal]}>
          <VideoOff size={20} color={cores.slate500} />
          <Text style={[styles.avisoTexto, { color: cores.slate400 }]}>Replay ainda não chegou</Text>
        </View>
      )}

      {comentar && temVideoNuvem && gol.pedidoReplayId && !cancelado && (
        <RespostaReplay
          chamarApi={comentar.chamarApi}
          pedidoReplayId={gol.pedidoReplayId}
          titulo={tituloResenha}
          comentariosIniciais={comentar.porPedido[gol.pedidoReplayId] ?? []}
          meuJogadorId={comentar.meuJogadorId}
          podeComentar={comentar.podeComentar}
          podeModerar={comentar.podeModerar}
          onComentarios={(lista) => comentar.onComentarios(gol.pedidoReplayId!, lista)}
        />
      )}
      {(!comentar || !temVideoNuvem || !gol.pedidoReplayId || cancelado) && (
        <View style={{ height: 14 }} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  vazio: {
    borderRadius: raio.campo,
    borderWidth: 1,
    borderColor: cores.cardBorda,
    backgroundColor: cores.cardFundo,
    padding: 14,
  },
  vazioTexto: { fontSize: 13, color: cores.slate400 },
  card: {
    borderRadius: raio.card,
    borderWidth: 1,
    borderColor: cores.cardBorda,
    backgroundColor: cores.cardFundo,
    overflow: "hidden",
  },
  cardCancelado: { borderColor: "rgba(239, 68, 68, 0.3)", backgroundColor: "rgba(239, 68, 68, 0.04)" },
  avisoCancelado: {
    marginHorizontal: 14,
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    borderRadius: raio.campo,
    borderWidth: 1,
    borderColor: "rgba(239, 68, 68, 0.3)",
    backgroundColor: "rgba(239, 68, 68, 0.1)",
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  avisoCanceladoTexto: { flex: 1, fontSize: 12, lineHeight: 17, color: cores.erroTexto },
  avisoCanceladoNome: { fontWeight: "700" },
  cabecalho: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  iconeTipo: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  titulo: { fontSize: 14, fontWeight: "700", color: cores.branco },
  subLinha: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  subTexto: { flexShrink: 1, fontSize: 12, color: cores.slate400 },
  horaLinha: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 },
  hora: { fontSize: 12, color: cores.slate400 },
  acoes: { flexDirection: "row", alignItems: "center" },
  favorito: { marginLeft: 10 },
  corpo: { paddingHorizontal: 14, gap: 8, paddingBottom: 14 },
  migracao: { fontSize: 12, color: "rgba(251, 191, 36, 0.8)", textAlign: "right" },
  aviso: {
    marginHorizontal: 14,
    marginBottom: 14,
    alignItems: "center",
    gap: 6,
    borderRadius: raio.campo,
    borderWidth: 1,
    borderStyle: "dashed",
    paddingVertical: 22,
  },
  avisoTeal: { borderColor: cores.cardBorda },
  avisoAmbar: { borderColor: cores.ambarBorda },
  avisoTexto: { fontSize: 12, color: cores.slate300, textAlign: "center", paddingHorizontal: 12 },
  arquivoPasta: { fontSize: 11, color: cores.slate600, textAlign: "center" },
  arquivoNome: { fontSize: 11, color: cores.slate300, textAlign: "center" },
});
