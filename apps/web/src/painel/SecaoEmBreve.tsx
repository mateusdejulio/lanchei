// Seções do menu que chegam nas próximas partes da Etapa 6 (6B: resto da
// Cantina; 6C: resto da Diretoria e a Plataforma). O menu já mostra tudo.
import { CabecalhoPagina, cx } from './ui';

export function SecaoEmBreve({ titulo }: { titulo: string }) {
  return (
    <>
      <CabecalhoPagina titulo={titulo} />
      <section className={`${cx.cartao} p-6`}>
        <p className="m-0 text-[15px] text-texto-2">Esta seção do painel está sendo construída e chega em breve.</p>
      </section>
    </>
  );
}
