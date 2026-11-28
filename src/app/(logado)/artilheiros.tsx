import { useCallback, useEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/ui/Texto";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { buscarArtilheiros } from "@/api/artilheiros";
import { buscarStatusExclusao } from "@/api/conta";
import { mensagemDoErro } from "@/mensagens-erro";
import { TelaArtilheiros } from "@/artilheiros/TelaArtilheiros";
import { Goal } from "@/ui/Icone";
import { Navbar } from "@/ui/Navbar";
import { TituloTela } from "@/ui/TituloTela";
import { TelaCarregando, TelaErro } from "@/painel/ui";
import { useSessao } from "@/sessao/contexto";
import { cores, raio } from "@/tema";
import { CHAVE_GERAL, type DadosArtilheiros } from "@/contrato/tipos";
import { ALTURA_RODAPE_SEM_GRUPO, EstadoSemGrupo, EstadoVazio, RodapeSemGrupo } from "@/ui/SemGrupo";
import { semGolAinda } from "@/artilheiros/ranking";
import { usePuxarParaAtualizar } from "@/ui/usePuxarParaAtualizar";

export default function ArtilheirosGlobal() {
  // Sem folga embaixo, a barra de botões do Android fica em cima do último item.
  const insets = useSafeAreaInsets();
  const { chamarApi } = useSessao();
  const [dados, setDados] = useState<DadosArtilheiros | undefined>(undefined);
  const [contaPendente, setContaPendente] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [tentativa, setTentativa] = useState(0);
  const [trocando, setTrocando] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const [status, d] = await Promise.all([
          buscarStatusExclusao(chamarApi),
          buscarArtilheiros(chamarApi, { geral: true }),
        ]);
        if (!vivo) return;
        setContaPendente(status.solicitacaoPendente != null);
        setDados(d);
        setErro(null);
      } catch (e) {
        if (vivo) setErro(mensagemDoErro(e));
      }
    })();
    return () => {
      vivo = false;
    };
  }, [chamarApi, tentativa]);

  // A tela abre no chip "Geral" (soma de todos os grupos); os chips de grupo trocam
  // pro ranking de um grupo só. null = Geral.
  const trocarGrupo = useCallback(
    async (grupoId: string | null) => {
      setTrocando(grupoId ?? CHAVE_GERAL);
      try {
        setDados(
          await buscarArtilheiros(chamarApi, grupoId ? { grupoId } : { geral: true })
        );
      } catch (e) {
        setErro(mensagemDoErro(e));
      } finally {
        setTrocando(null);
      }
    },
    [chamarApi]
  );

  // Puxar pra atualizar: rebusca o mesmo recorte que está na tela (Geral ou o grupo
  // do chip).
  const grupoNaTela = dados?.escopo.tipo === "grupo" ? (dados.escopo.grupoId ?? null) : null;
  const puxar = usePuxarParaAtualizar(async () => {
    const [status, d] = await Promise.all([
      buscarStatusExclusao(chamarApi),
      buscarArtilheiros(chamarApi, grupoNaTela ? { grupoId: grupoNaTela } : { geral: true }),
    ]);
    setContaPendente(status.solicitacaoPendente != null);
    setDados(d);
    setErro(null);
  });

  const voltar = <Navbar voltar="Painel" />;

  if (erro) {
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
  if (dados === undefined) {
    return (
      <SafeAreaView style={styles.tela} edges={["top", "left", "right"]}>
        {voltar}
        <TelaCarregando mensagem="Carregando ranking..." />
      </SafeAreaView>
    );
  }

  const semGrupos =
    dados.escopo.tipo === "esporte" && dados.escopo.esportesDisponiveis.length === 0;

  const semGrupoAinda = !contaPendente && semGrupos;
  // Nenhum gol em nenhum grupo ainda (só no "Geral": depois de escolher um grupo sem
  // gol, os chips continuam pra voltar, e a TelaArtilheiros mostra o vazio dela).
  // Também no escopo de um grupo quando ele é o único da lista (a tela abre direto
  // nele, sem chips pra trocar).
  const aguardandoGol =
    !contaPendente &&
    !semGrupos &&
    semGolAinda(dados) &&
    (dados.escopo.tipo !== "grupo" || (dados.escopo.gruposDisponiveis?.length ?? 0) <= 1);

  return (
    <SafeAreaView style={styles.tela} edges={["top", "left", "right"]}>
      {voltar}
      <ScrollView contentContainerStyle={[styles.scroll, semGrupoAinda ? { flexGrow: 1, paddingBottom: ALTURA_RODAPE_SEM_GRUPO + insets.bottom } : aguardandoGol ? { flexGrow: 1, paddingBottom: 40 + insets.bottom } : { paddingBottom: 40 + insets.bottom }]} showsVerticalScrollIndicator={false} refreshControl={puxar}>
        <View style={styles.cabecalho}>
          <TituloTela Icone={Goal}>Artilheiros</TituloTela>
          <Text style={styles.sub}>Ranking de gols nos grupos que você faz parte.</Text>
        </View>

        {contaPendente ? (
          <View style={styles.box}>
            <Text style={styles.boxTexto}>
              Sua conta está marcada para exclusão. Reative no painel pra ver o ranking.
            </Text>
          </View>
        ) : semGrupos ? (
          <EstadoSemGrupo
            Icone={Goal}
            titulo="O ranking de artilheiros é do seu grupo"
            texto="Crie ou entre num grupo e cada gol marcado no racha entra na disputa do mês."
          />
        ) : aguardandoGol ? (
          <EstadoVazio
            Icone={Goal}
            titulo="Aguardando o primeiro resultado"
            texto="Quando o primeiro racha do seu grupo tiver resultado, cada gol entra aqui e o ranking do mês começa."
          />
        ) : (
          <TelaArtilheiros
            dados={dados}
            aoTrocarGrupo={trocarGrupo}
            grupoCarregando={trocando}
          />
        )}
      </ScrollView>
      {semGrupoAinda && <RodapeSemGrupo />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.dark },
  scroll: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 40, gap: 18 },
  cabecalho: { gap: 4 },
  h1: { fontSize: 24, fontWeight: "700", color: cores.branco },
  sub: { fontSize: 14, color: cores.slate400 },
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
});
