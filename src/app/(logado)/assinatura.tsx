import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import type { PurchasesPackage } from "react-native-purchases";

import {
  buscarTelaAssinatura,
  patrocinarGrupo,
  sincronizarAssinatura,
  zerarAssinaturasDeTeste,
} from "@/api/assinatura";
import {
  buscarPacotePro,
  comprarPro,
  compraDisponivel,
  mensagemDaLoja,
  restaurarCompras,
} from "@/assinatura/revenuecat";
import { dataCurta, SeloPro, textoDoPatrocinio } from "@/assinatura/ui";
import { abrirNoNavegador, URL_PRIVACIDADE, URL_TERMOS } from "@/config/links";
import type {
  AssinaturaDoJogador,
  GrupoNaAssinatura,
  TelaAssinatura,
} from "@/contrato/tipos";
import { mensagemDoErro } from "@/mensagens-erro";
import { BotaoLaranja, Eyebrow, TelaCarregando, TelaErro } from "@/painel/ui";
import { useSessao } from "@/sessao/contexto";
import { cores, raio } from "@/tema";
import {
  Check,
  ChevronDown,
  Clock,
  Cloud,
  Crown,
  ExternalLink,
  HeartHandshake,
  Lock,
  RotateCcw,
  Users,
  Zap,
  type LucideIcon,
} from "@/ui/Icone";
import { ModalCelebracao } from "@/assinatura/ModalCelebracao";
import { ModalErro } from "@/assinatura/ModalErro";
import { useDialogos } from "@/ui/Dialogos";
import { Navbar } from "@/ui/Navbar";
import { FAMILIA_MONO, Text } from "@/ui/Texto";
import { TituloTela } from "@/ui/TituloTela";
import { planosConforme, type Plano } from "@/assinatura/planos";

// Tela "Assinatura": planos Free e Pro, a compra (só aqui no app, pela loja do
// aparelho via RevenueCat) e, embaixo, os grupos da pessoa com o estado de Pro;
// quem assina patrocina daqui (irreversível, com alerta). Espelha
// weracha-site/app/minha-assinatura/page.tsx (mesmos planos, mesmo Free recolhido
// com Expandir). Spec: weracha-site/docs/especificacao/20-assinatura-pro.md.
//
// Chave "Cobrança do Pro" do /admin desligada (o We Racha Cam ainda não está nas
// lojas, decidido 2026-11-20): some a gravação no celular, o Pro fica "Em breve" e
// nada leva pro RevenueCat (nem a busca do preço). Ver planosConforme.

