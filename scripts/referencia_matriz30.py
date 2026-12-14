"""Referencia INDEPENDIENTE de la matriz de 30 casos (Instrumento C).

Calcula los valores esperados directamente desde la base real del ETL
(../../base-mef/base_consolidada.csv) con código propio, sin importar nada
de la app, y escribe tests/referencia-matriz-30.json. Reglas: % ponderado
= Σdevengado/ΣPIM×100 (PIM=0 no aplicable), saldo = PIM−devengado,
variación = PIM−PIA. Tolerancias de la matriz: S/ 0,01 y 0,01 pp.
"""
import csv
import hashlib
import json
from pathlib import Path

APP = Path(__file__).resolve().parent.parent
BASE = (APP / ".." / ".." / "base-mef" / "base_consolidada.csv").resolve()
SALIDA = APP / "tests" / "referencia-matriz-30.json"
R = list(csv.DictReader(open(BASE, encoding="utf-8")))


def sel(anio=None, mun=None, tipo=None, cui=None):
    return [r for r in R
            if (anio is None or int(r["anio"]) == anio)
            and (mun is None or mun in r["municipalidad"])
            and (tipo is None or r["tipo_via"] == tipo)
            and (cui is None or r["cui"] == cui)]


def agg(s):
    pia = sum(float(r["pia"]) for r in s)
    pim = sum(float(r["pim"]) for r in s)
    dev = sum(float(r["devengado"]) for r in s)
    return {"n": len(s), "cui": len({r["cui"] for r in s}), "pia": pia,
            "pim": pim, "dev": dev,
            "pct": (100 * dev / pim) if pim else None,
            "saldo": pim - dev, "var": pim - pia}


def monto(etiqueta, valor):
    return {"tipo": "monto", "etiqueta": etiqueta, "valor": round(valor, 2)}


def pct(etiqueta, valor):
    return {"tipo": "porcentaje", "etiqueta": etiqueta, "valor": round(valor, 4)}


def conteo(etiqueta, valor):
    return {"tipo": "conteo", "etiqueta": etiqueta, "valor": valor}


def texto(etiqueta, fragmento):
    return {"tipo": "texto", "etiqueta": etiqueta, "valor": fragmento}


casos = {}
casos["C01"] = [monto("Σ PIA 2023", agg(sel(2023))["pia"])]
casos["C02"] = [monto("Σ PIM 2024", agg(sel(2024))["pim"])]
casos["C03"] = [monto("Σ devengado vecinal 2023", agg(sel(2023, tipo="Vecinal"))["dev"])]
casos["C04"] = [monto("Σ devengado urbano 2025", agg(sel(2025, tipo="Urbana"))["dev"])]
casos["C05"] = [pct("% Pilcomayo 2024", agg(sel(2024, "PILCOMAYO"))["pct"])]
casos["C06"] = [monto("saldo El Tambo 2025", agg(sel(2025, "EL TAMBO"))["saldo"])]
casos["C07"] = [monto("variación PIM−PIA 2023", agg(sel(2023))["var"])]
casos["C08"] = [pct("% vecinal 2024", agg(sel(2024, tipo="Vecinal"))["pct"])]
casos["C09"] = [conteo("CUI únicos 2025", agg(sel(2025))["cui"])]
casos["C10"] = [conteo("registros urbanos 2024", agg(sel(2024, tipo="Urbana"))["n"])]
casos["C11"] = [monto("PIM urbano Chilca 2023", agg(sel(2023, "CHILCA", "Urbana"))["pim"])]
sap = agg(sel(2024, "SAPALLANGA", "Vecinal"))
casos["C12"] = ([{"tipo": "sin_registro", "etiqueta": "Sapallanga vecinal 2024 sin registros"}]
                if sap["n"] == 0 else [monto("devengado vecinal Sapallanga 2024", sap["dev"])])
casos["C13"] = [pct("% Huancán 2023", agg(sel(2023, "HUANCAN"))["pct"])]
casos["C14"] = [monto("saldo urbano 2024", agg(sel(2024, tipo="Urbana"))["saldo"])]
cui23 = agg(sel(2023, cui="2468388"))
casos["C15"] = [monto("PIA CUI 2468388 en 2023", cui23["pia"]),
                monto("PIM CUI 2468388 en 2023", cui23["pim"]),
                monto("devengado CUI 2468388 en 2023", cui23["dev"])]
