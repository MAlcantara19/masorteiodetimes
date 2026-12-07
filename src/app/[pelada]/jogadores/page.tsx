"use client";
// Elenco da pelada: busca, estrelas (só admin), posição, "sabe marcar", apelido, goleiro, convidado.
import { useCallback, useEffect, useMemo, useState } from "react";
import { criarClienteSupabase } from "@/lib/supabase/client";
import { useSessao } from "@/lib/sessao";
import {
  ATRIBUTOS,
  ATRIBUTOS_PADRAO,
  atributosParaEstrelas,
  carregarElenco,
  mediaAtributos,
  nomeCurto,
  usePelada,
  type Atributos,
  type Membro,
} from "@/lib/pelada";
import { carregarElenco as elencoLocal, formatarNota, NIVEIS, POSICOES } from "@/lib/elenco";
import { normalizar } from "@/lib/lista";
import type { Posicao } from "@/lib/sorteio";
import Estrelas from "@/components/Estrelas";
import Folha, { Escolha, Interruptor } from "@/components/Folha";
import Icone from "@/components/Icone";
import Topo, { Carregando } from "@/components/Topo";
import { ehReserva } from "@/lib/montar-sorteio";
import { NIVEL_TXT, NOME_PE, NOME_POSICAO, useContatos } from "@/lib/contatos";
import { formatarZap, linkZapPara } from "@/lib/whatsapp";

const CURTO: Record<string, string> = {
  "0.5": "Começando", "1": "Muito fraco", "1.5": "Ruim", "2": "Básico", "2.5": "Abaixo da média",
  "3": "Na média", "3.5": "Acima da média", "4": "Bom", "4.5": "Carrega o time", "5": "Fora da curva",
};

type Filtro = "todos" | "D" | "M" | "A" | "gol";
const FILTROS: { id: Filtro; nome: string }[] = [
  { id: "todos", nome: "Todos" },
  { id: "D", nome: "Defesa" },
  { id: "M", nome: "Meio" },
  { id: "A", nome: "Ataque" },
  { id: "gol", nome: "Goleiros" },
];
// Cor da bolinha de cada posição na lista.
const COR_POSICAO: Record<string, string> = { D: "#1B6FD6", M: "#1A8F4E", A: "#B4460B", Q: "#7444D6", G: "#1B1430" };

function iniciais(m: { nome: string; apelido?: string | null }): string {
  const base = (m.apelido || m.nome).trim().split(/\s+/);
  return (base.length > 1 ? base[0][0] + base[1][0] : base[0].slice(0, 2)).toUpperCase();
}

type Rascunho = {
  id: string | null;
  nome: string;
  apelido: string;
  posicao: Posicao;
  sabe_marcar: boolean;
  goleiro: boolean;
  convidado: boolean;
  ativo: boolean;
  mensalista: boolean; // (SQL 0007) entra direto na lista da semana
  admin: boolean; // ajuda a organizar a pelada (mesmos poderes do admin)
  sorteador: boolean; // (SQL 0010) sorteador oficial: no dia de jogo o Início dele vira o passo a passo
  nota: number;
  modo: "simples" | "completa";
  atributos: Atributos;
  email: string;
  profile_id: string | null;
  apelidos: string; // outros nomes, separados por vírgula
  nascimento: string; // "AAAA-MM-DD" (carta de aniversário)
};

function novoRascunho(): Rascunho {
  return {
    id: null, nome: "", apelido: "", posicao: "Q", sabe_marcar: false, goleiro: false, convidado: false, ativo: true, mensalista: false, admin: false, sorteador: false,
    nota: 3, modo: "simples", atributos: { ...ATRIBUTOS_PADRAO }, email: "", profile_id: null, apelidos: "", nascimento: "",
  };
}

