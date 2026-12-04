"""Varredura no Google (Places API New) para cada cadastro de profissionais.json.

Para cada profissional, procura o perfil no Google Maps / Google Meu Negocio
perto de Muriae e anota: se achou o perfil, nota, numero de avaliacoes, telefone,
link do Maps e o site cadastrado no perfil (classificado em site proprio,
Doctoralia ou outras plataformas, como Instagram e WhatsApp).

Le public/dados/profissionais.json e grava public/dados/varredura.json.

Uso (no PowerShell, dentro desta pasta varredura):
  python varredura_google.py --teste 5            consulta so 5 cadastros
  python varredura_google.py                      consulta todos (retoma de onde parou)
  python varredura_google.py --categoria Médicos  so uma categoria
  python varredura_google.py --refazer            consulta de novo quem ja foi consultado
  python varredura_google.py --so-gerar           so remonta varredura.json a partir do cache

Chave: variavel de ambiente GOOGLE_PLACES_API_KEY ou arquivo chave_google.txt
nesta pasta (so a chave, numa linha). Nunca compartilhe esse arquivo.

Saida: public/dados/varredura.json. No app, use o botao "Importar varredura"
e escolha esse arquivo.

Custo: cada cadastro consultado e uma chamada de Text Search (Enterprise).
O Google da 1.000 chamadas gratis por mes nesse nivel; depois cobra por mil.
Confira o preco atual em https://developers.google.com/maps/billing-and-pricing/pricing
"""
import argparse, json, os, re, sys, time, unicodedata, urllib.error, urllib.request
from datetime import datetime, timezone

PASTA = os.path.dirname(os.path.abspath(__file__))
DADOS = os.path.join(PASTA, "..", "public", "dados")
ENTRADA = os.path.join(DADOS, "profissionais.json")
CACHE = os.path.join(PASTA, "cache_varredura.json")
SAIDA = os.path.join(DADOS, "varredura.json")

URL = "https://places.googleapis.com/v1/places:searchText"
CAMPOS = ",".join("places." + c for c in [
    "id", "displayName", "formattedAddress", "nationalPhoneNumber", "websiteUri",
    "rating", "userRatingCount", "googleMapsUri", "businessStatus",
])
MURIAE = {"latitude": -21.1306, "longitude": -42.3664}
INSTITUICOES = {"Clínicas", "Farmácias", "Hospitais"}
OUTRAS = ["instagram.com", "facebook.com", "linktr.ee", "wa.me", "whatsapp.com", "bit.ly",
          "boaconsulta.com", "iclinic", "linkedin.com", "youtube.com", "tiktok.com", "google.com", "business.site"]
PARADAS = {"dr", "dra", "de", "da", "do", "das", "dos", "e", "em", "a", "o", "muriae", "mg", "ltda", "me"}


def sem_acento(s):
    return unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower()


def palavras(s):
    return {p for p in re.findall(r"[a-z0-9]+", sem_acento(s)) if len(p) > 1 and p not in PARADAS}


def digitos(s):
    return re.sub(r"\D", "", s or "")


def ler_chave():
    chave = os.environ.get("GOOGLE_PLACES_API_KEY", "").strip()
    arq = os.path.join(PASTA, "chave_google.txt")
    if not chave and os.path.exists(arq):
        chave = open(arq, encoding="utf-8").read().strip()
    return chave


def texto_busca(p):
    if p["categoria"] in INSTITUICOES or p["especialidade"] == "Não informada":
        return f"{p['nome']} Muriaé MG"
    return f"{p['nome']} {p['especialidade']} Muriaé MG"


def consultar(chave, texto):
    corpo = json.dumps({
        "textQuery": texto, "languageCode": "pt-BR", "regionCode": "BR", "pageSize": 5,
        "locationBias": {"circle": {"center": MURIAE, "radius": 20000.0}},
    }).encode("utf-8")
    req = urllib.request.Request(URL, data=corpo, method="POST", headers={
        "Content-Type": "application/json", "X-Goog-Api-Key": chave, "X-Goog-FieldMask": CAMPOS,
    })
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode("utf-8"))


def avaliar(p, lugar):
    """Diz o quanto um resultado do Google parece ser este profissional: alta, media ou baixa."""
    nome_g = (lugar.get("displayName") or {}).get("text", "")
    end_g = lugar.get("formattedAddress", "")
    tel_p, tel_g = digitos(p.get("telefone"))[-8:], digitos(lugar.get("nationalPhoneNumber"))[-8:]
    alvo = palavras(p["nome"])
    cobertura = len(alvo & palavras(nome_g)) / len(alvo) if alvo else 0
    em_muriae = "muria" in sem_acento(end_g)
    if tel_p and len(tel_p) == 8 and tel_p == tel_g:
        nivel = "alta"
    elif em_muriae and cobertura >= 0.99:
        nivel = "alta"
    elif em_muriae and cobertura >= 0.5:
        nivel = "media"
    else:
        nivel = "baixa"
    return nivel, cobertura


def classificar_site(url):
    u = sem_acento(url)
    if not u:
        return {}
    if "doctoralia" in u:
        return {"doctoralia": "sim"}
    if any(x in u for x in OUTRAS):
        return {"outras": "sim"}
    return {"site": "sim"}


