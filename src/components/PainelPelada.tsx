"use client";
// Um painel por pelada no Início, cada um na cor da pelada.
// - Fechado: só a faixa colorida (nome, dia, horário e quanto falta). Tocar abre.
// - Aberto: o que fazer agora (colar lista, sortear, ver times, partida…), a sua situação no dia de jogo,
//   os atalhos da pelada e o resumo da última pelada.
import Link from "next/link";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { criarClienteSupabase } from "@/lib/supabase/client";
import { useSessao, type PeladaResumo } from "@/lib/sessao";
import { definirPeladaAtual } from "@/lib/pelada-atual";
import { carregarPresencas, carregarSorteios, eventoAtual, NOMES_TIMES, CORES_TIMES, type Evento, type Presenca, type SorteioSalvo } from "@/lib/evento";
import { contagem, curtaDia, DIAS, horaCurta, isoDia, mesmoDia, proximaPelada } from "@/lib/datas";
import { aberturaDaLista, montarVagas, type ConfigLista } from "@/lib/lista-app";
import { misturar } from "@/lib/cores";
import { siglaDe } from "./Camisa";
import UltimaPelada from "./UltimaPelada";
import Icone, { type NomeIcone } from "./Icone";

type PeladaPainel = PeladaResumo & ConfigLista & { modo_dia_jogo?: boolean };
type Info = { evento: Evento | null; pres: Presenca[]; sorteios: SorteioSalvo[]; sorteador: boolean; temSorteador: boolean; agora: number };
type Atalho = { href: string; titulo: string; icone: NomeIcone };

