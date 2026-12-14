"""Carga la base real consolidada a Supabase vía REST (service_role, solo local).
Uso: SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... python3 scripts/cargar_supabase.py data/base_consolidada.csv
CSV del ETL: anio,codigo_entidad,ubigeo,municipalidad,distrito,cui,proyecto,
tipo_via (Urbana/Vecinal),grupo_funcional,pia,pim,devengado,...
Nunca pegar la clave service_role en código, Git ni chat. Verificar totales
contra el Excel de base-mef/ antes y después de cargar."""
import csv, json, os, sys, unicodedata, urllib.request

def post(tabla, filas, url, key):
    req = urllib.request.Request(f"{url}/rest/v1/{tabla}",
        data=json.dumps(filas).encode(), method="POST",
        headers={"apikey": key, "Authorization": f"Bearer {key}",
                 "Content-Type": "application/json",
                 "Prefer": "resolution=merge-duplicates"})
    with urllib.request.urlopen(req) as r:
        print(tabla, r.status, len(filas), "filas")

def sin_tildes(s):
    return "".join(c for c in unicodedata.normalize("NFD", s)
                   if unicodedata.category(c) != "Mn").lower()

def main():
    url, key = os.environ["SUPABASE_URL"], os.environ["SUPABASE_SERVICE_ROLE_KEY"]
    filas = list(csv.DictReader(open(sys.argv[1], encoding="utf-8-sig")))
    munis, proys, ejec = {}, {}, []
    for f in filas:
        pliego = f["codigo_entidad"].strip()
        munis[pliego] = {"codigo_pliego": pliego,
            "nombre": f["municipalidad"].title().replace(" De ", " de "),
            "distrito": f["distrito"].title().replace(" De ", " de "),
            "ubigeo": f["ubigeo"].strip()}
        tipo = "vecinal" if sin_tildes(f["tipo_via"]).startswith("vecinal") else "urbana"
        proys[f["cui"]] = {"cui": f["cui"], "nombre": f["proyecto"],
            "tipo_via": tipo, "grupo_funcional": f["grupo_funcional"].strip()}
        ejec.append({"anio": int(f["anio"]), "codigo_pliego": pliego, "cui": f["cui"],
            "pia": float(f["pia"]), "pim": float(f["pim"]), "devengado": float(f["devengado"])})
    assert len(munis) == 27, f"se esperaban 27 municipalidades, hay {len(munis)}"
    post("municipalidades", list(munis.values()), url, key)
    post("proyectos", list(proys.values()), url, key)
    for i in range(0, len(ejec), 500):
        post("ejecucion_anual", ejec[i:i+500], url, key)
    print("OK. Verificar totales contra el Excel de verificación antes de publicar.")

if __name__ == "__main__":
    main()
