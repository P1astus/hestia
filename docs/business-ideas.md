# Business ideas after the hackathon

Notes from early December 2026, after the hackathon, where we placed 3rd. They record where the idea stands and what we still need to check. Nothing here is proven yet.

## Where we are
- The product is called **Hestia**, after the Greek goddess of the hearth and home. It started as the hackathon prototype.
- What works today: a tenant reports a repair in one sentence, AI reads it, a formula picks the company, and the tenant books with one tap. The company is paid from the owner's wallet and rated afterwards. Companies without a calendar are called by a voice agent.
- No IP or ownership terms were found for the hackathon (track PDF, organiser emails, web search). To be fully sure, check the Luma and BuilderBase sign-up pages or ask MAIN in writing.
- Some names and example data came from the hackathon brief (Musterstraße 12, Maria Becker, Lena Hoffmann). We replace them before pitching to anyone else. The brief's company could be our first customer or a competitor.

## The next idea: move-in setup
**"When you get the keys, everything already works."** That means internet, electricity, insurance and registration are arranged before moving day, and the person only confirms with one tap.

To be more than a comparison site, the product has to **do the work, not just recommend**. Giving people links is homework. For each move it would:
1. Start from the address and move-in date, and build the list of what this person needs (fibre or not, meters to transfer, registration deadline).
2. Recommend one option per item, ranked by a formula, with any commission disclosed. Alternatives are one tap away.
3. Prefill the orders, so the person signs once.
4. Book the internet technician for move-in week, and send in the meter readings from the handover.
5. Show one timeline: what's done, what's waiting, and what needs them.
6. After moving in, carry on as the repair assistant (today's product). That keeps the customer after one move.

What makes it work: the property manager or agent already has the data providers need (address, available internet providers, meter numbers, handover readings, move-in date).

## The four assumptions, weakest first
1. **People want someone else to do it.** For a local who has moved before, it's an hour of annoyance. For foreigners, students and first-time buyers, it's days of confusion. The idea is strong for the second group only.
2. **We can reach people at the right moment.** We only matter in the weeks around a move. Without a partner at that moment (landlord, agent, university, employer), we'd have to buy ads to find people at exactly the right time.
3. **Providers will pay us.** Comparison sites are paid per signed contract, but we'd start small through affiliate programs. Check real commission rates before believing any revenue number.
4. **We earn more per customer than it costs to win them.** One move, a couple of commissions, then nothing for years, unless the repair product keeps the person.

## Poland (all to be checked)
- In many rentals utilities may stay in the landlord's name, with the tenant paying "rent + media". That would mean less to set up for tenants and more for buyers.
- Electricity is dominated by a few big suppliers and few people switch, so meter transfers (przepisanie liczników) matter more than "best energy deal".
- Internet is competitive, so recommendations add real value there.
- Mortgage banks often require home insurance. Selling insurance is regulated (in Germany a §34d broker licence), so it needs a licensed partner.
- Address registration (meldunek) still confuses foreigners.

## Who could be the customer
| Who | Why | Risk |
|---|---|---|
| Large rental companies | One deal reaches hundreds of tenants, they have the data, same buyer as repairs | May already have bulk internet and electricity deals and their own tenant app. Long sales cycles, GDPR agreements, IT checks. First step is a free pilot in one building |
| Estate agents | Present at signing and handover. Agents doing sales also bring buyers moving in and investors who become landlords | Agents earn at signing and leave. They need a reason to add a step |
| International students and expats | Highest pain (language, no credit history, registration), move often, easy to reach through universities, housing and employers | Little money, so a provider, the housing company or an employer has to pay |
| Small landlords (incl. people we know) | Real flats and tenants for a pilot | Few tenants each, friendly feedback isn't proof |

First contacts: a family we know works as estate agents in Poland (mostly sales) and owns a few flats. They're useful for learning how the industry works, for a real pilot, and for introductions. Treat what they say as one data point.

## How we make money
- **Repairs:** owners pay a subscription, and companies pay nothing.
- **Move-in:** providers pay a commission per signed contract, disclosed to the user. A formula sets the ranking, never the commission.
- **Possible extras:** the landlord offers it as a perk, an employer pays for relocating staff, or a small fee from buyers ("everything works on day one").
- **Open conflict:** many people keep their existing internet contract, which earns us nothing. The flow must still handle it.

## Questions to ask property people
1. What happens today with internet, electricity and registration when a new tenant or buyer moves in, and who does it?
2. Is it normal here for utilities to stay in the landlord's name?
3. When a tenant reports a repair, how is it handled, and how long does it take?
4. Which causes more work or complaints: repairs or move-ins?
5. How many move-ins do you handle a year, and how much staff time does each take?
6. Who else should we talk to, and would you introduce us?

## How to test before building
1. **Talk to 10 people who moved in the last six months.** Ask what they set up, how long it took, what went wrong, and whether they'd have paid for help. Real stories beat opinions.
2. **Do it by hand for 3–5 people.** Use no app, just WhatsApp and doing the work ourselves. We learn what is actually hard and whether they'd pay or recommend us.
3. **Put up a one-page website** ("Moving to Kraków? We set up everything before you arrive") and see who signs up.

If people describe their move-in as a nightmare, move-in setup is worth building. If they say "it took an evening, fine", repairs is the better business, and move-in stays a slide.

## Research findings (December 2026)
A research pass on what investors want and who the customers are. Only facts that were checked against a second source are kept here. Many of the research agent's numbers came from aggregator blogs (benchmarks such as "79% adopt agents, 11% in production", "4–6 month sales cycles" or "<200 ms latency"). Don't repeat those in a pitch.

**What investors are funding (checked through secondary summaries, not YC's own page):**
- **Y Combinator:** AI that does whole jobs instead of chat helpers. YC's Fall 2026 list includes "New Operating Systems for the Physical World": software that dispatches and manages people and agents in maintenance, construction and logistics, starting with one trade in one city. That is close to what Hestia does.
- **a16z:** a16z expects vertical AI to become "multiplayer", meaning agents that coordinate several outside parties in one workflow, and names housing as one of these verticals. Hestia has four parties: tenant, owner, company and operations.
- **Theme across firms:** outcomes over tools, and own data (here, the repair history of each building) as the lasting advantage.

**The closest competitor in Germany is Buena (Berlin).** It raised a Series A of about €49M (≈$58M) in July 2025, led by GV with 20VC. Buena buys small property-management firms and moves them onto its own AI software, and says it manages 60,000+ apartments. Its reported $25M revenue is unconfirmed. Buena takes over the management itself, while Hestia is a tool for managers who keep their own business. Pitch Hestia as help for the operator's team, not a replacement.

**Poland's institutional rental market (PRS) is small, growing and consolidating:**
- **Market size:** about 29,000–34,000 operating flats in mid-2026. JLL says 28,900; BNP Paribas says 33,700, up about 32% year on year.
- **Vantage Rent (TAG Immobilien) is the new leader:**
  - In May 2026 it completed the purchase of 18 Resi4Rent projects: 5,322 flats in Warsaw, Kraków, Wrocław, Gdańsk, Łódź and Poznań, for PLN 2.437B (≈€575M).
  - Vantage now has about 8,700 flats and is aiming for 10,000.
  - Taking over thousands of flats at once is a likely moment to rethink how repairs are handled. That's a guess, so ask them.
- **Resi4Rent** keeps about 4,000–4,500 flats and continues to grow.
- **LifeSpot (Griffin and Ares):** about 1,400 operating flats plus 1,800 under construction. These are older figures.
- **Heimstaden Polska:** about 1,800 flats, and it is shrinking because it is selling some of them.

**What the research suggests changing:**
1. **Pitch:** lead with repair coordination and one repair history per building, not "four views". The repair history is the asset the landlord keeps.
2. **Product:** big landlords already have framework contracts with repair firms. Add "your own contractors first", plus approval limits per building, ahead of the 50/30/20 formula. The formula then fills gaps.
3. **Pitch:** bring a one-page note on data and integration to the first meeting. It should cover where data is stored, that tenant contact details are shared only after consent, and how repair history exports (CSV or webhook) to the landlord's software.
4. **Move-in setup:** park it. Nothing in the research shows landlords asking for it. Ask about it in conversations (see the questions above) instead of building it.
5. **What not to build:** a full property-management or accounting system, or voice intake for tenants. Text is faster for tenants; voice stays for companies without a calendar.

**Still unknown:**
- which software each landlord uses
- events and associations to approach in December 2026 to March 2027
- whether utilities stay in the landlord's name in Polish rentals
- affiliate commission rates

Sources: [TAG press release](https://www.tag-ag.com/en/news/press-releases/announcement/tag-signs-agreement-to-acquire-a-substantial-portfolio-of-rental-units-in-poland-on-this-basis-and-following-the-financial-performance-in-h1-2025-increased-dividend-planned-from-2026-onwards-1167782111/), [Property Forum on the Resi4Rent exit](https://www.property-forum.eu/news/resi4rent-completes-largest-prs-exit-in-poland/21556), [Poland Observer](https://polandobserver.com/vantage-development-completes-e575-million-acquisition-of-resi4rent-portfolio/), [JLL living sector in Poland](https://www.jll.com/pl-pl/insights/living-sector-in-poland), [Parkiet on Vantage Rent](https://www.parkiet.com/budownictwo/art44498101-zakup-mieszkan-za-pol-miliarda-euro-co-planuje-vantage-rent-nowy-lider-rynku-prs), [Parkiet on Heimstaden](https://www.parkiet.com/nieruchomosci/art44882771-heimstaden-wynajmuje-i-sprzedaje-mieszkania-portfel-prs-w-polsce-znow-stopnial), [LifeSpot funding (IPE)](https://realassets.ipe.com/propertyeu/lifespot-secures-additional-funding-for-polish-rental-housing-platform/10121890.article), [tech.eu on Buena](https://tech.eu/2025/07/23/gv-and-20vc-back-buenas-vision-to-reinvent-property-management-through-ai-powered-rollups-with-58m-investment/), [GV on Buena](https://gv.com/news/buena-property-management), [YC Fall 2026 RFS summary (Questd)](https://questd.ai/yc-rfs/fall-2026), [Mining Wells on the same list](https://miningwells.com/blog/yc-request-for-startups).

## Competitors in Poland (December 2026)
No one in Poland was found doing what Hestia does: AI reads the report, a formula picks the company, and the visit gets booked, by phone if needed. Polish tools mostly record the report and show its status, and people do the coordination. The main competition is the way rental companies already work.

| Group | Examples | What they do | What it means for Hestia |
|---|---|---|---|
| Operators' own apps and staff | Resi4Rent "Strefa Klienta" (appliance repairs promised within 72h); Vantage Rent and LifeSpot probably similar | Report in the app; a caretaker (konserwator), phone, email and spreadsheets coordinate the repair | The real competitor. Pitch Hestia as the layer behind their app or inbox, not a replacement |
| Admin software for housing communities and co-ops | Mieszczanin (e-kartoteka), Weles 3 / ToMojDom.pl, Probit PRO Mieszkaniec, wOsiedle, Manage, ASOM | Accounting and admin with a resident portal: report with photo, status new / in progress / done | No AI, no company matching. Sold to managers of housing communities and co-ops, not rental companies. Mieszczanin refuses outside integrations |
| Apps for small landlords | Rentio, Flatte | Fault reports with photos, rent and bills | Matter only if Hestia targets private landlords |
| Facility-management software | Singu FM (Polish, also in Germany), Profesal (mySupport app) | Work orders, inspections, preventive maintenance for offices and logistics | Most "enterprise" option; expect "we already have Singu" |
| Marketplaces for repair companies | Fixly (OLX), Oferteo (from memory, not checked) | People find tradespeople | Not rivals; possibly where to find repair companies |
| Foreign players | Plentific (in Germany), casavi, Aareon, Buena | Full repair or property-management platforms | Not in Polish rentals yet. Hestia's edge until they arrive: Polish language, local repair companies, booking by phone |

Polish proptech funding is small. The closest funded startup found, SquarePlan (about $3M, seed round led by Movens Capital), does office lease planning, not repairs.

Sources: [Probit PRO Mieszkaniec](https://probit.com.pl/oprogramowanie/zarzadca-nieruchomosci/aplikacja-pro-mieszkaniec/), [wOsiedle](https://wosiedle.pl/strona-z-wpisami/aplikacja-mobilna), [Mieszczanin](https://www.mieszczanin.pl/program-mieszczanin/e-kartoteka/), [Manage](https://www.manage.com.pl/communityAdmin), [ASOM](https://asom.pl/), [Rentio](https://rentio.com.pl/), [Flatte](https://mamstartup.pl/flatte-kompleksowa-platforma-do-zarzadzania-najmem-i-wynajmem-odpowiedzia-na-potrzeby-rynkowe/), [rental app comparison 2026](https://oplatomierz.pl/blog/porownanie-aplikacji-do-zarzadzania-najmem/), [Profesal](https://profesal.pl/system-do-zarzadzania-nieruchomosciami-poznaj-profesal-facility), [Tracxn Warsaw](https://tracxn.com/d/explore/property-management-tech-startups-in-warsaw-poland/__eTCPAo1HW4Y8iKZJ1tZR8XAREffh4dK6Zi08-AHxvaU), [SquarePlan](https://proptechconnect.com/squareplan-secures-new-funding-takes-total-to-3-million/).
