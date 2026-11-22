import type { CategoriaLance } from "@/contrato/tipos";

// Rótulos dos replays tipo LANCE, que vêm de dois botões da tela ao vivo:
// "Lance" e "Falta". Sem categoria (pedido antigo, site antigo) é Lance.
// Espelho de weracha-site/lib/lances.ts.
export function rotuloLance(categoria: CategoriaLance | null | undefined): string {
  return categoria === "FALTA" ? "Falta" : "Lance";
}

// Prefixo do arquivo baixado ("weracha-falta-...mp4").
export function prefixoArquivoReplay(
  tipo: "GOL" | "LANCE",
  categoria?: CategoriaLance | null
): "gol" | "lance" | "falta" {
  if (tipo !== "LANCE") return "gol";
  return categoria === "FALTA" ? "falta" : "lance";
}

// We Racha Cam na Google Play (só Android). O banner que aponta pra cá só aparece
// com a chave "Banner do We Racha Cam" ligada no /admin do site.
export const CAM_PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.weracha.cam";
