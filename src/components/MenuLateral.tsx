"use client";
// Menu lateral (abre pelo lado). De cima pra baixo:
// - a pelada em que a pessoa está (na cor dela) e a troca de pelada num toque;
// - "O que você procura?": busca em todos os itens (ex.: "pix", "jogadores");
// - os itens por assunto, cada um com uma linha explicando o que faz;
// - "Personalizar a barra de baixo" e, no fim, perfil, mais opções e sair.
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useSessao } from "@/lib/sessao";
import { usePeladaAtual } from "@/lib/pelada-atual";
import { coresDasPeladas } from "@/lib/cor-pelada";
import { misturar } from "@/lib/cores";
import { normalizar } from "@/lib/lista";
import { slugDaRota, useTrocarPelada } from "@/lib/trocar-pelada";
import { Sigla } from "./BarraPelada";
import { atalhosPadrao, gravarAtalhos, MAX_ATALHOS, montarMenu, ouvirMenu, porGrupo, useAtalhos, type ItemMenu } from "@/lib/menu";
import Icone from "./Icone";

// Um bloco do menu (Admin, a pelada, Geral), com os grupos por assunto que abrem e fecham.
function Secao({ titulo, itens, fechar, abertos, alternar }: { titulo: string; itens: ItemMenu[]; fechar: () => void; abertos: Set<string>; alternar: (g: string) => void }) {
  if (!itens.length) return null;
  return (
    <div className="flex flex-col">
      <span className="px-3 pt-5 pb-1 text-[11px] font-bold tracking-wider text-apagado uppercase">{titulo}</span>
      {porGrupo(itens).map(([g, lista]) => {
        const chave = `${titulo}|${g}`;
        const aberto = !g || abertos.has(chave);
        return (
          <div key={chave} className="flex flex-col">
            {g && (
              <button type="button" onClick={() => alternar(chave)} aria-expanded={aberto} className="flex items-center justify-between rounded-xl px-3 py-2 text-left text-[14px] font-bold">
                {g}
                <span className="flex items-center gap-2 text-xs font-semibold text-apagado">
                  {!aberto && lista.length}
                  <span className={`transition-transform ${aberto ? "rotate-90" : ""}`}>›</span>
                </span>
              </button>
            )}
            {aberto &&
              lista.map((i) => <Item key={i.id} item={i} fechar={fechar} />)}
          </div>
        );
      })}
    </div>
  );
}

// Um item: ícone, nome e uma linha dizendo o que tem lá (pra ninguém abrir a tela errada).
function Item({ item, fechar }: { item: ItemMenu; fechar: () => void }) {
  return (
    <Link href={item.href} onClick={fechar} className="flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-fundo active:bg-fundo">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-roxo-suave text-roxo-escuro">
        <Icone nome={item.icone} tamanho={18} />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="text-[15px] leading-tight font-semibold">{item.titulo}</span>
        <span className="truncate text-xs text-apagado">{item.sub}</span>
      </span>
    </Link>
  );
}

const CHAVE_ABERTOS = "masorteio:menu-abertos-2";
const ABERTOS_PADRAO = ["Organizar (admin)|Antes do jogo", "Jogar e acompanhar|Dia de jogo"];