export default function JogadoresPage() {
  const { pelada, naoAchou } = usePelada();
  const { carregando, usuario, ehAdmin } = useSessao();
  const admin = pelada ? ehAdmin(pelada.id) : false;
  const [elenco, setElenco] = useState<Membro[] | null>(null);
  const [busca, setBusca] = useState("");
  const [mostrarInativos, setMostrarInativos] = useState(false);
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [edit, setEdit] = useState<Rascunho | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [juntarCom, setJuntarCom] = useState("");
  const contatos = useContatos(pelada?.id, admin);
  const [temLocal, setTemLocal] = useState(0);

  const recarregar = useCallback(async () => {
    if (!pelada) return;
    setElenco(await carregarElenco(pelada.id, admin));
  }, [pelada, admin]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    recarregar();
  }, [recarregar]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTemLocal(elencoLocal().length);
  }, []);

  const lista = useMemo(() => {
    const q = normalizar(busca);
    return (elenco ?? [])
      .filter((m) => (mostrarInativos || m.ativo) && !ehReserva(m))
      .filter((m) => !q || normalizar(`${m.nome} ${m.apelido ?? ""} ${(m.apelidos ?? []).join(" ")}`).includes(q))
      .filter((m) => filtro === "todos" || (filtro === "gol" ? m.goleiro : !m.goleiro && m.posicao === filtro))
      .sort((a, b) => nomeCurto(a).localeCompare(nomeCurto(b)));
  }, [elenco, busca, mostrarInativos, filtro]);

  if (naoAchou) return <main className="p-6 text-center text-apagado">Pelada não encontrada.</main>;
  if (!pelada || carregando || !elenco) return <Carregando />;
  if (!usuario || !admin) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-col gap-3 px-4 py-6">
        <Topo titulo="Jogadores" sub={pelada.nome} voltar="/" />
        <p className="rounded-2xl border border-borda bg-white p-4 text-sm text-apagado">Só os admins da pelada mexem no elenco.</p>
      </main>
    );
  }

  function abrir(m: Membro) {
    const n = m.nota;
    setEdit({
      id: m.id, nome: m.nome, apelido: m.apelido ?? "", posicao: m.posicao, sabe_marcar: m.sabe_marcar, goleiro: m.goleiro,
      convidado: m.convidado, ativo: m.ativo, mensalista: !!m.mensalista, admin: m.papel === "admin", sorteador: !!m.sorteador, nota: n ? Number(n.nota_simples) : 3,
      modo: n?.usar_completa ? "completa" : "simples", atributos: n?.atributos ?? { ...ATRIBUTOS_PADRAO },
      email: "", profile_id: m.profile_id, apelidos: (m.apelidos ?? []).join(", "), nascimento: m.nascimento ?? "",
    });
    // E-mail do Google guardado pra ligar a conta (SQL 0007; só admin vê).
    criarClienteSupabase()
      .from("membros_email")
      .select("email")
      .eq("membro_id", m.id)
      .maybeSingle()
      .then(({ data }) => data?.email && setEdit((e) => (e && e.id === m.id && !e.email ? { ...e, email: data.email } : e)));
  }

  async function salvar() {
    if (!edit || !pelada || !usuario) return;
    if (!edit.nome.trim()) return setAviso("Coloca o nome do jogador.");
    if (edit.id && edit.profile_id === usuario.id && !edit.admin && !confirm("Tirar o seu próprio admin? Você deixa de organizar esta pelada.")) return;
    setSalvando(true);
    const sb = criarClienteSupabase();
    let profileId = edit.profile_id;
    let esperandoLogin = false;
    if (edit.email.trim()) {
      const { data } = await sb.rpc("buscar_perfil", { p_email: edit.email.trim() });
      // Ainda não entrou no app: guarda o e-mail e a conta liga sozinha no primeiro login com ele.
      if (data?.length) profileId = data[0].id;
      else esperandoLogin = true;
    }
    const dados = {
      pelada_id: pelada.id, nome: edit.nome.trim(), apelido: edit.apelido.trim() || null, posicao: edit.posicao,
      sabe_marcar: edit.sabe_marcar, goleiro: edit.goleiro, convidado: edit.convidado, ativo: edit.ativo, profile_id: profileId,
      papel: edit.admin ? "admin" : "jogador",
    };
    const apelidos = [...new Set(edit.apelidos.split(",").map((x) => x.trim()).filter(Boolean))];
    const salvarMembro = (d: object) =>
      edit.id ? sb.from("membros").update(d).eq("id", edit.id).select("id").single() : sb.from("membros").insert(d).select("id").single();
    let res = await salvarMembro({ ...dados, apelidos, nascimento: edit.nascimento || null });
    // Banco ainda sem as colunas novas (SQL 0002/0003 não rodados): salva o que der.
    if (res.error && /nascimento/.test(res.error.message)) res = await salvarMembro({ ...dados, apelidos });
    if (res.error && /apelidos/.test(res.error.message)) res = await salvarMembro(dados);
    if (res.error || !res.data) {
      setSalvando(false);
      return setAviso(res.error?.code === "23505" ? "Essa pessoa já está no elenco." : "Não deu pra salvar.");
    }
    // Mensalista e e-mail do Google (SQL 0007: antes dele, só não salva essas duas coisas).
    await sb.from("membros").update({ mensalista: edit.mensalista }).eq("id", res.data.id);
    await sb.from("membros").update({ sorteador: edit.sorteador }).eq("id", res.data.id);
    const emailRes = edit.email.trim()
      ? await sb.from("membros_email").upsert({ membro_id: res.data.id, email: edit.email.trim().toLowerCase() })
      : await sb.from("membros_email").delete().eq("membro_id", res.data.id);
    if (esperandoLogin && emailRes.error) {
      setSalvando(false);
      return setAviso("Ninguém com esse e-mail entrou no app ainda. Rode o SQL 0007 no Supabase pra guardar o e-mail e ligar a conta sozinha depois.");
    }
    const completa = edit.modo === "completa";
    await sb.from("notas").upsert({
      membro_id: res.data.id,
      nota_simples: completa ? atributosParaEstrelas(edit.atributos) : edit.nota,
      atributos: completa || edit.id ? edit.atributos : null,
      usar_completa: completa,
      atualizado_por: usuario.id,
      updated_at: new Date().toISOString(),
    });
    setSalvando(false);
    setEdit(null);
    setAviso(esperandoLogin ? "Salvo! Quando ele entrar no app com esse e-mail do Google, a conta liga sozinha." : null);
    recarregar();
  }

  async function desligarConta() {
    if (!edit?.id || !confirm("Desligar a conta deste nome? A pessoa vai poder escolher o nome certo de novo.")) return;
    const { error } = await criarClienteSupabase().rpc("desligar_conta", { p_membro: edit.id });
    if (error) return setAviso(error.message.includes("Could not find") ? "Falta rodar o SQL 0008 no Supabase." : "Não deu pra desligar (admin não pode ser desligado assim).");
    setEdit({ ...edit, profile_id: null });
    recarregar();
  }

  async function juntar() {
    if (!edit?.id || !juntarCom) return;
    const outro = (elenco ?? []).find((m) => m.id === juntarCom);
    if (!outro) return;
    if (outro.profile_id && edit.profile_id) return setAviso("As duas fichas têm conta. Desliga uma delas primeiro.");
    if (!confirm(`Juntar "${nomeCurto(outro)}" em "${edit.nome}"? A ficha "${nomeCurto(outro)}" some e tudo dela vem pra cá. Não dá pra desfazer.`)) return;
    const { error } = await criarClienteSupabase().rpc("juntar_membros", { p_manter: edit.id, p_juntar: juntarCom });
    if (error) return setAviso(error.message.includes("Could not find") ? "Falta rodar o SQL 0008 no Supabase." : "Não deu pra juntar as fichas.");
    setJuntarCom("");
    setEdit(null);
    setAviso("Fichas juntadas!");
    recarregar();
  }

  async function importarLocal() {
    if (!pelada || !usuario) return;
    const locais = elencoLocal();
    const existentes = new Set((elenco ?? []).map((m) => normalizar(m.nome)));
    const novos = locais.filter((j) => !existentes.has(normalizar(j.nome)));
    if (!novos.length) return setAviso("Todo mundo deste aparelho já está no elenco.");
    const sb = criarClienteSupabase();
    const { data, error } = await sb
      .from("membros")
      .insert(novos.map((j) => ({ pelada_id: pelada.id, nome: j.nome, apelido: j.apelido || null, posicao: j.posicao, goleiro: j.goleiro })))
      .select("id, nome");
    if (error || !data) return setAviso("Não deu pra trazer o elenco.");
    const porNome = new Map(novos.map((j) => [j.nome, j]));
    await sb.from("notas").upsert(
      data.map((m) => ({ membro_id: m.id, nota_simples: porNome.get(m.nome)?.nota ?? 3, atualizado_por: usuario.id })),
    );
    setAviso(`${data.length} jogadores trazidos deste aparelho.`);
    recarregar();
  }

  const ativos = elenco.filter((m) => m.ativo && !ehReserva(m));
  const notaDe = (m: Membro) => (m.nota ? Number(m.nota.nota_simples) : 3);
  const mediaElenco = ativos.length ? ativos.reduce((t, m) => t + notaDe(m), 0) / ativos.length : 0;
  const media = edit ? mediaAtributos(edit.atributos) : 0;
  const grupos = [
    { id: "linha", titulo: "Linha", membros: lista.filter((m) => !m.goleiro) },
    { id: "gol", titulo: "Goleiros", membros: lista.filter((m) => m.goleiro) },
  ].filter((g) => g.membros.length);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-6">
      <Topo
        titulo="Jogadores"
        sub={pelada.nome}
        voltar="/"
        direita={
          <button type="button" aria-label="Adicionar jogador" onClick={() => setEdit(novoRascunho())} className="flex h-11 items-center gap-1.5 rounded-full bg-roxo px-4 text-sm font-semibold text-white">
            <Icone nome="somar" tamanho={18} /> Novo
          </button>
        }
      />

      <div className="grid grid-cols-4 gap-2">
        {[
          { rot: "No elenco", val: String(ativos.length) },
          { rot: "Goleiros", val: String(ativos.filter((m) => m.goleiro).length) },
          { rot: "Com conta", val: String(ativos.filter((m) => m.profile_id).length) },
          { rot: "Média ★", val: mediaElenco ? formatarNota(Math.round(mediaElenco * 10) / 10) : "—" },
        ].map((x) => (
          <div key={x.rot} className="flex flex-col gap-0.5 rounded-2xl border border-borda bg-white px-3 py-2.5">
            <span className="font-display text-xl leading-tight font-bold tabular-nums">{x.val}</span>
            <span className="text-[11px] text-apagado">{x.rot}</span>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3">
        <label className="flex h-12 items-center gap-2 rounded-2xl border border-borda bg-white px-3.5">
          <Icone nome="busca" tamanho={18} className="text-apagado" />
          <span className="sr-only">Buscar jogador</span>
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar pelo nome ou apelido" className="h-full flex-1 bg-transparent text-[15px] outline-none" />
        </label>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {FILTROS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFiltro(f.id)}
              aria-pressed={filtro === f.id}
              className={`h-9 shrink-0 rounded-full px-4 text-sm font-semibold ${filtro === f.id ? "bg-roxo text-white" : "border border-borda bg-white text-apagado"}`}
            >
              {f.nome}
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between px-1 text-[13px] text-apagado">
          <span>Toca no jogador pra avaliar</span>
          <button type="button" onClick={() => setMostrarInativos(!mostrarInativos)} className="font-semibold text-roxo">
            {mostrarInativos ? "Esconder inativos" : "Ver inativos"}
          </button>
        </div>
      </div>

      {aviso && !edit && (
        <p role="status" className="rounded-2xl bg-roxo-suave px-4 py-3 text-sm text-roxo-escuro">
          {aviso}
        </p>
      )}

      {temLocal > 0 && elenco.length === 0 && (
        <button type="button" onClick={importarLocal} className="rounded-2xl border-2 border-dashed border-roxo bg-white p-4 text-left text-sm">
          <strong className="text-roxo">Trazer elenco deste aparelho</strong>
          <br />
          <span className="text-apagado">Achei {temLocal} jogadores salvos na versão sem login. Toca pra copiar com as estrelas.</span>
        </button>
      )}

      {grupos.map((g) => (
        <section key={g.id} className="flex flex-col gap-2.5">
          <h2 className="flex items-baseline justify-between px-1 text-[11px] font-bold tracking-[0.12em] text-apagado uppercase">
            <span>{g.titulo}</span>
            <span>{g.membros.length}</span>
          </h2>
          <div className="flex flex-col overflow-hidden rounded-2xl border border-borda bg-white">
            {g.membros.map((m) => {
              const n = notaDe(m);
              return (
                <button key={m.id} type="button" onClick={() => abrir(m)} className={`flex items-center gap-3 border-b border-borda px-4 py-3.5 text-left last:border-0 ${m.ativo ? "" : "opacity-50"}`}>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[13px] font-bold text-white" style={{ background: COR_POSICAO[m.goleiro ? "G" : m.posicao] ?? COR_POSICAO.Q }}>
                    {iniciais(m)}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate font-semibold">
                      {nomeCurto(m)}
                      {m.sorteador && <span className="ml-1.5 text-[12px]" title="Sorteador oficial">🎲</span>}
                      {m.profile_id && <span className="ml-1.5 text-[12px]" title="Ligado a uma conta">🔗</span>}
                    </span>
                    <span className="flex flex-wrap items-center gap-1 text-[12px] text-apagado">
                      <span>{m.goleiro ? "Goleiro" : POSICOES[m.posicao]}</span>
                      <span>· {CURTO[String(n)]}</span>
                      {m.convidado && <span className="rounded bg-alerta-suave px-1.5 py-px text-[11px] text-alerta-escuro">convidado</span>}
                      {m.papel === "admin" && <span className="rounded bg-noite px-1.5 py-px text-[11px] text-white">admin</span>}
                      {m.mensalista && <span className="rounded bg-roxo-suave px-1.5 py-px text-[11px] font-bold text-roxo-escuro">MENSAL</span>}
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-0.5">
                    <span className="font-display text-lg leading-none font-bold tabular-nums">{formatarNota(n)}</span>
                    <Estrelas valor={n} tamanho={12} />
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
      {!grupos.length && (
        <p className="rounded-2xl border border-borda bg-white p-4 text-sm text-apagado">{busca || filtro !== "todos" ? "Ninguém com esse filtro." : "Elenco vazio. Toca em + Novo pra adicionar."}</p>
      )}

      <Folha aberta={!!edit} titulo={edit?.id ? nomeCurto({ nome: edit.nome, apelido: edit.apelido }) || "Jogador" : "Novo jogador"} aoFechar={() => setEdit(null)}>
        {edit && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1 text-[13px] font-semibold">
                Nome
                <input value={edit.nome} onChange={(e) => setEdit({ ...edit, nome: e.target.value })} className="h-11 rounded-xl border border-borda px-3 text-[15px] font-normal" />
              </label>
              <label className="flex flex-col gap-1 text-[13px] font-semibold">
                Apelido
                <input value={edit.apelido} onChange={(e) => setEdit({ ...edit, apelido: e.target.value })} className="h-11 rounded-xl border border-borda px-3 text-[15px] font-normal" />
              </label>
            </div>

            <label className="flex flex-col gap-1 text-[13px] font-semibold">
              Outros nomes (separados por vírgula)
              <input
                value={edit.apelidos}
                onChange={(e) => setEdit({ ...edit, apelidos: e.target.value })}
                placeholder="Bruno, Vida Animal, Bruno Vida Animal"
                className="h-11 rounded-xl border border-borda px-3 text-[15px] font-normal"
              />
              <span className="font-normal text-apagado">Quando colar a lista do Zap, qualquer um desses nomes vira este jogador.</span>
            </label>
            <label className="flex flex-col gap-1 text-[13px] font-semibold">
              Aniversário (opcional)
              <input type="date" value={edit.nascimento} onChange={(e) => setEdit({ ...edit, nascimento: e.target.value })} className="h-11 rounded-xl border border-borda px-3 text-[15px] font-normal" />
              <span className="font-normal text-apagado">No dia, a carta dele vira a carta de aniversário 🎂</span>
            </label>

            <Escolha
              rotulo="Tipo de avaliação"
              valor={edit.modo}
              aoMudar={(v) => setEdit({ ...edit, modo: v })}
              opcoes={[{ valor: "simples", rotulo: "Simples" }, { valor: "completa", rotulo: "Completa" }]}
            />

            {edit.modo === "simples" ? (
              <div className="flex flex-col items-center gap-1.5 rounded-2xl bg-fundo p-4 text-center">
                <Estrelas valor={edit.nota} onChange={(v) => setEdit({ ...edit, nota: v })} tamanho={44} />
                <span className="font-display text-3xl font-bold">{formatarNota(edit.nota)}</span>
                <span className="text-sm font-semibold">{NIVEIS[String(edit.nota)]}</span>
                <span className="text-xs text-apagado">Toca na metade esquerda da estrela pra dar meia</span>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5 rounded-2xl bg-fundo p-4">
                {ATRIBUTOS.map((a) => (
                  <label key={a.chave} className="grid grid-cols-[110px_1fr_24px] items-center gap-2 text-sm">
                    <span className="font-semibold">{a.rotulo}</span>
                    <input
                      type="range"
                      min={0}
                      max={10}
                      value={edit.atributos[a.chave]}
                      onChange={(e) => setEdit({ ...edit, atributos: { ...edit.atributos, [a.chave]: Number(e.target.value) } })}
                      className="accent-roxo"
                    />
                    <span className="text-right font-display font-semibold tabular-nums">{edit.atributos[a.chave]}</span>
                  </label>
                ))}
                <span className="text-center text-[13px] text-apagado">
                  Nota geral {media.toFixed(1).replace(".", ",")} de 10 · equivale a {formatarNota(atributosParaEstrelas(edit.atributos))} estrelas
                </span>
              </div>
            )}

            <div className="flex flex-col gap-2">
              <span className="text-[13px] font-semibold">Onde joga</span>
              <Escolha
                rotulo="Posição"
                valor={edit.posicao}
                aoMudar={(v) => setEdit({ ...edit, posicao: v })}
                opcoes={[
                  { valor: "D", rotulo: "Defesa" },
                  { valor: "M", rotulo: "Meio" },
                  { valor: "A", rotulo: "Ataque" },
                  { valor: "Q", rotulo: "Qualquer" },
                ]}
              />
            </div>

            <div className="flex flex-col divide-y divide-borda rounded-2xl border border-borda">
              {(
                [
                  ["sabe_marcar", "Sabe marcar"],
                  ["goleiro", "É goleiro"],
                  ["mensalista", "Mensalista (já entra na lista toda semana)"],
                  ["admin", "Admin (ajuda a organizar: lista, sorteio, placar)"],
                  ["sorteador", "Sorteador oficial (o dia de jogo fica com ele)"],
                  ["convidado", "Convidado (não é fixo)"],
                  ["ativo", "Ativo no elenco"],
                ] as const
              ).map(([k, r]) => (
                <div key={k} className="flex items-center justify-between px-4 py-2.5 text-sm font-semibold">
                  {r}
                  <Interruptor rotulo={r} ligado={edit[k]} aoMudar={(v) => setEdit({ ...edit, [k]: v })} />
                </div>
              ))}
            </div>

            <label className="flex flex-col gap-1 text-[13px] font-semibold">
              {edit.profile_id ? "Já ligado a uma conta. Trocar pelo e-mail:" : "Ligar à conta do jogador (e-mail do Google, opcional)"}
              <input
                type="email"
                value={edit.email}
                onChange={(e) => setEdit({ ...edit, email: e.target.value })}
                placeholder="jogador@gmail.com"
                className="h-11 rounded-xl border border-borda px-3 text-[15px] font-normal"
              />
            </label>

            {edit.id && contatos.get(edit.id) && (() => {
              const c = contatos.get(edit.id as string)!;
              return (
                <div className="flex flex-col gap-1 rounded-xl border border-roxo/30 bg-roxo-suave/40 px-3 py-2 text-[13px]">
                  <span className="font-semibold">O que ele colocou no perfil (só admin vê)</span>
                  {c.whatsapp && (
                    <span className="flex items-center justify-between gap-2">
                      📱 {formatarZap(c.whatsapp)}
                      <a href={linkZapPara(c.whatsapp, `Fala, ${edit.apelido || edit.nome}! `)} target="_blank" rel="noreferrer" className="rounded-full bg-zap px-3 py-1 text-xs font-bold text-white">
                        Chamar no Zap
                      </a>
                    </span>
                  )}
                  {c.nascimento && <span>🎂 {c.nascimento.split("-").reverse().join("/")}</span>}
                  {(c.posicao || c.pe) && (
                    <span>
                      ⚽ Gosta de jogar: {[c.posicao ? NOME_POSICAO[c.posicao] : null, c.pe ? NOME_PE[c.pe] : null].filter(Boolean).join(" · ")}
                    </span>
                  )}
                  {c.autoavaliacao ? (
                    <span>
                      ⭐ Se avaliou: {"★".repeat(c.autoavaliacao)} ({NIVEL_TXT[c.autoavaliacao]})
                    </span>
                  ) : null}
                </div>
              );
            })()}

            {edit.id && edit.profile_id && (
              <div className="flex items-center justify-between gap-2 rounded-xl bg-fundo px-3 py-2 text-[13px]">
                <span>🔗 Ligado a uma conta do Google (a pessoa escolheu o nome ou o admin ligou).</span>
                <button type="button" onClick={desligarConta} className="shrink-0 font-semibold text-alerta-escuro">
                  Desligar
                </button>
              </div>
            )}

            {edit.id && (
              <div className="flex flex-col gap-1.5 rounded-xl border border-dashed border-borda p-3 text-[13px]">
                <span className="font-semibold">É a mesma pessoa que outra ficha? Juntar</span>
                <span className="text-apagado">
                  Ex.: ele entrou no app e virou uma ficha nova. Escolhe a outra ficha: tudo dela (conta, gols, presença, votos) vem pra esta, que mantém a nota, e a outra some.
                </span>
                <div className="flex gap-2">
                  <select value={juntarCom} onChange={(e) => setJuntarCom(e.target.value)} aria-label="Ficha pra juntar" className="h-10 min-w-0 flex-1 rounded-xl border border-borda bg-white px-2 text-sm">
                    <option value="">Escolhe a outra ficha…</option>
                    {(elenco ?? [])
                      .filter((m) => m.id !== edit.id && !ehReserva(m))
                      .sort((a, b) => Number(!!b.profile_id) - Number(!!a.profile_id) || nomeCurto(a).localeCompare(nomeCurto(b)))
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {nomeCurto(m)}
                          {m.profile_id ? " · tem conta 🔗" : ""}
                          {m.convidado ? " · convidado" : ""}
                        </option>
                      ))}
                  </select>
                  <button type="button" onClick={juntar} disabled={!juntarCom} className="h-10 shrink-0 rounded-xl bg-noite px-3 text-sm font-semibold text-white disabled:opacity-40">
                    Juntar
                  </button>
                </div>
              </div>
            )}

            {aviso && (
              <p role="alert" className="rounded-xl bg-alerta-suave px-3 py-2 text-sm text-alerta-escuro">
                {aviso}
              </p>
            )}

            <button type="button" onClick={salvar} disabled={salvando} className="h-12 rounded-xl bg-roxo font-semibold text-white disabled:opacity-60">
              {salvando ? "Salvando…" : "Salvar"}
            </button>
          </>
        )}
      </Folha>
    </main>
  );
}
