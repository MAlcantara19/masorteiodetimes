"use client";
// Faixa no topo de toda tela de pelada, na cor dela: "Você está na Bola Fora · Trocar".
// Assim ninguém mexe na pelada errada. Trocar abre a lista e leva pra mesma tela na outra pelada.
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useSessao } from "@/lib/sessao";
import { definirPeladaAtual } from "@/lib/pelada-atual";
import { coresDasPeladas } from "@/lib/cor-pelada";
import { misturar } from "@/lib/cores";
import { slugDaRota, useTrocarPelada } from "@/lib/trocar-pelada";
import { siglaDe } from "./Camisa";
import Folha from "./Folha";
import Icone from "./Icone";

// Telas que ocupam a tela inteira (TV) ficam sem a faixa.
const SEM_FAIXA = /\/telao(\/|$)/;

export function Sigla({ nome, logo, cor, tamanho = 32 }: { nome: string; logo?: string | null; cor: string; tamanho?: number }) {
  return (
    <span
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-xl font-display font-bold text-white"
      style={{ width: tamanho, height: tamanho, fontSize: tamanho * 0.36, background: logo ? "#fff" : cor }}
    >
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} alt="" className="h-full w-full object-contain" />
      ) : (
        siglaDe(nome.replace(/^pelada\s+/i, "") || nome)
      )}
    </span>
  );
}

export default function BarraPelada() {
  const caminho = usePathname();
  const { usuario, peladas, ehAdmin } = useSessao();
  const trocar = useTrocarPelada();
  const [lista, setLista] = useState(false);

  const slug = usuario ? slugDaRota(caminho, peladas.map((p) => p.slug)) : null;
  const atual = slug ? peladas.find((p) => p.slug === slug) : null;

  // Abriu uma tela de pelada (até por link): ela vira a pelada atual da barra de baixo e do menu.
  useEffect(() => {
    if (slug) definirPeladaAtual(slug);
  }, [slug]);

  if (!atual || SEM_FAIXA.test(caminho)) return null;

  const cores = coresDasPeladas(peladas);
  const cor = cores.get(atual.id) ?? "#7444D6";
  const varias = peladas.length > 1;

  return (
    <>
      <div className="text-white" style={{ background: `linear-gradient(90deg, ${cor}, ${misturar(cor, "#000000", 0.3)})` }}>
        <button
          type="button"
          onClick={() => varias && setLista(true)}
          disabled={!varias}
          className="mx-auto flex w-full max-w-xl items-center gap-2.5 px-4 py-2 text-left"
          aria-label={varias ? `Você está na ${atual.nome}. Trocar de pelada` : `Você está na ${atual.nome}`}
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white/20 font-display text-[11px] font-bold">
            {atual.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={atual.logo_url} alt="" className="h-full w-full bg-white object-contain" />
            ) : (
              siglaDe(atual.nome.replace(/^pelada\s+/i, "") || atual.nome)
            )}
          </span>
          <span className="flex min-w-0 flex-1 items-baseline gap-1.5 text-sm">
            <span className="shrink-0 text-white/75">Você está na</span>
            <strong className="truncate font-semibold">{atual.nome}</strong>
          </span>
          {varias && (
            <span className="flex shrink-0 items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 text-xs font-bold">
              Trocar <span aria-hidden="true">▾</span>
            </span>
          )}
        </button>
      </div>

      <Folha aberta={lista} titulo="Qual pelada?" aoFechar={() => setLista(false)}>
        <div className="flex flex-col gap-2">
          {peladas.map((p) => {
            const c = cores.get(p.id) ?? "#7444D6";
            const esta = p.id === atual.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setLista(false);
                  trocar(atual.slug, p.slug);
                }}
                className="flex items-center gap-3 rounded-2xl border-2 p-3 text-left"
                style={{ borderColor: esta ? c : "var(--c-borda)", background: esta ? `color-mix(in srgb, ${c} 10%, transparent)` : undefined }}
              >
                <Sigla nome={p.nome} logo={p.logo_url} cor={c} tamanho={42} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-semibold">{p.nome}</span>
                  <span className="text-xs text-apagado">{ehAdmin(p.id) ? "você é admin" : "você joga"}</span>
                </span>
                {esta ? (
                  <span className="text-xs font-bold" style={{ color: c }}>
                    VOCÊ ESTÁ AQUI
                  </span>
                ) : (
                  <Icone nome="voltar" tamanho={18} className="rotate-180 text-apagado" />
                )}
              </button>
            );
          })}
        </div>
      </Folha>
    </>
  );
}
