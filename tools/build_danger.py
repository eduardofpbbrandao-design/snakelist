#!/usr/bin/env python3
"""v7.06 "Danger to humans": write data/danger.json, one entry for every species card in snakelist-synced.html.

  python3 tools/build_danger.py                 build data/danger.json (prints the counts per category and rule)
  python3 tools/build_danger.py --who-text F    first re-extract data/danger-sources/who2017-appendix1.json from
                                                `pdftotext -layout` output of the WHO 2017 antivenom guidelines

Eduardo (owner): "DO NOT CONFUSE VENOMOUS WITH DANGEROUS. DO NOT CONFUSE NON-VENOMOUS WITH COMPLETELY HARMLESS."
So there are four categories, not Harmless/Harmful:
  medical  Medically significant venom  - named on WHO's 2017 lists of medically important venomous snakes
                                          (Category 1 or 2), or in a WHO "Genus spp." listing for a country it lives
                                          in, or with serious/fatal envenoming documented in the literature (cited)
  injury   Can cause injury             - large constrictors (sourced length >= 2.5 m, or SnakeList's giant-
                                          constrictor list), and species whose bites are documented to cause
                                          injury or local envenoming that is not medically significant (cited)
  low      Generally low risk           - non-venomous, not a large constrictor, nothing contrary documented
                                          (the text still says it can bite and must not be handled)
  unknown  Insufficient information     - venomous with no clinical data for this species in WHO's lists or
                                          SnakeList's sources; or a python/boa with no sourced adult length
  extinct  (fossil species only)        - known only from fossils: no danger today
Every entry says which rule (and which sources) produced it. Hand-written entries (HAND) are checked against the
sources they cite. Nothing here says a snake is safe to handle, and nothing calls a snake aggressive.
"""
import argparse
import html as H
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
OUT = os.path.join(ROOT, "data", "danger.json")
WHO_FILE = os.path.join(ROOT, "data", "danger-sources", "who2017-appendix1.json")

CATS = {
    "medical": {"label": "Medically significant venom", "short": "Its bites can cause serious envenoming that needs urgent hospital treatment."},
    "injury": {"label": "Can cause injury", "short": "Not a serious venom risk, but it can injure people - by its bite, its size or constriction."},
    "low": {"label": "Generally low risk", "short": "Little danger to people when it is left alone - but it can still bite."},
    "unknown": {"label": "Insufficient information", "short": "There is not enough clinical information to say how dangerous it is to people."},
    "extinct": {"label": "Extinct", "short": "Known only from fossils: it poses no danger to anyone today."},
}

SOURCES = {
    "who2017": {"title": "Guidelines for the production, control and regulation of snake antivenom immunoglobulins (TRS 1004, Annex 5), Appendix 1: Worldwide distribution of medically important venomous snakes",
                "publisher": "World Health Organization", "year": 2017,
                "url": "https://cdn.who.int/media/docs/default-source/biologicals/blood-products/document-migration/antivenomglrevwho_trs_1004_web_annex_5.pdf"},
    "who-sea": {"title": "Guidelines for the production, control and regulation of snake antivenom immunoglobulins (TRS 1004, Annex 5), section 7.4: Sea snake venoms",
                "publisher": "World Health Organization", "year": 2017,
                "url": "https://cdn.who.int/media/docs/default-source/biologicals/blood-products/document-migration/antivenomglrevwho_trs_1004_web_annex_5.pdf"},
    "who-firstaid": {"title": "Snakebite envenoming: treatment (Box 1, First aid for snakebites)", "publisher": "World Health Organization",
                     "url": "https://www.who.int/teams/control-of-neglected-tropical-diseases/snakebite-envenoming/treatment"},
    "who-qa": {"title": "Snakebite envenoming: questions and answers", "publisher": "World Health Organization",
               "url": "https://www.who.int/news-room/questions-and-answers/item/snakebite-envenoming"},
    "usgs-constrictors": {"title": "Are large constrictor snakes such as Burmese pythons able to kill people? What risk would wild or escaped pythons pose?",
                          "publisher": "U.S. Geological Survey (FAQ)",
                          "url": "https://www.usgs.gov/faqs/are-large-constrictor-snakes-such-burmese-pythons-able-kill-people-what-risk-would-be-wild-or"},
    "headland2011": {"title": "Headland, T.N. & Greene, H.W. (2011) Hunter-gatherers and other primates as prey, predators, and competitors of snakes. PNAS 108(52): E1470-E1474",
                     "publisher": "Proceedings of the National Academy of Sciences", "year": 2011, "url": "https://doi.org/10.1073/pnas.1115116108"},
    "weinstein2011": {"title": "Weinstein, S.A., Warrell, D.A., White, J. & Keyler, D.E. (2011) 'Venomous' Bites from 'Non-Venomous' Snakes: A Critical Analysis of Risk and Management of 'Colubrid' Snake Bites",
                      "publisher": "Elsevier", "year": 2011},
    "weinstein2009": {"title": "Weinstein, S.A. & Keyler, D.E. (2009) Local envenoming by the Western hognose snake (Heterodon nasicus): a case report and review of medically significant Heterodon bites. Toxicon 54(3): 354-360",
                      "publisher": "Toxicon", "year": 2009, "url": "https://doi.org/10.1016/j.toxicon.2009.04.015"},
    "fritts1990": {"title": "Fritts, T.H., McCoid, M.J. & Haddock, R.L. (1990) Risks to infants on Guam from bites of the brown tree snake (Boiga irregularis). American Journal of Tropical Medicine and Hygiene 42(6): 607-611",
                   "publisher": "American Journal of Tropical Medicine and Hygiene", "year": 1990, "url": "https://doi.org/10.4269/ajtmh.1990.42.607"},
    "pommier2007": {"title": "Pommier, P. & de Haro, L. (2007) Envenomation by Montpellier snake (Malpolon monspessulanus) with cranial nerve disturbances. Toxicon 50(6): 868-869",
                    "publisher": "Toxicon", "year": 2007, "url": "https://pubmed.ncbi.nlm.nih.gov/17669456/"},
    "ribeiro1999": {"title": "Ribeiro, L.A., Puorto, G. & Jorge, M.T. (1999) Bites by the colubrid snake Philodryas olfersii: a clinical and epidemiological study of 43 cases. Toxicon 37(6): 943-948",
                    "publisher": "Toxicon", "year": 1999},
    "cmz-gtp": {"title": "Green Tree Python (Morelia viridis) fact sheet", "publisher": "Cleveland Metroparks Zoo",
                "url": "https://resourcelibrary.clevelandmetroparks.com/api/assets/documents/bbaae83a-96a8-42e2-8c8d-f0107c7be005"},
    "bgsu-gtp": {"title": "Green Tree Python", "publisher": "Bowling Green State University Herpetarium",
                 "url": "https://www.bgsu.edu/arts-and-sciences/biological-sciences/facilities-and-resources/bgsu-herpetarium/animals/reptiles/green-tree-python.html"},
    "adw-gtp": {"title": "Morelia viridis (green tree python)", "publisher": "Animal Diversity Web", "url": "https://animaldiversity.org/accounts/Morelia_viridis/"},
    "vitt2014": {"title": "Vitt, L.J. & Caldwell, J.P. (2014) Herpetology: An Introductory Biology of Amphibians and Reptiles, 4th edition (snake feeding and fang types)",
                 "publisher": "Academic Press", "year": 2014},
    "venom-status": {"title": "SnakeList venom status by genus and family (data/venom-status.json), after Weinstein et al. (2011) and The Reptile Database",
                     "publisher": "SnakeList"},
    "harm-data": {"title": "SnakeList checklist: giant constrictors listed as dangerous to people (#harm-data)", "publisher": "SnakeList"},
}

