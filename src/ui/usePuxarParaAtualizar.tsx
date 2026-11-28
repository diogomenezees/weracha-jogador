import { useCallback, useEffect, useRef, useState } from "react";
import { RefreshControl } from "react-native";

import { cores } from "@/tema";

// "Puxar pra atualizar" padrão das telas do app: devolve o `RefreshControl` pronto pra
// passar em `refreshControl` da ScrollView/FlatList. O spinner fica girando até
// `atualizar` terminar (sucesso ou erro) e não troca a tela por "Carregando...": os
// dados antigos continuam na tela até os novos chegarem.
//
// `atualizar` deve rebuscar o que a tela mostra e gravar no estado. Erro numa
// atualização por gesto é engolido aqui (a tela segue com o que já tinha); quem quiser
// avisar trata dentro do próprio `atualizar`.
//
// Não usar em tela de formulário: puxar recarregaria por cima do que a pessoa digitou.
export function usePuxarParaAtualizar(atualizar: () => Promise<unknown>) {
  const [atualizando, setAtualizando] = useState(false);
  // Sempre a versão mais recente da função, sem recriar o onRefresh a cada render.
  const atualizarRef = useRef(atualizar);
  useEffect(() => {
    atualizarRef.current = atualizar;
  }, [atualizar]);

  const aoPuxar = useCallback(async () => {
    setAtualizando(true);
    try {
      await atualizarRef.current();
    } catch {
      // mantém os dados que já estavam na tela
    } finally {
      setAtualizando(false);
    }
  }, []);

  return (
    <RefreshControl
      refreshing={atualizando}
      onRefresh={() => void aoPuxar()}
      // iOS usa tintColor; Android usa colors + fundo da bolinha.
      tintColor={cores.teal}
      colors={[cores.teal]}
      progressBackgroundColor={cores.dark}
    />
  );
}
