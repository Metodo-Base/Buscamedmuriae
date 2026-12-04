"""Limpa o guia_medico_muriae_completo.csv e gera profissionais.json ({rows, meta})."""
import csv, json, re, sys, unicodedata

src, out = sys.argv[1], sys.argv[2]

def sem_acento(s):
    return unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()

AREAS = [  # ordem importa: o primeiro termo encontrado define a area
    (["drogaria", "farmacia"], "Farmácia"),
    (["hospital", "upa"], "Hospital / UPA"),
    (["odont", "dent", "endodont", "implant", "ortodont", "protes", "buco", "orofacial", "cranio-maxilo"], "Odontologia"),
    (["neuropsic", "psicol", "psicolog", "psc", "terapeuta cognitiva", "terapeuta integrativa", "terapia complementar"], "Psicologia e terapias"),
    (["psiquiat"], "Psiquiatria"),
    (["fisioter", "fonoaud", "terapeuta ocupacional", "nutricion", "crfa"], "Fisioterapia, fono e nutrição"),
    (["harmonizacao facial", "estetica", "emagrecimento"], "Estética e emagrecimento"),
    (["analises", "laborat", "radiolog", "imagem", "medicina nuclear", "patolog"], "Diagnóstico e laboratório"),
    (["cardio"], "Cardiologia"),
    (["angiolog", "vascular"], "Angiologia e vascular"),
    (["gineco", "obstet"], "Ginecologia e obstetrícia"),
    (["pediat", "neonat", "hematopediatra"], "Pediatria"),
    (["oncolog", "radioterap", "cancer"], "Oncologia"),
    (["ortoped", "traumat", "cirurgiao da mao"], "Ortopedia"),
    (["neuro"], "Neurologia e neurocirurgia"),
    (["dermat"], "Dermatologia"),
    (["oftalm"], "Oftalmologia"),
    (["otorrino"], "Otorrinolaringologia"),
    (["urolog"], "Urologia"),
    (["endocrin", "endoclin", "metabol", "nutrolog", "nutroloc"], "Endocrinologia e nutrologia"),
    (["gastro", "endoscop", "coloproct", "aparelho digestivo"], "Gastroenterologia"),
    (["anestes"], "Anestesiologia"),
    (["pneumo"], "Pneumologia"),
    (["reumat"], "Reumatologia"),
    (["nefrolog"], "Nefrologia"),
    (["hemat"], "Hematologia"),
    (["cirurg"], "Cirurgia"),
    (["clinica medica", "clinico", "clinica medica", "internista", "familia", "geriatr", "medicina do trabalho", "intensiv"], "Clínica médica e família"),
]
REGISTRO = re.compile(r"^(CRM|CRO|CRFA|CRP|RQE)\b", re.I)

def area_de(esp, categoria):
    t = sem_acento(esp)
    for termos, nome in AREAS:
        if any(x in t for x in termos):
            return nome
    if categoria == "Clínicas":
        return "Clínica multiespecialidade"
    return "Outras especialidades"

def tipo_tel(tel):
    d = re.sub(r"\D", "", tel)
    if not d:
        return "Sem telefone"
    local = d[2:] if len(d) in (10, 11) else d
    # celular: 9 digitos comecando em 9, ou o formato antigo de 8 digitos comecando em 6-9
    if (len(local) == 9 and local[0] == "9") or (len(local) == 8 and local[0] in "6789"):
        return "Celular"
    return "Fixo"

def bairro_de(end):
    partes = [p.strip() for p in end.split(" - ")]
    if len(partes) < 2:
        return ""
    b = partes[-1].split(",")[0].strip()
    b = re.sub(r"\bmuria[eé].*$", "", b, flags=re.I).strip(" -,")
    if b.upper() in ("MG", "(LOJA)"):
        return ""
    return b[:1].upper() + b[1:] if b else ""

rows, vistos = [], set()
with open(src, encoding="utf-8-sig", newline="") as f:
    for r in csv.reader(f, delimiter=";"):
        if len(r) != 7 or r[0].strip() == "Categoria":
            continue
        cat, nome, esp, reg, tel, end, link = (c.strip() for c in r)
        if REGISTRO.match(esp):
            m = re.match(r"^(.*\d)\s*-\s*([^\W\d].*)$", esp)
            if m and not REGISTRO.match(m.group(2)):
                reg = reg or m.group(1).strip()
                esp = re.sub(r"^m[eé]dico\s+", "", m.group(2).strip(), flags=re.I)
            else:
                reg = reg or esp
                esp = "Fonoaudiologia" if esp.upper().startswith("CRFA") else ""
        slug = link.rstrip("/").split("/")[-1] if link else sem_acento(nome).replace(" ", "-")
        pid = re.sub(r"[^a-z0-9-]", "", sem_acento(cat)) + "-" + re.sub(r"[^a-z0-9-]", "", slug)
        base, n = pid, 2
        while pid in vistos:
            pid, n = f"{base}-{n}", n + 1
        vistos.add(pid)
        rows.append({
            "id": pid[:64],
            "categoria": cat,
            "nome": nome,
            "especialidade": esp or "Não informada",
            "area": area_de(esp, cat),
            "registro": reg,
            "telefone": tel,
            "tipo_telefone": tipo_tel(tel),
            "endereco": end,
            "bairro": bairro_de(end),
            "link_guia": link,
        })

codigo = open(__file__, encoding="utf-8").read()
json.dump({"rows": rows, "meta": [
    {"label": "preparar.py", "value": codigo, "type": "code", "lang": "python"},
    {"label": "Entrada", "value": "guia_medico_muriae_completo.csv (Guia Médico Muriaé, 690 cadastros)"},
]}, open(out, "w", encoding="utf-8"), ensure_ascii=False)
print(len(rows), "linhas")