RULES = {
    "hand": "Written by hand for this species from the sources it cites (WHO lists, the literature and SnakeList's own sourced account).",
    "hand-documented-injury": "Bites by this species are documented to cause injury or local envenoming that is not medically significant (see the sources). Explanation written by hand from those sources.",
    "hand-documented-medical": "Serious envenoming by this species is documented (see the sources). Explanation written by hand from those sources.",
    "who-species": "Named on WHO's 2017 lists of medically important venomous snakes (Category 1: highest, or Category 2: secondary medical importance).",
    "who-genus": "Not named individually, but WHO's 2017 lists include its genus as a group ('Genus spp.') in a country where it lives.",
    "sea-unrated": "A sea snake. WHO (2017) says several sea snakes have potent venoms that can cause illness or death but does not rate species; SnakeList has no clinical data for this one.",
    "frontfang-unrated": "Front-fanged venomous snake (elapid, viper or stiletto snake) that WHO's lists do not name, with no clinical reports in SnakeList's sources.",
    "rearfang-unrated": "Rear-fanged venomous snake with no clinical reports for this species in SnakeList's sources.",
    "giant-constrictor": "On SnakeList's list of giant constrictors (#harm-data): non-venomous, but big enough to injure people.",
    "large-constrictor": "Python or boa whose sourced adult length (typical or documented maximum) is 2.5 m or more. The 2.5 m threshold is SnakeList's own choice for 'large'; USGS says large constrictors can, very rarely, kill people.",
    "constrictor-small": "Python or boa whose sourced adult length is under 2.5 m (SnakeList's threshold for a large constrictor).",
    "constrictor-nolength": "Python or boa with no sourced adult length, so SnakeList cannot say whether it grows big enough to injure people.",
    "nonvenomous": "Non-venomous (SnakeList's checklist) and not a python or boa; nothing in SnakeList's sources documents injuries to people.",
    "fossil": "Known only from fossils.",
}

FRONT_FAMILIES = ("Elapidae", "Viperidae")
SCOLECO = ("Typhlopidae", "Leptotyphlopidae", "Anomalepididae", "Gerrhopilidae", "Xenotyphlopidae")
DENT = {
    "sol": ("solenoglyphous", "Solenoglyphous: long, hollow front fangs that fold back against the roof of the mouth and swing forward to bite."),
    "pro": ("proteroglyphous", "Proteroglyphous: short, fixed, hollow fangs at the front of the upper jaw."),
    "stil": ("solenoglyphous (side-stabbing)", "Long front fangs that it can swing out sideways and stab with while its mouth is almost closed (a stiletto snake)."),
    "opi": ("opisthoglyphous", "Opisthoglyphous (rear-fanged): enlarged, often grooved teeth at the back of the upper jaw; venom from a gland behind the eye seeps in as it bites and chews."),
    "rear": ("rear-fanged", "Enlarged teeth at the back of the upper jaw (rear-fanged)."),
    "agl": ("aglyphous", "Aglyphous: solid teeth with no fangs or grooves."),
    "agl-rear": ("aglyphous, enlarged rear teeth", "Solid teeth with no grooves, and enlarged teeth at the back of the upper jaw."),
    "blind": ("aglyphous (very few teeth)", "A tiny mouth on the underside of the head with only a few small teeth."),
    "nd": ("not recorded", "Not recorded in SnakeList's sources."),
}

# WHO 2017 names that SnakeList (current taxonomy) spells differently, and WHO's misprints
WHO_SYN = {"Atropoides mexicanus": "Metlapilcoatlus mexicanus", "Atropoides occiduus": "Metlapilcoatlus occiduus",
           "Eristicophis macmahonii": "Eristicophis macmahoni", "Gloydius brevicaudus": "Gloydius brevicauda",
           "Himalayophis tibetanus": "Trimeresurus tibetanus", "Macrovipera lebetina": "Macrovipera lebetinus",
           "Naja senegelensis": "Naja senegalensis", "Ophiopahgus hannah": "Ophiophagus hannah",
           "Porthidium ophrymegas": "Porthidium ophryomegas", "Trimeresurus gramineus": "Craspedocephalus gramineus",
           "Trimeresurus malabaricus": "Craspedocephalus malabaricus", "Trimeresurus rubeus": "Craspedocephalus rubeus",
           "Trimeresurus trigonocephalus": "Craspedocephalus trigonocephalus"}
WHO_ISLAND = {"Trinidad": "Trinidad and Tobago", "St Lucia": "Saint Lucia", "Saint Lucia": "Saint Lucia", "Aruba": "Aruba", "Martinique": "Martinique"}  # (v7.07) islands named in brackets on grouped WHO lines
WHO_GENUS_SYN = {"Atropoides": ["Atropoides", "Metlapilcoatlus"]}  # Metlapilcoatlus was split from Atropoides in 2019
# WHO area names -> SnakeList country names
WHO_AREA = {"Aruba, Martinique, Saint Lucia, Trinidad and Tobago, and offshore islands": ["Aruba", "Saint Lucia", "Trinidad and Tobago"],
            "Belarus, Estonia, Latvia, Lithuania, Republic of Moldova": ["Belarus", "Estonia", "Latvia", "Lithuania", "Moldova"],
            "Bolivia (Plurinational State of)": ["Bolivia"], "Brunei Darussalam": ["Brunei"], "Côte d’Ivoire": ["Ivory Coast"],
            "Democratic People’s Republic of Korea": ["North Korea"], "French Guiana (France)": ["French Guiana"],
            "Indonesia (Sumatra, Java, Borneo, Sulawesi and Lesser Sunda Islands)": ["Indonesia"], "Indonesia (West Papua and Maluku)": ["Indonesia"],
            "Iran (Islamic Republic of)": ["Iran"], "Japan (including Ryukyu Islands)": ["Japan"],
            "Kazakhstan, Kyrgyzstan, Tajikistan, Uzbekistan and Turkmenistan": ["Kazakhstan", "Kyrgyzstan", "Tajikistan", "Uzbekistan", "Turkmenistan"],
            "Kuwait and Qatar": ["Kuwait", "Qatar"], "Lao People’s Democratic Republic": ["Laos"], "Republic of Korea": ["South Korea"],
            "Republic of Macedonia": ["North Macedonia"], "Russian Federation": ["Russia"], "Swaziland": ["Eswatini"],
            "Syrian Arab Republic": ["Syria"], "United Kingdom of Great Britain and Northern Ireland": ["United Kingdom"],
            "United Republic of Tanzania": ["Tanzania"], "United States of America": ["United States"],
            "Venezuela (Bolivarian Republic of)": ["Venezuela"], "Viet Nam": ["Vietnam"], "West Bank and Gaza Strip": ["Palestine"],
            "Western Sahara": ["Morocco"]}

