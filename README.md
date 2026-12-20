# Dhoop

**Find a sunny seat for a winter break.** Give Dhoop a courtyard, a time and your access needs. It checks where the shadows will move and finds a later start when a full break is out of reach.

![Dhoop's exported comparison of five seats on a fictional New Delhi campus](example.png)

[Open the planner](https://amrit074.github.io/dhoop/) · [Download for offline use](https://github.com/Amrit074/dhoop/releases/tag/v1.1.0)

## A fixed break between classes

Choose **Try the 13:15 break**. On 20 December in the fictional Delhi example, a visitor needing step-free seats can get 38 clear-sky minutes in a single spot. Chai corner until 13:45, a two-minute transfer and Reading lawn from 13:47 until 14:15 yield **58 minutes**. Set move time to 22 minutes and the planner recommends staying. Seat accessibility does not establish a usable route. Enter your own transfer estimate and check paths on site.

The planner uses cumulative minute counts and compares ordered pairs at each possible split with at least ten minutes per stop. It checks each stop with Cedar for its exact interval. A tie favours staying, then a split near mid-break and a shorter straight-line separation. Flexible starts compare single seats every five minutes through closing. The Sun map samples clear-sky exposure at 4 m cell centres, including places without seats. It does not grant access.

## Weather and comfort

**Check forecast** sends coordinates and date to [Open-Meteo](https://open-meteo.com/) on request. The non-commercial demo uses hourly temperature, apparent temperature, wind, visibility, cloud and weather codes in IST. Weather data by Open-Meteo under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Dhoop filters clear-sky minutes using their hour. Cloud cover of 65% or higher, visibility below 1 km, fog codes 45/48 or codes 51 and above exclude the hour. These are illustrative thresholds. The result is neither a probability nor a measured count. Area wind and feels-like temperature cannot resolve individual benches. Forecasts are snapshots. Refresh them before leaving. Errors leave the clear-sky planner available. The lower comparison, calendar and share card always show geometry only.

**Try sample fog** uses a fictional change at 11:00. For a 10:30–11:15 step-free visitor break it leaves 15 favourable minutes at Chai corner. Moving to 11:00 gives 45. Clear weather returns to geometry alone.

## Run locally

Use Node.js 22 and npm. From the repository root, run

```sh
npm ci
npm test
npm run build
```

Open **dist/index.html** in a current browser with WebAssembly enabled. The build includes Cedar, fonts and notices in one HTML file. You can copy the file to another device and disconnect from the network. For an HTTP preview, use `npm start` and visit [127.0.0.1 on port 4178](http://127.0.0.1:4178). The root HTML is a template that needs the build step.

## Replay the morning example

1. Leave the sample set to New Delhi, 20 December 2026, 10:30 IST and 45 minutes. Hostel garden and Library steps both get 45 sunny minutes. The garden wins on uninterrupted sun after the break.
2. Choose **Visitor** and **Step-free only**. The garden is restricted, Library steps requires stairs, and East court opens at noon. Click **AWS Cedar** in the footer to inspect the engine's actual decisions. The science block shades Chai corner for 27 of 45 minutes.
3. Select **Full sun at 11:00**. The same seat gets 45 minutes. Select **Add 2 m to heights**. It still gets all 45. Turn that option off. **Share card** exports either the comparison or the access decisions, and **Add to calendar** saves an ICS file.
4. Open **Map editor**, select Science block and change its height from 19 m to 6 m. Save and choose **Plan a break**. Reading lawn now wins. Use **Load sample** to restore the example.

These numbers are computed from a fictional layout. They are not observations from a campus.

## Map a real space

Start with **Clear map**, then select **Campus coordinates** to enter latitude and longitude in India. These override the city and are included in exported files. Draw a north-up 120 m × 76 m area. Each grid interval is 10 m. Tap to place a building's northwest corner, then supply its eastward width, southward depth and vertical height in whole metres. Add up to 20 buildings and 12 seats. Enter hours in IST and check access with the site operator. A seat is one ground point. Export a JSON file to keep the map before closing the tab. Import it on another device and select the city and date there. Coordinates, building names and access rules are in that file, so check what it contains before sharing.

## How it works

- [model.mjs](model.mjs) implements the [NOAA solar equations](https://www.gml.noaa.gov/grad/solcalc/solareqns.PDF). Latitude, longitude, date and minute give a sun vector. A segment from the seat toward the sun is clipped against each axis-aligned building up to roof height. An intersection blocks direct light. Separate projected polygons draw the moving shadows in [map.mjs](map.mjs).
- [AWS open-source Cedar](https://aws.amazon.com/about-aws/whats-new/2023/05/cedar-open-source-language-access-control/) runs through the official [WebAssembly package](https://www.npmjs.com/package/@cedar-policy/cedar-wasm). Each request has a Person, a sit action, a Seat and a context with start, end and step-free preference. A permit grants ordinary campus access. Forbids enforce residence, stairs and hours. Denied spots remain visible for explanation and are excluded from ranking. The engine evaluates feasible replacement times too. No AWS credentials, billing or cloud connection are required.
- The planner samples the start of each minute in a half-open interval. Among eligible seats, it maximizes total direct-sun minutes, breaking ties by the uninterrupted sunny and open stretch from the start and then by marker order. If none has a full break, it tries later starts every five minutes until 17:00. The first feasible seat at the earliest full start supplies the time suggestion. Jumping to that time reranks all seats.
- [app.mjs](app.mjs) handles the editor, import, calendar and controls. [card.mjs](card.mjs) renders shareable SVG reports. The video uses that same renderer and planning engine. [tests.mjs](tests.mjs) exercises the real Cedar package, geometry, map validation and demo results.

## Limits

The 13 city presets set approximate solar coordinates. The example buildings stay the same when the city changes. The clear-sky model assumes level ground, rectangular buildings and clear skies. It omits terrain, vegetation, clouds and fog. Sample landscaping is illustrative. A two-metre height increase is a sensitivity check, not a confidence interval. Cedar uses self-declared attributes to evaluate planning constraints. Dhoop does not verify identity, occupancy or the route to a seat. Validate access and measurements on site before relying on the estimates.

## Credits and disclosure

Built during WeMakeDevs Winter Hacks, December 2026. OpenAI Codex generated the concept, implementation, tests, documentation and demo under the entrant's direction. The sample layout is synthetic. No field study or deployment is claimed.

- Cedar 4.16.0, [Cedar contributors](https://github.com/cedar-policy/cedar), [Apache 2.0](CEDAR-LICENSE.txt).
- [DM Sans](https://github.com/googlefonts/dm-fonts) and [Fraunces](https://github.com/undercasetype/Fraunces) via Fontsource, SIL Open Font License 1.1. The offline app embeds both font licenses under **How it works**.
- [esbuild](https://github.com/evanw/esbuild) for bundling, MIT. Prettier for source formatting, MIT.
- The separate walkthrough uses [Piper](https://github.com/OHF-Voice/piper1-gpl) with the [LJ Speech medium voice](https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_US/ljspeech/medium) for synthetic narration, Sharp for rendering and FFmpeg for encoding. The demo engine uses the same sample inputs as the app.
