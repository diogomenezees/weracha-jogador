import { Linking, Platform, Pressable, Share, StyleSheet, View } from "react-native";

import { abrirNoNavegador, URL_PAGINA_CAM } from "@/config/links";
import { ModalCartao } from "@/grupo/modais";
import { CAM_PLAY_STORE_URL } from "@/partida/lances";
import { cores, raio } from "@/tema";
import { Download, ExternalLink, Send, Video } from "@/ui/Icone";
import { Text } from "@/ui/Texto";

// "Grave os gols do racha": explica o We Racha Cam, que é OUTRO app, num celular
// separado no tripé (um por grupo basta). Abre pelo atalho "Gravar gols" da tela do
// grupo e pelo banner do Cam (Ao vivo / Times sorteados). Só aparece com a chave
// "Cobrança do Pro" do /admin ligada (`divulgarCam` / `mostrarBannerCam`).
//
// O Cam só existe pra Android. No iPhone o texto NÃO cita Android nem Google Play
// (regra 2.3.10 da App Store: nada de outras plataformas dentro do app): os passos
// falam de "um celular" e o botão abre a página weracha.app/cam, que explica o resto.
// Espelha a página app/cam/page.tsx do site.

const IOS = Platform.OS === "ios";

const PASSOS = IOS
  ? [
      "Separe um celular só pra gravar, pode ser um aparelho antigo, e instale nele o We Racha Cam.",
      "Entre com a sua conta do We Racha, deixe o celular no tripé, de frente pra quadra, e toque em GRAVAR. Libera 30 min antes do jogo.",
      "Marque os gols no Ao vivo. Cada gol vira replay pra galera assistir.",
    ]
  : [
      "Separe um celular Android, pode ser um antigo parado na gaveta, e instale o We Racha Cam.",
      "Entre com a sua conta do We Racha, deixe o celular no tripé, de frente pra quadra, e toque em GRAVAR. Libera 30 min antes do jogo.",
      "Marque os gols no Ao vivo. Cada gol vira replay pra galera assistir.",
    ];

const NOTA = IOS
  ? "Um celular por grupo basta. Quem joga não precisa instalar nada além deste app."
  : "Um celular por grupo basta. Quem joga, de Android ou iPhone, não precisa instalar nada além deste app.";

export function ModalComoGravar({ aberto, onFechar }: { aberto: boolean; onFechar: () => void }) {
  async function enviarLink() {
    try {
      await Share.share({
        message: `Bora gravar os gols do racha? Veja como funciona o We Racha Cam: ${URL_PAGINA_CAM}`,
      });
    } catch {
      // Cancelou ou o sistema não abriu o compartilhar: nada a fazer.
    }
  }

  return (
    <ModalCartao aberto={aberto} onFechar={onFechar}>
      <View style={styles.eyebrowLinha}>
        <Video size={16} color={cores.teal} />
        <Text style={styles.eyebrow}>We Racha Cam</Text>
      </View>
      <Text style={styles.titulo}>Grave os gols do racha</Text>
      <Text style={styles.descricao}>
        O We Racha Cam é o app que grava o jogo. Ele fica num celular separado, preso no tripé.
      </Text>

      <View style={styles.passos}>
        {PASSOS.map((passo, i) => (
          <View key={i} style={styles.passo}>
            <View style={styles.numero}>
              <Text style={styles.numeroTexto}>{i + 1}</Text>
            </View>
            <Text style={styles.passoTexto}>{passo}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.nota}>{NOTA}</Text>

      <View style={styles.acoes}>
        {IOS ? (
          <Pressable
            style={({ pressed }) => [styles.btnPrimario, pressed && styles.pressionado]}
            onPress={() => abrirNoNavegador(URL_PAGINA_CAM)}
            accessibilityRole="link"
          >
            <ExternalLink size={16} color={cores.dark} />
            <Text style={styles.btnPrimarioTexto}>Como funciona</Text>
          </Pressable>
        ) : (
          <Pressable
            style={({ pressed }) => [styles.btnPrimario, pressed && styles.pressionado]}
            onPress={() => void Linking.openURL(CAM_PLAY_STORE_URL).catch(() => {})}
            accessibilityRole="link"
            accessibilityLabel="Baixar o We Racha Cam na Google Play"
          >
            <Download size={16} color={cores.dark} />
            <Text style={styles.btnPrimarioTexto}>Baixar na Google Play</Text>
          </Pressable>
        )}
        <Pressable
          style={({ pressed }) => [styles.btnSecundario, pressed && styles.pressionado]}
          onPress={() => void enviarLink()}
          accessibilityRole="button"
        >
          <Send size={16} color={cores.slate200} />
          <Text style={styles.btnSecundarioTexto}>Enviar o link pra galera</Text>
        </Pressable>
      </View>
    </ModalCartao>
  );
}

const styles = StyleSheet.create({
  eyebrowLinha: { flexDirection: "row", alignItems: "center", gap: 6, paddingRight: 32 },
  eyebrow: {
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 1,
    textTransform: "uppercase",
    color: cores.teal,
  },
  titulo: { fontSize: 18, fontWeight: "700", color: cores.branco },
  descricao: { fontSize: 13, lineHeight: 19, color: cores.slate400 },
  passos: { gap: 10, marginTop: 4 },
  passo: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  numero: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "rgba(31, 179, 163, 0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  numeroTexto: { fontSize: 12, fontWeight: "700", color: cores.teal },
  passoTexto: { flex: 1, fontSize: 13, lineHeight: 19, color: cores.slate200 },
  nota: {
    fontSize: 12,
    lineHeight: 17,
    color: cores.slate400,
    padding: 10,
    borderRadius: raio.campo,
    backgroundColor: "rgba(255, 255, 255, 0.04)",
  },
  acoes: { gap: 8, marginTop: 4 },
  btnPrimario: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 46,
    borderRadius: raio.campo,
    backgroundColor: cores.orange,
  },
  btnPrimarioTexto: { fontSize: 14, fontWeight: "700", color: cores.dark },
  btnSecundario: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 46,
    borderRadius: raio.campo,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.12)",
  },
  btnSecundarioTexto: { fontSize: 14, fontWeight: "600", color: cores.slate200 },
  pressionado: { opacity: 0.85 },
});
