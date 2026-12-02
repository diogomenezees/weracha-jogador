import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { router } from "expo-router";

import type { EstadoProGrupo, ResumoPro } from "@/contrato/tipos";
import { cores, raio } from "@/tema";
import { PLANO_FREE, PLANO_PRO } from "@/assinatura/planos";
import { Check, ChevronRight, Cloud, Crown, HeartHandshake, Video } from "@/ui/Icone";
import { Text } from "@/ui/Texto";
import { useDialogos } from "@/ui/Dialogos";
import { buscarDivulgacaoCam } from "@/api/grupos";
import { useSessao } from "@/sessao/contexto";

// Selo PRO, banner de assinatura e card de entrada da tela Assinatura. Espelham
// weracha-site/components/{selo-pro,banner-pro}.tsx. Quem decide SE aparece é o
// servidor (bannerPro da tela do grupo, ResumoPro); estes componentes só desenham.
// Vocabulário: "patrocinador". Spec: weracha-site/docs/especificacao/20-assinatura-pro.md.

export function dataCurta(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function textoDoPatrocinio(pro: EstadoProGrupo, meuId?: string): string {
  if (pro.origem === "CORTESIA") return "Cortesia do We Racha";
  if (pro.patrocinador) {
    return pro.patrocinador.id === meuId ? "Patrocinado por você" : `Patrocinado por ${pro.patrocinador.nome}`;
  }
  return "Grupo Pro";
}

// Pílula do plano do grupo (PRO primeiro da linha, FREE por último, desde 2026-11-28) e no MESMO formato
// delas, mudando só a cor (decidido 2026-11-20): PRO laranja (tocar mostra quem
// patrocina) e FREE cinza (tocar abre o modal com "Conhecer o Pro").
// Grupo sem Pro ganha o selo FREE. Os dois valem com a cobrança ligada ou não.
export function SeloPro({
  pro,
  meuId,
  style,
  semFree,
  grande,
  compacto,
}: {
  pro: EstadoProGrupo | null | undefined;
  meuId?: string;
  style?: StyleProp<ViewStyle>;
  // Sem o FREE (ex.: lista da própria tela Assinatura, onde ele levaria pra ela mesma).
  semFree?: boolean;
  // Com cara de botão (fonte 13, cantos de botão, 92px), igual ao "Patrocinar"
  // ao lado, nos cards de grupo da tela Assinatura.
  grande?: boolean;
  // Mais baixo e com fonte menor, ao lado do nome do grupo (2026-11-30): a caixa
  // padrão ficava alta demais perto do título e o texto parecia desalinhado.
  compacto?: boolean;
}) {
  const { confirmar } = useDialogos();
  const { chamarApi } = useSessao();
  // Chave "Cobrança do Pro": linha do Cam nos modais "Grupo Pro" e "Grupo no plano
  // Free". Só busca quando o selo aparece; falha (ou site anterior à rota) = desligada.
  const temSelo = !!pro && pro.origem !== "COBRANCA_DESLIGADA" && (pro.pro || !semFree);
  const [divulgarCam, setDivulgarCam] = useState(false);
  useEffect(() => {
    if (!temSelo) return;
    let vivo = true;
    buscarDivulgacaoCam(chamarApi)
      .then((r) => {
        if (vivo) setDivulgarCam(r.divulgarCam);
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [temSelo, chamarApi]);
  // O selo mostra o estado real do grupo (PRO ou FREE), com a chave "Cobrança do
  // Pro" ligada ou não (decidido 2026-11-20). COBRANCA_DESLIGADA só chega de telas
  // que ainda usam o estado de comunicação: aí não desenha nada. null: nada.
  if (!pro || pro.origem === "COBRANCA_DESLIGADA") return null;
  if (!pro.pro) {
    if (semFree) return null;
    // Selo FREE (decidido 2026-11-20): cinza e discreto, no mesmo lugar do PRO.
    // Tocar explica e leva pra assinatura. Espelha SeloFree do site.
    return (
      <Pressable
        onPress={() =>
          confirmar({
            eyebrow: "Assinatura",
            titulo: "Grupo no plano Free",
            descricao: <BeneficiosFree divulgarCam={divulgarCam} />,
            confirmarLabel: "Conhecer o Pro",
            cancelarLabel: "Agora não",
            Icone: Crown,
            onConfirmar: () => router.push("/assinatura"),
          })
        }
        accessibilityRole="button"
        accessibilityLabel="Grupo no plano Free"
        hitSlop={8}
        // Apagado em repouso; pressionado ganha o cinza cheio (igual ao hover do site).
        style={({ pressed }) => [
          styles.selo,
          styles.seloFree,
          compacto && styles.seloCompacto,
          pressed && styles.seloFreePressionado,
          style,
        ]}
      >
        {({ pressed }) => (
          <>
            <Crown size={compacto ? 11 : 12} color={pressed ? cores.slate300 : cores.zinc500} />
            <Text
              style={[
                styles.seloTexto,
                styles.seloFreeTexto,
                compacto && styles.seloCompactoTexto,
                pressed && styles.seloFreeTextoPressionado,
              ]}
            >
              Free
            </Text>
          </>
        )}
      </Pressable>
    );
  }
  const texto = textoDoPatrocinio(pro, meuId) + (pro.ate ? `. Pro até ${dataCurta(pro.ate)}.` : ".");
  return (
    <Pressable
      // Modal com quem patrocina e tudo o que o Pro dá ao grupo (desde 2026-11-30;
      // antes era só o aviso "Patrocinado por Fulano"). Mesmo formato do modal do Free.
      onPress={() =>
        confirmar({
          eyebrow: "Assinatura",
          titulo: "Grupo Pro",
          // Cortesia: grupo que já grava com o Cam (em teste) vê a linha mesmo com a
          // cobrança desligada (desde 2026-11-30).
          descricao: (
            <BeneficiosPro
              patrocinio={texto}
              divulgarCam={divulgarCam || pro.origem === "CORTESIA"}
            />
          ),
          confirmarLabel: "Ver assinatura",
          cancelarLabel: "Fechar",
          Icone: Crown,
          onConfirmar: () => router.push("/assinatura"),
        })
      }
      accessibilityRole="button"
      accessibilityLabel={`Grupo Pro. ${texto}`}
      hitSlop={8}
      style={[
        styles.selo,
        grande ? styles.seloGrande : styles.seloPequeno,
        compacto && styles.seloCompacto,
        style,
      ]}
    >
      <Crown size={grande ? 14 : compacto ? 11 : 12} color={cores.dark} />
      <Text
        style={[styles.seloTexto, grande && styles.seloGrandeTexto, compacto && styles.seloCompactoTexto]}
      >
        Pro
      </Text>
    </Pressable>
  );
}

// Conteúdo do modal "Grupo no plano Free" (toque no selo FREE): o que o Free já
// entrega, de graça, e depois a única coisa que o Pro acrescenta. Antes era só a frase
// do Pro e o Free ficava mal divulgado (2026-11-30). Lista de planos.ts; a linha do We
// Racha Cam (`cam`, gravação no celular) só entra com a chave "Cobrança do Pro" ligada,
// igual aos planos. Espelha components/beneficios-free.tsx do site.
function BeneficiosFree({ divulgarCam }: { divulgarCam: boolean }) {
  const recursos = PLANO_FREE.recursos.filter((r) => !r.cam || divulgarCam);
  return (
    <View>
      <Text style={styles.freeTexto}>O Free já organiza o racha inteiro, de graça:</Text>
      <View style={styles.freeLista}>
        {recursos.map((r) => (
          <View key={r.texto} style={styles.freeItem}>
            {r.cam ? (
              <Video size={15} color={cores.teal} style={styles.freeCheck} />
            ) : (
              <Check size={15} color={cores.teal} style={styles.freeCheck} />
            )}
            <Text style={styles.freeItemTexto}>{r.texto}</Text>
          </View>
        ))}
      </View>
      {/* Coroa colada no "Pro", a mesma do selo PRO/FREE, pra associar as duas. Vai
          dentro do próprio <Text> (view inline) pra frase quebrar linha normalmente. */}
      <Text style={[styles.freeTexto, styles.freeRodape]}>
        Com o <Crown size={14} color={cores.orangeClaro} style={styles.freeCoroa} />{" "}
        <Text style={styles.freePro}>Pro</Text>, os replays do We Racha Cam, o app que filma o racha,
        vão pra nuvem pro grupo todo assistir.
      </Text>
    </View>
  );
}

// Conteúdo do modal "Grupo Pro" (toque no selo PRO): quem patrocina (ou cortesia) e
// até quando, e depois o que o Pro dá ao grupo além do Free. Lista de planos.ts sem
// as linhas que só fazem sentido no card de venda (`soNoPlano`: "Tudo do Free" e "em
// até 5 grupos"). Desde 2026-11-30. Espelha components/beneficios-pro.tsx do site.
function BeneficiosPro({ patrocinio, divulgarCam }: { patrocinio: string; divulgarCam: boolean }) {
  const recursos = PLANO_PRO.recursos.filter((r) => !r.soNoPlano);
  return (
    <View>
      <View style={styles.proPatrocinio}>
        <Crown size={16} color={cores.orangeClaro} />
        <Text style={styles.proPatrocinioTexto}>{patrocinio}</Text>
      </View>
      <Text style={[styles.freeTexto, styles.freeRodape]}>
        Tudo do Free e mais, pro grupo inteiro:
      </Text>
      <View style={styles.freeLista}>
        {/* Linha do We Racha Cam em destaque no topo, só com a chave "Cobrança do Pro"
            Racha Cam" do /admin ligada (desde 2026-11-30). Sem citar Android (iPhone). */}
        {divulgarCam ? (
          <View style={styles.freeItem}>
            <Video size={15} color={cores.teal} style={styles.freeCheck} />
            <Text style={[styles.freeItemTexto, styles.proCamTexto]}>
              Gols gravados pelo We Racha Cam, um app à parte num celular no tripé, direto na
              nuvem
            </Text>
          </View>
        ) : null}
        {recursos.map((r) => (
          <View key={r.texto} style={styles.freeItem}>
            <Check size={15} color={cores.teal} style={styles.freeCheck} />
            <Text style={styles.freeItemTexto}>{r.texto}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export function BannerPro({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable onPress={() => router.push("/assinatura")} style={[styles.banner, style]}>
      <Cloud size={20} color={cores.orange} />
      <View style={styles.flex}>
        <Text style={styles.bannerTitulo}>Seja o patrocinador dos replays</Text>
        <Text style={styles.bannerTexto}>Os gols na nuvem pra galera toda assistir.</Text>
      </View>
      <ChevronRight size={16} color={cores.orange} style={{ alignSelf: "center" }} />
    </Pressable>
  );
}

// Card fixo da tela Assinatura (painel acima de "Seus grupos", perfil). Muda o
// texto com a situação; vira o banner pra quem ainda não tem Pro em nenhum grupo.
export function CardAssinatura({ resumo, style }: { resumo: ResumoPro | null; style?: StyleProp<ViewStyle> }) {
  if (!resumo?.mostrarEntradas) return null;
  if (resumo.mostrarBannerGeral) return <BannerPro style={style} />;
  const Icone = resumo.ehPatrocinador ? HeartHandshake : Crown;
  const titulo = resumo.ehPatrocinador
    ? `Você patrocina ${resumo.vagas.usadas} de ${resumo.vagas.max} grupos`
    : "Seu racha já tem patrocinador";
  const texto = resumo.ehPatrocinador
    ? "Veja seus grupos e patrocine outros."
    : "Os gols vão pra nuvem graças a alguém da galera. Veja quem é.";
  return (
    <Pressable onPress={() => router.push("/assinatura")} style={[styles.card, style]}>
      <Icone size={20} color={cores.orange} />
      <View style={styles.flex}>
        <Text style={styles.bannerTitulo}>{titulo}</Text>
        <Text style={styles.cardTexto}>{texto}</Text>
      </View>
      <ChevronRight size={16} color={cores.slate500} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  // Mesmo desenho das pílulas da tela do grupo (Horários, quadra).
  selo: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 5,
    backgroundColor: cores.orange,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  // Texto escuro sobre o laranja, igual aos botões laranja (rodapé etc.).
  seloTexto: { color: cores.dark, fontSize: 12, fontWeight: "700" },
  // Mesmas medidas do botão "Patrocinar" (botaoPatrocinar em (logado)/assinatura.tsx).
  // Pílula pequena no laranja-claro: do lado das pílulas teal e com texto escuro,
  // o laranja da marca parecia mais escuro que o dos botões grandes (2026-11-28).
  seloPequeno: { backgroundColor: cores.orangeClaro },
  seloGrande: {
    borderRadius: raio.campo,
    paddingHorizontal: 12,
    paddingVertical: 9,
    minWidth: 92,
    justifyContent: "center",
  },
  seloGrandeTexto: { fontSize: 13 },
  seloCompacto: { gap: 3, paddingHorizontal: 8, paddingVertical: 3 },
  // lineHeight travada + sem o respiro de fonte do Android: senão a Space Grotesk
  // sobra espaço embaixo e o texto parece subir dentro da caixa.
  seloCompactoTexto: {
    fontSize: 11,
    lineHeight: 13,
    includeFontPadding: false,
    textAlignVertical: "center",
  },
  // Em repouso, igual ao infoPill do resultado (data, sorteio).
  seloFree: {
    gap: 4,
    paddingVertical: 5,
    backgroundColor: "rgba(113, 113, 122, 0.15)",
  },
  seloFreePressionado: { backgroundColor: "rgba(255,255,255,0.1)" },
  seloFreeTexto: { color: cores.zinc500, fontWeight: "400" },
  seloFreeTextoPressionado: { color: cores.slate300 },
  // Modal do selo FREE (BeneficiosFree): mesmo tamanho da descrição do ModalConfirmar.
  freeTexto: { fontSize: 14, lineHeight: 20, color: cores.slate400 },
  freeLista: { gap: 6, marginTop: 10 },
  freeItem: { flexDirection: "row", gap: 8 },
  freeCheck: { marginTop: 2 },
  freeItemTexto: { flex: 1, fontSize: 13, lineHeight: 19, color: cores.slate300 },
  freeRodape: { marginTop: 10 },
  // Modal do selo PRO (BeneficiosPro): faixa laranja com quem patrocina.
  proPatrocinio: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 10,
    borderRadius: raio.campo,
    borderWidth: 1,
    borderColor: "rgba(255, 162, 63, 0.35)",
    backgroundColor: "rgba(255, 162, 63, 0.1)",
  },
  proCamTexto: { fontWeight: "600", color: cores.branco },
  proPatrocinioTexto: { flex: 1, fontSize: 13, lineHeight: 18, fontWeight: "600", color: cores.branco },
  // Ícone inline no texto: desce um pouco pra alinhar com a altura das letras.
  freeCoroa: { transform: [{ translateY: 2 }] },
  // Laranja-claro, igual à coroa ao lado e ao selo PRO.
  freePro: { fontWeight: "600", color: cores.orangeClaro },
  banner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    borderWidth: 1,
    borderColor: "rgba(242,140,30,0.4)",
    backgroundColor: "rgba(242,140,30,0.1)",
    borderRadius: raio.card,
    padding: 14,
  },
  bannerTitulo: { color: cores.branco, fontSize: 14, fontWeight: "600" },
  bannerTexto: { color: cores.slate300, fontSize: 12, marginTop: 2 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    backgroundColor: "rgba(255,255,255,0.03)",
    borderRadius: raio.card,
    padding: 14,
  },
  cardTexto: { color: cores.slate400, fontSize: 12, marginTop: 2 },
});