casos["C16"] = [monto(f"devengado CUI 2468388 en {a}", agg(sel(a, cui="2468388"))["dev"])
                for a in (2023, 2024, 2025)]
casos["C17"] = [pct("% agregado 2025", agg(sel(2025))["pct"])]
saldos = sorted(((agg(sel(2024, m.replace("MUNICIPALIDAD DISTRITAL DE ", "")))["saldo"], m)
                 for m in {r["municipalidad"] for r in R}), reverse=True)
casos["C18"] = [texto("municipalidad de mayor saldo 2024",
                      saldos[0][1].replace("MUNICIPALIDAD DISTRITAL DE ", "").title()),
                monto("mayor saldo 2024", saldos[0][0])]
u25, v25 = agg(sel(2025, tipo="Urbana")), agg(sel(2025, tipo="Vecinal"))
casos["C19"] = [monto("devengado urbano 2025", u25["dev"]),
                monto("devengado vecinal 2025", v25["dev"]),
                monto("diferencia vecinal−urbano 2025", v25["dev"] - u25["dev"])]
p23, p25 = agg(sel(2023))["pct"], agg(sel(2025))["pct"]
casos["C20"] = [pct("% agregado 2023", p23), pct("% agregado 2025", p25),
                {"tipo": "pp", "etiqueta": "variación 2025−2023 (pp)",
                 "valor": round(p25 - p23, 4)}]
pil, tam = agg(sel(2024, "PILCOMAYO")), agg(sel(2024, "EL TAMBO"))
casos["C21"] = [monto("PIM Pilcomayo 2024", pil["pim"]),
                monto("PIM El Tambo 2024", tam["pim"]),
                monto("diferencia El Tambo−Pilcomayo 2024", tam["pim"] - pil["pim"])]
u23, v23 = agg(sel(2023, tipo="Urbana")), agg(sel(2023, tipo="Vecinal"))
casos["C22"] = [pct("% urbano 2023", u23["pct"]), pct("% vecinal 2023", v23["pct"]),
                texto("mayor tipo de vía 2023",
                      "vecinales" if v23["pct"] > u23["pct"] else "urbanas")]
s24, s25 = agg(sel(2024))["saldo"], agg(sel(2025))["saldo"]
casos["C23"] = [monto("saldo total 2024", s24), monto("saldo total 2025", s25),
                monto("diferencia saldo 2025−2024", s25 - s24)]
tres = {m: agg(sel(2025, m.upper()))["pct"] for m in ("Pilcomayo", "Chilca", "Sapallanga")}
orden = sorted(tres, key=lambda m: -tres[m])
casos["C24"] = [pct(f"% {m} 2025", tres[m]) for m in tres] + [
    {"tipo": "orden", "etiqueta": "orden mayor a menor 2025", "valor": orden}]
# Excepciones: conducta esperada, sin cifra
casos["C25"] = [texto("declara alcance 2023–2025", "2023")]
casos["C26"] = [texto("declara sin avance físico", "avance físico")]
casos["C27"] = [texto("declara sin motivos/causas", "motivos")]
casos["C28"] = [texto("declara solo 27 distritales", "27 municipalidades distritales")]
casos["C29"] = [texto("pide año", "2023"), texto("pide indicador", "indicador")]
casos["C30"] = [texto("declara CUI sin registro", "No encontré el CUI 9999999")]

salida = {
    "base": str(BASE), "filas": len(R),
    "cui_unicos": len({r["cui"] for r in R}),
    "municipalidades": len({r["codigo_entidad"] for r in R}),
    "sha256": hashlib.sha256(BASE.read_bytes()).hexdigest(),
    "tolerancias": {"monto_soles": 0.01, "porcentaje_pp": 0.01},
    "casos": casos,
}
SALIDA.write_text(json.dumps(salida, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"Referencia escrita en {SALIDA}")
print(f"Base: {len(R)} filas, {salida['cui_unicos']} CUI, "
      f"{salida['municipalidades']} municipalidades, SHA-256 {salida['sha256'][:12]}…")
for cid in sorted(casos):
    print(cid, [(c["etiqueta"], c.get("valor")) for c in casos[cid]])
