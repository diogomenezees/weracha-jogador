import { useEffect, useState } from "react";

import { buscarCampanhasNoAr } from "@/api/parceiros";
import { bannerDoFeedDepoisDe, type BannerDoFeed as Banner } from "@/contrato/bannersDoFeed";
import type { CampanhaNoAr } from "@/contrato/tipos";
import { BannerCampanha } from "@/resenha/BannerCampanha";
import { BannerExpiracao } from "@/resenha/BannerExpiracao";
import { BannerInstagram } from "@/resenha/BannerInstagram";
import { useSessao } from "@/sessao/contexto";

// Espelha weracha-site/components/banner-do-feed.tsx.
//
// Campanhas no ar, buscadas uma vez por tela (na ordem do /admin/campanhas,
// fixa enquanto a tela está aberta). Falha vira lista vazia: campanha é extra,
// não pode derrubar o feed, e sem campanha os espaços ficam com o Instagram.
export function useCampanhasNoAr(): CampanhaNoAr[] {
  const { chamarApi } = useSessao();
  const [campanhas, setCampanhas] = useState<CampanhaNoAr[]>([]);
  useEffect(() => {
    let vivo = true;
    buscarCampanhasNoAr(chamarApi)
      .then((lista) => {
        if (vivo) setCampanhas(lista);
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [chamarApi]);
  return campanhas;
}

// Desenha o banner escolhido por bannerDoFeedDepoisDe (src/contrato/bannersDoFeed.ts).
export function BannerDoFeed({ banner, campanhas }: { banner: Banner; campanhas: CampanhaNoAr[] }) {
  if (banner.tipo === "campanha") {
    const campanha = campanhas[banner.campanha];
    return campanha ? <BannerCampanha campanha={campanha} /> : null;
  }
  if (banner.tipo === "expiracao") return <BannerExpiracao />;
  return <BannerInstagram mensagem={banner.mensagem} />;
}

// bannerDoFeedDepoisDe com a lista inteira do GET /api/v1/campanhas.
export function bannerDaLista(
  indice: number,
  totalCarregado: number,
  listaCompleta: boolean,
  campanhas: CampanhaNoAr[],
  comAvisoExpiracao = true
): Banner | null {
  return bannerDoFeedDepoisDe(indice, totalCarregado, listaCompleta, campanhas.length, comAvisoExpiracao);
}
