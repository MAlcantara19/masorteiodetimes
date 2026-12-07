"use client";
// Trocar de pelada de qualquer lugar (faixa da pelada, menu lateral).
// Se a pessoa está numa tela da pelada, abre a mesma tela na outra (ex.: /bola-fora/jogadores → /piloto/jogadores).
import { usePathname, useRouter } from "next/navigation";
import { definirPeladaAtual } from "./pelada-atual";

export function useTrocarPelada() {
  const caminho = usePathname();
  const router = useRouter();
  return (velho: string | null | undefined, novo: string) => {
    definirPeladaAtual(novo);
    if (!velho || velho === novo) return;
    const partes = caminho.split("/");
    if (partes[1] === velho) router.push(["", novo, ...partes.slice(2)].join("/"));
    else if (partes[1] === "p" && partes[2] === velho) router.push(["", "p", novo, ...partes.slice(3)].join("/"));
  };
}

// Slug da pelada que a tela atual mostra (ou null fora das telas de pelada).
export function slugDaRota(caminho: string, slugs: string[]): string | null {
  const partes = caminho.split("/").filter(Boolean);
  if (partes[0] === "p" && partes[1] && slugs.includes(partes[1])) return partes[1];
  return partes[0] && slugs.includes(partes[0]) ? partes[0] : null;
}
