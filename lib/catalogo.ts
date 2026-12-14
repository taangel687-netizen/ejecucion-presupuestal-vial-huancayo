// Catálogo cerrado: las 27 municipalidades distritales de la provincia de
// Huancayo según la base consolidada del ETL (base-mef/base_consolidada.csv,
// 411 filas año×municipalidad×CUI). La Municipalidad Provincial de Huancayo
// (distrito capital) NO entra. Código de entidad y ubigeo tal como figuran
// en la base; la grafía con tildes es la del distrito (la base viene en
// mayúsculas sin tildes, salvo Saño).
export interface Municipalidad {
  nombre: string; distrito: string; alias: string[];
  codigoEntidad: string; ubigeo: string;
}
const m = (distrito: string, codigoEntidad: string, ubigeo: string,
  alias: string[] = []): Municipalidad => ({
  nombre: `Municipalidad Distrital de ${distrito}`, distrito, alias,
  codigoEntidad, ubigeo,
});
export const MUNICIPALIDADES: Municipalidad[] = [
  m("Carhuacallanga", "301004", "120104"),
  m("Chacapampa", "301005", "120105"),
  m("Chicche", "301006", "120106"),
  m("Chilca", "301007", "120107"),
  m("Chongos Alto", "301008", "120108"),
  m("Chupuro", "301009", "120111"),
  m("Colca", "301010", "120112"),
  m("Cullhuas", "301011", "120113"),
  m("El Tambo", "301012", "120114", ["tambo"]),
  m("Huacrapuquio", "301013", "120116"),
  m("Hualhuas", "301014", "120117"),
  m("Huancán", "301015", "120119", ["huancan"]),
  m("Huasicancha", "301016", "120120"),
  m("Huayucachi", "301017", "120121"),
  m("Ingenio", "301018", "120122"),
  m("Pariahuanca", "301019", "120124"),
  m("Pilcomayo", "301020", "120125"),
  m("Pucará", "301021", "120126", ["pucara"]),
  m("Quichuay", "301022", "120127"),
  m("Quilcas", "301023", "120128"),
  // En la base el pliego figura como «MUNICIPALIDAD DISTRITAL DE SAN AGUSTIN».
  m("San Agustín", "301024", "120129",
    ["san agustin de cajas", "san agustin", "cajas"]),
  m("San Jerónimo de Tunán", "301025", "120130",
    ["san jeronimo de tunan", "san jeronimo", "tunan"]),
  m("Saño", "301026", "120132", ["sano"]),
  m("Sapallanga", "301027", "120133"),
  m("Sicaya", "301028", "120134"),
  // En la base el distrito figura abreviado: «STO. DOMINGO DE ACOBAMBA».
  m("Santo Domingo de Acobamba", "301029", "120135",
    ["santo domingo", "sto domingo de acobamba", "acobamba"]),
  m("Viques", "301030", "120136"),
];
export const ANIOS = [2023, 2024, 2025] as const;
export const TIPOS_VIA = ["urbana", "vecinal"] as const;
export type TipoVia = (typeof TIPOS_VIA)[number];
// Grupo funcional típico de cada tipo de vía. OJO: en la base real el tipo de
// vía lo manda la tipología de la ficha / el objeto vial, no el grupo
// funcional (hay vías urbanas con grupo 0066, 0010, etc.); este mapa es solo
// referencia y nunca debe usarse para clasificar una fila que ya trae tipo.
export const GRUPO_FUNCIONAL: Record<TipoVia, string> = { urbana: "0074", vecinal: "0066" };

export function normalizar(s: string): string {
  // La ñ se conserva: «Saño» (distrito) no es «sano» (saludable).
  return s.toLowerCase().replace(/ñ/g, "\uE000").normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").replace(/\uE000/g, "ñ")
    .replace(/[^a-zñ0-9 ]/g, " ").replace(/\s+/g, " ").trim();
}
/** Alias que también son palabras comunes («sano» = saludable, «cajas» =
 *  recipientes): solo cuentan como municipalidad con contexto municipal o
 *  distrital pegado («municipalidad de Sano», «distrito de Cajas»,
 *  «Cajas distrito»). «Saño» con ñ y «San Agustín de Cajas» no son ambiguos. */
const ALIAS_AMBIGUOS = new Set(["sano", "cajas"]);
function aliasAmbiguoConContexto(textoNorm: string, alias: string): number {
  const re = new RegExp(
    `\\b(?:municipalidad|municipal|distrito|distrital)(?:\\s+distrital)?\\s+de\\s+${alias}\\b` +
    `|\\b${alias}\\s+(?:distrito|distrital)\\b`);
  const m = textoNorm.match(re);
  return m?.index ?? -1;
}

/** Busca municipalidades mencionadas en texto ya normalizado (con o sin
 *  tildes: la comparación es sobre la forma normalizada de ambos lados).
 *  normalizar() conserva la ñ: «Saño» resuelve siempre; «sano» a secas
 *  no, y exige contexto municipal/distrital. */
export function buscarMunicipalidades(textoNorm: string): Municipalidad[] {
  const halladas: { mun: Municipalidad; pos: number }[] = [];
  for (const mun of MUNICIPALIDADES) {
    const claves = [normalizar(mun.distrito), ...mun.alias.map(normalizar)];
    let pos = -1;
    for (const c of claves) {
      const i = ALIAS_AMBIGUOS.has(c)
        ? aliasAmbiguoConContexto(textoNorm, c)
        : ` ${textoNorm} `.indexOf(` ${c} `);
      if (i >= 0 && (pos < 0 || i < pos)) pos = i;
    }
    if (pos >= 0) halladas.push({ mun, pos });
  }
  return halladas.sort((a, b) => a.pos - b.pos).map((h) => h.mun);
}
export function municipalidadPorNombre(nombre: string): Municipalidad | undefined {
  const n = normalizar(nombre).replace(/^municipalidad (distrital )?de /, "");
  return MUNICIPALIDADES.find((x) => normalizar(x.distrito) === n ||
    x.alias.some((a) => normalizar(a) === n));
}
