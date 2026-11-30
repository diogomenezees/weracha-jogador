import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, View } from "react-native";

import {
  conteudoQrCam,
  gerarCodigoLoginCam,
  situacaoCodigoLoginCam,
  type CodigoLoginCam,
} from "@/api/cam";
import { abrirNoNavegador, PRODUCAO_URL, URL_PAGINA_CAM } from "@/config/links";
import { ModalCartao } from "@/grupo/modais";
import { CAM_PLAY_STORE_URL } from "@/partida/lances";
import { useSessao } from "@/sessao/contexto";
import { cores, raio } from "@/tema";
import { CircleCheck, RefreshCw, Video } from "@/ui/Icone";
import { QrCode } from "@/ui/QrCode";
import { Text } from "@/ui/Texto";

// "Conectar o We Racha Cam" (menu do Ao vivo e dos Times sorteados): mostra um QR
// Code que o Cam lê na tela de entrada ("Entrar com QR Code") pra logar na conta
// de quem abriu este modal, sem digitar telefone e senha no celular do tripé. O
// código é de uso único e vence em 2 minutos; vencido, o modal pede outro sozinho.
// Enquanto aberto, consulta o código a cada 2s e, quando um Cam o usa, troca o QR
// por "Cam conectado" (se não foi o Cam da pessoa, ela fica sabendo na hora).
// Espelho do DialogConectarCam do site.
//
// Texto sem citar Android nem Google Play: no iPhone vale a regra 2.3.10 da App
// Store (ver ModalComoGravar).
export function ModalConectarCam({ aberto, onFechar }: { aberto: boolean; onFechar: () => void }) {
  return (
    <ModalCartao aberto={aberto} onFechar={onFechar}>
      {/* Montado só enquanto aberto: cada abertura pede um código novo. */}
      {aberto && <Conteudo onFechar={onFechar} />}
    </ModalCartao>
  );
}

