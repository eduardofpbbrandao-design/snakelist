# What to do next for Google (plan, 19 Dec 2026)

No promise of positions: Google decides rankings, and nobody can guarantee first place. What SnakeList controls is that every
good page can be found, read and understood, and that the pages are genuinely the best answer for the people searching.
Findings and numbers behind this plan: `docs/quality/seo-audit-p19.md`.

## A. Needs Eduardo's dad (account access) - do first

### A1. Turn on "Enforce HTTPS" (5 minutes)
`http://snakelist.com/` currently answers over plain HTTP instead of redirecting to HTTPS.
1. github.com/eduardofpbbrandao-design/snakelist > **Settings** > **Pages**.
2. Under "Custom domain" check that `snakelist.com` shows a green "DNS check successful".
3. Tick **Enforce HTTPS**. (If it is greyed out, the certificate is still being issued - try again later the same day.)
4. Check: opening `http://snakelist.com/` should now jump to `https://snakelist.com/`.

### A2. Set up Google Search Console (about 20 minutes, once)
1. Go to https://search.google.com/search-console and sign in with the Google account that should own SnakeList's data.
2. **Add property** > choose **Domain** (left box), type `snakelist.com` > Continue.
3. Google shows a **TXT record** (`google-site-verification=...`). Copy it.
4. In GoDaddy (where the domain is registered): My Products > snakelist.com > **DNS** > Add record > Type **TXT**,
   Name `@`, Value = the copied text, TTL default > Save.
5. Back in Search Console press **Verify**. DNS can take from minutes to a day; if it fails, wait and press Verify again.
   (The Domain property covers http/https and www/no-www together.)
6. In the new property: **Sitemaps** > enter `sitemap.xml` > Submit. Search Console reads the index and lists the five child
   sitemaps (pages, species, extinct, families, places) with "Discovered pages" for each.
7. Optional: add Eduardo as a user (Settings > Users and permissions) so he can look but not change settings.

### A3. What to look at every week (10 minutes)
* **Pages** (Indexing > Pages): the number of indexed pages, and the reasons pages are not indexed. Expected and fine:
  "Excluded by 'noindex' tag" (the thin species pages and the old-address stubs), "Page with redirect"/"Alternate page with
  proper canonical tag" (the old addresses). Worth acting on: "Not found (404)", "Server error (5xx)",
  "Crawled - currently not indexed" and "Discovered - currently not indexed" on species pages that have a photo or account.
* **Sitemaps**: each child sitemap should say "Success"; compare "Discovered pages" with the sitemap's URL count.
* **Performance > Search results**: clicks, impressions, average position, and the **Queries** and **Pages** tabs - which
  snakes people find SnakeList for. Write the four totals down each week (date + numbers) so progress is real, not guessed.
* **Experience > Core Web Vitals** (field data from real Chrome users; appears once there is enough traffic) and
  **Enhancements > Breadcrumbs**: errors there point at a page template.
* **URL Inspection** on one new or changed page: "URL is on Google" or the reason it is not; "Test live URL" shows what
  Googlebot rendered.

Nothing in this plan or in the audit invents Search Console numbers: the first real ones will come from step A2.

## B. Content that brings searchers (in order of value)

### B1. Turn thin species pages into real ones (biggest lever)
2,302 species pages are kept out of Google because they have no photo and no reviewed account. Each one gets indexed
automatically (and enters `sitemap-species.xml`) the moment it gets either. Work through them by what people search for:
* first species from countries with many visitors (Analytics > Reports > Demographics > country), then medically important
  species, then the rest by family;
* a photo: only openly licensed (CC0 / CC BY / CC BY-SA / public domain) with the credit recorded (licence rule, docs/quality/licence.md);
* an account: a short sourced overview (identification, range, habitat, diet, reproduction, status) with references - never
  made-up facts; "not yet documented" is better than a guess.
Re-run `node tests/seo-p19.js` after each batch: the INFO line shows how many thin pages are left.

### B2. Family pages for every family (D19-SEO-FAMILIES)
`species/family/<family>` already exists for all 37 families, but it is a list of species with a one-paragraph intro.
For each family add, from cited sources: what makes the family distinct (anatomy, fangs/venom or constriction), size range,
where it lives (with the map already used on country pages), how it reproduces, its evolution/fossil record, and its
best-known species (linked). Keep `CollectionPage` + `BreadcrumbList`; mark up the text part as an `Article` only when it is
a real written article with an author and date. Start with the families with most species (Colubridae, Dipsadidae, Elapidae,
Viperidae, Lamprophiidae...) and those people search for most (Pythonidae, Boidae).

### B3. Regional guides (D19-SEO-REGIONS)
Country, region and city pages exist (210 + 1,363 + 775 indexable). For the countries people search about most (e.g.
Portugal, Spain, United States states like Florida and California, Australia, Brazil, India, South Africa) add a written guide
at the top of the existing country/region page - not a new duplicate page: which snakes are venomous and medically important
there, how to tell look-alikes apart, which are introduced or invasive, what to do after a bite (sourced, local emergency
number), and the best-known species, all linking to species pages. Only verified range data (the range sources already
used by the pages).

### B4. All About Snakes articles (D19-SEO-ARTICLES)
`about-snakes/` is one long page. Split the big topics into their own pages, each answering one question well, each with its
own title, description, `Article` markup, sources and links to examples: venom vs poison; how snakes move; senses (heat pits,
tongue); eggs vs live birth; snake evolution and legs; myths. Link each from the main page and from relevant species pages.

### B5. Internal links on species pages (D19-SEO-LINKS)
Already present as plain links: family and genus (breadcrumb + hero), country pages (range), related species and look-alikes.
Next: link each species to its region pages where it has state/province records, and to the B3 guides once written.
No link blocks just for search engines.

## C. Technical follow-ups

* **Home page weight** (D19-SEO-SPEED): 1.7 MB compressed HTML and ~13 s total blocking time on a throttled phone (lab). Not a
  crawl problem (Google reads up to 15 MB of HTML), but slow for visitors on phones. The species pages are fine.
* **Small text links on phones**: breadcrumb links are 16 px tall at 390 px width; making the breadcrumb a little taller
  (padding) would be easier to tap. Design decision - only with Eduardo.
* **Keep it data-driven**: `python3 build-site.py` writes `sitemap.xml` (index) and the five child sitemaps from the catalog;
  a new living or extinct species, family, country or region page appears in the right sitemap on the next build. Never edit
  the sitemap files by hand. A child sitemap that would pass 50,000 URLs stops the build with a message.
* **Never** add: hidden text, keyword lists, fake FAQ/review/rating markup, made-up statistics, or structured data for things
  the page does not show (e.g. VideoObject only for real public videos on that page).