export default function PainelPelada({ pelada, cor, aberto, onAbrir }: { pelada: PeladaPainel; cor: string; aberto: boolean; onAbrir: () => void }) {
  const [agora, setAgora] = useState(() => new Date());
  const proxima = proximaPelada(pelada.dia_semana, pelada.horario, agora);
  const hoje = proxima ? mesmoDia(proxima, agora) : false;
  const falta = proxima ? contagem(proxima, agora) : null;

  useEffect(() => {
    const t = setInterval(() => setAgora(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  const quando = [proxima ? `${hoje ? "Hoje" : DIAS[proxima.getDay()]}${pelada.horario ? ` · ${horaCurta(pelada.horario)}` : ""}` : "Sem dia fixo", pelada.local].filter(Boolean).join(" · ");

  const sigla = siglaDe(pelada.nome.replace(/^pelada\s+/i, "") || pelada.nome);
  const faixa = (
    <div
      className="relative flex flex-col gap-3 overflow-hidden px-4 pt-4 pb-3.5 text-white"
      style={{ background: `linear-gradient(135deg, ${cor} 0%, ${misturar(cor, "#000000", 0.38)} 100%)` }}
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: "repeating-linear-gradient(125deg, rgba(255,255,255,0.07) 0 2px, transparent 2px 30px)" }} />
      <div className="relative flex items-center gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/30 bg-white/15 font-display text-base font-bold">
          {pelada.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={pelada.logo_url} alt="" className="h-full w-full object-contain" />
          ) : (
            sigla
          )}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="line-clamp-2 font-display text-xl leading-tight font-bold">{pelada.nome}</span>
          <span className="truncate text-[13px] text-white/80">{quando}</span>
        </span>
        {!aberto && (
          <span aria-hidden="true" className="-mr-1 text-2xl text-white/80">
            ›
          </span>
        )}
      </div>
      {falta && (
        <div className="relative flex items-center gap-2 text-[13px]">
          {falta === "rolando" ? (
            <span className="flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-xs font-bold" style={{ color: cor }}>
              <span className="h-2 w-2 animate-pulse rounded-full" style={{ background: cor }} /> BOLA ROLANDO
            </span>
          ) : (
            <span className="flex items-center gap-1.5 rounded-full bg-black/20 px-3 py-1">
              <Icone nome="partida" tamanho={15} />
              {hoje ? "Começa em" : "Faltam"} <strong className="font-display tabular-nums">{falta}</strong>
            </span>
          )}
        </div>
      )}
    </div>
  );

  return (
    <section className="overflow-hidden rounded-3xl border border-borda bg-white shadow-[0_6px_24px_-12px_rgba(27,20,48,0.35)]" style={{ "--cor-pelada": cor } as CSSProperties}>
      {aberto ? (
        faixa
      ) : (
        <button type="button" onClick={onAbrir} className="block w-full text-left" aria-label={`Abrir ${pelada.nome}`}>
          {faixa}
        </button>
      )}
      {aberto && <Corpo pelada={pelada} cor={cor} />}
    </section>
  );
}

function Corpo({ pelada, cor }: { pelada: PeladaPainel; cor: string }) {
  const { vinculos, ehAdmin } = useSessao();
  const meuId = vinculos.find((v) => v.pelada.id === pelada.id)?.membro_id ?? null;
  const admin = ehAdmin(pelada.id);
  const [info, setInfo] = useState<Info | null>(null);

  useEffect(() => {
    let vivo = true;
    (async () => {
      const ev = await eventoAtual(pelada.id);
      const [pres, sorteios, sort] = await Promise.all([
        ev ? carregarPresencas(ev.id) : Promise.resolve([]),
        ev ? carregarSorteios(ev.id) : Promise.resolve([]),
        criarClienteSupabase().from("membros").select("id").eq("pelada_id", pelada.id).eq("sorteador", true),
      ]);
      const sorteadores = ((sort.data ?? []) as { id: string }[]).map((x) => x.id);
      if (vivo) setInfo({ evento: ev, pres, sorteios, sorteador: !!meuId && sorteadores.includes(meuId), temSorteador: sorteadores.length > 0, agora: Date.now() });
    })();
    return () => {
      vivo = false;
    };
  }, [pelada.id, meuId]);

  const slug = pelada.slug;
  const b = `/${slug}`;
  const marcar = () => definirPeladaAtual(slug);
  const atalhos: Atalho[] = admin
    ? [
        { href: `${b}/lista`, titulo: "Lista", icone: "lista" },
        { href: `${b}/sortear`, titulo: "Sortear", icone: "sorteio" },
        { href: `${b}/jogadores`, titulo: "Jogadores", icone: "jogadores" },
        { href: `${b}/jogo`, titulo: "Partida", icone: "partida" },
        { href: `${b}/resultados`, titulo: "Resultados", icone: "grafico" },
        { href: `${b}/campeonato`, titulo: "Campeonato", icone: "trofeu" },
        { href: `${b}/avisos`, titulo: "Avisos", icone: "sino" },
        { href: `${b}/config`, titulo: "Configurar", icone: "lapis" },
      ]
    : [
        pelada.lista_app ? { href: `/p/${slug}/lista`, titulo: "Lista", icone: "lista" } : { href: `${b}/avisos`, titulo: "Avisos", icone: "sino" },
        { href: `${b}/jogo`, titulo: "Partida", icone: "partida" },
        { href: `${b}/campeonato`, titulo: "Campeonato", icone: "trofeu" },
        { href: "/perfil/card", titulo: "Meu card", icone: "cartao" },
      ];

  return (
    <div className="flex flex-col gap-5 p-4 pt-5">
      {info ? <Agora pelada={pelada} cor={cor} info={info} meuId={meuId} admin={admin} /> : <div className="h-16 animate-pulse rounded-2xl bg-fundo" />}

      <div className="flex flex-col gap-2.5">
        <Titulo>Atalhos</Titulo>
        <div className="grid grid-cols-4 gap-2">
          {atalhos.map((a) => (
            <Link key={a.href} href={a.href} onClick={marcar} className="flex flex-col items-center gap-1.5 rounded-2xl px-1 py-2.5 text-center text-[12px] font-semibold text-tinta active:scale-95">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl" style={{ background: `color-mix(in srgb, ${cor} 16%, transparent)`, color: `color-mix(in srgb, ${cor} 72%, var(--c-tinta))` }}>
                <Icone nome={a.icone} tamanho={22} />
              </span>
              <span className="leading-tight">{a.titulo}</span>
            </Link>
          ))}
        </div>
      </div>

      <UltimaPelada pelada={pelada} cor={cor} />
    </div>
  );
}

function Titulo({ children, direita }: { children: ReactNode; direita?: ReactNode }) {
  return (
    <h3 className="flex items-center justify-between text-[11px] font-bold tracking-[0.12em] text-apagado uppercase">
      <span>{children}</span>
      {direita}
    </h3>
  );
}

// O bloco "Agora": a próxima coisa a fazer e, no dia de jogo, a situação de quem está olhando.
function Agora({ pelada, cor, info, meuId, admin }: { pelada: PeladaPainel; cor: string; info: Info; meuId: string | null; admin: boolean }) {
  const slug = pelada.slug;
  const marcar = () => definirPeladaAtual(slug);
  const ev = info.evento;
  const hojeIso = isoDia(new Date());
  const ehHoje = !!ev && (ev.data === hojeIso || ev.status === "em_jogo");
  const vagas = montarVagas(info.pres, new Map(), pelada);
  const oficial = info.sorteios.find((s) => s.oficial) ?? null;
  const tint = { background: `color-mix(in srgb, ${cor} 10%, transparent)` };

  // Passo a passo do sorteador (modo dia de jogo ligado na pelada).
  const passoAPasso = ehHoje && !!pelada.modo_dia_jogo && admin && (info.sorteador || !info.temSorteador);
  if (passoAPasso && ev) {
    const passos = [
      { id: "lista", titulo: "Lista", feito: info.pres.length > 0, href: pelada.lista_app ? `/p/${slug}/lista` : `/${slug}/lista`, sub: info.pres.length ? `${vagas.linha.length} na linha · ${vagas.goleiros.length} goleiros${vagas.espera.length ? ` · ${vagas.espera.length} na espera` : ""}` : "ainda sem lista" },
      { id: "sorteio", titulo: "Sorteio", feito: info.sorteios.length > 0, href: `/${slug}/sortear`, sub: info.sorteios.length ? `${info.sorteios.length} sorteio${info.sorteios.length > 1 ? "s" : ""} feito${info.sorteios.length > 1 ? "s" : ""}` : "1h ~ 1h30 antes, pra lista não mudar" },
      { id: "times", titulo: "Times", feito: !!oficial, href: `/${slug}/times`, sub: oficial ? "oficial escolhido" : "escolher o oficial e mandar no grupo" },
      { id: "partida", titulo: "Partida", feito: ev.status === "em_jogo" || ev.status === "encerrado", href: `/${slug}/jogo`, sub: ev.status === "em_jogo" ? "rolando agora" : "cronômetro e placar" },
      { id: "fim", titulo: "Fim", feito: ev.status === "encerrado", href: `/${slug}/fim`, sub: "resumo, prêmios e votação" },
    ];
    const atual = passos.findIndex((p) => !p.feito);
    return (
      <div className="flex flex-col gap-2.5">
        <Titulo direita={<span>{passos.filter((p) => p.feito).length}/{passos.length}</span>}>Dia de jogo · {curtaDia(ev.data)}</Titulo>
        <MinhaSituacao info={info} meuId={meuId} pelada={pelada} tint={tint} />
        <div className="flex gap-1">
          {passos.map((p, i) => (
            <span key={p.id} className="h-1.5 flex-1 rounded-full" style={{ background: p.feito ? cor : i === atual ? `color-mix(in srgb, ${cor} 40%, transparent)` : "var(--c-borda)" }} />
          ))}
        </div>
        <div className="flex flex-col gap-1">
          {passos.map((p, i) => (
            <Link key={p.id} href={p.href} onClick={marcar} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 ${i === atual ? "text-white" : p.feito ? "text-apagado" : ""}`} style={i === atual ? { background: cor } : undefined}>
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${i === atual ? "bg-white/20" : "bg-fundo"}`}>{p.feito ? "✓" : i + 1}</span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-semibold">{p.titulo}</span>
                <span className={`truncate text-[12px] ${i === atual ? "text-white/80" : "text-apagado"}`}>{p.sub}</span>
              </span>
              <span aria-hidden="true">›</span>
            </Link>
          ))}
        </div>
      </div>
    );
  }

  // A próxima ação: uma só, grande, na cor da pelada.
  let acao: { href: string; titulo: string; sub: string; icone: NomeIcone; alerta?: string } | null = null;
  const temLista = info.pres.length > 0;
  if (admin) {
    if (!ev || (ev.status === "lista" && !temLista)) {
      acao = pelada.modo_dia_jogo ? null : { href: `/${slug}/lista`, titulo: "Colar lista do WhatsApp", sub: "Cola a mensagem inteira e eu separo tudo", icone: "lista", alerta: "Lista ainda não colada" };
    } else if (ev.status === "lista") {
      acao = { href: `/${slug}/sortear`, titulo: "Sortear os times", sub: `${vagas.linha.length} na linha · ${vagas.goleiros.length} goleiros${vagas.espera.length ? ` · ${vagas.espera.length} na espera` : ""}`, icone: "sorteio", alerta: "Ainda não sorteou" };
    } else if (ev.status === "sorteado") {
      acao = { href: `/${slug}/times`, titulo: oficial ? "Ver os times" : "Escolher o sorteio oficial", sub: oficial ? "Mandar no grupo e começar o jogo" : `${info.sorteios.length} sorteio${info.sorteios.length === 1 ? "" : "s"} feito${info.sorteios.length === 1 ? "" : "s"}`, icone: "sorteio" };
    } else if (ev.status === "em_jogo") {
      acao = { href: `/${slug}/jogo`, titulo: "Ir pra partida", sub: "Cronômetro e placar ao vivo", icone: "partida" };
    } else if (ev.status === "encerrado") {
      acao = { href: `/${slug}/fim`, titulo: "Fim da pelada", sub: "Resumo, prêmios e votação", icone: "trofeu" };
    }
  } else if (ev?.status === "em_jogo") {
    acao = { href: `/p/${slug}/ao-vivo`, titulo: "Assistir ao vivo", sub: "Placar e cronômetro agora", icone: "partida" };
  } else if (ev?.status === "encerrado" && ehHoje) {
    acao = { href: `/p/${slug}/votar`, titulo: "Votar no craque", sub: "Craque, bagre e melhor goleiro", icone: "estrela" };
  }

  // Lista da semana no app (pra quem não é admin, fora do dia de jogo).
  const prox = proximaPelada(pelada.dia_semana, pelada.horario);
  const dataProx = prox ? isoDia(prox) : null;
  const listaAberta = !!ev && ev.status === "lista" && ev.data === dataProx;
  const abre = pelada.lista_app && dataProx ? aberturaDaLista(pelada, dataProx) : null;
  const avisoLista = pelada.lista_app && !ehHoje ? (listaAberta ? "A lista da semana já está no app." : abre && abre.getTime() > info.agora ? `A lista abre ${DIAS[abre.getDay()].toLowerCase()} às ${abre.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}.` : null) : null;

  if (!acao && !ehHoje && !avisoLista) return null;

  return (
    <div className="flex flex-col gap-2.5">
      <Titulo>{ehHoje ? "Hoje tem pelada" : "Agora"}</Titulo>
      {ehHoje && <MinhaSituacao info={info} meuId={meuId} pelada={pelada} tint={tint} />}
      {acao && (
        <Link href={acao.href} onClick={marcar} className="flex items-center gap-3.5 rounded-2xl p-4 text-white active:scale-[0.99]" style={{ background: cor }}>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15">
            <Icone nome={acao.icone} tamanho={24} />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            {acao.alerta && <span className="text-[11px] font-bold tracking-wider text-white/75 uppercase">⚠ {acao.alerta}</span>}
            <span className="text-[17px] leading-tight font-semibold">{acao.titulo}</span>
            <span className="truncate text-[13px] text-white/80">{acao.sub}</span>
          </span>
          <span aria-hidden="true" className="text-xl">
            ›
          </span>
        </Link>
      )}
      {avisoLista && (
        <div className="flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm" style={tint}>
          <span>{avisoLista}</span>
          {listaAberta && (
            <Link href={`/p/${slug}/lista`} onClick={marcar} className="shrink-0 font-semibold" style={{ color: cor }}>
              Ver a lista ›
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

// No dia de jogo: posição na lista e o time em que a pessoa caiu.
function MinhaSituacao({ info, meuId, pelada, tint }: { info: Info; meuId: string | null; pelada: PeladaPainel; tint: CSSProperties }) {
  const ev = info.evento;
  if (!ev) return null;
  const vagas = montarVagas(info.pres, new Map(), pelada);
  const posLinha = meuId ? vagas.linha.findIndex((x) => x.p.membro_id === meuId) : -1;
  const posGol = meuId ? vagas.goleiros.findIndex((x) => x.p.membro_id === meuId) : -1;
  const posEspera = meuId ? vagas.espera.findIndex((x) => x.p.membro_id === meuId) : -1;
  const oficial = info.sorteios.find((s) => s.oficial) ?? null;
  const meuTime = oficial && meuId ? oficial.times.findIndex((t, i) => t.includes(meuId) || oficial.goleiros?.[i] === meuId) : -1;
  const fora = posLinha < 0 && posGol < 0 && posEspera < 0;
  const texto =
    posLinha >= 0
      ? `✅ Você é o nº ${posLinha + 1} na lista.`
      : posGol >= 0
        ? `🧤 Você está no gol (nº ${posGol + 1}).`
        : posEspera >= 0
          ? `⏳ Você está na espera (${posEspera + 1}º). Se abrir vaga, te aviso.`
          : info.pres.length > 0
            ? "Você não está na lista de hoje."
            : "A lista de hoje ainda não saiu.";

  return (
    <div className="flex flex-col gap-2 rounded-2xl px-4 py-3 text-sm" style={tint}>
      <span>{texto}</span>
      {meuTime >= 0 && (
        <Link href={`/${pelada.slug}/times`} onClick={() => definirPeladaAtual(pelada.slug)} className="flex items-center justify-between rounded-xl px-3 py-2 font-semibold text-white" style={{ background: CORES_TIMES[meuTime] }}>
          Você caiu no {NOMES_TIMES[meuTime]} <span>Ver os times ›</span>
        </Link>
      )}
      {!oficial && info.sorteios.length === 0 && info.pres.length > 0 && <span className="text-[13px] text-apagado">Os times saem perto da hora do jogo.</span>}
      {pelada.lista_app && ev.status === "lista" && fora && (
        <Link href={`/p/${pelada.slug}/lista`} onClick={() => definirPeladaAtual(pelada.slug)} className="flex h-11 items-center justify-center rounded-xl bg-zap font-semibold text-white">
          ✋ Pôr meu nome
        </Link>
      )}
    </div>
  );
}