export default function Assinatura() {
  const insets = useSafeAreaInsets();
  const { chamarApi, estado } = useSessao();
  const { avisar, confirmar } = useDialogos();
  const meuId = estado.fase === "logado" ? estado.jogador.id : undefined;

  const [dados, setDados] = useState<TelaAssinatura | null>(null);
  const [pacote, setPacote] = useState<PurchasesPackage | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [tentativa, setTentativa] = useState(0);
  const [atualizando, setAtualizando] = useState(false);
  const [comprando, setComprando] = useState(false);
  const [restaurando, setRestaurando] = useState(false);
  const [zerando, setZerando] = useState(false);
  const [patrocinando, setPatrocinando] = useState<string | null>(null);

  const [celebracao, setCelebracao] = useState<Celebracao | null>(null);
  const [erroModal, setErroModal] = useState<ErroModal | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const gruposY = useRef(0);

  const carregar = useCallback(async () => {
    const d = await buscarTelaAssinatura(chamarApi);
    setDados(d);
    return d;
  }, [chamarApi]);

  useEffect(() => {
    let vivo = true;
    let carregou = false;
    (async () => {
      try {
        const d = await carregar();
        carregou = true;
        if (vivo) setErro(null);
        // Ao abrir, o site reconsulta o RevenueCat em segundo plano: renovação
        // que o webhook ainda não trouxe (ou que nunca chega, no site local) não
        // deixa a tela mostrar o Pro vencido. Best-effort, sem travar a tela. Só
        // pra quem já assinou alguma vez: consultar o RevenueCat cria o cliente
        // lá, e quem nunca comprou não tem o que atualizar (a compra já sincroniza).
        if (d.cobrancaLigada && d.assinatura) {
          await sincronizarAssinatura(chamarApi);
          if (vivo) await carregar();
        }
      } catch (e) {
        // Falha só na sincronização de fundo não troca a tela por erro.
        if (vivo && !carregou) setErro(mensagemDoErro(e));
      }
    })();
    return () => {
      vivo = false;
    };
  }, [carregar, chamarApi, tentativa]);

  // Rola até "Seus grupos" (botão do modal de comemoração).
  function irParaGrupos() {
    setCelebracao(null);
    setTimeout(
      () => scrollRef.current?.scrollTo({ y: Math.max(0, gruposY.current - 12), animated: true }),
      250,
    );
  }

  // Preço vem da loja (offering do RevenueCat). Sem chave/SDK, sem botão de compra.
  // Com a cobrança desligada no site, nem consulta (o Pro está "Em breve").
  const cobrancaLigada = dados?.cobrancaLigada ?? false;
  useEffect(() => {
    if (!cobrancaLigada || !compraDisponivel()) return;
    buscarPacotePro()
      .then(setPacote)
      .catch((e) => console.warn("[assinatura] sem offering:", e));
  }, [cobrancaLigada]);

  const comprouAgora = useRef(false);

  async function atualizar() {
    setAtualizando(true);
    try {
      // Com a cobrança ligada, o puxar também pede pro site reconsultar o
      // RevenueCat: é o que o aviso "Compra feita... puxe a tela" promete, e sem
      // isso o Pro só apareceria quando o webhook chegasse. Best-effort. Só pra
      // quem já assinou alguma vez ou acabou de comprar nesta tela (consultar o
      // RevenueCat cria o cliente lá; quem nunca comprou não tem o que atualizar).
      if (cobrancaLigada && (dados?.assinatura || comprouAgora.current)) {
        await sincronizarAssinatura(chamarApi).catch(() => undefined);
      }
      await carregar();
      setErro(null);
    } catch (e) {
      setErro(mensagemDoErro(e));
    } finally {
      setAtualizando(false);
    }
  }

  // Depois de comprar/restaurar: o site reconsulta o RevenueCat. Devolve a tela
  // atualizada (null se o site não conseguiu confirmar).
  async function sincronizarEAtualizar(): Promise<TelaAssinatura | null> {
    try {
      await sincronizarAssinatura(chamarApi);
      return await carregar();
    } catch {
      return null;
    }
  }

  async function assinar() {
    if (!pacote) return;
    setComprando(true);
    try {
      const r = await comprarPro(pacote);
      if (r === "cancelou") return;
      const d = await sincronizarEAtualizar();
      if (d?.assinatura?.pro) {
        setCelebracao({ tipo: "assinou" });
      } else {
        // A loja confirmou mas o site ainda não: o puxar pra atualizar precisa
        // sincronizar mesmo sem linha em `assinaturas`.
        comprouAgora.current = true;
        avisar(
          "Compra feita!",
          "A loja já confirmou.\n\nSó falta o We Racha atualizar. Puxe a tela pra baixo daqui a pouco.",
          { eyebrow: "Assinatura", Icone: Crown },
        );
      }
    } catch (e) {
      setErroModal({
        eyebrow: "Assinatura",
        titulo: "Ops, a assinatura não passou",
        texto: `${mensagemDaLoja(e) ?? mensagemDoErro(e)}\n\nNada foi cobrado.`,
        Icone: Crown,
        tentarDeNovo: () => void assinar(),
      });
    } finally {
      setComprando(false);
    }
  }

  async function restaurar() {
    setRestaurando(true);
    try {
      await restaurarCompras();
      const d = await sincronizarEAtualizar();
      if (!d) {
        setErroModal({
          eyebrow: "Restaurar compras",
          titulo: "Não deu pra conferir agora",
          texto: "A loja respondeu, mas o We Racha não conseguiu confirmar. Tente de novo em instantes.",
          tentarDeNovo: () => void restaurar(),
        });
      } else if (d.assinatura?.pro) {
        setCelebracao({ tipo: "restaurou" });
      } else {
        avisar(
          "Nenhuma assinatura ativa",
          "Não achamos um Pro valendo nesta conta da loja.\n\nSe você assinou com outra conta Google ou Apple, entre com ela no celular e tente de novo.",
          { eyebrow: "Restaurar compras", Icone: RotateCcw },
        );
      }
    } catch (e) {
      setErroModal({
        eyebrow: "Restaurar compras",
        titulo: "Não deu pra restaurar",
        texto: mensagemDaLoja(e) ?? mensagemDoErro(e),
        tentarDeNovo: () => void restaurar(),
      });
    } finally {
      setRestaurando(false);
    }
  }

  // Só em dev (__DEV__): no lugar do "Restaurar compras", zera tudo pra testar a
  // compra do zero. O build da loja mantém o Restaurar (exigido pela Apple).
  function pedirZerar() {
    confirmar({
      eyebrow: "Só no teste",
      titulo: "Zerar todas as assinaturas?",
      descricao: (
        <View style={styles.confirmaLista}>
          <ItemConfirma Icone={Crown} texto="Todo mundo volta pro Free" />
          <ItemConfirma Icone={HeartHandshake} texto="Todos os patrocínios somem" />
          <ItemConfirma Icone={RotateCcw} texto="Compras da Test Store apagadas no RevenueCat" />
        </View>
      ),
      confirmarLabel: "Zerar",
      destrutivo: true,
      Icone: RotateCcw,
      onConfirmar: () => void zerar(),
    });
  }

  async function zerar() {
    setRestaurando(true);
    setZerando(true);
    try {
      await zerarAssinaturasDeTeste(chamarApi);
      setPacote(null);
      await carregar();
      if (compraDisponivel()) {
        buscarPacotePro().then(setPacote).catch(() => undefined);
      }
      avisar("Tudo zerado", "Pode assinar de novo do zero.", {
        eyebrow: "Só no teste",
        Icone: RotateCcw,
      });
    } catch (e) {
      avisar("Não deu pra zerar", mensagemDoErro(e), {
        eyebrow: "Só no teste",
        Icone: RotateCcw,
      });
    } finally {
      setRestaurando(false);
      setZerando(false);
    }
  }

  function pedirPatrocinio(grupo: GrupoNaAssinatura) {
    if (!dados) return;
    const livres = dados.vagas.max - dados.vagas.usadas;
    confirmar({
      eyebrow: "Patrocinar grupo",
      titulo: `Patrocinar ${grupo.nome}?`,
      descricao: (
        <View style={styles.confirmaLista}>
          <ItemConfirma Icone={Zap} texto="Vira Pro na hora" />
          <ItemConfirma Icone={Cloud} texto="Gols na nuvem a partir da próxima gravação" />
          <ItemConfirma
            Icone={HeartHandshake}
            texto={`Usa 1 das suas ${livres} ${livres === 1 ? "vaga livre" : "vagas livres"}`}
          />
          <ItemConfirma Icone={Lock} texto="Não dá pra desfazer depois" alerta />
        </View>
      ),
      confirmarLabel: "Patrocinar",
      Icone: HeartHandshake,
      onConfirmar: () => void patrocinar(grupo),
    });
  }

  async function patrocinar(grupo: GrupoNaAssinatura) {
    setPatrocinando(grupo.id);
    try {
      await patrocinarGrupo(chamarApi, grupo.id);
      await carregar();
      setCelebracao({ tipo: "patrocinou", grupo: grupo.nome });
    } catch (e) {
      setErroModal({
        eyebrow: "Patrocínio",
        titulo: `Não deu pra patrocinar o ${grupo.nome}`,
        texto: mensagemDoErro(e),
        Icone: HeartHandshake,
        tentarDeNovo: () => void patrocinar(grupo),
      });
    } finally {
      setPatrocinando(null);
    }
  }

  if (erro && !dados) {
    return (
      <SafeAreaView style={styles.tela} edges={["top", "left", "right"]}>
        <Navbar voltar="Painel" />
        <TelaErro
          mensagem={erro}
          onTentar={() => {
            setErro(null);
            setTentativa((t) => t + 1);
          }}
        />
      </SafeAreaView>
    );
  }
  if (!dados) {
    return (
      <SafeAreaView style={styles.tela} edges={["top", "left", "right"]}>
        <Navbar voltar="Painel" />
        <TelaCarregando mensagem="Carregando a assinatura..." />
      </SafeAreaView>
    );
  }

  const a = dados.assinatura;
  const souPro = !!a?.pro;
  const podePatrocinar =
    dados.cobrancaLigada && souPro && dados.vagas.usadas < dados.vagas.max;
  // Comprar só com a cobrança ligada no site: antes disso todo grupo já é Pro.
  const podeComprar = dados.cobrancaLigada && !souPro && compraDisponivel();
  const { free: planoFree, pro: planoPro } = planosConforme(dados.cobrancaLigada);

  return (
    <SafeAreaView style={styles.tela} edges={["top", "left", "right"]}>
      <Navbar voltar="Painel" />
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: 40 + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={atualizando}
            onRefresh={() => void atualizar()}
            tintColor={cores.teal}
            colors={[cores.teal]}
          />
        }
      >
        <View style={styles.cabecalho}>
          <TituloTela Icone={Crown}>Assinatura</TituloTela>
          <Text style={styles.sub}>
            O Pro leva os gols do racha pra nuvem, pro grupo todo assistir.
          </Text>
        </View>

        {/* Igual a /minha-assinatura do site: sem assinatura, "Seu plano" (Free)
            recolhido em cima, com Expandir; embaixo o Pro aberto. */}
        {!souPro && <CardFree plano={planoFree} />}

        {/* Entre o Free e o Pro: os grupos dele que já têm patrocinador (outra
            pessoa ou cortesia). Simples, sem destaque. */}
        {!souPro && dados.cobrancaLigada && (
          <GruposJaPatrocinados grupos={dados.grupos} meuId={meuId} />
        )}

        <View style={[styles.plano, styles.planoPro]}>
          <View style={styles.linhaTitulo}>
            <View style={styles.eyebrowPro}>
              <Crown size={13} color={cores.orange} />
              <Text style={styles.eyebrowProTexto}>{planoPro.nome.toUpperCase()}</Text>
            </View>
            {souPro ? (
              <Text style={styles.seuPlano}>SEU PLANO</Text>
            ) : planoPro.emBreve ? (
              <Text style={styles.emBreveSelo}>EM BREVE</Text>
            ) : null}
          </View>
          <Text style={styles.preco}>
            {pacote?.product.priceString ?? planoPro.preco}
            <Text style={styles.periodo}> {planoPro.periodo}</Text>
          </Text>
          <Text style={styles.porJogador}>{planoPro.porJogador}</Text>
          <Text style={styles.resumo}>{planoPro.resumo}</Text>
          <ListaRecursos plano={planoPro} />
          <View style={styles.divisor} />

          {souPro && a ? (
            <View style={styles.situacao}>
              <Text style={styles.situacaoTexto}>
                {a.emCarencia
                  ? "O pagamento não passou e a loja está tentando de novo. Confira a forma de pagamento na loja pra não perder o Pro."
                  : a.renova
                    ? `Renova sozinho em ${a.proAte ? dataCurta(a.proAte) : "-"}.`
                    : `Renovação cancelada. O Pro vale até ${a.proAte ? dataCurta(a.proAte) : "-"}.`}
              </Text>
              {/* Barra de vagas: um tracinho por vaga, laranja = usada. Igual ao site. */}
              <View style={styles.vagasLinha}>
                <Text style={styles.vagas}>Você patrocina</Text>
                <Text style={styles.vagas}>
                  {dados.vagas.usadas} de {dados.vagas.max} grupos
                </Text>
              </View>
              <View style={styles.vagasBarra}>
                {Array.from({ length: dados.vagas.max }, (_, i) => (
                  <View
                    key={i}
                    style={[
                      styles.vagaTraco,
                      i < dados.vagas.usadas && styles.vagaTracoUsada,
                    ]}
                  />
                ))}
              </View>
              {/* Cancelar é sempre na loja (Play/Apple não deixam cancelar dentro
                  do app). Sem o link do RevenueCat, cai na página de assinaturas
                  da loja onde comprou. */}
              <Pressable
                onPress={() => abrirNoNavegador(urlGerenciar(a))}
                style={styles.linkLinha}
              >
                <Text style={styles.link}>Cancelar ou gerenciar na loja</Text>
                <ExternalLink size={12} color={cores.teal} />
              </Pressable>
            </View>
          ) : podeComprar ? (
            <View style={styles.compra}>
              <AvisoSemPatrocinador grupos={dados.grupos} />
              <BotaoLaranja
                titulo={
                  pacote
                    ? `Assinar por ${pacote.product.priceString}/mês`
                    : "Carregando o preço..."
                }
                onPress={() => void assinar()}
                carregando={comprando || !pacote}
                Icone={Crown}
              />
              <Text style={styles.letraMiuda}>
                Assinatura mensal com renovação automática, cobrada pela{" "}
                {pacote?.product ? "loja do seu celular" : "loja"}. Cancele
                quando quiser nas configurações da loja.{" "}
                <Text
                  style={styles.link}
                  onPress={() => abrirNoNavegador(URL_TERMOS)}
                >
                  Termos de uso
                </Text>
                {" · "}
                <Text
                  style={styles.link}
                  onPress={() => abrirNoNavegador(URL_PRIVACIDADE)}
                >
                  Privacidade
                </Text>
              </Text>
            </View>
          ) : planoPro.emBreve ? (
            <View style={styles.compra}>
              <View style={styles.emBreveTituloLinha}>
                <Clock size={16} color={cores.orange} />
                <Text style={styles.emBreveTitulo}>O Pro chega em breve</Text>
              </View>
              <Text style={styles.emBreveTexto}>
                Quando lançar, você assina por aqui e escolhe os grupos que vai patrocinar.
              </Text>
              <View style={styles.emBreveBotao}>
                <Text style={styles.emBreveBotaoTexto}>Em breve</Text>
              </View>
            </View>
          ) : null}
          {/* "Restaurar compras" sempre (exigido pela Apple). Em dev, também o
              "Zerar assinaturas (teste)" embaixo, pra testar a compra do zero; os
              dois funcionam no Expo Go (Test Store). */}
          {dados.cobrancaLigada && compraDisponivel() && (
            <View style={styles.restaurarBloco}>
              {restaurando ? (
                <View style={styles.linkLinha}>
                  <ActivityIndicator size="small" color={cores.teal} />
                  <Text style={styles.link}>
                    {zerando ? "Zerando..." : "Procurando sua assinatura..."}
                  </Text>
                </View>
              ) : (
                <>
                  <Pressable
                    onPress={() => void restaurar()}
                    disabled={comprando}
                    style={styles.restaurar}
                  >
                    <Text style={styles.link}>Restaurar compras</Text>
                  </Pressable>
                  {__DEV__ && (
                    <Pressable onPress={pedirZerar} disabled={comprando} style={styles.restaurar}>
                      <Text style={[styles.link, { color: cores.erroTexto }]}>
                        Zerar assinaturas (teste)
                      </Text>
                    </Pressable>
                  )}
                </>
              )}
            </View>
          )}
        </View>


        {/* Grupos só pra quem assina: sem assinatura não dá pra fazer nada com eles. */}
        {souPro && (
          <>
            <View onLayout={(e) => (gruposY.current = e.nativeEvent.layout.y)}>
              <Eyebrow>Seus grupos</Eyebrow>
            </View>
            {dados.grupos.length === 0 ? (
              <Text style={styles.notaTexto}>
                Você ainda não está em nenhum grupo.
              </Text>
            ) : (
              <Text style={styles.explicaGrupos}>
                {dados.vagas.usadas < dados.vagas.max
                  ? `Você escolhe até ${dados.vagas.max} grupos pra patrocinar. Toque em Patrocinar e o grupo vira Pro na hora: os gols do próximo racha vão pra nuvem, pra galera toda assistir.`
                  : `Suas ${dados.vagas.max} vagas já estão em uso. Os grupos que você patrocina ficam no topo.`}
              </Text>
            )}
            {ordenarGrupos(dados.grupos).map((g) => (
              <LinhaGrupo
                key={g.id}
                grupo={g}
                meuId={meuId}
                cobrancaLigada={dados.cobrancaLigada}
                podePatrocinar={podePatrocinar}
                patrocinando={patrocinando === g.id}
                onPatrocinar={() => pedirPatrocinio(g)}
              />
            ))}
          </>
        )}
      </ScrollView>

      <ModalCelebracao
        aberto={celebracao !== null}
        {...textosDaCelebracao(celebracao, dados?.vagas.max ?? 5)}
        onBotao={
          celebracao?.tipo === "patrocinou" ? () => setCelebracao(null) : irParaGrupos
        }
        onFechar={() => setCelebracao(null)}
      />

      <ModalErro
        aberto={erroModal !== null}
        eyebrow={erroModal?.eyebrow ?? ""}
        titulo={erroModal?.titulo ?? ""}
        texto={erroModal?.texto ?? ""}
        Icone={erroModal?.Icone}
        onTentarDeNovo={
          erroModal?.tentarDeNovo
            ? () => {
                const refazer = erroModal.tentarDeNovo!;
                setErroModal(null);
                // Espera o modal sair antes de abrir a loja/rodar de novo.
                setTimeout(refazer, 300);
              }
            : undefined
        }
        onFechar={() => setErroModal(null)}
      />
    </SafeAreaView>
  );
}