# ---- hand-written explanations for the best-known species ------------------------------------------------------------
# "acct:<key>" = a source of the species' own SnakeList account (data/species-info/<id>.json); other keys are SOURCES.
# Facts taken from WHO's list (category, countries) are added by the page from the data, not written here.
HAND = {
    "python-bivittatus": ("injury", "The Burmese Python is not venomous, but it is one of the largest snakes in the world (usually about 3-4 m in the wild). A large one can cause serious injury with its bite and by constriction, so it is never “completely harmless”. USGS says human deaths from large constrictors are very rare and that all known deaths in the United States involved captive snakes.",
                          ["usgs-constrictors", "acct:wiki", "acct:usgs-fl"]),
    "malayopython-reticulatus": ("injury", "The Reticulated Python is not venomous, but it is the longest snake in the world (commonly 3-6 m). A large one can inflict deep bites and constrict with great force. Fatal attacks on people are rare but documented, including among Agta hunter-gatherers in the Philippines.",
                                 ["headland2011", "usgs-constrictors", "acct:brit", "acct:activewild"]),
    "eunectes-murinus": ("injury", "The Green Anaconda is not venomous, but it is the heaviest snake in the world, a constrictor able to overpower caimans. A large one could seriously injure a person by biting and constricting; USGS says deaths caused by large constrictors are very rare.",
                         ["usgs-constrictors", "acct:guinness", "acct:rivas", "acct:livesci"]),
    "boa-constrictor": ("injury", "The Boa Constrictor is not venomous, but most adults are 2-3 m long and heavy-bodied: a defensive bite can cause painful wounds, and constriction by a big boa is dangerous to a small child. USGS notes that constrictor deaths in the United States have involved captive snakes, including owners handling their pets and small children in homes where a large snake was kept.",
                        ["usgs-constrictors", "acct:adw", "acct:natzoo"]),
    "morelia-viridis": ("injury", "The Green Tree Python is not venomous and, at about 1.5 m on average, is no constriction danger to adults. But it has greatly elongated front teeth for seizing prey in the trees, and keepers describe it as nippy and quick to bite when handled - a bite from those long teeth can leave puncture wounds that bleed and hurt. No serious effects on people are known.",
                        ["cmz-gtp", "bgsu-gtp", "adw-gtp", "acct:adw"]),
    "python-regius": ("low", "The Ball Python is not venomous and is the smallest of Africa's pythons (usually 0.9-1.5 m), far too small to be a constriction danger to adults. It can still bite if it is frightened or grabbed, which can hurt and bleed a little, so wild ones should be left alone.",
                      ["acct:adw", "acct:wiki", "acct:cites"]),
    "pantherophis-guttatus": ("low", "The Corn Snake is a non-venomous, medium-sized constrictor (about 0.6-1.8 m) that only constricts its small prey. It is little danger to people, but like any snake it can bite in self-defence, which can hurt and bleed a little.",
                              ["acct:adw", "acct:livesci"]),
    "oxyuranus-microlepidotus": ("medical", "The Inland Taipan's venom is medically significant and capable of life-threatening envenoming: in laboratory tests on mice it is the most toxic venom of any land snake. Yet it is very shy - it nearly always tries to escape - and lives in remote, dry inland Australia, so bites are very rare. Any bite needs urgent emergency care with antivenom.",
                                 ["who2017", "acct:am", "acct:taronga", "acct:billabong"]),
    "dispholidus-typus": ("medical", "The Boomslang is rear-fanged, but being rear-fanged does not make a snake harmless: its venom causes severe bleeding disorders, and its bite can kill a person - the herpetologist Karl P. Schmidt died after a bite in 1957. Symptoms may not appear for many hours, so every bite needs hospital care straight away.",
                          ["who2017", "weinstein2011", "acct:wiki", "acct:doccheck"]),
    "ophiophagus-hannah": ("medical", "The King Cobra is the world's longest venomous snake (adults usually 3-4 m), and its bite can cause life-threatening envenoming. When threatened it can raise about a third of its body off the ground and spread its hood as a warning - a signal to back away.",
                           ["who2017", "acct:adw", "acct:natgeo", "acct:ypte"]),
    "dendroaspis-polylepis": ("medical", "The Black Mamba is Africa's longest venomous snake, and its bite is very dangerous to people without antivenom. It usually escapes when disturbed; if cornered it rears up, spreads a narrow hood and opens its black mouth as a warning.",
                              ["who2017", "acct:sanbi", "acct:stl", "acct:arv", "acct:adw", "acct:mamba"]),
    "oxyuranus-scutellatus": ("medical", "The Coastal Taipan is an extremely venomous elapid of northern and eastern Australia and New Guinea, and one of Australia's longest venomous snakes (about 2 m on average). It usually avoids people but becomes very defensive if provoked, and a bite is a medical emergency.",
                              ["who2017", "acct:wp"]),
    "bitis-gabonica": ("medical", "The Gaboon Viper is a very heavy viper with the longest fangs of any snake (up to about 5 cm). Its camouflage among dead leaves on the forest floor makes it very hard to see, so watch where you step where it lives.",
                       ["who2017", "acct:guinness", "acct:wiki"]),
    "crotalus-atrox": ("medical", "The Western Diamond-backed Rattlesnake is a large, heavy pit viper whose venom is dangerous to people: it is thought to cause most snakebite deaths in northern Mexico. A bite needs hospital treatment with antivenom.",
                       ["who2017", "acct:wiki", "acct:adw"]),
    "pseudonaja-textilis": ("medical", "The Eastern Brown Snake is highly venomous and causes many of Australia's serious snakebites; bites need urgent medical treatment with antivenom. Its fangs are small (about 3 mm), so a bite may not look serious. When threatened it may raise the front of its body high in an S-shape, mouth open, ready to strike.",
                            ["who2017", "acct:wiki", "acct:am"]),
    "daboia-russelii": ("medical", "Russell's Viper is one of India's “Big Four”, the species responsible for most serious snakebites in the region. It is common in farmland, where it hunts rats and meets people working in the fields. When threatened it coils and hisses very loudly before striking.",
                        ["who2017", "acct:wiki", "acct:rajagiri"]),
    "echis-carinatus": ("medical", "The Saw-scaled Viper is small (usually under 60 cm) but dangerous: it is a member of India's “Big Four” and causes a large share of serious snakebites there. When threatened it forms C-shaped coils and rubs its serrated side scales together, making a rasping warning sound before it strikes.",
                        ["who2017", "acct:wiki", "acct:dw"]),
    "bungarus-caeruleus": ("medical", "The Common Krait's venom is strongly neurotoxic: a bite can cause paralysis with little pain at first, so people - especially those bitten while asleep on the floor at night - may not seek help in time. By day it rarely bites and often hides its head under its coils if disturbed.",
                           ["who2017", "acct:wiki", "acct:mp", "acct:jh"]),
    "bitis-arietans": ("medical", "The Puff Adder is thought to cause more snakebite deaths than any other African snake, because it is so widespread, often lives near people, and is quick to bite when disturbed. It hisses and puffs itself up when approached - a warning to step away.",
                       ["who2017", "acct:wiki", "acct:dw"]),
    "bothrops-asper": ("medical", "The Fer-de-lance (<i>Bothrops asper</i>) is one of the most dangerous snakes in the Americas: it is common, thrives in farmland where people work by hand, and causes a large share of the serious snakebites in Central America. It can be nervous and quick to defend itself when disturbed.",
                       ["who2017", "acct:wiki", "acct:adw"]),
    "bothrops-atrox": ("medical", "The Common Lancehead is a highly venomous pit viper of the tropical lowlands of South America and causes many snakebites in its range. A bite is a medical emergency.",
                       ["who2017", "acct:wp"]),
    "vipera-berus": ("medical", "The European Adder is Britain's only native venomous snake. Its bite is rarely dangerous: deaths are very rare and serious effects are uncommon, apart from rare allergic reactions. WHO still lists it as medically important because it is the main cause of snakebite envenoming where it lives, so every bite needs medical assessment.",
                     ["who2017", "acct:wildlifeonline", "acct:livesci", "acct:polar"]),
    "crotalus-scutulatus": ("medical", "Many populations of the Mojave Rattlesnake have venom that attacks the nerves. Its bite can be life-threatening and needs hospital care - although people bitten by it do no worse, on average, than people bitten by other rattlesnakes of the same size.",
                            ["who2017", "acct:wp"]),
    "crotalus-adamanteus": ("medical", "The Eastern Diamondback is the largest rattlesnake and one of the heaviest venomous snakes in the Americas. It sounds its rattle as a warning; a bite needs hospital treatment with antivenom.",
                            ["who2017", "acct:wiki", "acct:orianne", "acct:gtc"]),
    "crotalus-horridus": ("medical", "The Timber Rattlesnake is a large pit viper of the eastern United States whose bite can cause serious envenoming. It has a rattle on its tail; keep your distance and let it move away.",
                          ["who2017", "acct:wiki", "acct:vazoo"]),
    "agkistrodon-contortrix": ("medical", "The Copperhead is venomous, but it usually bites only if someone steps on it, grabs it or comes very close. Its hourglass bands make it hard to see among dead leaves, so watch where you put your feet and hands.",
                               ["who2017", "acct:uga", "acct:pfw"]),
    "agkistrodon-piscivorus": ("medical", "The Cottonmouth is a heavy-bodied, venomous pit viper. It is reluctant to flee and relies on its gaping threat display; bites mostly happen when it is stepped on or handled.",
                               ["who2017", "acct:wiki", "acct:twra", "acct:adw"]),
    "naja-naja": ("medical", "The Indian Cobra is one of the “Big Four” snakes that cause most serious snakebites in India and Sri Lanka, partly because it often lives close to people. Spreading its hood is a defensive display meant to startle an attacker so that the cobra can escape.",
                  ["who2017", "acct:wiki", "acct:rentokil"]),
    "naja-kaouthia": ("medical", "The Monocled Cobra is dangerously venomous, often lives near people and causes many snakebites in its range. When disturbed it would rather escape; if cornered it rears up, spreads its hood, hisses loudly and strikes.",
                      ["who2017", "acct:wp"]),
    "notechis-scutatus": ("medical", "The Mainland Tiger Snake is a large, highly venomous elapid of southern Australia, often found near water where it hunts frogs. A bite is a medical emergency.",
                          ["who2017", "acct:wiki", "acct:am", "acct:tas"]),
    "micrurus-fulvius": ("medical", "The Eastern Coral Snake's venom acts on the nervous system and is dangerous, but it is shy and secretive and usually avoids people, so bites are very rare.",
                         ["who2017", "acct:wiki", "acct:outdooral", "acct:ncw"]),
    "dendroaspis-angusticeps": ("medical", "The Green Mamba (Eastern Green Mamba) is a shy tree snake that usually avoids people and bites only when threatened. Its venom is the least toxic of the green mambas, but a serious bite can still kill quickly without treatment.",
                                ["who2017", "acct:wiki", "acct:asi"]),
    "naja-nivea": ("medical", "The Cape Cobra is a highly venomous cobra of southern Africa. A bite is a medical emergency.",
                   ["who2017", "acct:wp"]),
    "thelotornis-capensis": ("medical", "The Twig Snake is dangerously venomous even though its fangs are at the back of the mouth - rear-fanged does not mean harmless. The German herpetologist Robert Mertens died after being bitten by one.",
                             ["who2017", "weinstein2011", "acct:wp"]),
    "rhabdophis-tigrinus": ("medical", "The Tiger Keelback (Yamakagashi) is a rear-fanged snake whose bites have caused severe bleeding disorders and deaths - rear-fanged does not mean harmless.",
                            ["who2017", "weinstein2011", "acct:wp"]),
    "hydrophis-schistosus": ("medical", "The Common Seasnake (Beaked Sea Snake, formerly called <i>Enhydrina schistosa</i>) is a venomous sea snake. WHO notes that several sea snakes have potent venoms that can cause illness or death, and the main sea snake antivenom is made with this species' venom. A bite is a medical emergency.",
                             ["who-sea"]),
    "boiga-irregularis": ("injury", "The Brown Tree Snake is rear-fanged and mildly venomous. Bites to adults are usually minor, but on Guam - where it is invasive and often enters homes - bites to sleeping infants caused venom effects that needed hospital treatment.",
                          ["fritts1990", "weinstein2011", "acct:wp", "acct:rdb"]),
    "malpolon-monspessulanus": ("injury", "The Montpellier Snake is rear-fanged and mildly venomous. Almost all recorded bites caused only local pain and swelling, but a few long bites, where the snake held on and chewed, caused temporary nerve problems (cranial nerve palsy).",
                                ["pommier2007", "weinstein2011", "acct:wiki"]),
    "philodryas-olfersii": ("injury", "Lichtenstein's Green Racer is rear-fanged and mildly venomous. In a study of 43 bites in Brazil, most caused local pain and swelling, and only one young child had brief effects elsewhere in the body.",
                            ["ribeiro1999", "weinstein2011", "acct:wp"]),
    "heterodon-nasicus": ("injury", "SnakeList's checklist lists the Western Hognose Snake as non-venomous, and it almost never bites in defence - it bluffs and plays dead instead. But it has enlarged rear teeth and a toxic saliva: in a rare bite where it held on for several minutes, the person had marked swelling, bruising and blisters that took months to heal.",
                          ["weinstein2009", "acct:wp"]),
    "heterodon-platirhinos": ("low", "The Eastern Hognose Snake is non-venomous and best known for its bluff: it spreads a cobra-like hood, hisses and strikes with its mouth closed, then plays dead. It rarely bites, but a snake that is picked up can still bite.",
                              ["acct:ct", "acct:wiki"]),
    "natrix-natrix": ("low", "The Grass Snake is a non-venomous snake of Eurasia, usually found near water. It is little danger to people; like any wild snake it should be watched, not handled.",
                      ["acct:wiki", "acct:kindler"]),
    "natrix-helvetica": ("low", "The Barred Grass Snake is a non-venomous snake of western Europe that lives in or near water. It is little danger to people; like any wild snake it should be watched, not handled.",
                         ["acct:wp"]),
    "thamnophis-sirtalis": ("low", "The Common Gartersnake is not dangerous to people. It does not constrict its prey - but it can still bite if grabbed.",
                            ["acct:ups", "acct:inhs", "acct:adw"]),
    "pituophis-catenifer": ("low", "The Gopher Snake (Bullsnake) is big (about 0.9-2.1 m) but non-venomous. When scared it imitates a rattlesnake: it puffs up, hisses loudly, coils and shakes its tail, and often strikes with its mouth closed as a warning. Leave it room to go.",
                            ["acct:wp"]),
    "lampropeltis-californiae": ("low", "The California Kingsnake is a non-venomous, medium-sized constrictor (usually 76-122 cm). It is little danger to people, but like any snake it can bite if grabbed.",
                                 ["acct:wiki", "acct:caherps"]),
    "lampropeltis-triangulum": ("low", "The Milk Snake is a non-venomous, medium-sized constrictor (usually about 60-90 cm). It is little danger to people, but like any snake it can bite if grabbed.",
                                ["acct:tce", "acct:cnah"]),
    "opheodrys-aestivus": ("low", "The Rough Greensnake is a slender, non-venomous snake (most adults about 35-82 cm). It is little danger to people; like any wild snake it should be watched, not handled.",
                           ["acct:adw", "acct:flmnh"]),
    "pantherophis-obsoletus": ("low", "The Western Rat Snake is a large (about 1.1-1.8 m), non-venomous constrictor that only constricts its prey. It is little danger to people, but it can bite if cornered or grabbed.",
                               ["acct:mdc", "acct:wlf", "acct:adw"]),
    "indotyphlops-braminus": ("low", "The Brahminy Blind Snake is a tiny (about 5-10 cm) burrowing snake that looks like an earthworm, with a very small mouth. It is no danger to people; it is best left undisturbed.",
                              ["acct:wp"]),
}


