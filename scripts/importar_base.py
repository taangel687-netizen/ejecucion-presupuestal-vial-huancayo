"""Importa la base real consolidada como dataset por defecto de la app.

Uso (desde prototipo/app/):
    python3 scripts/importar_base.py [ruta_origen]

Origen por defecto: ../../base-mef/base_consolidada.csv (salida del ETL).
Destino: data/base_consolidada.csv (copia byte a byte; es el dataset que la
app carga sin claves y va en Git porque es dato público del MEF).

Antes de copiar valida la estructura (columnas, años 2023-2025, 27
municipalidades distritales, sin la Provincial) e imprime filas, CUI
únicos, totales por año y SHA-256 para contrastar contra el Excel de
verificación de base-mef/. Si algo no cuadra, no copia nada.
"""
import csv
import hashlib
import shutil
import sys
from collections import defaultdict
from pathlib import Path

APP = Path(__file__).resolve().parent.parent
ORIGEN_DEFECTO = APP / ".." / ".." / "base-mef" / "base_consolidada.csv"
DESTINO = APP / "data" / "base_consolidada.csv"
COLUMNAS = {"anio", "codigo_entidad", "ubigeo", "municipalidad", "distrito",
            "cui", "proyecto", "tipo_via", "grupo_funcional",
            "pia", "pim", "devengado"}


def main() -> int:
    origen = Path(sys.argv[1]) if len(sys.argv) > 1 else ORIGEN_DEFECTO
    origen = origen.resolve()
    if not origen.exists():
        print(f"ERROR: no existe el origen {origen}", file=sys.stderr)
        return 1
    filas = list(csv.DictReader(open(origen, encoding="utf-8-sig")))
    faltan = COLUMNAS - set(filas[0].keys()) if filas else COLUMNAS
    if faltan:
        print(f"ERROR: faltan columnas {sorted(faltan)}", file=sys.stderr)
        return 1
    anios = sorted({int(f["anio"]) for f in filas})
    munis = sorted({f["codigo_entidad"] for f in filas})
    if anios != [2023, 2024, 2025]:
        print(f"ERROR: años inesperados {anios}", file=sys.stderr)
        return 1
    if len(munis) != 27:
        print(f"ERROR: se esperaban 27 municipalidades distritales, hay {len(munis)}",
              file=sys.stderr)
        return 1
    if any("PROVINCIAL" in f["municipalidad"].upper() for f in filas):
        print("ERROR: la base trae la Municipalidad Provincial (excluida)",
              file=sys.stderr)
        return 1
    claves = [(f["anio"], f["codigo_entidad"], f["cui"]) for f in filas]
    if len(set(claves)) != len(claves):
        print("ERROR: claves año×municipalidad×CUI duplicadas", file=sys.stderr)
        return 1

    totales = defaultdict(lambda: [0.0, 0.0, 0.0])
    for f in filas:
        t = totales[int(f["anio"])]
        t[0] += float(f["pia"]); t[1] += float(f["pim"]); t[2] += float(f["devengado"])
    sha = hashlib.sha256(origen.read_bytes()).hexdigest()
    print(f"Origen : {origen}")
    print(f"Filas  : {len(filas)} (año×municipalidad×CUI), "
          f"{len({f['cui'] for f in filas})} CUI únicos, {len(munis)} municipalidades")
    for anio in anios:
        pia, pim, dev = totales[anio]
        pct = 100 * dev / pim if pim else float("nan")
        print(f"  {anio}: PIA S/ {pia:,.2f} | PIM S/ {pim:,.2f} | "
              f"devengado S/ {dev:,.2f} | {pct:.2f} % | saldo S/ {pim - dev:,.2f}")
    print(f"SHA-256: {sha}")
    DESTINO.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(origen, DESTINO)
    assert hashlib.sha256(DESTINO.read_bytes()).hexdigest() == sha
    print(f"Copiada a {DESTINO} (idéntica, SHA-256 verificado).")
    print("Contraste los totales contra el Excel de base-mef/ antes de publicar.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
