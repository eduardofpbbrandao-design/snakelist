"""Portugal's districts, autonomous regions, municipalities (concelhos) and parishes (freguesias) for
tools/build_admin.py, from the official CAOP 2024 (Carta Administrativa Oficial de Portugal, Direção-Geral do
Território, https://www.dgterritorio.gov.pt/cartografia/cartografia-tematica/caop - open data, CC BY 4.0).
geoBoundaries' Portuguese parishes have a third of their names garbled ("Uni3O Das Freguesias") and its
municipalities are traced from a Wikipedia map, so Portugal uses the official source instead.

Writes PRT-ADM1/2/3.geojson (WGS84, geoBoundaries-style properties) and PRT.meta.json into <out dir>.
Run: python3 -I tools/admin_sources/caop_pt.py <folder with the CAOP 2024 .gpkg files> <out dir>
Needs: pip install shapely pyproj
"""
import glob, json, os, sqlite3, struct, sys
import shapely
from shapely import wkb
from shapely.ops import transform
from pyproj import Transformer

def gpkg_geom(blob):
    flags = blob[3]; env = (flags >> 1) & 7
    n = {0: 0, 1: 32, 2: 48, 3: 48, 4: 64}[env]
    return wkb.loads(bytes(blob[8 + n:]))

def main():
    src, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    dist, mun, fre = [], [], []
    for f in sorted(glob.glob(os.path.join(src, "*.gpkg"))):
        c = sqlite3.connect(f)
        tabs = dict(c.execute("select table_name, srs_id from gpkg_geometry_columns"))
        pre = next(t for t in tabs if t.endswith("_freguesias"))[:-len("_freguesias")]
        tr = Transformer.from_crs("EPSG:%d" % tabs[pre + "_freguesias"], "EPSG:4326", always_xy=True).transform
        isl = pre.startswith("raa") or pre.startswith("ram")
        for code, name, simple, m, di, g in c.execute('select dtmnfr, freguesia, designacao_simplificada, municipio, distrito_ilha, geom from "%s_freguesias"' % pre):
            fre.append((code, simple or name, name, transform(tr, gpkg_geom(g))))
        for code, name, di, g in c.execute('select dtmn, municipio, distrito_ilha, geom from "%s_municipios"' % pre):
            mun.append((code, name, transform(tr, gpkg_geom(g))))
        if not isl:
            for code, name, g in c.execute('select dt, distrito, geom from "%s_distritos"' % pre):
                dist.append((code, name, "PT-%s" % code, transform(tr, gpkg_geom(g))))
    # the two autonomous regions are the first-level units of the islands (their own districts are single islands)
    for pref, name, iso in (("4", "Açores", "PT-20"), ("3", "Madeira", "PT-30")):
        gs = [g for code, n, g in mun if code.startswith(pref)]
        if gs: dist.append(("R" + pref, name, iso, shapely.unary_union(gs)))
    def fc(rows, lv):
        feats = []
        for r in rows:
            props = {"shapeName": r["n"], "shapeISO": r.get("iso", ""), "shapeID": "CAOP2024-" + r["code"], "shapeType": "ADM%d" % lv, "shapeGroup": "PRT"}
            if r.get("o") and r["o"] != r["n"]: props["officialName"] = r["o"]
            feats.append({"type": "Feature", "properties": props, "geometry": shapely.geometry.mapping(r["g"].simplify(0.0002, preserve_topology=True))})
        return {"type": "FeatureCollection", "features": feats}
    json.dump(fc([{"code": c, "n": n, "iso": i, "g": g} for c, n, i, g in dist], 1), open(os.path.join(out, "PRT-ADM1.geojson"), "w"), ensure_ascii=False)
    json.dump(fc([{"code": c, "n": n, "g": g} for c, n, g in mun], 2), open(os.path.join(out, "PRT-ADM2.geojson"), "w"), ensure_ascii=False)
    json.dump(fc([{"code": c, "n": n, "o": o, "g": g} for c, n, o, g in fre], 3), open(os.path.join(out, "PRT-ADM3.geojson"), "w"), ensure_ascii=False)
    meta = {"src": "CAOP 2024 - Carta Administrativa Oficial de Portugal (Direção-Geral do Território)",
            "lic": "CC BY 4.0", "year": "2024", "upd": "2025-01-16", "url": "https://www.dgterritorio.gov.pt/cartografia/cartografia-tematica/caop"}
    json.dump({"1": meta, "2": meta, "3": meta}, open(os.path.join(out, "PRT.meta.json"), "w"), ensure_ascii=False)
    print(len(dist), "districts/regions,", len(mun), "municipalities,", len(fre), "parishes")

if __name__ == "__main__":
    main()