function Conteudo({ onFechar }: { onFechar: () => void }) {
  const { chamarApi } = useSessao();
  const [codigo, setCodigo] = useState<CodigoLoginCam | null>(null);
  const [erro, setErro] = useState(false);
  const [restante, setRestante] = useState(0);
  const [conectado, setConectado] = useState(false);

  // Só mexe no estado depois da resposta (nunca síncrono dentro do effect).
  const pedir = useCallback(() => {
    gerarCodigoLoginCam(chamarApi)
      .then((c) => {
        setErro(false);
        setCodigo(c);
        setRestante(c.validadeSegundos);
      })
      .catch(() => setErro(true));
  }, [chamarApi]);

  useEffect(() => {
    pedir();
  }, [pedir]);

  // Acompanha o código: usado por um Cam, mostra "Cam conectado" e para tudo.
  useEffect(() => {
    if (!codigo || conectado) return;
    const t = setInterval(() => {
      situacaoCodigoLoginCam(chamarApi, codigo.id)
        .then((s) => {
          if (s.usado) setConectado(true);
        })
        .catch(() => {});
    }, 2000);
    return () => clearInterval(t);
  }, [codigo, conectado, chamarApi]);

  // Contagem regressiva; zerou, pede outro código (o QR troca sozinho).
  useEffect(() => {
    if (!codigo || conectado) return;
    const fim = new Date(codigo.expiraEm).getTime();
    const t = setInterval(() => {
      const s = Math.max(0, Math.round((fim - Date.now()) / 1000));
      setRestante(s);
      if (s === 0) {
        clearInterval(t);
        pedir();
      }
    }, 1000);
    return () => clearInterval(t);
  }, [codigo, conectado, pedir]);

  // Leva pro Cam na loja: Android direto pra Play; no iPhone a página weracha.app/cam
  // (regra 2.3.10 da App Store, nada de outra plataforma aqui).
  function abrirLoja() {
    if (Platform.OS === "ios") abrirNoNavegador(URL_PAGINA_CAM);
    else void Linking.openURL(CAM_PLAY_STORE_URL).catch(() => {});
  }

  if (conectado) {
    return (
      <>
        <View style={styles.eyebrowLinha}>
          <CircleCheck size={14} color={cores.teal} />
          <Text style={styles.eyebrow}>We Racha Cam</Text>
        </View>
        <Text style={styles.titulo}>Cam conectado</Text>
        <Text style={styles.descricao}>O We Racha Cam entrou com a sua conta. Já dá pra gravar.</Text>
        <Text style={styles.aviso}>
          Não foi o seu Cam que leu o QR Code? Troque sua senha em{" "}
          <Text
            style={styles.linkAviso}
            accessibilityRole="link"
            onPress={() => abrirNoNavegador(`${PRODUCAO_URL}/esqueci-senha`)}
          >
            Esqueci a senha
          </Text>
          . Isso desconecta todos os aparelhos da sua conta.
        </Text>
        <Pressable style={({ pressed }) => [styles.botao, pressed && { opacity: 0.85 }]} onPress={onFechar}>
          <Text style={styles.botaoTexto}>Fechar</Text>
        </Pressable>
      </>
    );
  }

  const mm = Math.floor(restante / 60);
  const ss = String(restante % 60).padStart(2, "0");

  return (
    <>
      <View style={styles.eyebrowLinha}>
        <Video size={14} color={cores.teal} />
        <Text style={styles.eyebrow}>We Racha Cam</Text>
      </View>
      <Text style={styles.titulo}>Conectar o We Racha Cam</Text>
      <Text style={styles.descricao}>
        No celular do tripé, abra o{" "}
        <Text style={styles.linkNome} accessibilityRole="link" onPress={abrirLoja}>
          We Racha Cam
        </Text>
        , toque em{" "}
        <Text style={styles.destaque}>Entrar com QR Code</Text> e aponte pra esta tela. Ele entra
        com a sua conta.
      </Text>

      <View style={styles.areaQr}>
        {erro ? (
          <Text style={styles.descricao}>Não deu pra gerar o QR Code agora.</Text>
        ) : codigo ? (
          <QrCode
            valor={conteudoQrCam(codigo.codigo)}
            tamanho={240}
            rotulo="QR Code pra entrar no We Racha Cam"
          />
        ) : (
          <ActivityIndicator color={cores.slate400} />
        )}
      </View>

      {codigo && !erro && (
        <Text style={styles.validade}>
          Vale por {mm}:{ss} e só uma vez. Não mostre pra quem não vai usar o seu Cam.
        </Text>
      )}

      {/* Quem ainda não baixou: Android vai direto pra loja; no iPhone abre a página
          weracha.app/cam (regra 2.3.10 da App Store, nada de outra plataforma aqui). */}
      <Text
        style={styles.linkBaixar}
        accessibilityRole="link"
        onPress={abrirLoja}
      >
        Ainda não tem o We Racha Cam? Veja como baixar
      </Text>

      <Pressable
        style={({ pressed }) => [styles.botao, pressed && { opacity: 0.85 }]}
        onPress={() => (erro ? pedir() : onFechar())}
      >
        {erro && <RefreshCw size={16} color={cores.dark} />}
        <Text style={styles.botaoTexto}>{erro ? "Tentar de novo" : "Fechar"}</Text>
      </Pressable>
    </>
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
  linkNome: { fontWeight: "700", color: cores.teal, textDecorationLine: "underline" },
  destaque: { fontWeight: "700", color: cores.slate200 },
  areaQr: {
    minHeight: 250,
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 6,
  },
  linkBaixar: {
    fontSize: 12,
    color: cores.teal,
    textAlign: "center",
    textDecorationLine: "underline",
  },
  aviso: {
    fontSize: 12,
    lineHeight: 17,
    color: cores.slate400,
    padding: 10,
    borderRadius: raio.campo,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    backgroundColor: "rgba(255, 255, 255, 0.04)",
  },
  linkAviso: { color: cores.teal, textDecorationLine: "underline" },
  validade: { fontSize: 12, lineHeight: 17, color: cores.slate500, textAlign: "center" },
  botao: {
    flexDirection: "row",
    gap: 8,
    height: 46,
    borderRadius: raio.campo,
    backgroundColor: cores.orange,
    alignItems: "center",
    justifyContent: "center",
  },
  botaoTexto: { fontSize: 14, fontWeight: "700", color: cores.dark },
});