def montar_linha(p, resposta, quando):
    linha = {"id": p["id"], "gmb": "nao", "confianca": "", "nome_google": "", "endereco_google": "",
             "telefone_google": "", "nota": None, "avaliacoes": None, "maps_url": "", "site_url": "",
             "site": "", "doctoralia": "", "outras": "", "status_negocio": "", "busca": resposta.get("_busca", ""),
             "consultado_em": quando}
    if resposta.get("_erro"):
        linha.update(gmb="", confianca="erro")
        return linha
    ordem = {"alta": 0, "media": 1, "baixa": 2}
    candidatos = []
    for lugar in resposta.get("places", []) or []:
        nivel, cobertura = avaliar(p, lugar)
        candidatos.append((ordem[nivel], -cobertura, nivel, lugar))
    if not candidatos:
        linha["confianca"] = "nao encontrado"
        return linha
    candidatos.sort(key=lambda c: (c[0], c[1]))
    _, _, nivel, lugar = candidatos[0]
    linha["confianca"] = nivel
    if nivel == "baixa":
        return linha
    url = lugar.get("websiteUri", "") or ""
    linha.update(
        gmb="sim",
        nome_google=(lugar.get("displayName") or {}).get("text", ""),
        endereco_google=lugar.get("formattedAddress", ""),
        telefone_google=lugar.get("nationalPhoneNumber", ""),
        nota=lugar.get("rating"),
        avaliacoes=lugar.get("userRatingCount", 0),
        maps_url=lugar.get("googleMapsUri", ""),
        site_url=url,
        status_negocio=lugar.get("businessStatus", ""),
    )
    linha.update(classificar_site(url))
    if not linha["site"]:
        linha["site"] = "nao"  # perfil achado sem site proprio cadastrado
    return linha


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description="Varredura no Google Places para o painel de presenca digital.")
    ap.add_argument("--teste", type=int, default=0, help="consulta so N cadastros")
    ap.add_argument("--categoria", default="", help="ex.: Médicos, Clínicas, Dentistas")
    ap.add_argument("--refazer", action="store_true", help="consulta de novo quem ja esta no cache")
    ap.add_argument("--so-gerar", action="store_true", help="nao consulta nada, so remonta varredura.json")
    ap.add_argument("--sim", action="store_true", help="nao pergunta antes de comecar")
    a = ap.parse_args()

    profissionais = json.load(open(ENTRADA, encoding="utf-8"))["rows"]
    cache = json.load(open(CACHE, encoding="utf-8")) if os.path.exists(CACHE) else {}

    if not a.so_gerar:
        fila = [p for p in profissionais if (not a.categoria or p["categoria"] == a.categoria)
                and (a.refazer or p["id"] not in cache or cache[p["id"]]["resposta"].get("_erro"))]
        if a.teste:
            fila = fila[:a.teste]
        print(f"{len(fila)} consultas a fazer ({len(cache)} ja no cache).")
        print("Cada consulta conta como 1 chamada Text Search (Enterprise). 1.000 por mes sao gratis.")
        if fila:
            chave = ler_chave()
            if not chave:
                sys.exit("Chave nao encontrada: defina GOOGLE_PLACES_API_KEY ou crie chave_google.txt nesta pasta.")
            if not a.sim and input("Continuar? (s/n) ").strip().lower() not in ("s", "sim"):
                sys.exit("Nada foi consultado.")
        for i, p in enumerate(fila, 1):
            texto = texto_busca(p)
            try:
                resposta = consultar(chave, texto)
            except urllib.error.HTTPError as e:
                detalhe = e.read().decode("utf-8", "replace")[:300]
                if e.code in (400, 401, 403):
                    sys.exit(f"O Google recusou a chave ou o pedido ({e.code}): {detalhe}")
                resposta = {"_erro": f"{e.code} {detalhe}"}
            except Exception as e:  # rede, tempo esgotado
                resposta = {"_erro": str(e)}
            resposta["_busca"] = texto
            cache[p["id"]] = {"resposta": resposta, "quando": datetime.now(timezone.utc).isoformat(timespec="seconds")}
            if i % 10 == 0 or i == len(fila):
                json.dump(cache, open(CACHE, "w", encoding="utf-8"), ensure_ascii=False)
                print(f"  {i}/{len(fila)}")
            time.sleep(0.15)

    por_id = {p["id"]: p for p in profissionais}
    linhas = [montar_linha(por_id[i], c["resposta"], c["quando"]) for i, c in cache.items() if i in por_id]
    json.dump({"rows": linhas, "meta": [
        {"label": "varredura_google.py", "value": open(os.path.abspath(__file__), encoding="utf-8").read(),
         "type": "code", "lang": "python"},
        {"label": "Entrada", "value": "profissionais.json + Google Places API (Text Search New)"},
        {"label": "Gerado em", "value": datetime.now(timezone.utc).isoformat(timespec="seconds")},
    ]}, open(SAIDA, "w", encoding="utf-8"), ensure_ascii=False)
    achados = sum(1 for l in linhas if l["gmb"] == "sim")
    print(f"varredura.json: {len(linhas)} cadastros consultados, {achados} com perfil no Google.")


if __name__ == "__main__":
    main()
