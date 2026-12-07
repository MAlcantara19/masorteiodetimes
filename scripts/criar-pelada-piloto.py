# Cria a "Pelada Piloto": pelada de demonstração com 30 jogadores fictícios e 6 peladas de histórico.
# As notas vão de 0,5 a 5 estrelas (bem espalhadas) e cada jogador tem um estilo na avaliação completa
# (veloz, técnico, xerife, matador...), pra dar pra testar o sorteio com elenco bem desigual.
# Uso (na pasta do projeto, com o .env.local preenchido):  python scripts/criar-pelada-piloto.py
# Se a Pelada Piloto já existir, apaga e cria de novo.
import json
import os
import random
import urllib.request
from datetime import datetime, timedelta, timezone


def ler_env():
    for linha in open(".env.local", encoding="utf-8"):
        if "=" in linha and not linha.startswith("#"):
            k, v = linha.strip().split("=", 1)
            os.environ.setdefault(k, v)


ler_env()
U = os.environ["NEXT_PUBLIC_SUPABASE_URL"].rstrip("/")
K = os.environ["SUPABASE_SECRET_KEY"]
H = {"apikey": K, "Authorization": "Bearer " + K, "Content-Type": "application/json", "Prefer": "return=representation"}


def api(metodo, caminho, corpo=None):
    dados = json.dumps(corpo).encode() if corpo is not None else None
    r = urllib.request.Request(U + "/rest/v1/" + caminho, method=metodo, headers=H, data=dados)
    with urllib.request.urlopen(r) as resp:
        txt = resp.read().decode()
        return json.loads(txt) if txt else None


random.seed(27)
master = api("GET", "profiles?select=id&is_master=eq.true&limit=1")[0]["id"]

# Apaga a piloto antiga. Lances e partidas primeiro: apagar a pelada direto esbarra num gatilho dos lances.
for p in api("GET", "peladas?select=id&slug=eq.piloto"):
    for ev in api("GET", "eventos?select=id&pelada_id=eq." + p["id"]):
        for pt in api("GET", "partidas?select=id&evento_id=eq." + ev["id"]):
            api("DELETE", "lances?partida_id=eq." + pt["id"])
        api("DELETE", "partidas?evento_id=eq." + ev["id"])
    api("DELETE", "peladas?id=eq." + p["id"])

pelada = api("POST", "peladas", {
    "nome": "Pelada Piloto", "slug": "piloto", "dia_semana": 3, "horario": "19:00", "horario_fim": "21:00",
    "local": "Arena Piloto", "regra_fim": "tempo", "minutos": 7, "gols_limite": 2,
    "regra_empate": "sai_quem_ficou", "criado_por": master, "cor_banner": "#0B6E4F", "cor_secundaria": "#F5C400",
    "plano": "completo", "demo": True,
})[0]
PID = pelada["id"]

# 26 de linha + 4 goleiros, todos fictícios: (nome, apelido, estrelas, posição, estilo)
LINHA = [
    ("Gabriel Costa", "Gabigol", 5, "A", "matador"), ("Vinícius Rocha", "Vini", 5, "M", "craque"),
    ("Carlos Eduardo", "Cadu", 4.5, "A", "veloz"), ("Caio Ribeiro", "Xerife", 4.5, "D", "xerife"),
    ("Marcos Paulo", "Maestro", 4.5, "M", "tecnico"), ("Rafael Moreira", "Rafinha", 4, "M", "carregador"),
    ("Pedro Henrique", "PH", 4, "A", "matador"), ("Wellington Braga", "Tom", 4, "D", "xerife"),
    ("Bruno Lima", "Bruneta", 3.5, "M", "tecnico"), ("Renato Campos", "Renatinho", 3.5, "A", "veloz"),
    ("Rodrigo Pires", "Digão", 3.5, "D", "brucutu"), ("Lucas Almeida", "Luquinha", 3, "M", "carregador"),
    ("Daniel Araújo", "Danilo", 3, "Q", "regular"), ("Eduardo Neves", "Dudu", 3, "A", "fominha"),
    ("Felipe Santos", "Felipão", 2.5, "D", "brucutu"), ("Gustavo Reis", "Guga", 2.5, "Q", "regular"),
    ("Matheus Prado", "Mateuzinho", 2.5, "M", "fominha"), ("André Luiz", "Dedé", 2, "D", "esforcado"),
    ("Thiago Martins", "Thiaguinho", 2, "Q", "veloz"), ("Fábio Júnior", "Fabinho", 2, "A", "fominha"),
    ("Leandro Dias", "Leleco", 1.5, "D", "esforcado"), ("Igor Teixeira", "Igão", 1.5, "Q", "brucutu"),
    ("Sérgio Lopes", "Serginho", 1, "Q", "esforcado"), ("Júlio Mendes", "Julinho", 1, "A", "perna"),
    ("Hugo Barbosa", "Perna", 0.5, "Q", "perna"), ("Otávio Silva", "Tatá", 0.5, "D", "perna"),
]
GOLEIROS = [("Roberto Farias", "Paredão", 5), ("Fernando Prado", "Prass", 3.5), ("Marcos Rocha", "Marcão", 2), ("José Mário", "Zé Frango", 1)]

