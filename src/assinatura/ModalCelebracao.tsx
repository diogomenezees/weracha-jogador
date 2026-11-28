import { useEffect, useMemo, useState } from "react";
import { Animated, Easing, Modal, Pressable, StyleSheet, View } from "react-native";
import { BlurView } from "expo-blur";

import { cores, raio } from "@/tema";
import { useBlurTarget } from "@/ui/BlurTarget";
import { Crown, X, type LucideIcon } from "@/ui/Icone";
import { Text } from "@/ui/Texto";

// Modal de comemoração da assinatura (virou Pro, patrocinou um grupo, Pro
// restaurado). Mais vivo que o ModalAviso: o cartão entra com mola, o ícone
// pulsa num círculo laranja e uma chuva de emoji explode atrás dele, no mesmo
// espírito da Comemoracao do gol (src/partida/Comemoracao.tsx). Texto curto, em
// passos, e um botão que leva pro próximo passo em vez de "Entendi".

const N_PARTICULAS = 16;

type Particula = { emoji: string; tx: number; ty: number; giro: number };

function gerarParticulas(emojis: string[]): Particula[] {
  return Array.from({ length: N_PARTICULAS }, (_, i) => {
    const angulo = (Math.PI * 2 * i) / N_PARTICULAS + Math.random() * 0.35;
    const distancia = 90 + Math.random() * 90;
    return {
      emoji: emojis[i % emojis.length],
      tx: Math.cos(angulo) * distancia,
      ty: Math.sin(angulo) * distancia * 0.8 - 30,
      giro: (Math.random() - 0.5) * 120,
    };
  });
}

export type Passo = { Icone: LucideIcon; texto: string };

