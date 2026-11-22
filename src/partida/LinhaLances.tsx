import { Pressable, StyleSheet, View } from "react-native";

import { Text } from "@/ui/Texto";
import { Flag, Lock, Sparkles } from "@/ui/Icone";
import { rotuloLance } from "@/partida/lances";
import { Eyebrow } from "@/partida/ui";
import type { CategoriaLance } from "@/contrato/tipos";
import { cores, raio } from "@/tema";

// Seção "Câmera gravando" da tela "Ao vivo": título + "Gravar Lance" e "Gravar
// Falta", dois botões finos. No grupo Free ficam cinza com cadeado e qualquer toque
// abre o aviso do Pro (`onBloqueado`). Espelho do site
// (weracha-site/app/grupos/[id]/partidas/[partidaId]/ao-vivo/page.tsx).
export function LinhaLances({
  bloqueado,
  desativado,
  onMarcar,
  onBloqueado,
}: {
  bloqueado: boolean;
  desativado: boolean;
  onMarcar: (categoria: CategoriaLance) => void;
  onBloqueado: () => void;
}) {
  return (
    <View style={styles.secao}>
      {/* Título da seção, no estilo do "Lista de artilheiros", com um texto cinza
          discreto à direita (igual ao lateral dos títulos do painel). */}
      <View style={styles.tituloLinha}>
        <View style={styles.titulo}>
          <View style={styles.pontoGravando} />
          <Eyebrow>Câmera gravando</Eyebrow>
        </View>
        <Text style={styles.lateral}>
          {bloqueado ? "Disponível no plano Pro" : "Toque na hora da jogada"}
        </Text>
      </View>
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
    </View>
  );
}

const styles = StyleSheet.create({
  secao: { gap: 6 },
  tituloLinha: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  titulo: { flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 0 },
  pontoGravando: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#ef4444" },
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
