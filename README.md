# Census 2027 Family Answer Sheet

A small offline web app that helps a family prepare the answers to the 40 questions of **Census of India 2027, Phase 2 (Population Enumeration)** for every person in the house, then print or share a clean A4 sheet with one column per person.

> **This is not an official Census form and it sends nothing anywhere.** The official self-enumeration portal is <https://se.census.gov.in/>; answers count only there, or with the enumerator who visits your house. This app only helps you write your answers down first.

`sample-sheet-page1.jpg` and `sample-sheet-page2.jpg` show what the download looks like, made by the app's own renderer with an example family.

## Quick start

**On a phone or computer, without installing anything:** open `index.html` in a browser and fill the form. Everything is saved on that device only.

**As a website (GitHub Pages, about 5 minutes):**

1. Create a new repository on GitHub, for example `census-2027-sheet`.
2. Upload **the contents of this folder** to the repository root, including the hidden `.github` folder. `index.html` must sit at the root.
3. In the repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
4. Push to `main` (or run the "Deploy sheet to GitHub Pages" workflow). The site appears at `https://<your-name>.github.io/census-2027-sheet/`.

The included workflow (`.github/workflows/pages.yml`) publishes the folder as-is — no build step, no dependencies. All paths are relative, so it also works under the repository sub-path.

**As an Android app:** open the GitHub Pages link in Chrome → menu (⋮) → **Add to Home screen** / **Install app**. It opens from the home screen and works with no internet after the first visit.

## What it does

- **Step 1 — household:** State/UT, district, sub-district, village/town, ward/house, an optional *other household details* line (building name, floor, landmark, ration card no.), and the census day used for ages. The extra line prints in the sheet header.
- **Step 2 — self-enumeration:** tick *SE is done*, enter the head's name, mobile and SE ID. The SE ID prints in the sheet header. The **Share SE details** button sends only the ID, head's name and mobile on WhatsApp — handy when the family already filled the portal and the enumerator just needs the ID.
- **Step 3 — people:** one tab per person, with name, relationship and date of birth. Add or remove people at any time.
- **40 official questions per person**, with Hindi text under each, in the order of Gazette notification S.O. 4505(E) of 14 Aug 2026.
- Questions that only apply sometimes (marriage, work, the women's children questions, migration) appear only when they apply.
- **Age in completed years** is filled from the date of birth using your State's census day.
- Your State's dates are shown at the top of the page: self-enumeration window, enumerator visit, revisional round and census day.
- Mark any answer with the red **!** button to mean *correction needed — to be done by officer*. Those answers print in red on a light red cell (a flagged household detail prints red in the header too), with a red legend in the footer.
- **Step 4 — enumerator block:** the extra house-listing items the enumerator's app asks for (HLO serial, building and census house numbers, GPS, floor/wall/roof material, rooms, ownership, water, toilet, electricity, fuel, assets, enumerator name and ID, visit date, whether it was typed into the app, remarks). You can write these on the printed sheet first and type them in later. If the HLO is already done in the portal, tick **HLO is already done** and those fields are skipped — the printed sheet then keeps only 4 lines to write by hand: HLO serial no., census house no., enumerator name and date of visit.
- **Step 5 — sheet options:** print/PDF, JPG, share, or a **blank sheet to fill by hand**. Tick the blank option and the sheet prints empty — blank header lines, blank house/enumerator lines and ruled answer cells, in 1 to 6 person columns. None of the typed answers are printed, so the same blank form can be printed and filled with a pen.

## The sheet

- A4 landscape, one column per person, at most 6 people per page. When a family has more people, the extra ones get their own page group, numbered **1a, 1b … 2a, 2b …** ("Page 1a of 6", "1b · continued"), so a wide family never squeezes the columns.
- Downloads keep the same pixels as the print: the page is drawn on a canvas at 2× and the PDF, the JPG and the printer all use that drawing.
- Aadhaar, voter ID, passport and mobile numbers show only the last 4 digits unless you turn that off.

## File names

Every downloaded file is named after the household, so one PDF can be told from another:

```
census-2027_<SE ID>_<mobile>_<head's name>.pdf
census-2027-blank-sheet.pdf
census-2027_..._-page-1.jpg
```

Example: `census-2027_P1234567890_9876543210_ramesh-kumar.pdf`

- Parts you have not filled are left out, e.g. `census-2027_9876543210_ramesh-kumar.pdf` when there is no SE ID.
- If there is no SE ID, mobile or head's name, the house number is used instead, and if that is missing too the file is `census-2027_household.pdf`.
- **Share to officer** uses Android's share sheet with the same name attached, so what reaches the officer's WhatsApp matches what you downloaded.

## Privacy

- Answers stay in the browser on the phone (`localStorage`), nothing is uploaded, and there are no accounts, trackers or analytics.
- The page works offline once loaded; the service worker caches the app files (`sw.js`).

## Project files

| File | What it holds |
| --- | --- |
| `index.html` | The screens: household, SE, people tabs, enumerator block, sheet options. |
| `data.js` | Question texts (English + Hindi), option lists, State/UT list and the notified dates. |
| `app.js` | Form behaviour, storage, autosave and file naming. |
| `sheet.js` | A4 page layout, the PDF writer and the image export. |
| `styles.css` | The screens. |
| `manifest.webmanifest`, `icons/` | App name and icons for installing on Android. |
| `sw.js` | Offline cache — change `CACHE` when you change files, so phones pick up the new version. |
| `tools/make_icons.py` | Regenerates the icons (`python3 tools/make_icons.py`). |

## Disclaimer

Question wording and dates come from the Registrar General of India's Gazette notifications of 14 August 2026 and 30 October 2026 and are checked as of 2 December 2026. Option lists are worded from the published schedule; **code numbers are deliberately left out** because the official app's codes are not public yet. Always confirm dates and question wording on <https://censusindia.gov.in/> and <https://se.census.gov.in/>.
