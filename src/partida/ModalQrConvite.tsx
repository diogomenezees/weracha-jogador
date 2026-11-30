import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";

import { ModalCartao } from "@/grupo/modais";
import { cores, raio } from "@/tema";
import { QrCode as IconeQr } from "@/ui/Icone";
import { QrCode } from "@/ui/QrCode";
import { Text } from "@/ui/Texto";

// QR Code do link de convite com ?partida= (o mesmo que o "Compartilhar" do
// check-in manda), pra quem chegou no racha sem o app: aponta a câmera do
// celular, cai no convite do site, faz o cadastro já entrando no grupo e vai
// direto pro check-in da partida. Espelho do DialogQrConvite do site.
//
// `link`: undefined = ainda buscando o convite; null = falhou.
export function ModalQrConvite({
  aberto,
  onFechar,
  link,
  grupoNome,
}: {
  aberto: boolean;
  onFechar: () => void;
  link: string | null | undefined;
  grupoNome: string;
}) {
  return (
    <ModalCartao aberto={aberto} onFechar={onFechar}>
      <View style={styles.eyebrowLinha}>
        <IconeQr size={14} color={cores.teal} />
        <Text style={styles.eyebrow}>Convite</Text>
      </View>
      <Text style={styles.titulo}>Aponte a câmera pro QR Code</Text>
      <Text style={styles.descricao}>
        Quem ainda não tem conta faz o cadastro, entra no grupo {grupoNome} e já confirma presença
        nesta partida.
      </Text>

      <View style={styles.areaQr}>
        {link ? (
          <QrCode valor={link} tamanho={240} rotulo="QR Code do convite pro grupo" />
        ) : link === null ? (
          <Text style={styles.descricao}>
            Não deu pra gerar o convite agora. Tente de novo em instantes.
          </Text>
        ) : (
          <ActivityIndicator color={cores.slate400} />
        )}
      </View>

      <Pressable
        style={({ pressed }) => [styles.botao, pressed && { opacity: 0.85 }]}
        onPress={onFechar}
      >
        <Text style={styles.botaoTexto}>Fechar</Text>
      </Pressable>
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
  descricao: { fontSize: 13, lineHeight: 19, color: cores.slate400, textAlign: "left" },
  areaQr: {
    minHeight: 250,
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 6,
  },
  botao: {
    height: 46,
    borderRadius: raio.campo,
    backgroundColor: cores.orange,
    alignItems: "center",
    justifyContent: "center",
  },
  botaoTexto: { fontSize: 14, fontWeight: "700", color: cores.dark },
});
