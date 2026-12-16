/* SnakeList festival logos - THE ONE PLACE FOR THEIR DATES (8 Dec 2026, Eduardo: "every festival must have its own
   special logo"). events/festival-logos.js reads this table and picks the logo for today's date in Lisbon.

   How a day is judged: the calendar date in Europe/Lisbon (00:00 to 23:59 Lisbon time), whatever the visitor's own
   time zone. A window is INCLUSIVE: from its first day 00:00 to its last day 23:59 (Lisbon).

   Each entry:
     id       - the logo variant (its artwork is in events/festival-logos.js ART[id])
     name     - shown in the logo preview (?logo=all)
     from, to - "MM-DD" (a fixed date every year; a window may run over New Year, e.g. 12-31 to 01-05), OR
     rel      - "easter" (Western Easter Sunday, worked out for each year) with days [first, last] counted from it, OR
     dates    - { year: "MM-DD" } for festivals that follow the moon (Lunar New Year) with days [first, last] from it;
                a year that is not listed simply has no such logo (never a guessed date)
     priority - when two windows share a day, the higher one wins (equal: the one listed first). Exactly ONE logo shows.

   To add a festival: add an entry here and its artwork in events/festival-logos.js ART. To stop one: delete its entry.
   Preview any logo before its day: ?logo=<id> (or ?logo=all for all of them side by side, ?logo=normal for the plain
   logo, ?logo=auto to go back to the date), or ?logo-date=YYYY-MM-DD to see which logo a day would get. */
window.SL_FESTIVALS = {
  tz: "Europe/Lisbon",
  list: [
    // Christmas: the whole Christmas event (Advent, 1-24 December) up to New Year's Eve
    { id: "xmas", name: "Christmas", from: "12-01", to: "12-30", priority: 10 },
    // New Year's Eve to 2 January (v7.09: the New Year moment, events/ny-live.js, follows this window too; 3-5 January
    // the normal logo, then Three Kings). It starts on 31 December because the Christmas event - Cabin, Advent recovery,
    // the Christmas decorations - runs to 1 January (events/config.js xmas2026); change "from" to start it earlier.
    { id: "newyear", name: "New Year", from: "12-31", to: "01-02", priority: 10 },
    // Dia de Reis (Epiphany)
    { id: "kings", name: "Three Kings Day", from: "01-06", to: "01-06", priority: 30 },
    // Lunar New Year's Day and the two days after it. Dates: the published Chinese calendar (first day of the first
    // lunar month), e.g. 6 Feb 2027 = Year of the Goat.
    { id: "lunar", name: "Lunar New Year", days: [0, 2], priority: 30,
      dates: { 2027: "02-06", 2028: "01-26", 2029: "02-13", 2030: "02-03", 2031: "01-23", 2032: "02-11", 2033: "01-31",
               2034: "02-19", 2035: "02-08", 2036: "01-28" },
      animal: { 2027: "Goat", 2028: "Monkey", 2029: "Rooster", 2030: "Dog", 2031: "Pig", 2032: "Rat", 2033: "Ox",
                2034: "Tiger", 2035: "Rabbit", 2036: "Dragon" } },
    // Carnival: Saturday to Shrove Tuesday (Carnaval, 47 days before Easter Sunday)
    { id: "carnival", name: "Carnival", rel: "easter", days: [-50, -47], priority: 20 },
    // St Patrick's Day
    { id: "stpatrick", name: "St Patrick's Day", from: "03-17", to: "03-17", priority: 30 },
    // Easter: Good Friday to Easter Monday
    { id: "easter", name: "Easter", rel: "easter", days: [-2, 1], priority: 20 },
    // SnakeList's birthday week (the anniversary event, events/config.js anniversary2027: 21-27 August)
    { id: "anniv", name: "SnakeList Anniversary", from: "08-21", to: "08-27", priority: 30, since: 2026 }
  ]
};