type ErroModal = {
  eyebrow: string;
  titulo: string;
  texto: string;
  Icone?: LucideIcon;
  tentarDeNovo?: () => void;
};

// Pro primeiro: os que eu patrocino, depois os Pro de outra pessoa/cortesia,
// depois os sem Pro; grupo do qual saí (vaga ainda ocupada) no fim. Estável
// dentro de cada faixa (mantém a ordem por nome do servidor).
function ordenarGrupos(grupos: GrupoNaAssinatura[]): GrupoNaAssinatura[] {
  const faixa = (g: GrupoNaAssinatura) =>
    !g.souMembro ? 3 : g.pro.pro && g.patrocinadoPorMim ? 0 : g.pro.pro ? 1 : 2;
  return [...grupos].sort((a, b) => faixa(a) - faixa(b));
}

type Celebracao =
  | { tipo: "assinou" }
  | { tipo: "restaurou" }
  | { tipo: "patrocinou"; grupo: string };

function textosDaCelebracao(c: Celebracao | null, maxVagas: number) {
  if (c?.tipo === "patrocinou") {
    return {
      eyebrow: "Patrocínio",
      titulo: `${c.grupo} é Pro!`,
      subtitulo: "Valeu por fortalecer a galera.",
      Icone: HeartHandshake,
      emojis: ["🎉", "⚽", "☁️", "🙌"],
      passos: [
        { Icone: Users, texto: "O grupo todo já foi avisado" },
        { Icone: Cloud, texto: "No próximo racha, os gols vão pra nuvem" },
      ],
      botaoLabel: "Bora!",
    };
  }
  if (c?.tipo === "restaurou") {
    return {
      eyebrow: "Restaurar compras",
      titulo: "Seu Pro voltou!",
      subtitulo: "Tudo certo com a sua assinatura.",
      passos: [{ Icone: HeartHandshake, texto: "Confira os grupos que você patrocina" }],
      botaoLabel: "Ver meus grupos",
    };
  }
  return {
    eyebrow: "Assinatura",
    titulo: "Parabéns, você é Pro!",
    subtitulo: "Agora é só escolher quem ganha os replays.",
    passos: [
      { Icone: HeartHandshake, texto: `Escolha até ${maxVagas} grupos pra patrocinar` },
      { Icone: Cloud, texto: "Os gols vão pra nuvem" },
      { Icone: Users, texto: "A galera toda assiste e comenta" },
    ],
    botaoLabel: "Escolher meus grupos",
  };
}

