#!/usr/bin/env python3
"""v7.04 Sightings "Music from its home": writes sightings/music/music.json and the MUS_C country list in sightings/sj.js.

REGIONS: the music regions (together they cover every country on the checklist cards).
TRACKS: one short piece per region (v7.05: every region has one). Real recordings ONLY when the licence was checked on the source
page (CC0 / CC BY / CC BY-SA / public domain), with the credit stored; otherwise an ORIGINAL piece made by tools/compose_music.py,
labelled "Original SnakeList music inspired by ... traditions" (original=True) - never passed off as a traditional recording.
Each track file is already in sightings/music/ (mono MP3 64 kbps, ~60 s, under 600 KB; how it was cut is in "edit").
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

CC0 = dict(licence="CC0 1.0", licenceUrl="https://creativecommons.org/publicdomain/zero/1.0/")
CUT = "Shortened to 60 seconds with a fade-out, made mono MP3 (64 kbps), loudness evened out"
TRACKS={
 # ---- real recordings, licence read on the source page (v7.04 / v7.05) ----
 'southeast-asia':dict(file='southeast-asia-gamelan.mp3',title='Gamelan piece no. 1 ("Gamelan angka 1")',performer='Court musicians of the Kraton (Royal Palace) of Yogyakarta, Java, Indonesia',
   about='Javanese gamelan music from the royal court of Yogyakarta.',
   credit='Recording: RTB45, Wikimedia Commons',licence='CC BY 4.0',licenceUrl='https://creativecommons.org/licenses/by/4.0/',
   source='https://commons.wikimedia.org/wiki/File:Gamelan_angka_1_Kraton_Ngayogyakarta.ogg',
   edit='Shortened to the first 60 seconds with a fade-out, made mono MP3 (64 kbps), loudness evened out'),
 # Free Music Archive, licence "Attribution 4.0" on the track page (12 Dec 2026). Field recording made in Varanasi, India.
 'south-asia':dict(file='south-asia-santoor-tabla.mp3',title='Santoor and Tabla at Assi Ghat, Varanasi',performer='Musicians at Assi Ghat, Varanasi, India (field recording)',
   about='A santoor (hammered dulcimer) and tabla drums, recorded by the river Ganges in Varanasi, India.',
   credit='Recording: Samuel Corwin, "Selected Field Recordings from India and Nepal, Volume II", Free Music Archive',licence='CC BY 4.0',licenceUrl='https://creativecommons.org/licenses/by/4.0/',
   source='https://freemusicarchive.org/music/Samuel_Corwin/Selected_Field_Recordings_from_India_and_Nepal_Volume_II_Religious_Music/Samuel_Corwin-34-Santoor_and_Tabla_at_Assi_Ghat_Varanasi/',
   edit='60 seconds from 3:40 to 4:40, fade-in and fade-out, made mono MP3 (64 kbps), loudness evened out'),
 # Free Music Archive, licence "Attribution-ShareAlike 4.0" on the track page (12 Dec 2026). The tune is Scott Joplin's (1899, public domain).
 'north-america':dict(file='north-america-maple-leaf-rag.mp3',title='Maple Leaf Rag (Scott Joplin, 1899)',performer='Heftone Banjo Orchestra',
   about='Ragtime, the American music of the 1890s-1910s; Scott Joplin wrote this tune in Sedalia, Missouri.',
   credit='Recording: Heftone Banjo Orchestra, album "Music Box Rag", Free Music Archive',licence='CC BY-SA 4.0',licenceUrl='https://creativecommons.org/licenses/by-sa/4.0/',
   source='https://freemusicarchive.org/music/Heftone_Banjo_Orchestra/Music_Box_Rag/Heftone_Banjo_Orchestra_-_Music_Box_Rag_-_08_-_Maple_Leaf_Rag/',
   edit=CUT + ' (the first 60 seconds). Shared under the same licence, CC BY-SA 4.0'),
 # Musopen (non-profit) recordings bought and released into the public domain in 2012; the Internet Archive item carries the
 # Public Domain Mark 1.0 and lists these pieces (https://archive.org/details/musopen-dvd).
 'europe':dict(file='europe-grieg-morning.mp3',title='"Morning" from Peer Gynt (Edvard Grieg, 1875)',performer='An orchestra recorded by Musopen for the public domain (2012)',
   about='Orchestral music by the Norwegian composer Edvard Grieg.',
   credit='Recording: Musopen, Internet Archive',licence='Public domain',licenceUrl='https://creativecommons.org/publicdomain/mark/1.0/',
   source='https://archive.org/details/musopen-dvd', edit=CUT + ' (the first 60 seconds)'),
 'central-asia':dict(file='central-asia-borodin-steppes.mp3',title='In the Steppes of Central Asia (Alexander Borodin, 1880)',performer='An orchestra recorded by Musopen for the public domain (2012)',
   about='Not music from Central Asia itself: a Russian composer\'s musical picture of a caravan crossing the Central Asian steppe, with a Russian tune and an eastern tune played together.',
   credit='Recording: Musopen, Internet Archive',licence='Public domain',licenceUrl='https://creativecommons.org/publicdomain/mark/1.0/',
   source='https://archive.org/details/musopen-dvd', edit='60 seconds from 2:40 to 3:40, fade-in and fade-out, made mono MP3 (64 kbps), loudness evened out'),
}
# ---- original pieces (v7.05): no checked, freely licensed recording could be fetched yet for these regions, so SnakeList wrote
# its own short piece with tools/compose_music.py (synthesised, no samples). They are labelled "Original SnakeList music" in the
# player and NEVER presented as traditional recordings. "inspired" says which tradition gave the scale / rhythm / instrument idea.
ORIG = {
 'west-africa': ("West Africa's", "the balafon (wooden xylophone), the kora (harp-lute) and djembe drums in a 12/8 rhythm, on a five-note scale"),
 'central-africa': ("Central Africa's", "interlocking likembe (thumb piano) parts and log drums of the Congo basin"),
 'east-africa': ("East Africa's", "the Ethiopian krar (lyre) and the tizita mood, with a kebero-style hand drum"),
 'southern-africa': ("Southern Africa's", "the Zimbabwean mbira (thumb piano) with its interlocking hands and the hosho shaker"),
 'madagascar': ("Madagascar's", "the valiha (bamboo tube zither) and lively 6/8 rhythms"),
 'north-africa-middle-east': ("North Africa's and the Middle East's", "the oud (lute) in maqam Hijaz over a drone, with darbuka-style drums (maqsum rhythm)"),
 'east-asia': ("East Asia's", "the guzheng (zither) and bamboo flute on a five-note scale, with a temple bell"),
 'australia': ("Australia's", "the drone of the yidaki (didgeridoo) of northern Australia and clapsticks - a simple homage, not an Aboriginal song"),
 'pacific': ("the Pacific islands'", "bamboo panpipes played in pairs (as in Solomon Islands panpipe bands) and slit drums"),
 'mexico-central-america': ("Mexico's and Central America's", "the marimba bands of Guatemala and Chiapas in a swinging 3/4"),
 'caribbean': ("the Caribbean's", "steel pans from Trinidad and Tobago in a calypso groove"),
 'andes': ("the Andes'", "the quena flute and the charango in a huayno rhythm, on a five-note scale"),
 'south-america': ("South America's", "the Brazilian berimbau (musical bow), pandeiro and agogo bell, with a cavaquinho-like strum"),
}
for rid, (who, inspired) in ORIG.items():
    assert rid not in TRACKS, rid
    TRACKS[rid] = dict(file=rid + "-original.mp3", original=True, title="Original SnakeList music inspired by " + who + " traditions",
        performer="", about="A new short piece written for SnakeList (not a traditional recording). Inspired by " + inspired + ".",
        credit="Original music by SnakeList, made with tools/compose_music.py (synthesised instruments)", source="",
        edit="60 seconds, mono MP3 (64 kbps)", **CC0)
# Still-unfetched real recordings (licence already read on Wikimedia Commons; upload.wikimedia.org answered HTTP 429 "too many
# requests" to every download from this machine on 12 Dec 2026, retried every 1-4 minutes for over an hour). When one can be
# downloaded and listened to, it should replace that region's original piece:
#   australia: "Waltzing Matilda.ogg" (CC BY-SA 3.0, CambridgeBayWeather, 38 s, the tune)
#   europe (2nd): "Galopp eller Köra - SMV - SVA BB 5326 20.wav" (CC0, Sveriges Radio folk music recordings, flute and jaw harp, 40 s)
#   west-africa: "Chant des femmes Sénoufo avec balafon lors d'un funérailles traditionnel.ogg" and the Dagbani "Dag-..." balafon
#     recordings on Commons (licence not read yet)

regs = []
for rid, name, countries in R:
    t = TRACKS.get(rid)
    if not t: continue
    f = os.path.join(ROOT, "sightings", "music", t["file"]); t = dict(t, bytes=os.path.getsize(f))
    assert t["bytes"] < 600_000, t["file"] + " is over 600 KB"
    regs.append(dict(id=rid, name=name, countries=countries, track=t))
d = dict(note="Short pieces of music from where this snake lives: real recordings shared under free licences (credit and licence under each one), "
         "or, where SnakeList has no such recording yet, an original piece written for SnakeList and labelled as one. "
         "A region is a big area: the music is from that area, not from the exact place you saw the snake.", regions=regs)
assert len(regs) == len(R), "every region needs music"
json.dump(d, open(os.path.join(ROOT, "sightings", "music", "music.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
cs = sorted({c for r in regs for c in r["countries"]})
p = os.path.join(ROOT, "sightings", "sj.js"); s = open(p, encoding="utf-8").read()
s = re.sub(r"/\* MUS_C start \*/.*?/\* MUS_C end \*/", lambda m: "/* MUS_C start */ " + json.dumps("|".join(cs), ensure_ascii=False) + " /* MUS_C end */", s, flags=re.S)
open(p, "w", encoding="utf-8").write(s)
print(len(regs), "region(s) with music,", len(cs), "countries")