export function ModalCelebracao({
  aberto,
  eyebrow,
  titulo,
  subtitulo,
  passos,
  Icone = Crown,
  emojis = ["🎉", "👑", "⚽", "🔥"],
  botaoLabel,
  onBotao,
  onFechar,
}: {
  aberto: boolean;
  eyebrow: string;
  titulo: string;
  subtitulo?: string;
  passos?: Passo[];
  Icone?: LucideIcon;
  emojis?: string[];
  botaoLabel: string;
  onBotao: () => void;
  onFechar: () => void;
}) {
  const blurTarget = useBlurTarget();
  // Sorteia de novo a cada abertura (o leque muda um pouco toda vez).
  const particulas = useMemo(
    () => (aberto ? gerarParticulas(emojis) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [aberto],
  );
  const [entrada] = useState(() => new Animated.Value(0));
  const [explosao] = useState(() => new Animated.Value(0));
  const [pulso] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!aberto) return;
    entrada.setValue(0);
    explosao.setValue(0);
    pulso.setValue(0);
    const anim = Animated.parallel([
      Animated.spring(entrada, {
        toValue: 1,
        friction: 6,
        tension: 70,
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.delay(120),
        Animated.timing(explosao, {
          toValue: 1,
          duration: 1300,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulso, { toValue: 1, duration: 900, useNativeDriver: true }),
          Animated.timing(pulso, { toValue: 0, duration: 900, useNativeDriver: true }),
        ]),
      ),
    ]);
    anim.start();
    return () => anim.stop();
  }, [aberto, entrada, explosao, pulso]);

  const escalaCartao = entrada.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] });
  const escalaIcone = pulso.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });
  const brilho = pulso.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.7] });

  return (
    <Modal visible={aberto} transparent animationType="fade" onRequestClose={onFechar}>
      <BlurView
        intensity={40}
        tint="dark"
        blurMethod="dimezisBlurView"
        blurTarget={blurTarget}
        style={styles.fundo}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onFechar} />
        <Animated.View
          style={[styles.cartao, { opacity: entrada, transform: [{ scale: escalaCartao }] }]}
        >
          <View style={styles.topo} pointerEvents="none">
            {particulas.map((p, i) => (
              <Animated.Text
                key={i}
                style={[
                  styles.particula,
                  {
                    opacity: explosao.interpolate({
                      inputRange: [0, 0.15, 0.75, 1],
                      outputRange: [0, 1, 1, 0],
                    }),
                    transform: [
                      { translateX: explosao.interpolate({ inputRange: [0, 1], outputRange: [0, p.tx] }) },
                      { translateY: explosao.interpolate({ inputRange: [0, 1], outputRange: [0, p.ty] }) },
                      {
                        rotate: explosao.interpolate({
                          inputRange: [0, 1],
                          outputRange: ["0deg", `${p.giro}deg`],
                        }),
                      },
                      { scale: explosao.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.4, 1.2, 0.9] }) },
                    ],
                  },
                ]}
              >
                {p.emoji}
              </Animated.Text>
            ))}
            <Animated.View style={[styles.halo, { opacity: brilho, transform: [{ scale: escalaIcone }] }]} />
            <Animated.View style={[styles.iconeCirculo, { transform: [{ scale: escalaIcone }] }]}>
              <Icone size={34} color={cores.dark} />
            </Animated.View>
          </View>

          <Text style={styles.eyebrow}>{eyebrow.toUpperCase()}</Text>
          <Text style={styles.titulo}>{titulo}</Text>
          {subtitulo ? <Text style={styles.subtitulo}>{subtitulo}</Text> : null}

          {passos && passos.length > 0 && (
            <View style={styles.passos}>
              {passos.map((p, i) => (
                <View key={p.texto} style={styles.passo}>
                  <View style={styles.passoNumero}>
                    <Text style={styles.passoNumeroTexto}>{i + 1}</Text>
                  </View>
                  <p.Icone size={16} color={cores.orange} />
                  <Text style={styles.passoTexto}>{p.texto}</Text>
                </View>
              ))}
            </View>
          )}

          <Pressable
            onPress={onBotao}
            style={({ pressed }) => [styles.botao, pressed && styles.botaoPressionado]}
          >
            <Text style={styles.botaoTexto}>{botaoLabel}</Text>
          </Pressable>

          <Pressable
            style={styles.fechar}
            onPress={onFechar}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Fechar"
          >
            <X size={16} color={cores.slate400} />
          </Pressable>
        </Animated.View>
      </BlurView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fundo: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24 },
  cartao: {
    width: "100%",
    maxWidth: 360,
    alignItems: "center",
    backgroundColor: cores.dark,
    borderRadius: raio.card,
    borderWidth: 1,
    borderColor: "rgba(242,140,30,0.45)",
    paddingTop: 28,
    paddingBottom: 22,
    paddingHorizontal: 22,
  },
  topo: { width: 96, height: 96, alignItems: "center", justifyContent: "center", marginBottom: 14 },
  halo: {
    position: "absolute",
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: cores.orange,
  },
  iconeCirculo: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: cores.orange,
    alignItems: "center",
    justifyContent: "center",
  },
  particula: { position: "absolute", fontSize: 22 },
  eyebrow: { color: cores.orange, fontSize: 11, fontWeight: "600", letterSpacing: 1.5 },
  titulo: {
    color: cores.branco,
    fontSize: 24,
    fontWeight: "700",
    textAlign: "center",
    marginTop: 6,
  },
  subtitulo: {
    color: cores.slate300,
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    marginTop: 8,
  },
  passos: { alignSelf: "stretch", gap: 10, marginTop: 20 },
  passo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "rgba(255,255,255,0.04)",
    borderRadius: raio.campo,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  passoNumero: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "rgba(242,140,30,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  passoNumeroTexto: { color: cores.orange, fontSize: 11, fontWeight: "700" },
  passoTexto: { color: cores.branco, fontSize: 14, flex: 1 },
  botao: {
    marginTop: 22,
    backgroundColor: cores.orange,
    borderRadius: 999,
    paddingVertical: 12,
    paddingHorizontal: 28,
  },
  botaoPressionado: { opacity: 0.85 },
  botaoTexto: { color: cores.dark, fontSize: 15, fontWeight: "700" },
  fechar: { position: "absolute", top: 12, right: 12 },
});