# Avaliação completa (0 a 10): o estilo puxa uns atributos pra cima e outros pra baixo em volta da nota.
ATRIB = ["folego", "habilidade", "nocao", "joga_pro_time", "fisico", "defesa", "finalizacao"]
ESTILOS = {
    "matador": {"finalizacao": 3, "habilidade": 1, "defesa": -3, "folego": -1, "joga_pro_time": -1},
    "craque": {"habilidade": 3, "nocao": 2, "finalizacao": 1, "fisico": -1},
    "veloz": {"folego": 3, "fisico": 2, "nocao": -2, "defesa": -1},
    "xerife": {"defesa": 4, "fisico": 2, "finalizacao": -3, "habilidade": -1},
    "tecnico": {"habilidade": 2, "nocao": 3, "fisico": -2, "folego": -1},
    "carregador": {"folego": 3, "joga_pro_time": 3, "finalizacao": -2},
    "brucutu": {"fisico": 4, "defesa": 2, "habilidade": -3, "nocao": -1},
    "regular": {},
    "fominha": {"habilidade": 1, "finalizacao": 1, "joga_pro_time": -4, "nocao": -2},
    "esforcado": {"folego": 3, "joga_pro_time": 3, "habilidade": -2, "finalizacao": -2},
    "perna": {"folego": -1, "joga_pro_time": 2, "habilidade": -2, "nocao": -1},
}


def atributos(estrelas, estilo):
    base = estrelas * 2
    return {a: max(0, min(10, round(base + ESTILOS[estilo].get(a, 0) + random.uniform(-0.8, 0.8)))) for a in ATRIB}


rows = [
    {"pelada_id": PID, "nome": n, "apelido": a, "posicao": pos, "goleiro": False, "convidado": i >= 24, "sabe_marcar": pos == "D"}
    for i, (n, a, _, pos, _e) in enumerate(LINHA)
]
rows += [{"pelada_id": PID, "nome": n, "apelido": a, "posicao": "Q", "goleiro": True, "convidado": False, "sabe_marcar": False} for n, a, _ in GOLEIROS]
membros = api("POST", "membros", rows)
estrelas = [x[2] for x in LINHA] + [g[2] for g in GOLEIROS]
nota = {m["id"]: e for m, e in zip(membros, estrelas)}
estilos = [x[4] for x in LINHA] + ["xerife"] * len(GOLEIROS)
api("POST", "notas", [
    {"membro_id": m["id"], "nota_simples": e, "atributos": atributos(e, est), "atualizado_por": master}
    for m, e, est in zip(membros, estrelas, estilos)
])
ids_linha = [m["id"] for m in membros if not m["goleiro"]]
ids_gol = [m["id"] for m in membros if m["goleiro"]]


def sortear(jog):
    # serpentina pela nota (com um pouco de sorte): times parecidos
    jog = sorted(jog, key=lambda x: -(nota[x] + random.uniform(-0.4, 0.4)))
    times = [[], [], []]
    ordem = [0, 1, 2, 2, 1, 0]
    for i, j in enumerate(jog):
        times[ordem[i % 6]].append(j)
    return times


hoje = datetime.now(timezone.utc)
volta = (hoje.weekday() - 2) % 7 or 7  # última quarta antes de hoje
quartas = sorted(hoje - timedelta(days=volta) - timedelta(weeks=k) for k in range(6))

