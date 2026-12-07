"use client";
// Início: um painel por pelada, cada um na cor da pelada (a que a pessoa abriu por último fica aberta).
// Dentro do painel: o que fazer agora, a situação no dia de jogo, atalhos e o resumo da última pelada.
// Sem login, mostra a entrada e o sorteio rápido no aparelho.
import Link from "next/link";
import { useSessao } from "@/lib/sessao";
import { definirPeladaAtual, usePeladaAtual } from "@/lib/pelada-atual";
import { dataExtenso } from "@/lib/datas";
import { Carregando } from "@/components/Topo";
import AoVivoAgora from "@/components/AoVivoAgora";
import PainelPelada from "@/components/PainelPelada";
import Capa from "@/components/Capa";
import { coresDasPeladas } from "@/lib/cor-pelada";

export default function Inicio() {
  const { carregando, usuario, perfil, peladas, ehMaster } = useSessao();
  const atualSlug = usePeladaAtual();

  if (carregando) return <Carregando />;

  const atual = peladas.find((p) => p.slug === atualSlug) ?? peladas[0] ?? null;
  const cores = coresDasPeladas(peladas);
  const iniciais = (perfil?.apelido || perfil?.nome || "MA")
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const primeiroNome = (perfil?.apelido || perfil?.nome || "craque").split(" ")[0];

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 py-6">
      <Capa
        titulo={
          usuario ? (
            <>Fala, {primeiroNome}!</>
          ) : (
            <>
              MA <span className="text-roxo-claro">Sorteio</span>
            </>
          )
        }
        sub={usuario ? `${dataExtenso(new Date())} · MA Sorteio` : dataExtenso(new Date())}
        direita={
          usuario ? (
            <Link href="/perfil" aria-label="Meu perfil" className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-white/40 bg-roxo text-[15px] font-bold text-white">
              {perfil?.foto_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={perfil.foto_url} alt="" className="h-full w-full object-cover" />
              ) : (
                iniciais
              )}
            </Link>
          ) : undefined
        }
      >
        {!usuario && <span className="text-sm text-[#E8DEFF]">Sorteie, jogue e premie a sua pelada.</span>}
      </Capa>

      <AoVivoAgora />

      {!usuario && (
        <div className="flex flex-col gap-3">
          <span className="text-sm text-apagado">Times equilibrados, placar ao vivo e o campeonato da sua pelada. Sem anúncio.</span>
          <Link href="/entrar" className="flex h-[54px] items-center justify-center rounded-[14px] bg-roxo text-base font-semibold text-white">
            Entrar
          </Link>
          <Link href="/tour" className="flex h-12 items-center justify-center rounded-[14px] border-2 border-roxo bg-white font-semibold text-roxo">
            Conhecer o app (tour rápido)
          </Link>
          <Link href="/criar" className="flex h-12 items-center justify-center rounded-[14px] border-2 border-roxo bg-white font-semibold text-roxo">
            Organiza uma pelada? Crie a sua grátis
          </Link>
          <Link href="/acompanhar" className="flex h-12 items-center justify-center rounded-[14px] border border-borda bg-white font-semibold text-roxo">
            Só acompanhar o ao vivo
          </Link>
          <Link href="/sortear" className="rounded-2xl border border-borda bg-white p-4 text-sm text-apagado">
            <strong className="text-tinta">Sorteio rápido neste aparelho</strong>
            <br />
            Sem login: o elenco fica salvo só neste celular.
          </Link>
        </div>
      )}

      {usuario && peladas.length > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="flex items-baseline justify-between px-1">
            <span className="font-display text-lg font-bold">{peladas.length > 1 ? "Suas peladas" : "Sua pelada"}</span>
            {peladas.length > 1 && <span className="text-xs text-apagado">toque numa pra abrir</span>}
          </h2>
          {peladas.map((p) => (
            <PainelPelada key={p.id} pelada={p} cor={cores.get(p.id) ?? "#7444D6"} aberto={p.id === atual?.id} onAbrir={() => definirPeladaAtual(p.slug)} />
          ))}
          {ehMaster && (
            <Link href="/master" className="flex h-12 items-center justify-center rounded-2xl border-[1.5px] border-dashed border-[#B9B3C6] text-sm font-semibold text-apagado">
              + Nova pelada
            </Link>
          )}
        </section>
      )}

      {usuario && !peladas.length && (
        <section className="flex flex-col gap-2 rounded-2xl border border-borda bg-white p-4 text-sm text-apagado">
          <strong className="text-tinta">Você ainda não está em nenhuma pelada.</strong>
          {ehMaster ? (
            <span>
              Crie a primeira no{" "}
              <Link href="/master" className="font-semibold text-roxo">
                Painel master
              </Link>
              .
            </span>
          ) : (
            <span>Abra o link da lista que o admin mandou no grupo e toque no seu nome, ou peça o link de convite. Ele também pode te adicionar pelo seu e-mail ({perfil?.email}).</span>
          )}
          <Link href="/peladas" className="mt-1 flex h-11 items-center justify-center rounded-xl border-2 border-roxo font-semibold text-roxo">
            Achar uma pelada pra jogar
          </Link>
          <Link href="/criar" className="flex h-11 items-center justify-center rounded-xl bg-roxo font-semibold text-white">
            Criar a minha pelada (grátis)
          </Link>
        </section>
      )}

      <footer className="pt-4 text-center text-xs text-apagado">Desenvolvido por Matheus Alcântara</footer>
    </main>
  );
}