function ItemConfirma({
  Icone,
  texto,
  alerta,
}: {
  Icone: LucideIcon;
  texto: string;
  alerta?: boolean;
}) {
  return (
    <View style={styles.confirmaItem}>
      <Icone size={16} color={cores.orange} />
      <Text
        style={[styles.confirmaTexto, alerta && { color: cores.orange, fontWeight: "600" }]}
      >
        {texto}
      </Text>
    </View>
  );
}

// Página de assinaturas da loja onde a pessoa comprou. Prefere o managementURL
// do RevenueCat; sem ele (ex.: Test Store), usa a loja da compra e, se não der
// pra saber, a do aparelho.
function urlGerenciar(a: AssinaturaDoJogador): string {
  if (a.urlGerenciar) return a.urlGerenciar;
  const apple =
    a.loja === "APP_STORE" ||
    (a.loja !== "PLAY_STORE" && Platform.OS === "ios");
  return apple
    ? "https://apps.apple.com/account/subscriptions"
    : "https://play.google.com/store/account/subscriptions?package=com.weracha.jogador";
}

// Pra quem não assina, quando algum grupo dele já é Pro por outra pessoa (ou
// cortesia), a informação vem em dois cards:
// - GruposJaPatrocinados, entre o Free e o Pro: simples, cinza, só quem paga.
// - AvisoSemPatrocinador, dentro do card do Pro, logo acima do botão de assinar:
//   os grupos dele que ainda não têm patrocinador.

