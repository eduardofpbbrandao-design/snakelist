#!/usr/bin/env python3
"""v7.04 Sightings "Music from its home": writes sightings/music/music.json and the MUS_C country list in sightings/sj.js.

REGIONS: the music regions (together they cover every country on the checklist cards).
TRACKS: one short recording per region - ONLY recordings whose licence has been checked on the source page
(CC0 / CC BY / CC BY-SA / public domain), with the credit stored. A region without a checked track is left out of
music.json, and snakes that only live there get no button (never an empty "no music yet" button).
Each track file is already in sightings/music/ (mono MP3, under 1 MB; how it was cut is in "edit").
To add one: put the MP3 in sightings/music/, add its entry to TRACKS, run  python3 tools/build_music.py
"""
import json, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
R = [
 ("west-africa","West Africa",["Benin","Burkina Faso","Gambia","Ghana","Guinea","Guinea-Bissau","Ivory Coast","Liberia","Mali","Mauritania","Niger","Nigeria","Senegal","Sierra Leone","Togo"]),
 ("central-africa","Central Africa",["Cameroon","Central African Republic","Chad","Democratic Republic of the Congo","Republic of the Congo","Equatorial Guinea","Gabon","Sao Tome and Principe"]),
 ("east-africa","East Africa",["Kenya","Tanzania","Uganda","Rwanda","Burundi","Ethiopia","Eritrea","Djibouti","Somalia","South Sudan","Sudan"]),
 ("southern-africa","Southern Africa",["South Africa","Namibia","Botswana","Zimbabwe","Zambia","Malawi","Mozambique","Angola","Lesotho","Eswatini"]),
 ("madagascar","Madagascar and the Indian Ocean islands",["Madagascar","Comoros","Mauritius","Seychelles"]),
 ("north-africa-middle-east","North Africa and the Middle East",["Morocco","Algeria","Tunisia","Libya","Egypt","Israel","Palestine","Jordan","Lebanon","Syria","Iraq","Iran","Saudi Arabia","Yemen","Oman","United Arab Emirates","Qatar","Bahrain","Kuwait","Turkey"]),
 ("central-asia","Central Asia",["Kazakhstan","Kyrgyzstan","Tajikistan","Turkmenistan","Uzbekistan","Afghanistan","Mongolia"]),
 ("south-asia","South Asia",["India","Pakistan","Bangladesh","Nepal","Bhutan","Sri Lanka","Maldives"]),
 ("southeast-asia","Southeast Asia",["Myanmar","Thailand","Laos","Cambodia","Vietnam","Malaysia","Singapore","Brunei","Indonesia","Philippines","Timor-Leste"]),
 ("east-asia","East Asia",["China","Taiwan","Japan","North Korea","South Korea","Southern Kuril Islands"]),
 ("australia","Australia",["Australia"]),
 ("pacific","The Pacific islands",["Papua New Guinea","Solomon Islands","Vanuatu","New Caledonia","Fiji","Samoa","American Samoa","Tonga","Palau","Micronesia","Guam","Northern Mariana Islands","New Zealand"]),
 ("europe","Europe",["Albania","Andorra","Armenia","Austria","Azerbaijan","Belarus","Belgium","Bosnia and Herzegovina","Bulgaria","Crimea","Croatia","Cyprus","Czechia","Denmark","Estonia","Finland","France","Georgia","Germany","Gibraltar","Greece","Hungary","Italy","Jersey","Kosovo","Latvia","Liechtenstein","Lithuania","Luxembourg","Malta","Moldova","Monaco","Montenegro","Netherlands","North Macedonia","Norway","Poland","Portugal","Romania","Russia","San Marino","Serbia","Slovakia","Slovenia","Spain","Sweden","Switzerland","Ukraine","United Kingdom","Vatican City"]),
 ("north-america","North America",["United States","Canada"]),
 ("mexico-central-america","Mexico and Central America",["Mexico","Guatemala","Belize","El Salvador","Honduras","Nicaragua","Costa Rica","Panama"]),
 ("caribbean","The Caribbean",["Cuba","Jamaica","Haiti","Dominican Republic","Puerto Rico","Bahamas","Trinidad and Tobago","Turks and Caicos Islands","Cayman Islands","US Virgin Islands","British Virgin Islands","Aruba","Curaçao","Barbados","Grenada","Saint Lucia","Saint Vincent and the Grenadines","Dominica","Antigua and Barbuda","Montserrat","Anguilla","Saint Barthélemy","Saint Martin","Sint Maarten"]),
 ("andes","The Andes",["Peru","Bolivia","Ecuador","Chile"]),
 ("south-america","South America (Amazon and east)",["Brazil","Colombia","Venezuela","Guyana","Suriname","French Guiana","Paraguay","Uruguay","Argentina"]),
]

TRACKS={
 'southeast-asia':dict(file='southeast-asia-gamelan.mp3',title='Gamelan piece no. 1 ("Gamelan angka 1")',performer='Court musicians of the Kraton (Royal Palace) of Yogyakarta, Java, Indonesia',
   about='Javanese gamelan music from the royal court of Yogyakarta.',
   credit='Recording: RTB45, Wikimedia Commons',licence='CC BY 4.0',licenceUrl='https://creativecommons.org/licenses/by/4.0/',
   source='https://commons.wikimedia.org/wiki/File:Gamelan_angka_1_Kraton_Ngayogyakarta.ogg',
   edit='Shortened to the first 60 seconds with a fade-out, made mono MP3 (64 kbps), loudness evened out'),
}
# Candidates whose licence was read from Wikimedia Commons (API, 12 Dec 2026) but that could not be downloaded yet
# (Wikimedia answered "too many requests" for hours). Listen first - a candidate is not checked music until then:
#   australia: "Waltzing Matilda.ogg" (CC BY-SA 3.0, CambridgeBayWeather, 38 s, the tune)
#   europe:    "Galopp eller Köra - SMV - SVA BB 5326 20.wav" (CC0, Sveriges Radio folk music recordings, flute and jaw harp, 40 s)
#   southeast-asia (2nd): "Ata Ratu Lagu Perjalanan.wav" (CC BY-SA 4.0, Kahi Ata Ratu, Sumba, 469 s)
#   west-africa: Senufo balafon recordings from Côte d'Ivoire on Commons (search "balafon") - licence not read yet

regs = []
for rid, name, countries in R:
    t = TRACKS.get(rid)
    if not t: continue
    f = os.path.join(ROOT, "sightings", "music", t["file"]); t = dict(t, bytes=os.path.getsize(f))
    assert t["bytes"] < 1_000_000, t["file"] + " is over 1 MB"
    regs.append(dict(id=rid, name=name, countries=countries, track=t))
d = dict(note="Short recordings of music from where this snake lives, shared under free licences (credit and licence under each one). "
         "A region is a big area: the music is from that area, not from the exact place you saw the snake.", regions=regs)
json.dump(d, open(os.path.join(ROOT, "sightings", "music", "music.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
cs = sorted({c for r in regs for c in r["countries"]})
p = os.path.join(ROOT, "sightings", "sj.js"); s = open(p, encoding="utf-8").read()
s = re.sub(r"/\* MUS_C start \*/.*?/\* MUS_C end \*/", lambda m: "/* MUS_C start */ " + json.dumps("|".join(cs), ensure_ascii=False) + " /* MUS_C end */", s, flags=re.S)
open(p, "w", encoding="utf-8").write(s)
print(len(regs), "region(s) with music,", len(cs), "countries")