export default function MenuLateral() {
  const [aberto, setAberto] = useState(false);
  const [editando, setEditando] = useState(false);
  const [busca, setBusca] = useState("");
  // Grupos abertos (guardado neste aparelho): começa com "Antes do jogo" e "Dia de jogo".
  const [abertos, setAbertos] = useState<Set<string>>(() => {
    try {
      const raw = window.localStorage.getItem(CHAVE_ABERTOS);
      return new Set(raw ? (JSON.parse(raw) as string[]) : ABERTOS_PADRAO);
    } catch {
      return new Set(ABERTOS_PADRAO);
    }
  });
  function alternarGrupo(g: string) {
    const n = new Set(abertos);
    if (n.has(g)) n.delete(g);
    else n.add(g);
    setAbertos(n);
    try {
      window.localStorage.setItem(CHAVE_ABERTOS, JSON.stringify([...n]));
    } catch {}
  }
  const caminho = usePathname();
  const trocarPelada = useTrocarPelada();
  const { usuario, perfil, peladas, ehMaster, ehAdmin, sair } = useSessao();
  const atualSlug = usePeladaAtual();
  const escolhidos = useAtalhos();

  useEffect(() => ouvirMenu(setAberto), []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAberto(false);
    setBusca("");
  }, [caminho]);
  useEffect(() => {
    if (!aberto) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [aberto]);

  if (!usuario || !aberto) return null;

  // A pelada da tela aberta manda; fora das telas de pelada, a última aberta.
  const slugTela = slugDaRota(caminho, peladas.map((p) => p.slug));
  const atual = peladas.find((p) => p.slug === (slugTela ?? atualSlug)) ?? peladas[0] ?? null;
  const cores = coresDasPeladas(peladas);
  const cor = atual ? (cores.get(atual.id) ?? "#7444D6") : "#7444D6";
  const admin = atual ? ehAdmin(atual.id) : false;
  const g = montarMenu(atual, admin, ehMaster);
  const fechar = () => setAberto(false);
  const opcoes = [...g.admin, ...g.jogador, ...g.geral].filter((i) => i.id !== "inicio");
  const atalhos = escolhidos ?? atalhosPadrao(admin);

  function trocar(novo: string) {
    trocarPelada(atual?.slug, novo);
  }

  // Busca: procura no nome e na explicação de todos os itens.
  const q = normalizar(busca.trim());
  const todos = [...g.master, ...g.admin, ...g.jogador, ...g.geral];
  const achados = q ? todos.filter((i) => normalizar(`${i.titulo} ${i.sub} ${i.grupo ?? ""}`).includes(q)) : [];

  function alternar(id: string) {
    const n = atalhos.includes(id) ? atalhos.filter((x) => x !== id) : [...atalhos, id].slice(-MAX_ATALHOS);
    gravarAtalhos(n);
  }

  return (
    <div className="fixed inset-0 z-[55] flex" role="dialog" aria-modal="true" aria-label="Menu">
      <div className="flex h-full w-[86%] max-w-sm flex-col overflow-y-auto bg-white pb-[env(safe-area-inset-bottom)] shadow-2xl">
        <div className="flex flex-col gap-3 p-4 text-white" style={{ background: `linear-gradient(135deg, ${cor} 0%, ${misturar(cor, "#000000", 0.4)} 100%)` }}>
          <div className="flex items-center justify-between">
            <Link href="/perfil" onClick={fechar} className="flex min-w-0 items-center gap-2 text-sm">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/40 bg-white/15 text-xs font-bold">
                {perfil?.foto_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={perfil.foto_url} alt="" className="h-full w-full object-cover" />
                ) : (
                  (perfil?.apelido || perfil?.nome || "?").slice(0, 2).toUpperCase()
                )}
              </span>
              <span className="truncate font-semibold">{perfil?.apelido || perfil?.nome}</span>
              <span className="shrink-0 text-white/70">· {ehMaster ? "master" : admin ? "admin" : "jogador"}</span>
            </Link>
            <button type="button" onClick={fechar} aria-label="Fechar menu" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15">
              <Icone nome="fechar" tamanho={18} />
            </button>
          </div>
          {atual && (
            <div className="flex items-center gap-3">
              <span className="rounded-xl border-2 border-white/40">
                <Sigla nome={atual.nome} logo={atual.logo_url} cor={misturar(cor, "#FFFFFF", 0.15)} tamanho={44} />
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="text-xs text-white/75">Você está na</span>
                <span className="truncate font-display text-xl leading-tight font-bold">{atual.nome}</span>
              </span>
            </div>
          )}
          {peladas.length > 1 && (
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-bold tracking-wider text-white/70 uppercase">Trocar pra</span>
              <div className="flex flex-wrap gap-1.5">
                {peladas
                  .filter((p) => p.id !== atual?.id)
                  .map((p) => (
                    <button key={p.id} type="button" onClick={() => trocar(p.slug)} className="flex h-9 items-center gap-2 rounded-full bg-white py-1 pr-3 pl-1 text-sm font-semibold text-[#1B1430]">
                      <Sigla nome={p.nome} logo={p.logo_url} cor={cores.get(p.id) ?? "#7444D6"} tamanho={28} />
                      {p.nome}
                    </button>
                  ))}
              </div>
            </div>
          )}
        </div>

        <div className="px-3 pt-3">
          <label className="flex h-11 items-center gap-2 rounded-xl border border-borda bg-fundo px-3">
            <Icone nome="busca" tamanho={17} className="text-apagado" />
            <span className="sr-only">Buscar no menu</span>
            <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="O que você procura? Ex.: pix, times" className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none" />
            {busca && (
              <button type="button" onClick={() => setBusca("")} aria-label="Limpar busca" className="text-apagado">
                <Icone nome="fechar" tamanho={16} />
              </button>
            )}
          </label>
        </div>

        {q ? (
          <div className="flex flex-col px-1 pt-2 pb-4">
            {achados.map((i) => (
              <Item key={i.id} item={i} fechar={fechar} />
            ))}
            {!achados.length && <p className="px-3 py-4 text-sm text-apagado">Nada com “{busca}”. Tenta outra palavra.</p>}
          </div>
        ) : (
        <div className="flex flex-col px-1 pb-2">
          <Secao titulo="Organizar (admin)" itens={g.admin} fechar={fechar} abertos={abertos} alternar={alternarGrupo} />
          <Secao titulo="Jogar e acompanhar" itens={g.jogador} fechar={fechar} abertos={abertos} alternar={alternarGrupo} />
          <Secao titulo="Você e o app" itens={g.geral} fechar={fechar} abertos={abertos} alternar={alternarGrupo} />
          <Secao titulo="Master" itens={g.master} fechar={fechar} abertos={abertos} alternar={alternarGrupo} />
        </div>
        )}

        <div className="mx-3 mb-3 flex flex-col gap-2 rounded-2xl bg-fundo p-3">
          <button type="button" onClick={() => setEditando(!editando)} className="flex items-center justify-between text-sm font-semibold">
            Personalizar a barra de baixo
            <span className="text-roxo">{editando ? "Pronto" : "Editar"}</span>
          </button>
          {editando && (
            <>
              <span className="text-xs text-apagado">
                Escolha até {MAX_ATALHOS} atalhos pro meio da barra (Início e Menu ficam fixos). Toque de novo pra tirar.
              </span>
              <div className="flex flex-wrap gap-1.5">
                {opcoes.map((i) => {
                  const on = atalhos.includes(i.id);
                  return (
                    <button
                      key={i.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => alternar(i.id)}
                      className={`h-8 rounded-full border px-2.5 text-xs font-semibold ${on ? "border-roxo bg-roxo text-white" : "border-borda bg-white"}`}
                    >
                      {on ? `${atalhos.indexOf(i.id) + 1}. ` : ""}
                      {i.titulo}
                    </button>
                  );
                })}
              </div>
              <button type="button" onClick={() => gravarAtalhos(null)} className="self-start text-xs font-semibold text-apagado underline">
                Voltar pro padrão
              </button>
            </>
          )}
        </div>

        <div className="mt-auto flex flex-col gap-1 border-t border-borda p-3 text-sm">
          <Link href="/mais" onClick={fechar} className="py-1.5 font-semibold text-roxo">
            Notificações, instalar o app e mais →
          </Link>
          <Link href="/privacidade" onClick={fechar} className="py-1.5 text-apagado">
            Privacidade e excluir conta
          </Link>
          <button type="button" onClick={sair} className="py-1.5 text-left font-semibold text-alerta">
            Sair da conta
          </button>
        </div>
      </div>
      <button type="button" aria-label="Fechar menu" onClick={fechar} className="flex-1 bg-noite/50" />
    </div>
  );
}
