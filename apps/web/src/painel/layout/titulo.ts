// Título da barra do topo no CELULAR. Cada página diz o seu título (pelo
// CabecalhoPagina) e o layout mostra. No computador, o título fica na página.
import { createContext, useContext, useEffect } from 'react';

export const ContextoTitulo = createContext<(titulo: string) => void>(() => undefined);

export function useDefinirTitulo(titulo: string) {
  const definir = useContext(ContextoTitulo);
  useEffect(() => {
    definir(titulo);
    document.title = `${titulo} · Lanchei`;
  }, [definir, titulo]);
}