def load(p, default=None):
    try:
        return json.load(open(p, encoding="utf-8"))
    except (OSError, ValueError):
        return default


def parse_who_text(path):
    """re-extract the Appendix 1 'Cat 1:' / 'Cat 2:' lines from pdftotext -layout output"""
    L = open(path, encoding="utf-8").read().split("\n")
    start = next(i for i, ln in enumerate(L) if ln.strip() == "Appendix 1" and i > 2000)
    end = next(i for i, ln in enumerate(L) if ln.strip() == "Appendix 2" and i > start)
    skip = re.compile(r"WHO Technical Report Series|^\s*Annex 5\s*$|WHO Expert Committee|^\s*\d{3}\s*$")
    recs, area, cur = [], None, None
    def flush():
        nonlocal cur
        if cur: recs.append({"area": area, "cat": cur[0], "text": " ".join(cur[1])})
        cur = None
    for ln in L[start:end]:
        if skip.search(ln): continue
        s = ln.strip()
        if not s: flush(); continue
        m = re.match(r"^Cat ([12]):\s*(.*)$", s)
        if m: flush(); cur = (int(m.group(1)), [m.group(2)]); continue
        if re.match(r"^[A-Z][A-Za-z ,()'’.\-éô&]+:$", s) and len(s) < 80: flush(); area = s[:-1]; continue
        if s.isupper() and len(s) > 3: flush(); continue
        if cur: cur[1].append(s)
    flush()
    d = load(WHO_FILE, {}) or {}
    d["records"] = recs
    json.dump(d, open(WHO_FILE, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print("WHO records:", len(recs))


def who_bracket(note, areas):
    """(v7.07) the countries a bracketed note on a grouped WHO line means: "(throughout)", "(Kuwait only)",
    "(except Kazakhstan and Kyrgyzstan)", or an island "(Trinidad)". Anything else keeps the whole group."""
    def cn(x): x = x.strip(); x = WHO_ISLAND.get(x, x); return WHO_AREA.get(x, [x])[0]
    if note == "throughout": return list(areas)
    m = re.match(r"^except (.+)$", note)
    if m:
        out = [cn(x) for x in re.split(r",\s*|\s+and\s+", m.group(1))]
        return [a for a in areas if a not in out]
    m = re.match(r"^(.+?) only$", note)
    if m: return [cn(m.group(1))]
    if note in WHO_ISLAND: return [WHO_ISLAND[note]]  # (Martinique is not in SnakeList's country list but is still where WHO places it)
    return list(areas)


def who_index():
    """{'Genus species': {cat: best, areas: [...]}} and {'Genus': [(cat, area)]} for 'Genus spp.' listings"""
    sp, gen = {}, {}
    for r in (load(WHO_FILE, {}) or {}).get("records", []):
        t = re.sub(r"\([^)]*\)", "", r["text"])
        t = re.sub(r"\b[A-Z][a-z]+idae:", "", t)
        areas = WHO_AREA.get(r["area"], [r["area"]])
        # (v7.07) a grouped WHO line names the island after each snake, e.g. "Lachesis muta (Trinidad)":
        # that snake gets only that island's country, not every country in the group
        where = {}
        if len(areas) > 1:
            for g0, s0, isl in re.findall(r"\b([A-Z][a-z]+) (spp\.|[a-z]{3,})(?: cf\. [a-z]+)? \(([^)]+)\)", r["text"]):
                where[(g0, s0)] = who_bracket(isl.strip(), areas)
        for g, s in re.findall(r"\b([A-Z][a-z]+) (spp\.|[a-z]{3,})", t):
            ar = where.get((g, s), areas)
            if s == "spp.":
                for g2 in WHO_GENUS_SYN.get(g, [g]):
                    gen.setdefault(g2, []).extend((r["cat"], a) for a in ar)
                continue
            n = WHO_SYN.get(g + " " + s, g + " " + s)
            e = sp.setdefault(n, {"cat": 2, "areas": []})
            e["cat"] = min(e["cat"], r["cat"])
            for a in ar:
                if a not in e["areas"]: e["areas"].append(a)
            e.setdefault("cat1", [])
            if r["cat"] == 1:
                for a in ar:
                    if a not in e["cat1"]: e["cat1"].append(a)
    return sp, gen


def read_cards():
    app = open(os.path.join(ROOT, "snakelist-synced.html"), encoding="utf-8").read()
    fossils = set(re.findall(r'"([a-z0-9-]+)"', app.split("// prehistoric snakes known only from fossil bones", 1)[1].split("]", 1)[0]))
    extinct = dict(re.findall(r'"([a-z0-9-]+)": "((?:Extinct|Possibly extinct)[^"]*)"', app.split("const EXTINCT = ", 1)[1].split("};", 1)[0]))
    harm = json.loads(re.search(r'<script type="application/json" id="harm-data">(.*?)</script>', app, re.S).group(1))
    cards = []
    for m in re.finditer(r'<div class="card" (data-id="[^"]*"[^>]*)>(.*?)<div class="card-bottom">', app, re.S):
        a = dict(re.findall(r'data-([a-z-]+)="([^"]*)"', m.group(1)))
        body = m.group(2)
        nm = re.search(r'<div class="card-name( is-sci)?">(.*?)</div>', body)
        sci = re.search(r'<div class="card-sci">(.*?)</div>', body)
        tags = [re.sub(r"<[^>]+>", "", t).strip() for t in re.findall(r'<span class="tag[^"]*">(.*?)</span>', body)]
        fam = next((t for t in tags if t.endswith("idae")), "")
        name = H.unescape(nm.group(2))
        s = H.unescape(sci.group(1)) if sci and not nm.group(1) else name
        cards.append({"id": a["id"], "name": name, "is_sci": bool(nm.group(1)), "sci": s, "genus": s.split(" ")[0], "family": fam,
                      "type": a.get("type", ""), "venom": a.get("venomous") == "1",
                      "countries": [H.unescape(x) for x in a.get("countries", "").split("|") if x],
                      "fossil": a["id"] in fossils, "extinct": extinct.get(a["id"], "")})
    return cards, harm


def length_of(cid, info, AL):
    """(lo, hi, max, src) metres from the species' sourced length: data/adult-length.json, else its account's length fact"""
    import build_regions
    lo = hi = mx = None
    src = None
    al = AL.get(cid)
    if al and al.get("max_cm"):
        lo, hi, src = al["min_cm"] / 100.0, al["max_cm"] / 100.0, "adult-length"
    lm = build_regions.length_m(info) if info else None
    if lm and lo is None:
        lo, hi, src = lm[0], lm[1], "acct"
    f = ((info or {}).get("facts") or {}).get("length") or {}
    if f.get("text") and not re.search(r"popular", f["text"], re.I):
        vals, pend = [], []
        for v, u in re.findall(r"(\d+(?:\.\d+)?)\s*(cm|m)?\b", f["text"]):
            pend.append(float(v))
            if u: vals += [x / 100 if u == "cm" else x for x in pend]; pend = []
        vals = [v for v in vals if 0.05 < v < 15]
        if vals: mx = max(vals)
        if src is None and vals: src = "acct"
    m = max([x for x in (hi, mx) if x] or [0]) or None
    return lo, hi, m, src


def fmt_m(x):
    return ("%d cm" % round(x * 100)) if x < 1 else ("%s m" % ("%.1f" % x).rstrip("0").rstrip("."))


def len_txt(lo, hi):
    if lo is None: return ""
    return ("about " + fmt_m(lo)) if abs(lo - hi) < 0.01 else ("about %s-%s" % (fmt_m(lo).replace(" m", "").replace(" cm", "") if (lo < 1) == (hi < 1) else fmt_m(lo), fmt_m(hi)))


DEF_RX = re.compile(r"\bwhen (?:it is )?(?:threatened|disturbed|alarmed|cornered|approached|handled|provoked|scared|frightened|picked up|harassed)|\bif (?:it is )?(?:cornered|threatened|disturbed|provoked|handled|picked up)|threat display|defen[cs]|\bbluff|plays? dead|feign|\bhiss|warning|\bmusk|spreads? (?:a |its )?(?:narrow |broad )?hood|\bflees?\b|tries to escape|rarely bites|reluctant to bite|seldom bites", re.I)
BAD_RX = re.compile(r"aggress|harmless|\bprey\b|\bkills?\b|\beats?\b|rattlesnake round|mimic", re.I)


def defence_of(info):
    out = []
    for k in ("behaviour", "overview", "identification"):
        for x in ((info or {}).get("sections") or {}).get(k) or []:
            for t in re.split(r"(?<=[.!?])\s+(?=[A-Z])", x["text"]):
                if DEF_RX.search(t) and not BAD_RX.search(t) and len(t) < 260 and t not in [o["t"] for o in out]:
                    out.append({"t": t, "src": ["acct:" + s for s in x.get("src") or []]})
    return out[:2]


def kind_of(c):
    f, t = c["family"], c["type"]
    if f == "Viperidae": return "pit viper" if t == "Pit Viper" else "viper"
    if f == "Elapidae": return "sea snake" if t == "Sea Snake" else ("cobra" if t == "Cobra" else "elapid")
    if f == "Pythonidae": return "python"
    if f == "Boidae": return "boa"
    if f in SCOLECO: return "blind snake"
    if t == "Watersnake": return "water snake"
    return "snake"


def place_list(L, n=4):
    L = list(L)
    if len(L) <= n: return ", ".join(L[:-1]) + (" and " if len(L) > 1 else "") + L[-1]
    return ", ".join(L[:n]) + " and %d other countries or areas" % (len(L) - n)



# ---- v7.06 pages2: ONE source of truth. The checklist app (its "Danger to humans" filter, species boxes, compare, quiz)
# reads the compact <script id="danger-data"> this script writes into snakelist-synced.html; build_species.py reads
# data/danger.json directly. Both use venom_word() below for the short venom wording, so a page and the app cannot differ.
def venom_word(e, venomous):
    """the short venom wording shared by the species pages (tags, key facts) and the app's species boxes:
    'Non-venomous'; 'Venomous' (medically significant, or front-fanged / not known to be rear-fanged);
    'Mildly venomous' (rear-fanged and not medically significant: no serious bites in SnakeList's sources)"""
    if not venomous: return "Non-venomous"
    e = e or {}
    if e.get("cat") == "medical": return "Venomous"
    return "Mildly venomous" if "rear" in (e.get("venom") or "").lower() else "Venomous"


DANGER_KEYS = ("medical", "injury", "low", "unknown", "extinct")


def write_app_block(sp_out, cards):
    """the compact per-species category lists the checklist reads (#danger-data): {labels, medical: [ids], injury, low,
    unknown, extinct, mild: [venomous ids whose venom_word is 'Mildly venomous']}"""
    app_p = os.path.join(ROOT, "snakelist-synced.html")
    app = open(app_p, encoding="utf-8").read()
    ven = {c["id"]: c["venom"] for c in cards}
    lists = {k: [] for k in DANGER_KEYS}
    lists["mild"] = []
    for cid, e in sorted(sp_out.items()):
        lists[e["cat"]].append(cid)
        if venom_word(e, ven.get(cid)) == "Mildly venomous": lists["mild"].append(cid)
    blob = {"labels": {k: CATS[k]["label"] for k in DANGER_KEYS}, "short": {k: CATS[k]["short"] for k in DANGER_KEYS}}
    blob.update(lists)
    tag = '<script type="application/json" id="danger-data">' + json.dumps(blob, ensure_ascii=False, separators=(",", ":")) + "</script>"
    if 'id="danger-data"' in app:
        app = re.sub(r'<script type="application/json" id="danger-data">.*?</script>', lambda m: tag, app, count=1, flags=re.S)
    else:
        anchor = '<script type="application/json" id="sci-data">'
        assert anchor in app, "sci-data block not found"
        app = app.replace(anchor, tag + "\n" + anchor, 1)
    with open(app_p, "w", encoding="utf-8") as f:
        f.write(app)
    print("danger-data: %d bytes in snakelist-synced.html (%s)" % (len(tag), ", ".join("%s %d" % (k, len(v)) for k, v in lists.items())))


def build():
    cards, harm = read_cards()
    VS = load(os.path.join(ROOT, "data", "venom-status.json"), {})
    AL = (load(os.path.join(ROOT, "data", "adult-length.json"), {}) or {}).get("species", {})
    WSP, WGEN = who_index()
    giant = set(harm["harmful"]["species"])
    who_by_genus = {}
    for n in WSP: who_by_genus.setdefault(n.split(" ")[0], []).append(n)
    ids = {c["sci"]: c for c in cards}
    sp_out = {}
    for c in cards:
        cid, g, fam = c["id"], c["genus"], c["family"]
        nm = ("<i>%s</i>" % c["sci"]) if c["is_sci"] else ("the " + c["name"] if not c["name"].startswith("the ") else c["name"])
        Nm = (nm[0].upper() + nm[1:]) if not c["is_sci"] else nm
        info = load(os.path.join(ROOT, "data", "species-info", cid + ".json"))
        e = {"cat": None, "rule": None}
        if c["fossil"]:
            e.update(cat="extinct", rule="fossil", why="%s is known only from fossils, so it poses no danger to anyone today." % Nm, src=[])
            sp_out[cid] = e
            continue
        lo, hi, mx, lsrc = length_of(cid, info, AL)
        vg = (VS.get("genera") or {}).get(g) or (VS.get("families") or {}).get(fam) or {}
        # dentition
        if fam == "Viperidae": dent = "sol"
        elif fam == "Elapidae": dent = "pro"
        elif g == "Atractaspis": dent = "stil"
        elif c["venom"] and g == "Rhabdophis": dent = "rear"
        elif c["venom"] and (re.search(r"rear|fang", vg.get("why", ""), re.I) or g in ("Boiga", "Dispholidus", "Thelotornis", "Philodryas", "Psammophis", "Malpolon", "Hydrodynastes", "Tachymenis")):
            dent = "opi"
        elif c["venom"]: dent = "nd"
        elif fam in SCOLECO: dent = "blind"
        elif g == "Heterodon": dent = "agl-rear"
        else: dent = "agl"
        if c["venom"]:
            venom = "Venomous: front fangs" if dent in ("sol", "pro", "stil") else "Venomous: rear fangs" if dent in ("opi", "rear") else "Venomous"
        else:
            venom = "Non-venomous"
        if cid == "heterodon-nasicus":  # literature documents a toxic oral secretion; the checklist keeps it non-venomous
            venom = "Non-venomous in SnakeList's checklist, but its saliva is mildly toxic (documented local effects)"
        who = WSP.get(c["sci"])
        e["dent"] = DENT[dent][0]
        e["venom"] = venom
        if who:
            e["who"] = {"cat": who["cat"], "areas": who["areas"], "cat1": who.get("cat1", [])}
        whog = None
        if not who and g in WGEN:
            hit = [(k, a) for k, a in WGEN[g] if a in c["countries"]]
            if hit:
                whog = {"cat": min(k for k, a in hit), "areas": sorted({a for k, a in hit})}
                e["who_genus"] = whog
        ln = len_txt(lo, hi)
        if lo is not None:
            e["len"] = {"lo": round(lo, 2), "hi": round(hi, 2), "src": lsrc}
        if mx: e["len_max"] = round(mx, 2)
        e["defence"] = defence_of(info)
        size_s = (" Typical adults are %s long." % ln) if ln else ""
        # ---- rules, in order ----
        if cid in HAND:
            cat, why, src = HAND[cid]
            e.update(cat=cat, rule="hand", why=why, src=list(src))
            e["_hand"] = True
            if who and "who2017" not in src: e["src"].insert(0, "who2017")
        elif who:
            lvl = "highest" if who["cat"] == 1 else "secondary"
            e.update(cat="medical", rule="who-species", src=["who2017"],
                     why="%s is a venomous %s with %s fangs. WHO lists it among the venomous snakes of %s medical importance (%s), which means its bites can cause serious or life-threatening envenoming that needs urgent hospital treatment, usually with antivenom.%s" % (
                         Nm, kind_of(c), "front" if dent in ("sol", "pro", "stil") else "rear", lvl, place_list(who["areas"]), size_s))
        elif whog:
            e.update(cat="medical", rule="who-genus", src=["who2017"],
                     why="WHO's list does not name %s on its own, but it includes %s species as a group (“%s spp.”) among the medically important venomous snakes of %s, where this %s also lives. Treat its bite as able to cause serious envenoming.%s" % (
                         nm, g, g, place_list(whog["areas"]), kind_of(c), size_s))
        elif c["venom"] and c["type"] == "Sea Snake":
            e.update(cat="unknown", rule="sea-unrated", src=["who-sea"],
                     why="%s is a venomous sea snake with short front fangs. WHO notes that several sea snakes have potent venoms that can cause illness or death, but it does not rate sea snakes species by species, and SnakeList has no clinical reports for this one. Treat any bite as potentially serious.%s" % (Nm, size_s))
        elif c["venom"] and (fam in FRONT_FAMILIES or g == "Atractaspis"):
            rel = [n for n in who_by_genus.get(g, []) if n != c["sci"] and n in ids]
            relt = (" Other %s species, such as %s, are on WHO's lists." % (g, " and ".join("<i>%s</i>" % r for r in rel[:2]))) if rel else ""
            what = "stiletto snake" if g == "Atractaspis" else kind_of(c)
            e.update(cat="unknown", rule="frontfang-unrated", src=["who2017"],
                     why="%s is a front-fanged venomous %s. Its family includes some of the most dangerous snakes, but WHO's lists of medically important snakes do not name it and SnakeList has no clinical reports of its bites, so how dangerous it is to people is not known.%s Treat any bite as potentially serious.%s" % (
                         Nm, what, relt, size_s))
        elif c["venom"]:
            rel = [n for n in who_by_genus.get(g, []) if n != c["sci"] and n in ids]
            relt = (" Being rear-fanged does not mean harmless: %s, in the same genus, is on WHO's lists because its bites have caused serious envenoming." % " and ".join("<i>%s</i>" % r for r in rel[:2])) if rel else \
                   " Most rear-fanged snakes are not dangerous to people, but being rear-fanged does not mean harmless: a few, such as the Boomslang, have caused deaths."
            grp = (" (%s)" % (vg["why"][0].lower() + vg["why"][1:])) if vg.get("why") else ""
            if dent == "nd" and fam == "Atractaspididae":
                relt = (" Its family, Atractaspididae, also includes the stiletto snakes (<i>Atractaspis</i>), some of which WHO lists as medically important;"
                        " SnakeList's sources do not describe this species' fangs.")
            e.update(cat="unknown", rule="rearfang-unrated", src=["venom-status", "weinstein2011"] if vg else ["weinstein2011"],
                     why="%s is a venomous snake%s.%s SnakeList has no clinical reports of bites from this species, so how much its venom affects people is not known.%s" % (
                         Nm, (" with fangs at the back of its mouth" if dent in ("opi", "rear") else "") + grp, relt, size_s))
        elif cid in giant:
            e.update(cat="injury", rule="giant-constrictor", src=["harm-data", "usgs-constrictors"],
                     why="%s is not venomous, but it is one of the giant constrictors. A big individual can cause serious injury by biting and by constriction; deaths are very rare, but being non-venomous does not make it harmless.%s" % (Nm, size_s))
        elif fam in ("Pythonidae", "Boidae"):
            if mx and mx >= 2.5:
                e.update(cat="injury", rule="large-constrictor", src=["usgs-constrictors"],
                         why="%s is not venomous, but it is a large %s: its sourced length reaches %s. A big individual can cause painful bites and serious injury by constriction, so being non-venomous does not make it harmless; USGS says deaths caused by large constrictors are very rare.%s" % (
                             Nm, kind_of(c), fmt_m(mx), size_s))
            elif mx:
                e.update(cat="low", rule="constrictor-small", src=[],
                         why="%s is a non-venomous %s that kills its prey by constriction. Its sourced length (up to %s) is below the 2.5 m SnakeList uses for a large constrictor, so it is little danger to people - but it can still bite if frightened or grabbed, which can hurt and bleed." % (
                             Nm, kind_of(c), fmt_m(mx)))
            else:
                e.update(cat="unknown", rule="constrictor-nolength", src=[],
                         why="%s is a non-venomous %s that kills its prey by constriction. SnakeList has no sourced adult length for it, so it cannot say whether it grows big enough to injure people - some pythons and boas do. Like any snake it can bite if frightened or grabbed." % (
                             Nm, kind_of(c)))
        elif fam in SCOLECO:
            e.update(cat="low", rule="nonvenomous", src=[],
                     why="%s is a small, burrowing, non-venomous blind snake with a tiny mouth and few teeth. SnakeList has no record of one harming a person; it is best left undisturbed.%s" % (Nm, size_s))
        else:
            e.update(cat="low", rule="nonvenomous", src=[],
                     why="%s is a non-venomous %s (no fangs) and not a large constrictor, so it is little danger to people when left alone.%s Like any wild snake it can bite if it is picked up or cornered, which can hurt and bleed a little, so watch it from a distance rather than handling it." % (
                         Nm, kind_of(c), size_s))
        if e.pop("_hand", False):
            if who: e["basis"] = "who-species"
            elif cat == "injury" and not c["venom"] and (cid in giant or (fam in ("Pythonidae", "Boidae") and mx and mx >= 2.5)):
                e["basis"] = "giant-constrictor" if cid in giant else "large-constrictor"
            elif cat == "injury": e["basis"] = "hand-documented-injury"
            elif cat == "medical": e["basis"] = "hand-documented-medical"
            elif cat == "low": e["basis"] = "constrictor-small" if fam in ("Pythonidae", "Boidae") else "nonvenomous"
        if c["extinct"]:
            e["why"] += " SnakeList lists it as %s." % re.split(r"[(:;,]", c["extinct"])[0].strip().lower()
        sp_out[cid] = e
    # ---- counts and write ----
    from collections import Counter
    cc = Counter(v["cat"] for v in sp_out.values())
    rc = Counter(v["rule"] for v in sp_out.values())
    data = {
        "_about": "Danger to humans for every species in SnakeList (v7.06), written by tools/build_danger.py - do not edit by hand. "
                  "cat: medical | injury | low | unknown | extinct (labels in _categories); rule: which rule produced it (_rules); "
                  "why: the species' explanation (may contain <i> for scientific names); src: source keys (_sources, or 'acct:<key>' = a source "
                  "of the species' own account in data/species-info/<id>.json); venom, dent (dentition), who (WHO 2017 category and the areas it "
                  "lists the species for; cat1 = areas where it is Category 1), who_genus (a WHO 'Genus spp.' listing for a country it lives in), "
                  "len (sourced typical adult length, metres; src adult-length = data/adult-length.json, acct = its account), len_max, defence "
                  "(sourced sentences about its defensive behaviour). Species pages show it in the section with id 'danger' (#danger).",
        "_categories": CATS, "_rules": RULES, "_sources": SOURCES, "_dentition": {v[0]: v[1] for v in DENT.values()},
        "_counts": {"categories": dict(cc), "rules": dict(rc), "species": len(sp_out)},
        "species": sp_out,
    }
    with open(OUT, "w", encoding="utf-8") as f:
        f.write("{\n")
        keys = [k for k in data if k != "species"]
        for k in keys:
            f.write(" %s: %s,\n" % (json.dumps(k), json.dumps(data[k], ensure_ascii=False)))
        f.write(' "species": {\n')
        items = sorted(sp_out.items())
        for i, (k, v) in enumerate(items):
            f.write("  %s: %s%s\n" % (json.dumps(k), json.dumps(v, ensure_ascii=False, separators=(",", ":")), "," if i < len(items) - 1 else ""))
        f.write(" }\n}\n")
    print("data/danger.json: %d species" % len(sp_out))
    write_app_block(sp_out, cards)
    print("categories:", dict(cc.most_common()))
    print("rules:", dict(rc.most_common()))
    for cid, e in sp_out.items():
        info = None
        for k in e.get("src") or []:
            if k.startswith("acct:"):
                info = info or load(os.path.join(ROOT, "data", "species-info", cid + ".json"), {}) or {}
                if k[5:] not in (info.get("sources") or {}): print("WARNING: %s cites %s, not a source of its account" % (cid, k))
            elif k not in SOURCES: print("WARNING: %s cites unknown source %s" % (cid, k))
    missing = [h for h in HAND if h not in sp_out]
    if missing: print("WARNING: hand-written ids not in the checklist:", missing)
    unmatched = sorted(n for n in WSP if n not in ids)
    if unmatched: print("WHO names with no SnakeList card:", unmatched)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--who-text")
    a = ap.parse_args()
    if a.who_text: parse_who_text(a.who_text)
    build()
