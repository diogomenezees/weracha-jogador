import { useEffect, useState } from "react";
import { Animated, Easing, Modal, Pressable, StyleSheet, View } from "react-native";
import { BlurView } from "expo-blur";

import { cores, raio } from "@/tema";
import { useBlurTarget } from "@/ui/BlurTarget";
import { CircleAlert, RotateCcw, X, type LucideIcon } from "@/ui/Icone";
import { Text } from "@/ui/Texto";

// Modal de erro da assinatura (assinar, restaurar, patrocinar). Par do
// ModalCelebracao, no vermelho: o cartão entra com mola, o ícone dá uma
// tremidinha de "não deu" num círculo vermelho, texto curto e dois botões:
// "Tentar de novo" (refaz a ação) e "Agora não".

export function ModalErro({
  aberto,
  eyebrow,
  titulo,
  texto,
  Icone = CircleAlert,
  onTentarDeNovo,
  onFechar,
}: {
  aberto: boolean;
  eyebrow: string;
  titulo: string;
  texto: string;
  Icone?: LucideIcon;
  onTentarDeNovo?: () => void;
  onFechar: () => void;
}) {
  const blurTarget = useBlurTarget();
  const [entrada] = useState(() => new Animated.Value(0));
  const [tremida] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!aberto) return;
    entrada.setValue(0);
    tremida.setValue(0);
    const anim = Animated.parallel([
      Animated.spring(entrada, { toValue: 1, friction: 7, tension: 80, useNativeDriver: true }),
      Animated.sequence([
        Animated.delay(180),
        Animated.timing(tremida, {
          toValue: 1,
          duration: 520,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      ]),
    ]);
    anim.start();
    return () => anim.stop();
  }, [aberto, entrada, tremida]);

  const escala = entrada.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] });
  const deslocamento = tremida.interpolate({
    inputRange: [0, 0.15, 0.3, 0.45, 0.6, 0.75, 1],
    outputRange: [0, -9, 8, -6, 5, -2, 0],
  });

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
        <Animated.View style={[styles.cartao, { opacity: entrada, transform: [{ scale: escala }] }]}>
          <View style={styles.faixa} />
          <Animated.View style={[styles.iconeHalo, { transform: [{ translateX: deslocamento }] }]}>
            <View style={styles.iconeCirculo}>
              <Icone size={30} color={cores.branco} />
            </View>
          </Animated.View>

          <Text style={styles.eyebrow}>{eyebrow.toUpperCase()}</Text>
          <Text style={styles.titulo}>{titulo}</Text>
          <Text style={styles.texto}>{texto}</Text>

          {onTentarDeNovo && (
            <Pressable
              onPress={onTentarDeNovo}
              style={({ pressed }) => [styles.botao, pressed && styles.pressionado]}
            >
              <RotateCcw size={16} color={cores.branco} />
              <Text style={styles.botaoTexto}>Tentar de novo</Text>
            </Pressable>
          )}
          <Pressable onPress={onFechar} hitSlop={6} style={styles.secundario}>
            <Text style={styles.secundarioTexto}>{onTentarDeNovo ? "Agora não" : "Fechar"}</Text>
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

const VERMELHO = "#ef4444";

const styles = StyleSheet.create({
  fundo: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24 },
  cartao: {
    width: "100%",
    maxWidth: 360,
    alignItems: "center",
    overflow: "hidden",
    backgroundColor: cores.dark,
    borderRadius: raio.card,
    borderWidth: 1,
    borderColor: cores.erroBorda,
    paddingTop: 30,
    paddingBottom: 18,
    paddingHorizontal: 22,
  },
  // Faixa vermelha no topo do cartão.
  faixa: { position: "absolute", top: 0, left: 0, right: 0, height: 4, backgroundColor: VERMELHO },
  iconeHalo: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: cores.erroFundo,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  iconeCirculo: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: VERMELHO,
    alignItems: "center",
    justifyContent: "center",
  },
  eyebrow: { color: cores.erroTexto, fontSize: 11, fontWeight: "600", letterSpacing: 1.5 },
  titulo: {
    color: cores.branco,
    fontSize: 22,
    fontWeight: "700",
    textAlign: "center",
    marginTop: 6,
  },
  texto: {
    color: cores.slate300,
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    marginTop: 8,
  },
  botao: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    alignSelf: "stretch",
    height: 48,
    marginTop: 22,
    borderRadius: raio.campo,
    backgroundColor: VERMELHO,
  },
  pressionado: { opacity: 0.85 },
  botaoTexto: { color: cores.branco, fontSize: 15, fontWeight: "700" },
  secundario: { marginTop: 12, paddingVertical: 4 },
  secundarioTexto: { color: cores.slate400, fontSize: 14 },
  fechar: { position: "absolute", top: 14, right: 14 },
});
