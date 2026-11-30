import { useState } from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";

import { ModalComoGravar } from "@/cam/ModalComoGravar";
import { Text } from "@/ui/Texto";
import { ChevronRight, Video } from "@/ui/Icone";
import { cores, raio } from "@/tema";

// Convite pro We Racha Cam nas telas "Ao vivo" e "Times sorteados" (depois de
// confirmados), quando nenhuma câmera está gravando (Free e Pro). Quem decide se
// aparece é o site (`mostrarBannerCam`, chave "Cobrança do Pro" do
// /admin). Tocar abre o "Grave os gols do racha" (ModalComoGravar), que explica que
// é outro app num celular separado e tem o botão da loja (Android) ou da página do
// site (iPhone, sem citar outra plataforma: regra da App Store). Espelho de
// components/banner-cam.tsx do site.
export function BannerCam() {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <Pressable
        style={({ pressed }) => [styles.banner, pressed && styles.pressionado]}
        onPress={() => setAberto(true)}
        accessibilityRole="button"
        accessibilityLabel="Como gravar os gols com o We Racha Cam"
      >
        <Video size={20} color={cores.orange} />
        <View style={styles.textos}>
          <Text style={styles.titulo}>Grave os gols do racha</Text>
          <Text style={styles.texto}>
            {Platform.OS === "ios"
              ? "Um celular no tripé com o We Racha Cam e cada gol marcado vira replay. Um por grupo basta."
              : "Um celular Android no tripé com o We Racha Cam e cada gol marcado vira replay. Pode ser um antigo."}
          </Text>
        </View>
        <ChevronRight size={16} color={cores.slate500} />
      </Pressable>
      <ModalComoGravar aberto={aberto} onFechar={() => setAberto(false)} />
    </>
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
