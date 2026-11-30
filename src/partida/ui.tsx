import { type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/ui/Texto";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";

import { AvatarJogador } from "@/ui/AvatarJogador";
import { ChevronLeft, Eye, EyeOff, Lock, Shield, Star, Users, type LucideIcon } from "@/ui/Icone";
import { Navbar } from "@/ui/Navbar";
import { SeloPro } from "@/assinatura/ui";
import type { EstadoProGrupo } from "@/contrato/tipos";
import { cores, FONTE_BOTAO_RODAPE, raio } from "@/tema";

// Peças compartilhadas pelas 4 telas do ciclo da partida (check-in, configurar,
// ao vivo, resultado). Visual portado do site: fundo escuro, eyebrow mono teal,
// cards com borda teal, botão laranja.

// O ciclo da partida é tela de foco: por padrão o voltar fica no rodapé
// (Rodape / AvisoPartida), com o cabeçalho padronizado só com a marca + o
// menu. `voltar` é o opt-in pra uma tela do ciclo que já migrou pro padrão
// das outras telas (voltar no header, nomeando o destino).
export function TelaPartida({
  voltar,
  onVoltar,
  children,
}: {
  voltar?: string;
  onVoltar?: () => void;
  children: ReactNode;
}) {
  return (
    <SafeAreaView style={styles.tela} edges={["top", "left", "right"]}>
      <Navbar voltar={voltar} onVoltar={onVoltar} />
      {children}
    </SafeAreaView>
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <Text style={styles.eyebrow}>{children}</Text>;
}

/** Texto pequeno abaixo de um Eyebrow, explicando o conteúdo da seção
 * (site: `mt-0.5 text-[11px] text-slate-500`). */
export function DicaSubtitulo({ children }: { children: ReactNode }) {
  return <Text style={styles.dicaSubtitulo}>{children}</Text>;
}

export function Cabecalho({
  titulo,
  Icone,
  grupoNome,
  meuScore,
  meuScoreTravado,
  aoLadoDoGrupo,
  descricao,
  direita,
  pro,
  meuId,
}: {
  /** Plano do grupo: selo PRO/FREE ao lado do título (desde 2026-11-30). */
  pro?: EstadoProGrupo | null;
  meuId?: string;
  titulo: string;
  Icone?: LucideIcon;
  grupoNome: string;
  /** Só o check-in passa: o próprio score, entre o grupo e a descrição. */
  meuScore?: number;
  /** O grupo só deixa admin mudar score: cadeado depois do número. */
  meuScoreTravado?: boolean;
  /** Só o ao vivo passa: a regra da rodada ("Rodadas de 10 min"), logo depois
   * do grupo. Nunca corta; quem corta é o nome do grupo e a descrição. */
  aoLadoDoGrupo?: string;
  descricao?: string | null;
  direita?: ReactNode;
}) {
  const descricaoTexto = descricao ? `  ·  ${descricao.replace(/\s*\n\s*/g, " ")}` : "";
  return (
    <View style={styles.cabecalho}>
      <View style={{ flex: 1 }}>
        <View style={styles.tituloComIcone}>
          {Icone ? <Icone size={20} color={cores.branco} /> : null}
          <Text style={styles.h1}>{titulo}</Text>
          <SeloPro pro={pro} meuId={meuId} style={styles.seloTitulo} compacto />
        </View>
        {aoLadoDoGrupo ? (
          <View style={styles.subLinha}>
            <Users size={12} color={cores.slate400} />
            <Text style={styles.sub} numberOfLines={1}>
              {grupoNome}
            </Text>
            <Text style={[styles.sub, styles.subFixo]} numberOfLines={1}>
              {`·  ${aoLadoDoGrupo}`}
            </Text>
            {descricaoTexto ? (
              <Text style={styles.sub} numberOfLines={1}>
                {descricaoTexto.trimStart()}
              </Text>
            ) : null}
          </View>
        ) : meuScore === undefined ? (
          <View style={styles.subLinha}>
            <Users size={12} color={cores.slate400} />
            <Text style={styles.sub} numberOfLines={1}>
              {grupoNome}
              {descricaoTexto}
            </Text>
          </View>
        ) : (
          // Check-in: igual ao site, a linha quebra em vez de cortar (a
          // descrição da partida pode ser longa). A estrela vai dentro do texto
          // pra acompanhar a quebra.
          <View style={[styles.subLinha, styles.subLinhaQuebra]}>
            <Users size={12} color={cores.slate400} style={styles.subIconeTopo} />
            <Text style={[styles.sub, styles.subQuebra]}>
              {grupoNome}
              {"  ·  "}
              {/* Ícone dentro do texto apoia na linha de base e fica alto:
                  desce 2px pra centralizar com as letras. */}
              <Star size={12} color={cores.slate400} style={styles.subIconeInline} />
              {` Seu score: ${meuScore}`}
              {meuScoreTravado ? (
                <>
                  {" "}
                  <Lock
                    size={12}
                    color={cores.slate400}
                    style={styles.subIconeInline}
                    accessibilityLabel="Só os admins mudam o score neste grupo"
                  />
                </>
              ) : null}
              {descricaoTexto}
            </Text>
          </View>
        )}
      </View>
      {direita}
    </View>
  );
}

/** Tela de aviso simples (partida não encontrada / cancelada / fora da janela). */
export function AvisoPartida({
  mensagem,
  destino,
  rotuloDestino = "Voltar",
}: {
  mensagem: string;
  destino: string;
  rotuloDestino?: string;
}) {
  return (
    <View style={styles.centro}>
      <Text style={styles.avisoTexto}>{mensagem}</Text>
      <Pressable style={styles.linkVoltar} onPress={() => router.replace(destino as never)}>
        <ChevronLeft size={16} color={cores.teal} />
        <Text style={styles.linkVoltarTexto}>{rotuloDestino}</Text>
      </Pressable>
    </View>
  );
}

export function Stepper({
  valor,
  onChange,
  min = 0,
  max = 99,
  desativado,
}: {
  valor: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  desativado?: boolean;
}) {
  return (
    <View style={styles.stepper}>
      <Pressable
        style={styles.stepBtn}
        disabled={desativado || valor <= min}
        onPress={() => onChange(Math.max(min, valor - 1))}
      >
        <Text style={[styles.stepBtnTexto, (desativado || valor <= min) && styles.stepOff]}>−</Text>
      </Pressable>
      <Text style={styles.stepValor}>{valor}</Text>
      <Pressable
        style={styles.stepBtn}
        disabled={desativado || valor >= max}
        onPress={() => onChange(Math.min(max, valor + 1))}
      >
        <Text style={[styles.stepBtnTexto, (desativado || valor >= max) && styles.stepOff]}>+</Text>
      </Pressable>
    </View>
  );
}

export function ToggleScore({ ligado, onToggle }: { ligado: boolean; onToggle: () => void }) {
  // Fragment de propósito, não View: precisa entrar como dois irmãos soltos
  // na linha de ações (junto do grupo de ordenação), igual ao check-in — um
  // wrapper View aninhado aqui já fez o texto "Score:" quebrar de linha
  // (medida de largura do Yoga com um nível a mais de flex row dentro de row).
  return (
    <>
      <Text style={styles.toggleScoreRotulo}>Score:</Text>
      <Pressable
        accessibilityLabel={ligado ? "Ocultar score dos jogadores" : "Mostrar score dos jogadores"}
        style={[styles.toggleScore, ligado && styles.toggleScoreOn]}
        onPress={onToggle}
      >
        {ligado ? <Eye size={16} color={cores.dark} /> : <EyeOff size={16} color={cores.slate400} />}
      </Pressable>
    </>
  );
}

export function SegOrdenacao<T extends string>({
  opcoes,
  valor,
  onChange,
  expandir,
}: {
  opcoes: { chave: T; rotulo: string; Icone?: LucideIcon }[];
  valor: T;
  onChange: (v: T) => void;
  /** Distribui os botões pelos 100% da largura do container, em vez do padrão (largura pelo conteúdo). */
  expandir?: boolean;
}) {
  return (
    <View style={styles.seg}>
      {opcoes.map((o) => (
        <Pressable
          key={o.chave}
          style={[styles.segBtn, expandir && styles.segBtnExpandido, valor === o.chave && styles.segBtnOn]}
          onPress={() => onChange(o.chave)}
        >
          {o.Icone ? (
            <o.Icone size={14} color={valor === o.chave ? cores.dark : cores.slate400} />
          ) : null}
          <Text style={[styles.segTexto, valor === o.chave && styles.segTextoOn]}>{o.rotulo}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Abas<T extends string>({
  opcoes,
  valor,
  onChange,
  compacto,
}: {
  opcoes: { chave: T; rotulo: string }[];
  /** null = nada escolhido ainda (ex.: criar enquete). */
  valor: T | null;
  onChange: (v: T) => void;
  compacto?: boolean;
}) {
  return (
    <View style={styles.abas}>
      {opcoes.map((o) => (
        <Pressable
          key={o.chave}
          style={[styles.aba, compacto && styles.abaCompacta, valor === o.chave && styles.abaOn]}
          onPress={() => onChange(o.chave)}
        >
          <Text
            style={[
              styles.abaTexto,
              opcoes.length > 3 && styles.abaTextoApertada,
              valor === o.chave && styles.abaTextoOn,
            ]}
            numberOfLines={1}
            // Com 4 abas o rótulo mais longo ("Artilheiros") pode não caber em telas estreitas:
            // encolhe um pouco em vez de cortar.
            adjustsFontSizeToFit
            minimumFontScale={0.8}
          >
            {o.rotulo}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

/** Linha de jogador: avatar + nome/apelido/posição + score opcional + slot à direita. */
export function CardJogadorPartida({
  id,
  nome,
  apelido,
  fotoUrl,
  posicaoNome,
  score,
  mostrarScore,
  souEu,
  direita,
  onAbrirPerfil,
}: {
  id: string;
  nome: string;
  apelido?: string | null;
  fotoUrl?: string | null;
  posicaoNome?: string | null;
  score?: number;
  mostrarScore?: boolean;
  souEu?: boolean;
  direita?: ReactNode;
  onAbrirPerfil?: () => void;
}) {
  const itensLinha2: ReactNode[] = [];
  if (apelido) {
    itensLinha2.push(<Text style={styles.cardLinha2Texto}>{apelido}</Text>);
  }
  if (posicaoNome) {
    itensLinha2.push(
      <View style={styles.cardLinha2Item}>
        <Shield size={11} color={cores.slate400} />
        <Text style={styles.cardLinha2Texto}>{posicaoNome}</Text>
      </View>
    );
  }
  if (mostrarScore && score != null) {
    itensLinha2.push(
      <View style={styles.cardLinha2Item}>
        <Star size={11} color={cores.slate400} />
        <Text style={styles.cardLinha2Texto}>Score {score}</Text>
      </View>
    );
  }
  return (
    <View style={[styles.card, souEu && styles.cardEu]}>
      <Pressable style={styles.cardEsq} onPress={onAbrirPerfil} disabled={!onAbrirPerfil}>
        <AvatarJogador id={id} nome={nome} fotoUrl={fotoUrl} tamanho={38} anel={souEu ? "teal" : undefined} />
        <View style={{ flex: 1 }}>
          <Text style={styles.cardNome} numberOfLines={1}>
            {nome}
          </Text>
          {itensLinha2.length > 0 && (
            <View style={styles.cardLinha2}>
              {itensLinha2.map((item, i) => (
                <View key={i} style={styles.cardLinha2Item}>
                  {i > 0 && <Text style={styles.cardLinha2Separador}>·</Text>}
                  {item}
                </View>
              ))}
            </View>
          )}
        </View>
      </Pressable>
      {direita}
    </View>
  );
}

/** Rodapé fixo: botão de voltar nomeado à esquerda + ação primária à direita. */
export function Rodape({
  voltarRotulo,
  onVoltar,
  primario,
  erro,
}: {
  voltarRotulo?: string;
  onVoltar?: () => void;
  primario?: ReactNode;
  erro?: string | null;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.rodape, { paddingBottom: 12 + insets.bottom }]}>
      {erro ? <Text style={styles.rodapeErro}>{erro}</Text> : null}
      <View style={styles.rodapeLinha}>
        {onVoltar && (
          <Pressable style={styles.rodapeVoltar} onPress={onVoltar}>
            <ChevronLeft size={18} color={cores.branco} />
            <Text style={styles.rodapeVoltarTexto}>{voltarRotulo ?? "Voltar"}</Text>
          </Pressable>
        )}
        {primario}
      </View>
    </View>
  );
}

export function BotaoPrimario({
  titulo,
  onPress,
  desativado,
  cor = "orange",
  Icone,
  compacto,
}: {
  titulo: string;
  onPress: () => void;
  desativado?: boolean;
  cor?: "orange" | "red" | "teal";
  Icone?: LucideIcon;
  compacto?: boolean;
}) {
  const fundo = cor === "red" ? "#dc2626" : cor === "teal" ? cores.teal : cores.orange;
  const texto = cor === "red" ? cores.branco : cores.dark;
  return (
    <Pressable
      style={[
        styles.primario,
        compacto && styles.primarioCompacto,
        { backgroundColor: fundo },
        desativado && styles.primarioOff,
      ]}
      onPress={onPress}
      disabled={desativado}
    >
      {Icone ? <Icone size={compacto ? 16 : 18} color={texto} /> : null}
      <Text style={[styles.primarioTexto, compacto && styles.primarioTextoCompacto, { color: texto }]}>
        {titulo}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.dark },
  dicaSubtitulo: { marginTop: 2, fontSize: 11, lineHeight: 14, color: cores.slate500 },
  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.5,
    color: cores.teal,
    textTransform: "uppercase",
  },
  // Sem padding próprio: agora `Cabecalho` entra como primeiro filho do
  // ScrollView de cada tela (rola junto com o resto), então herda o
  // paddingHorizontal/paddingTop do `contentContainerStyle` do scroll, igual
  // toda outra seção da tela — evitar padding duplicado (24 daqui + 16 do
  // scroll) que desalinharia o título do resto do conteúdo.
  cabecalho: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  tituloComIcone: { flexDirection: "row", alignItems: "center", gap: 8 },
  seloTitulo: { alignSelf: "center", flexShrink: 0 },
  h1: { fontSize: 24, lineHeight: 26, fontWeight: "700", color: cores.branco },
  subLinha: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
  sub: { flexShrink: 1, fontSize: 13, color: cores.slate400 },
  subFixo: { flexShrink: 0 },
  subLinhaQuebra: { alignItems: "flex-start" },
  // lineHeight fixo pra o ícone de fora do texto centralizar na 1ª linha:
  // (18 - 12) / 2 = 3.
  subQuebra: { lineHeight: 18 },
  subIconeTopo: { marginTop: 3 },
  subIconeInline: { transform: [{ translateY: 2 }] },
  centro: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 14 },
  avisoTexto: { fontSize: 14, color: cores.slate400, textAlign: "center", lineHeight: 20 },
  linkVoltar: { flexDirection: "row", alignItems: "center", gap: 2, paddingVertical: 6 },
  linkVoltarTexto: { fontSize: 14, color: cores.branco, textDecorationLine: "underline" },

  stepper: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: raio.campo,
    borderWidth: 1,
    borderColor: cores.campoBorda,
    backgroundColor: cores.campoFundo,
    overflow: "hidden",
  },
  stepBtn: { width: 40, height: 36, alignItems: "center", justifyContent: "center" },
  stepBtnTexto: { fontSize: 20, color: cores.teal },
  stepOff: { opacity: 0.3 },
  stepValor: { minWidth: 34, textAlign: "center", fontSize: 16, fontWeight: "700", color: cores.branco },

  toggleScoreRotulo: { fontSize: 13, fontWeight: "500", color: cores.slate300 },
  toggleScore: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: raio.campo,
    borderWidth: 1,
    borderColor: cores.avisoBorda,
  },
  toggleScoreOn: { backgroundColor: cores.teal, borderColor: cores.teal },

  seg: {
    flexDirection: "row",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: cores.campoBorda,
    overflow: "hidden",
  },
  segBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 10,
    height: 32,
  },
  segBtnExpandido: { flex: 1 },
  segBtnOn: { backgroundColor: cores.teal },
  segTexto: { fontSize: 12, fontWeight: "600", color: cores.slate400 },
  segTextoOn: { color: cores.dark },

  abas: { flexDirection: "row", gap: 4, backgroundColor: cores.superficieMedia, borderRadius: 10, padding: 4 },
  aba: { flex: 1, height: 34, borderRadius: 7, alignItems: "center", justifyContent: "center" },
  abaCompacta: { height: 26 },
  abaOn: { backgroundColor: cores.teal },
  // `textAlign: center` porque com `adjustsFontSizeToFit` o texto encolhido fica encostado à
  // esquerda da caixa (que mantém a largura original), descentralizando os rótulos longos.
  abaTexto: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
    textAlign: "center",
    color: cores.slate400,
  },
  abaTextoApertada: { letterSpacing: 0.3 },
  abaTextoOn: { color: cores.dark },

  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: raio.campo,
    borderWidth: 1,
    borderColor: cores.cardBorda,
    backgroundColor: cores.cardFundo,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  cardEu: { borderColor: cores.teal, borderWidth: 2 },
  cardEsq: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
  cardNome: { fontSize: 15, fontWeight: "600", color: cores.branco },
  cardLinha2: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", marginTop: 1, gap: 4 },
  cardLinha2Item: { flexDirection: "row", alignItems: "center", gap: 3 },
  cardLinha2Texto: { fontSize: 12, color: cores.slate400 },
  cardLinha2Separador: { fontSize: 12, color: cores.slate400 },

  rodape: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: 1,
    borderTopColor: cores.cardBorda,
    backgroundColor: cores.dark,
    paddingHorizontal: 24,
    paddingTop: 12,
    gap: 8,
  },
  rodapeLinha: { flexDirection: "row", gap: 8 },
  rodapeErro: { fontSize: 13, color: cores.erroTexto, textAlign: "center" },
  rodapeVoltar: {
    minWidth: 96,
    height: 45,
    paddingHorizontal: 14,
    borderRadius: raio.campo,
    borderWidth: 1,
    borderColor: cores.avisoBorda,
    flexDirection: "row",
    gap: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  rodapeVoltarTexto: { fontSize: FONTE_BOTAO_RODAPE, color: cores.branco },
  primario: {
    flex: 1,
    height: 45,
    borderRadius: raio.campo,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  primarioCompacto: { height: 36 },
  primarioOff: { opacity: 0.5 },
  // Botão de rodapé: FONTE_BOTAO_RODAPE (ver tema.ts). O compacto (no meio da tela,
  // tipo "Eu vou jogar") fica um pouco menor.
  primarioTexto: { fontSize: FONTE_BOTAO_RODAPE, fontWeight: "700" },
  primarioTextoCompacto: { fontSize: 15 },
});