function separarGrupos(grupos: GrupoNaAssinatura[]) {
  const meus = grupos.filter((g) => g.souMembro);
  return { pro: meus.filter((g) => g.pro.pro), semPro: meus.filter((g) => !g.pro.pro) };
}

function GruposJaPatrocinados({
  grupos,
  meuId,
}: {
  grupos: GrupoNaAssinatura[];
  meuId?: string;
}) {
  const { pro } = separarGrupos(grupos);
  if (pro.length === 0) return null;
  return (
    <View style={styles.jaPatrocinados}>
      <View style={styles.proDeOutrosTitulo}>
        <HeartHandshake size={15} color={cores.slate400} />
        <Text style={styles.jaPatrocinadosTitulo}>
          {pro.length === 1 ? "Já tem patrocinador" : "Já têm patrocinador"}
        </Text>
      </View>
      {pro.map((g) => (
        <View key={g.id} style={styles.jaPatrocinadosLinha}>
          <Text style={[styles.grupoNome, styles.flex]} numberOfLines={1}>
            {g.nome}
          </Text>
          <Text style={styles.grupoDetalhe} numberOfLines={1}>
            {textoDoPatrocinio(g.pro, meuId)}
          </Text>
        </View>
      ))}
    </View>
  );
}

// Linha logo acima do botão laranja de assinar: quais grupos dele ainda não têm
// patrocinador (os nomes, quando são vários). Sem caixa: faz parte da compra.
function AvisoSemPatrocinador({ grupos }: { grupos: GrupoNaAssinatura[] }) {
  const { semPro } = separarGrupos(grupos);
  if (semPro.length === 0) return null;
  const um = semPro.length === 1;
  return (
    <View style={styles.avisoSemPatro}>
      <Text style={styles.avisoSemPatroTitulo}>
        {um
          ? `O ${semPro[0].nome} ainda não tem patrocinador`
          : `${semPro.length} rachas seus ainda não têm patrocinador`}
      </Text>
      {!um && (
        <Text style={styles.avisoSemPatroNomes} numberOfLines={2}>
          {semPro.map((g) => g.nome).join(" · ")}
        </Text>
      )}
    </View>
  );
}