for dia in quartas:
    data = dia.strftime("%Y-%m-%d")
    presentes = random.sample(ids_linha, 15)
    gks = random.sample(ids_gol, 3)
    inicio = datetime(dia.year, dia.month, dia.day, 22, 0, tzinfo=timezone.utc)  # 19h em Brasília
    ev = api("POST", "eventos", {
        "pelada_id": PID, "data": data, "horario": "19:00", "status": "encerrado",
        "iniciado_em": inicio.isoformat(), "encerrado_em": (inicio + timedelta(hours=2)).isoformat(),
    })[0]
    api("POST", "presencas",
        [{"evento_id": ev["id"], "membro_id": m, "status": "confirmado", "goleiro": False, "ordem": i} for i, m in enumerate(presentes)]
        + [{"evento_id": ev["id"], "membro_id": g, "status": "confirmado", "goleiro": True, "ordem": 20 + i} for i, g in enumerate(gks)])
    times = sortear(presentes)
    api("POST", "sorteios", {"evento_id": ev["id"], "numero": 1, "times": times, "goleiros": gks, "espera": [], "oficial": True, "criado_por": master})

    forca = [sum(nota[j] for j in t) for t in times]
    em_campo, fila, veterano = [0, 1], [2], None
    t0 = inicio
    gols_dia, assist_dia = {}, {}
    sofridos = {g: [0, 0] for g in gks}
    jogos = random.randint(8, 10)
    for numero in range(1, jogos + 1):
        a, b = em_campo
        placar = [0, 0]
        lances = []
        for lado, t in ((0, a), (1, b)):
            outro = b if lado == 0 else a
            media = 0.9 + (forca[t] - forca[outro]) * 0.12
            n = max(0, min(5, int(round(random.gauss(media, 1)))))
            for _ in range(n):
                autor = random.choices(times[t], weights=[nota[x] ** 2 for x in times[t]])[0]
                assist = random.choice([x for x in times[t] if x != autor]) if random.random() < 0.6 else None
                lances.append({"tipo": "gol", "time": t, "autor_id": autor, "assist_id": assist, "minuto": random.randint(1, 7)})
                placar[lado] += 1
                gols_dia[autor] = gols_dia.get(autor, 0) + 1
                if assist:
                    assist_dia[assist] = assist_dia.get(assist, 0) + 1
        pausa = random.choice([0, 0, 30, 60, 90])
        p = api("POST", "partidas", {
            "evento_id": ev["id"], "numero": numero, "time_a": a, "time_b": b, "goleiro_a": gks[a], "goleiro_b": gks[b],
            "duracao_seg": 420, "status": "encerrada", "placar_a": placar[0], "placar_b": placar[1],
            "inicio_em": t0.isoformat(), "encerrada_em": (t0 + timedelta(seconds=420 + pausa)).isoformat(), "segundos_pausados": pausa,
            "vencedor": a if placar[0] > placar[1] else b if placar[1] > placar[0] else None,
        })[0]
        if lances:
            api("POST", "lances", [{
                **l, "partida_id": p["id"], "criado_por": master, "criado_por_nome": "Demo",
                "created_at": (t0 + timedelta(minutes=l["minuto"])).isoformat(),
            } for l in lances])
        sofridos[gks[a]][0] += placar[1]
        sofridos[gks[a]][1] += 1
        sofridos[gks[b]][0] += placar[0]
        sofridos[gks[b]][1] += 1
        t0 += timedelta(seconds=420 + pausa + 120)
        # quem ganha fica; empate sai quem estava há mais tempo
        if placar[0] != placar[1]:
            venc, perd = (a, b) if placar[0] > placar[1] else (b, a)
        else:
            perd = veterano if veterano in (a, b) else a
            venc = b if perd == a else a
        fila.append(perd)
        em_campo = [venc, fila.pop(0)]
        veterano = venc

    # votação (1 voto por categoria, só pra demonstração) e medalhas do dia
    fecha = (inicio + timedelta(hours=26)).isoformat()
    vots = api("POST", "votacoes", [{"evento_id": ev["id"], "categoria": c, "abre": (inicio + timedelta(hours=2)).isoformat(), "fecha": fecha} for c in ("craque", "bagre", "goleiro")])
    craque = max(presentes, key=lambda x: gols_dia.get(x, 0) * 2 + assist_dia.get(x, 0) + nota[x])
    bagre = min(presentes, key=lambda x: nota[x] + gols_dia.get(x, 0))
    gol_melhor = min(gks, key=lambda g: sofridos[g][0] / max(1, sofridos[g][1]))
    escolha = {"craque": craque, "bagre": bagre, "goleiro": gol_melhor}
    api("POST", "votos", [{"votacao_id": v["id"], "eleitor_id": master, "votado_id": escolha[v["categoria"]]} for v in vots])
    med = []
    if gols_dia:
        mx = max(gols_dia.values())
        med += [{"membro_id": m, "tipo": "artilheiro", "periodo": data, "valor": mx} for m, g in gols_dia.items() if g == mx]
    if assist_dia:
        mx = max(assist_dia.values())
        med += [{"membro_id": m, "tipo": "garcom", "periodo": data, "valor": mx} for m, g in assist_dia.items() if g == mx]
    med.append({"membro_id": gol_melhor, "tipo": "muralha", "periodo": data, "valor": sofridos[gol_melhor][0]})
    api("POST", "medalhas", med)
    print(f"{data}: 15 de linha + 3 goleiros, {jogos} jogos, {sum(gols_dia.values())} gols")

print(f"Pelada Piloto pronta: {len(membros)} jogadores. Endereços: /piloto e /p/piloto")
