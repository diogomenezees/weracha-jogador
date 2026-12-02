import { Pressable, StyleSheet, View } from "react-native";

import { Text } from "@/ui/Texto";
import { Flag, Lock, Sparkles, TriangleAlert } from "@/ui/Icone";
import { rotuloLance } from "@/partida/lances";
import { Eyebrow } from "@/partida/ui";
import type { CategoriaLance } from "@/contrato/tipos";
import { cores, raio } from "@/tema";

// Seção "We Racha Cam" da tela "Ao vivo", acima das abas (desde 2026-12-02;
// antes era "Câmera gravando" dentro de Artilheiros). O título não promete que
// está gravando: o site só sabe que um celular entrou na partida. À direita vai
// uma coisa só: com `minutosSemSinal` (2 min ou mais sem sinal), o alerta âmbar
// "Sem sinal há X min" (antes que os lances saiam do buffer
// de 5 min); senão a dica dos botões ou "Celular conectado".
// `lances` liga "Gravar Lance" e "Gravar Falta": no grupo Free (`bloqueado`)
// ficam cinza com cadeado e o toque abre o aviso do Pro (`onBloqueado`). Espelho
// do site (weracha-site/app/grupos/[id]/partidas/[partidaId]/ao-vivo/page.tsx).
export function LinhaLances({
  minutosSemSinal,
  lances,
  bloqueado,
  desativado,
  onMarcar,
  onBloqueado,
}: {
  minutosSemSinal: number | null;
  lances: boolean;
  bloqueado: boolean;
  desativado: boolean;
  onMarcar: (categoria: CategoriaLance) => void;
  onBloqueado: () => void;
}) {
  const semSinal = minutosSemSinal !== null;
  return (
    <View style={styles.secao}>
      {/* Título à esquerda e UMA coisa à direita: o alerta de sinal quando tem,
          senão a dica dos botões (ou só "Celular conectado"). */}
      <View style={styles.tituloLinha}>
        <View style={styles.titulo}>
          <View style={[styles.ponto, semSinal ? styles.pontoAlerta : styles.pontoOk]} />
          <Eyebrow>We Racha Cam</Eyebrow>
        </View>
        {semSinal ? (
          <View style={styles.selo}>
            <TriangleAlert size={13} color={cores.ambar} />
            <Text style={styles.seloTexto}>Sem sinal há {minutosSemSinal} min</Text>
          </View>
        ) : (
          <View style={styles.lateralLinha}>
            {lances && bloqueado && <Lock size={12} color={cores.slate500} />}
            <Text style={styles.lateral}>
              {!lances ? "Celular conectado" : bloqueado ? "Disponível no plano Pro" : "Toque na hora da jogada"}
            </Text>
          </View>
        )}
      </View>
      {lances && (
        <View style={styles.botoes}>
          {(["LANCE", "FALTA"] as const).map((categoria) => {
            const Icone = bloqueado ? Lock : categoria === "FALTA" ? Flag : Sparkles;
            const cor = bloqueado ? cores.slate400 : cores.dark;
            const rotulo = `Gravar ${rotuloLance(categoria)}`;
            return (
              <Pressable
                key={categoria}
                onPress={() => (bloqueado ? onBloqueado() : onMarcar(categoria))}
                disabled={desativado && !bloqueado}
                accessibilityRole="button"
                accessibilityLabel={bloqueado ? `${rotulo}: disponível no plano Pro` : rotulo}
                style={({ pressed }) => [
                  styles.botao,
                  bloqueado ? styles.botaoFree : styles.botaoPro,
                  pressed && (bloqueado ? styles.botaoFreePressionado : styles.botaoProPressionado),
                  desativado && !bloqueado && styles.botaoOff,
                ]}
              >
                <Icone size={14} color={cor} />
                <Text style={[styles.botaoTexto, { color: cor }]}>{rotulo}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  secao: { gap: 6 },
  tituloLinha: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  titulo: { flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 0 },
  ponto: { width: 6, height: 6, borderRadius: 3 },
  pontoOk: { backgroundColor: "#34d399" },
  pontoAlerta: { backgroundColor: cores.ambar },
  selo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 1,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: cores.ambarBorda,
    backgroundColor: cores.ambarFundo,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  seloTexto: { flexShrink: 1, textAlign: "right", fontSize: 11, lineHeight: 14, fontWeight: "600", color: cores.ambar },
  lateralLinha: { flexDirection: "row", alignItems: "center", gap: 4, flexShrink: 1 },
  lateral: { flexShrink: 1, textAlign: "right", fontSize: 11, lineHeight: 14, color: cores.slate500 },
  botoes: { flexDirection: "row", gap: 8 },
  botao: {
    flex: 1,
    height: 36,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: raio.campo,
  },
  botaoFree: {
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    backgroundColor: "rgba(255, 255, 255, 0.04)",
  },
  botaoPro: { backgroundColor: cores.orange },
  botaoFreePressionado: { backgroundColor: "rgba(255, 255, 255, 0.07)" },
  botaoProPressionado: { backgroundColor: "#ffa23f" },
  botaoOff: { opacity: 0.5 },
  botaoTexto: { fontSize: 13, fontWeight: "700" },
});