// Lista completa de recursos do plano (src/assinatura/planos.ts, cópia do site).
function ListaRecursos({ plano }: { plano: Plano }) {
  return (
    <View style={styles.recursos}>
      {plano.recursos.map((r) => {
        const Icone = r.Icone ?? Check;
        return (
          <View key={r.texto} style={styles.recurso}>
            <Icone size={15} color={cores.teal} style={styles.recursoIcone} />
            <Text style={[styles.recursoTexto, r.destaque && styles.recursoDestaque]}>
              {r.texto}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

// "Seu plano" (Free) recolhido, com Expandir/Recolher, igual ao site.
function CardFree({ plano }: { plano: Plano }) {
  const [aberto, setAberto] = useState(false);
  return (
    <View style={styles.free}>
      <View style={styles.freeTopo}>
        <View>
          <Text style={styles.freeEyebrow}>SEU PLANO</Text>
          <Text style={styles.freeNome}>
            {plano.nome} <Text style={styles.freePreco}>{plano.preco}</Text>
          </Text>
        </View>
        <Pressable
          onPress={() => setAberto((v) => !v)}
          hitSlop={8}
          style={styles.expandir}
          accessibilityRole="button"
          accessibilityState={{ expanded: aberto }}
        >
          <Text style={styles.expandirTexto}>{aberto ? "Recolher" : "Expandir"}</Text>
          <ChevronDown
            size={14}
            color={cores.slate400}
            style={aberto ? { transform: [{ rotate: "180deg" }] } : undefined}
          />
        </Pressable>
      </View>
      {aberto && (
        <View style={styles.freeCorpo}>
          <Text style={styles.freeResumo}>{plano.resumo}</Text>
          <ListaRecursos plano={plano} />
        </View>
      )}
    </View>
  );
}

function LinhaGrupo({
  grupo,
  meuId,
  cobrancaLigada,
  podePatrocinar,
  patrocinando,
  onPatrocinar,
}: {
  grupo: GrupoNaAssinatura;
  meuId?: string;
  cobrancaLigada: boolean;
  podePatrocinar: boolean;
  patrocinando: boolean;
  onPatrocinar: () => void;
}) {
  let detalhe: string | null = null;
  let frase: string | null = null;
  const ehPro = grupo.pro.pro && grupo.souMembro;
  if (!grupo.souMembro && grupo.pro.ate) {
    detalhe = `${grupo.excluido ? "Grupo excluído" : "Você saiu"}. A vaga fica ocupada até ${dataCurta(grupo.pro.ate)}.`;
  } else if (cobrancaLigada && grupo.pro.pro) {
    frase = grupo.patrocinadoPorMim
      ? "Tudo do Pro liberado pra galera."
      : "Os gols desse grupo já vão pra nuvem pra galera toda assistir.";
    detalhe =
      textoDoPatrocinio(grupo.pro, meuId) +
      (grupo.pro.ate ? `, Pro até ${dataCurta(grupo.pro.ate)}` : "");
  } else if (cobrancaLigada) {
    detalhe = "Sem Pro: os gols ficam só no celular do We Racha Cam.";
  }
  return (
    <View style={[styles.grupo, ehPro && styles.grupoPro]}>
      <View style={styles.flex}>
        <Text style={styles.grupoNome} numberOfLines={1}>
          {grupo.nome}
        </Text>
        {frase && <Text style={styles.grupoFrase}>{frase}</Text>}
        {detalhe && <Text style={styles.grupoDetalhe}>{detalhe}</Text>}
      </View>
      {grupo.pro.pro && (
        // Coluna da mesma largura do botão Patrocinar: o selo fica centralizado nela
        // (nos dois sentidos) e no mesmo eixo do botão nos outros cards.
        <View style={styles.colunaSelo}>
          <SeloPro pro={grupo.pro} meuId={meuId} style={styles.seloGrupo} semFree grande />
        </View>
      )}
      {podePatrocinar && !grupo.pro.pro && grupo.souMembro && (
        <Pressable
          onPress={onPatrocinar}
          disabled={patrocinando}
          style={styles.botaoPatrocinar}
        >
          {patrocinando ? (
            <ActivityIndicator color={cores.dark} size="small" />
          ) : (
            <Text style={styles.botaoPatrocinarTexto}>Patrocinar</Text>
          )}
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.dark },
  scroll: { paddingHorizontal: 20, paddingTop: 8, gap: 12 },
  cabecalho: { gap: 6, marginBottom: 4 },
  sub: { color: cores.slate400, fontSize: 14 },
  flex: { flex: 1, minWidth: 0 },
  plano: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    backgroundColor: "rgba(255,255,255,0.03)",
    borderRadius: raio.card,
    padding: 18,
    gap: 8,
  },
  // Laranja, igual ao card do Pro em /minha-assinatura.
  planoPro: {
    borderColor: "rgba(242,140,30,0.4)",
    backgroundColor: "rgba(242,140,30,0.08)",
  },
  eyebrowPro: { flexDirection: "row", alignItems: "center", gap: 6 },
  eyebrowProTexto: { fontFamily: FAMILIA_MONO, fontSize: 12, letterSpacing: 1, color: cores.orange },
  resumo: { color: cores.slate300, fontSize: 14, lineHeight: 21, marginTop: 4 },
  recursos: { gap: 10, marginTop: 6 },
  recursoIcone: { marginTop: 2 },
  divisor: { height: 1, backgroundColor: "rgba(255,255,255,0.1)", marginTop: 8 },
  emBreveTituloLinha: { flexDirection: "row", alignItems: "center", gap: 8 },
  emBreveTitulo: { color: cores.branco, fontSize: 14, fontWeight: "600" },
  emBreveTexto: { color: cores.slate400, fontSize: 12, lineHeight: 18 },
  free: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    backgroundColor: "rgba(255,255,255,0.02)",
    borderRadius: raio.card,
    padding: 16,
  },
  freeTopo: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  freeEyebrow: { fontFamily: FAMILIA_MONO, fontSize: 11, letterSpacing: 1, color: cores.slate500 },
  freeNome: { color: cores.branco, fontSize: 16, fontWeight: "700", marginTop: 2 },
  freePreco: { color: cores.slate400, fontSize: 14, fontWeight: "400" },
  expandir: { flexDirection: "row", alignItems: "center", gap: 4 },
  expandirTexto: { color: cores.slate400, fontSize: 12 },
  freeCorpo: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.1)",
  },
  freeResumo: { color: cores.slate400, fontSize: 14, lineHeight: 20 },
  linhaTitulo: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  seuPlano: {
    color: cores.orange,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
  },
  preco: { color: cores.branco, fontSize: 28, fontWeight: "700" },
  periodo: { color: cores.slate400, fontSize: 15, fontWeight: "400" },
  porJogador: { color: cores.teal, fontSize: 13, marginTop: -4 },
  recurso: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  recursoTexto: { color: cores.slate300, fontSize: 14, flex: 1 },
  recursoDestaque: { color: cores.branco, fontWeight: "600" },
  situacao: { marginTop: 8, gap: 6 },
  situacaoTexto: { color: cores.slate300, fontSize: 13 },
  vagas: { color: cores.branco, fontSize: 14, fontWeight: "600" },
  vagasLinha: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    marginTop: 6,
  },
  vagasBarra: { flexDirection: "row", gap: 4, marginBottom: 4 },
  vagaTraco: {
    flex: 1,
    height: 6,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.1)",
  },
  vagaTracoUsada: { backgroundColor: cores.orange },
  compra: { marginTop: 10, gap: 10 },
  emBreveSelo: {
    color: cores.orange,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
    backgroundColor: "rgba(242,140,30,0.15)",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    overflow: "hidden",
  },
  emBreveBotao: {
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: raio.campo,
    borderWidth: 1,
    borderColor: "rgba(242,140,30,0.4)",
    backgroundColor: "rgba(242,140,30,0.1)",
  },
  emBreveBotaoTexto: { color: cores.orange, fontSize: 15, fontWeight: "600" },
  letraMiuda: { color: cores.slate500, fontSize: 11, lineHeight: 16 },
  linkLinha: { flexDirection: "row", alignItems: "center", gap: 6 },
  link: { color: cores.teal, fontSize: 12 },
  restaurar: { alignSelf: "center", paddingVertical: 8 },
  restaurarBloco: { alignItems: "center" },
  notaTexto: { color: cores.slate400, fontSize: 12, flex: 1 },
  grupo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    backgroundColor: "rgba(255,255,255,0.03)",
    borderRadius: raio.campo,
    padding: 12,
  },
  grupoNome: { color: cores.branco, fontSize: 14, fontWeight: "600" },
  seloGrupo: { alignSelf: "center" },
  colunaSelo: { width: 92, alignSelf: "stretch", alignItems: "center", justifyContent: "center" },
  grupoPro: {
    borderColor: cores.orange,
    borderWidth: 1.5,
    backgroundColor: "rgba(242,140,30,0.08)",
  },
  grupoFrase: { color: cores.branco, fontSize: 13, lineHeight: 19, marginTop: 6 },
  explicaGrupos: { color: cores.slate400, fontSize: 13, lineHeight: 19, marginTop: -4 },
  grupoDetalhe: { color: cores.slate400, fontSize: 12, marginTop: 4 },
  botaoPatrocinar: {
    backgroundColor: cores.orange,
    borderRadius: raio.campo,
    paddingHorizontal: 12,
    paddingVertical: 9,
    minWidth: 92,
    alignItems: "center",
  },
  botaoPatrocinarTexto: { color: cores.dark, fontSize: 13, fontWeight: "700" },
  confirmaLista: { gap: 10, marginTop: 4 },
  confirmaItem: { flexDirection: "row", alignItems: "center", gap: 10 },
  confirmaTexto: { color: cores.slate300, fontSize: 14, flex: 1 },
  proDeOutrosTitulo: { flexDirection: "row", alignItems: "center", gap: 8 },
  jaPatrocinados: {
    borderWidth: 1,
    borderColor: "rgba(31,179,163,0.5)",
    backgroundColor: "rgba(255,255,255,0.02)",
    borderRadius: raio.card,
    padding: 14,
    gap: 8,
  },
  jaPatrocinadosTitulo: { color: cores.slate300, fontSize: 13, fontWeight: "600" },
  jaPatrocinadosLinha: { flexDirection: "row", alignItems: "center", gap: 10 },
  avisoSemPatro: { gap: 4, alignItems: "center" },
  avisoSemPatroTitulo: { color: cores.branco, fontSize: 14, fontWeight: "600", textAlign: "center" },
  avisoSemPatroNomes: { color: cores.slate400, fontSize: 12, lineHeight: 17, textAlign: "center" },
});
