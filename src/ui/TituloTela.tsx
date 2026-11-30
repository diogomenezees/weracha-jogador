import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { Text } from "@/ui/Texto";
import type { LucideIcon } from "@/ui/Icone";
import { cores } from "@/tema";

// Título de tela no padrão do site: `<h1 class="flex items-center gap-2">` com um
// ícone lucide à esquerda (ex.: BarChart3 em Enquetes, Goal em Artilheiros).
// `aoLado`: algo colado à direita do título (ex.: SeloProDoGrupo, desde 2026-11-30).
export function TituloTela({
  Icone,
  children,
  aoLado,
}: {
  Icone?: LucideIcon;
  children: string;
  aoLado?: ReactNode;
}) {
  return (
    <View style={styles.linha}>
      {Icone ? <Icone size={20} color={cores.branco} /> : null}
      <Text style={styles.h1}>{children}</Text>
      {aoLado}
    </View>
  );
}

const styles = StyleSheet.create({
  linha: { flexDirection: "row", alignItems: "center", gap: 8 },
  h1: { fontSize: 24, lineHeight: 26, fontWeight: "700", color: cores.branco },
});
