import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/ui/Texto";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";

import { buscarEnquetesDoGrupo } from "@/api/enquetes";
import { buscarDadosDoGrupo } from "@/api/grupos";
import { PRODUCAO_URL } from "@/config/links";
import { mensagemDoErro } from "@/mensagens-erro";
import { ModalEnquete } from "@/enquetes/ModalEnquete";
import { BarChart3, Users } from "@/ui/Icone";
import { Navbar } from "@/ui/Navbar";
import { TituloTela } from "@/ui/TituloTela";
import { SeloProDoGrupo } from "@/assinatura/SeloProDoGrupo";
import { usePuxarParaAtualizar } from "@/ui/usePuxarParaAtualizar";
import { BotaoLaranja, TelaCarregando, TelaErro } from "@/painel/ui";
import { useSessao } from "@/sessao/contexto";
import { cores, raio } from "@/tema";
import type { Enquete, EnquetesDoGrupo } from "@/contrato/tipos";
import { EstadoVazio } from "@/ui/SemGrupo";

export default function EnquetesDoGrupoTela() {
  // `enquete` vem do link de convite (destino .../enquetes?enquete={id}): abre a
  // enquete direto ao chegar.
  const { id, enquete: enqueteInicial } = useLocalSearchParams<{ id: string; enquete?: string }>();
  const { estado, chamarApi } = useSessao();
  const meuId = estado.fase === "logado" ? estado.jogador.id : null;
  const insets = useSafeAreaInsets();

  const [dados, setDados] = useState<EnquetesDoGrupo | undefined>(undefined);
  const [grupoNome, setGrupoNome] = useState("");
  const [souAdmin, setSouAdmin] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [tentativa, setTentativa] = useState(0);
  const [detalheId, setDetalheId] = useState<string | null>(enqueteInicial ?? null);

  const carregar = useCallback(async () => {
    const [g, d] = await Promise.all([
      buscarDadosDoGrupo(chamarApi, id),
      buscarEnquetesDoGrupo(chamarApi, id),
    ]);
    return { nome: g.grupo?.nome ?? "", admin: g.grupo?.meuPapel === "ADMIN", d };
  }, [chamarApi, id]);

  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const { nome, admin, d } = await carregar();
        if (!vivo) return;
        setGrupoNome(nome);
        setSouAdmin(admin);
        setDados(d);
        setErro(null);
      } catch (e) {
        if (vivo) setErro(mensagemDoErro(e));
      }
    })();
    return () => {
      vivo = false;
    };
  }, [carregar, tentativa]);

  const recarregar = useCallback(async () => {
    try {
      const { nome, admin, d } = await carregar();
      setGrupoNome(nome);
      setSouAdmin(admin);
      setDados(d);
    } catch {
      // mantém o estado atual
    }
  }, [carregar]);
  const puxar = usePuxarParaAtualizar(recarregar);

  const voltar = <Navbar voltar="Grupo" />;

  if (erro && !dados) {
    return (
      <SafeAreaView style={styles.tela} edges={["top", "left", "right"]}>
        {voltar}
        <TelaErro mensagem={erro} onTentar={() => {
            setErro(null);
            setTentativa((t) => t + 1);
          }} />
      </SafeAreaView>
    );
  }
  if (!dados) {
    return (
      <SafeAreaView style={styles.tela} edges={["top", "left", "right"]}>
        {voltar}
        <TelaCarregando mensagem="Carregando enquetes..." />
      </SafeAreaView>
    );
  }

  const { ativas, encerradas, podeCriarEnquete } = dados;
  const detalhe = [...ativas, ...encerradas].find((e) => e.id === detalheId) ?? null;

  return (
    <SafeAreaView style={styles.tela} edges={["top", "left", "right"]}>
      {voltar}
      <ScrollView
        contentContainerStyle={[styles.scroll, ativas.length === 0 && encerradas.length === 0 && { flexGrow: 1 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={puxar}
      >
        <View style={styles.cabecalho}>
          <TituloTela Icone={BarChart3} aoLado={<SeloProDoGrupo grupoId={id} />}>
            Enquetes
          </TituloTela>
          <View style={styles.subLinha}>
            <Users size={12} color={cores.slate400} />
            <Text style={styles.sub} numberOfLines={1}>
              {grupoNome}
            </Text>
          </View>
          <Text style={styles.descricao}>Pergunte ao grupo, vote e acompanhe o resultado.</Text>
        </View>

        {ativas.length === 0 && encerradas.length === 0 && (
          // Mesmo vazio da tela geral (e do site): centralizado, sem caixa. A
          // criação fica no rodapé.
          <EstadoVazio
            Icone={BarChart3}
            titulo="Nenhuma enquete ainda"
            texto={
              podeCriarEnquete
                ? `Pergunte à galera do ${grupoNome || "grupo"} o horário, o local ou quem leva a bola.`
                : "Quando alguém do grupo criar uma enquete, ela aparece aqui."
            }
          />
        )}

        {ativas.length > 0 && (
          <Secao titulo="Em andamento" sub="Participe das votações">
            {ativas.map((e) => (
              <CardEnquete key={e.id} enquete={e} onPress={() => setDetalheId(e.id)} />
            ))}
          </Secao>
        )}
        {encerradas.length > 0 && (
          <Secao titulo="Encerradas" sub="Enquetes que já terminaram">
            {encerradas.map((e) => (
              <CardEnquete key={e.id} enquete={e} onPress={() => setDetalheId(e.id)} />
            ))}
          </Secao>
        )}
      </ScrollView>

      <View style={[styles.rodape, { paddingBottom: 12 + insets.bottom }]}>
        {!podeCriarEnquete && (
          <Text style={styles.rodapeNota}>Você só pode ter uma enquete ativa por vez.</Text>
        )}
        {podeCriarEnquete && (
          <BotaoLaranja
            rodape
            titulo="Criar enquete"
            onPress={() => router.push(`/grupos/${id}/enquetes/nova`)}
          />
        )}
      </View>

      <ModalEnquete
        enquete={detalhe}
        aberto={detalhe !== null}
        onFechar={() => setDetalheId(null)}
        chamarApi={chamarApi}
        meuId={meuId}
        souAdmin={souAdmin}
        grupoNome={grupoNome}
        linkCompartilhar={`${PRODUCAO_URL}/grupos/${id}/enquetes`}
        onRecarregar={recarregar}
        onEnqueteAtualizada={(fresca) =>
          setDados((prev) =>
            prev
              ? {
                  ...prev,
                  ativas: prev.ativas.map((e) => (e.id === fresca.id ? fresca : e)),
                  encerradas: prev.encerradas.map((e) => (e.id === fresca.id ? fresca : e)),
                }
              : prev
          )
        }
      />
    </SafeAreaView>
  );
}

function Secao({
  titulo,
  sub,
  children,
}: {
  titulo: string;
  sub: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.secao}>
      <Text style={styles.secaoTitulo}>{titulo}</Text>
      <Text style={styles.sub}>{sub}</Text>
      <View style={styles.lista}>{children}</View>
    </View>
  );
}

function CardEnquete({ enquete, onPress }: { enquete: Enquete; onPress: () => void }) {
  return (
    <Pressable
      style={[styles.card, { borderLeftColor: enquete.ativa ? cores.teal : "rgba(255,255,255,0.1)" }]}
      onPress={onPress}
    >
      <View style={styles.cardTopo}>
        <Text style={styles.cardPergunta} numberOfLines={2}>
          {enquete.pergunta}
        </Text>
        <View style={[styles.pill, enquete.ativa ? styles.pillAtiva : styles.pillEncerrada]}>
          <Text style={[styles.pillTexto, enquete.ativa ? styles.pillTextoAtiva : styles.pillTextoEncerrada]}>
            {enquete.ativa ? "Ativa" : "Encerrada"}
          </Text>
        </View>
      </View>
      <Text style={styles.cardMeta}>Criada por {enquete.criadoPorNome}</Text>
      <View style={styles.cardTags}>
        <Text style={styles.cardTag}>{enquete.tipo === "LIVRE" ? "Resposta livre" : "Opções"}</Text>
        <Text style={styles.cardTag}>{enquete.anonima ? "Voto secreto" : "Identificada"}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.dark },
  scroll: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 130, gap: 20 },
  cabecalho: { gap: 2 },
  h1: { fontSize: 24, fontWeight: "700", color: cores.branco },
  subLinha: { flexDirection: "row", alignItems: "center", gap: 4 },
  // lineHeight + includeFontPadding: sem isso o Android afasta nome do grupo e
  // descrição bem mais que o site.
  sub: { flexShrink: 1, fontSize: 14, lineHeight: 20, includeFontPadding: false, color: cores.slate400 },
  // Encostada no nome do grupo (igual à tela de Atividades recentes): o
  // marginTop negativo desconta o gap do cabeçalho.
  descricao: { marginTop: -2, fontSize: 14, lineHeight: 18, includeFontPadding: false, color: cores.slate400 },
  box: {
    borderRadius: raio.card,
    borderWidth: 1,
    borderColor: cores.cardBorda,
    backgroundColor: cores.cardFundo,
    padding: 18,
    gap: 6,
    alignItems: "center",
  },
  boxTitulo: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.5,
    color: cores.teal,
    textTransform: "uppercase",
  },
  boxTexto: { fontSize: 14, color: cores.slate400, textAlign: "center" },
  // Título e descrição colados; a lista desce um pouco mais (igual ao Mural).
  secao: { gap: 2 },
  secaoTitulo: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.5,
    color: cores.teal,
    textTransform: "uppercase",
  },
  lista: { gap: 10, marginTop: 8 },
  card: {
    borderTopRightRadius: raio.campo,
    borderBottomRightRadius: raio.campo,
    borderWidth: 1,
    borderColor: cores.cardBorda,
    borderLeftWidth: 3,
    backgroundColor: cores.cardFundo,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 4,
  },
  cardTopo: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  cardPergunta: { flex: 1, fontSize: 15, fontWeight: "600", color: cores.branco },
  pill: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  pillAtiva: { backgroundColor: "rgba(16,185,129,0.15)" },
  pillEncerrada: { backgroundColor: "rgba(100,116,139,0.2)" },
  pillTexto: { fontSize: 10, fontWeight: "700", textTransform: "uppercase" },
  pillTextoAtiva: { color: "#6ee7b7" },
  pillTextoEncerrada: { color: cores.slate400 },
  cardMeta: { fontSize: 13, color: cores.slate400 },
  cardTags: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  cardTag: {
    alignSelf: "flex-start",
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 0.5,
    color: cores.slate400,
    textTransform: "uppercase",
    backgroundColor: cores.superficieSutil,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginTop: 2,
  },
  rodape: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: 1,
    borderTopColor: cores.cardBorda,
    backgroundColor: cores.dark,
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 8,
  },
  rodapeNota: { fontSize: 12, color: cores.slate400, textAlign: "center" },
});
