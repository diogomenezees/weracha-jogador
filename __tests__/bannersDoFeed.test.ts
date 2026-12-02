import { bannerDoFeedDepoisDe, type BannerDoFeed } from "../src/contrato/bannersDoFeed";

// Mesma regra do site (weracha-site/lib/bannersDoFeed.ts): um banner a cada 3
// vídeos; o 2º de cada 3 espaços é o aviso de expiração e os outros percorrem
// as campanhas no ar na ordem do /admin/campanhas (sem campanha, Instagram fixo).

// Banners de uma lista de `total` vídeos, com a posição (1-based) do vídeo
// que vem antes.
function banners(
  total: number,
  listaCompleta: boolean,
  totalCampanhas = 0,
  comAvisoExpiracao = true
): [number, BannerDoFeed][] {
  const r: [number, BannerDoFeed][] = [];
  for (let i = 0; i < total; i++) {
    const b = bannerDoFeedDepoisDe(i, total, listaCompleta, totalCampanhas, comAvisoExpiracao);
    if (b !== null) r.push([i + 1, b]);
  }
  return r;
}

const ig = (mensagem: number): BannerDoFeed => ({ tipo: "instagram", mensagem });
const camp = (campanha: number): BannerDoFeed => ({ tipo: "campanha", campanha });
const aviso: BannerDoFeed = { tipo: "expiracao" };

describe("bannerDoFeedDepoisDe", () => {
  it("põe um banner a cada 3 vídeos", () => {
    expect(banners(16, true).map(([p]) => p)).toEqual([3, 6, 9, 12, 15]);
  });

  it("não põe banner depois do último enquanto tem página pra carregar", () => {
    expect(banners(3, false)).toEqual([]);
    expect(banners(6, false).map(([p]) => p)).toEqual([3]);
  });

  it("lista curta e completa mostra o banner no fim: a 1ª campanha, ou o Instagram sem campanha", () => {
    expect(banners(1, true)).toEqual([[1, ig(0)]]);
    expect(banners(2, true, 3)).toEqual([[2, camp(0)]]);
  });

  it("sem campanha: Instagram com as mensagens em sequência e o aviso", () => {
    expect(banners(21, true).map(([, b]) => b)).toEqual([
      ig(0),
      aviso,
      ig(1),
      ig(2),
      aviso,
      ig(0),
      ig(1),
    ]);
  });

  it("sem o aviso (aba Favoritos), só Instagram", () => {
    expect(banners(12, true, 0, false).map(([, b]) => b)).toEqual([ig(0), ig(1), ig(2), ig(0)]);
  });

  it("com campanhas, percorre todas na ordem, começando pela 1ª, e o aviso no meio", () => {
    expect(banners(27, true, 3).map(([, b]) => b)).toEqual([
      camp(0),
      aviso,
      camp(1),
      camp(2),
      aviso,
      camp(0),
      camp(1),
      aviso,
      camp(2),
    ]);
  });

  it("com campanhas e sem o aviso, só elas em ordem", () => {
    expect(banners(15, true, 2, false).map(([, b]) => b)).toEqual([
      camp(0),
      camp(1),
      camp(0),
      camp(1),
      camp(0),
    ]);
  });

  it("com uma campanha só, ela em todos os espaços fora o aviso", () => {
    expect(banners(15, true, 1).map(([, b]) => b)).toEqual([camp(0), aviso, camp(0), camp(0), aviso]);
  });
});
