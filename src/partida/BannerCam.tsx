import { Linking, Pressable, StyleSheet, View } from "react-native";

import { Text } from "@/ui/Texto";
import { Download, Video } from "@/ui/Icone";
import { CAM_PLAY_STORE_URL } from "@/partida/lances";
import { cores, raio } from "@/tema";

// Convite pra baixar o We Racha Cam nas telas "Ao vivo" e "Times sorteados" (depois
// de confirmados), quando nenhuma câmera está gravando (Free e Pro). Quem decide se
// aparece é o site (`mostrarBannerCam`, chave do /admin). Espelho de
// components/banner-cam.tsx do site.
export function BannerCam() {
  return (
    <Pressable
      style={({ pressed }) => [styles.banner, pressed && styles.pressionado]}
      onPress={() => void Linking.openURL(CAM_PLAY_STORE_URL).catch(() => {})}
      accessibilityRole="link"
      accessibilityLabel="Baixar o We Racha Cam na Google Play"
    >
      <Video size={20} color={cores.orange} />
      <View style={styles.textos}>
        <Text style={styles.titulo}>Grave os gols do racha</Text>
        <Text style={styles.texto}>
          Baixe o We Racha Cam num celular Android, deixe no tripé e cada gol marcado vira
          replay.
        </Text>
      </View>
      <Download size={16} color={cores.slate500} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: raio.card,
    borderWidth: 1,
    borderColor: "rgba(31, 179, 163, 0.2)",
    backgroundColor: "rgba(255, 255, 255, 0.04)",
  },
  pressionado: { backgroundColor: "rgba(255, 255, 255, 0.07)" },
  textos: { flex: 1, minWidth: 0, gap: 2 },
  titulo: { fontSize: 14, fontWeight: "600", color: cores.branco },
  texto: { fontSize: 12, lineHeight: 16, color: cores.slate400 },
});
