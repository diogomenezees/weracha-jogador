import { useMemo } from "react";
import { create } from "qrcode";
import Svg, { Path, Rect } from "react-native-svg";

// QR Code desenhado com react-native-svg (um <Path> só), a partir da matriz que a
// lib `qrcode` calcula (só a parte de cálculo, sem canvas: roda no Expo Go).
// Fundo branco com margem de 2 módulos: leitor de câmera precisa de contraste e
// de "zona quieta" em volta, por isso não segue o tema escuro. Espelho do QrCode
// do site (weracha-site/components/qr-code.tsx).
export function QrCode({
  valor,
  tamanho = 240,
  rotulo,
}: {
  valor: string;
  tamanho?: number;
  rotulo: string;
}) {
  const { caminho, lado } = useMemo(() => {
    const qr = create(valor, { errorCorrectionLevel: "M" });
    const n = qr.modules.size;
    const margem = 2;
    let d = "";
    for (let linha = 0; linha < n; linha++) {
      for (let coluna = 0; coluna < n; coluna++) {
        if (qr.modules.get(linha, coluna)) {
          d += `M${coluna + margem} ${linha + margem}h1v1h-1z`;
        }
      }
    }
    return { caminho: d, lado: n + margem * 2 };
  }, [valor]);

  return (
    <Svg
      width={tamanho}
      height={tamanho}
      viewBox={`0 0 ${lado} ${lado}`}
      accessibilityRole="image"
      accessibilityLabel={rotulo}
    >
      <Rect width={lado} height={lado} fill="#fff" />
      <Path d={caminho} fill="#000" />
    </Svg>
  );
}
