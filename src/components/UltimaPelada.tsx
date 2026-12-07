"use client";
// Resumo da última pelada (dentro do painel da pelada no Início): jogos, artilheiro e craque.
import Link from "next/link";
import { useEffect, useState } from "react";
import { criarClienteSupabase } from "@/lib/supabase/client";
import { carregarElenco, nomeCurto, type Membro } from "@/lib/pelada";
import { calcularEstatisticas, calcularPremios, carregarPeriodo } from "@/lib/estatisticas";
import { DIAS, curtaDia, deIso } from "@/lib/datas";
import type { PeladaResumo } from "@/lib/sessao";

type Resumo = { data: string; jogos: number; artilheiro: string; craque: string };

export default function UltimaPelada({ pelada, cor }: { pelada: PeladaResumo; cor?: string }) {
  const [r, setR] = useState<Resumo | null>(null);

  useEffect(() => {
    (async () => {
      const { data: ev } = await criarClienteSupabase()
        .from("eventos")
        .select("id, data")
        .eq("pelada_id", pelada.id)
        .eq("status", "encerrado")
        .order("data", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!ev) return;
      const [d, el] = await Promise.all([carregarPeriodo(pelada.id, undefined, undefined, [ev.id]), carregarElenco(pelada.id, false)]);
      const porId = new Map(el.map((m) => [m.id, m]));
      const nome = (ids: string[]) => ids.map((id) => (porId.get(id) ? nomeCurto(porId.get(id) as Membro) : "?")).join(", ") || "—";
      const est = calcularEstatisticas(d);
      const pr = calcularPremios(est);
      const gols = pr.artilheiro.ids.length ? ` · ${pr.artilheiro.valor}` : "";
      setR({ data: ev.data, jogos: d.partidas.filter((p) => p.status === "encerrada").length, artilheiro: nome(pr.artilheiro.ids) + gols, craque: nome(pr.craque.ids) });
    })();
  }, [pelada.id]);

  if (!r) return null;
  const dt = deIso(r.data);
  const caixa = "flex min-w-0 flex-col gap-0.5 rounded-2xl p-3";
  const fundo = { background: `color-mix(in srgb, ${cor ?? "var(--marca)"} 8%, transparent)` };
  return (
    <div className="flex flex-col gap-2.5">
      <h3 className="flex items-center justify-between text-[11px] font-bold tracking-[0.12em] text-apagado uppercase">
        <span>
          Última pelada · {DIAS[dt.getDay()].toLowerCase()} {curtaDia(r.data)}
        </span>
        <Link href={`/${pelada.slug}/fim`} className="normal-case tracking-normal" style={{ color: cor }}>
          Ver tudo ›
        </Link>
      </h3>
      <Link href={`/${pelada.slug}/fim`} className="grid grid-cols-[0.7fr_1fr_1fr] gap-2 text-tinta">
        <div className={caixa} style={fundo}>
          <span className="text-[11px] text-apagado">Jogos</span>
          <span className="font-display text-[22px] leading-tight font-bold">{r.jogos}</span>
        </div>
        <div className={caixa} style={fundo}>
          <span className="text-[11px] text-apagado">⚽ Artilheiro</span>
          <span className="truncate text-sm font-semibold">{r.artilheiro}</span>
        </div>
        <div className={caixa} style={fundo}>
          <span className="text-[11px] text-apagado">⭐ Craque</span>
          <span className="truncate text-sm font-semibold">{r.craque}</span>
        </div>
      </Link>
    </div>
  );
}
