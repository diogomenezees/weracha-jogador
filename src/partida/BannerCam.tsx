import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { ModalConectarCam } from "@/cam/ModalConectarCam";
import { Eyebrow } from "@/partida/ui";
import { Text } from "@/ui/Texto";
import { QrCode, Video } from "@/ui/Icone";
import { cores, raio } from "@/tema";

// Banner pequeno do We Racha Cam, com título de seção "We Racha Cam": no fim da
// lista de times (Times sorteados, depois de confirmados) e no rodapé da lista de
// artilheiros do Ao vivo, quando
// nenhuma câmera está gravando. Quem decide se aparece é o site
// (`mostrarBannerCam`, chave "Cobrança do Pro" do /admin). Desde 2026-11-30 abre o
// QR Code de "Conectar o We Racha Cam" (antes abria o ModalComoGravar, que continua
// no atalho "Gravar gols" da tela do grupo). Sem citar Android: no iPhone vale a
// regra 2.3.10 da App Store. Espelho de components/banner-cam.tsx do site.
export function BannerCam() {
  const [aberto, setAberto] = useState(false);
  return (
    <View style={styles.secao}>
      {/* Título de seção, no mesmo estilo de "Vão jogar agora" / "Lista de artilheiros". */}
      <Eyebrow>We Racha Cam</Eyebrow>
      <Pressable
        style={({ pressed }) => [styles.banner, pressed && styles.pressionado]}
        onPress={() => setAberto(true)}
        accessibilityRole="button"
        accessibilityLabel="Conectar o We Racha Cam com QR Code"
      >
        <Video size={16} color={cores.orange} />
        <View style={styles.textos}>
          <Text style={styles.titulo}>Grave os gols do racha</Text>
          <Text style={styles.texto}>Conecte o We Racha Cam no celular do tripé.</Text>
        </View>
        <QrCode size={20} color={cores.slate400} />
      </Pressable>
      <ModalConectarCam aberto={aberto} onFechar={() => setAberto(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  secao: { gap: 8, marginTop: 8 },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: raio.card,
    borderWidth: 1,
    borderColor: "rgba(31, 179, 163, 0.2)",
    backgroundColor: "rgba(255, 255, 255, 0.04)",
  },
  pressionado: { backgroundColor: "rgba(255, 255, 255, 0.07)" },
  textos: { flex: 1, minWidth: 0, gap: 1 },
  titulo: { fontSize: 14, fontWeight: "600", color: cores.branco },
  texto: { fontSize: 12, lineHeight: 16, color: cores.slate400 },
});
