import { useEffect, useState } from "react";
import { StyleSheet } from "react-native";

import { buscarPlanoDoGrupo } from "@/api/grupos";
import { SeloPro } from "@/assinatura/ui";
import type { EstadoProGrupo } from "@/contrato/tipos";
import { useSessao } from "@/sessao/contexto";

// Selo PRO/FREE compacto ao lado do título das sub-telas do grupo que não carregam a
// tela do grupo inteira (Artilheiros, Resenha, Enquetes, Indicadores, Nota da
// galera). Busca só o plano em GET /api/v1/grupos/{id}/plano; falha (ou site
// anterior à rota) só não mostra o selo. Desde 2026-11-30, pra deixar claro em toda
// tela do grupo se ele é Free. Espelha components/selo-pro-do-grupo.tsx do site.
export function SeloProDoGrupo({ grupoId }: { grupoId: string }) {
  const { estado, chamarApi } = useSessao();
  const [pro, setPro] = useState<EstadoProGrupo | null>(null);
  useEffect(() => {
    let vivo = true;
    buscarPlanoDoGrupo(chamarApi, grupoId)
      .then((r) => {
        if (vivo) setPro(r.pro);
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [chamarApi, grupoId]);
  const meuId = estado.fase === "logado" ? estado.jogador.id : undefined;
  return <SeloPro pro={pro} meuId={meuId} style={styles.selo} compacto />;
}

const styles = StyleSheet.create({
  selo: { alignSelf: "center", flexShrink: 0 },
});
