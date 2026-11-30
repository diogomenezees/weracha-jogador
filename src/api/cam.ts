import type { OpcoesRequisicao } from "@/api/cliente";

type ChamarApi = <T>(caminho: string, opcoes?: OpcoesRequisicao) => Promise<T>;

export type CodigoLoginCam = {
  /** Hash do código (não serve pra logar): é o que se consulta pra saber se foi usado. */
  id: string;
  codigo: string;
  /** ISO. */
  expiraEm: string;
  validadeSegundos: number;
};

// GET /api/v1/cam/codigo-login/{id} — o código já foi usado por um Cam? O modal
// consulta enquanto está aberto pra mostrar "Cam conectado".
export function situacaoCodigoLoginCam(chamarApi: ChamarApi, id: string) {
  return chamarApi<{ existe: boolean; usado: boolean; usadoEm: string | null }>(
    `/api/v1/cam/codigo-login/${encodeURIComponent(id)}`
  );
}

// POST /api/v1/cam/codigo-login — código de uso único (vence em 2 minutos) que vira
// o QR Code de "Conectar o We Racha Cam". O Cam lê `WERACHACAM:<codigo>` e entra
// na conta de quem gerou. Ver 16-api-v1.md.
export function gerarCodigoLoginCam(chamarApi: ChamarApi) {
  return chamarApi<CodigoLoginCam>("/api/v1/cam/codigo-login", { metodo: "POST" });
}

/** Texto que vai no QR (o Cam só aceita esse prefixo ou uma URL com ?codigo=). */
export function conteudoQrCam(codigo: string) {
  return `WERACHACAM:${codigo}`;
}
