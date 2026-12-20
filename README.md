# Vacancy Window

Compare job vacancy rates, open positions and average offered hourly wages across Canadian provinces, territories and economic regions.

<!-- coolcode:guide -->
Choose monthly provincial and territorial vacancy rates or quarterly economic-region wages. Compare the same month or quarter in earlier years and keep the letter quality flags beside each estimate. The average offered wage covers openings and does not measure pay for everyone currently employed.
Follow both areas into Wage Window to pick an occupation. If you arrived from Wage Window, the return link keeps your occupation code even when you change areas.
<!-- /coolcode:guide -->

## Compare the same season

Choose **Year by year** to compare one calendar month or quarter across all available years. Each row selects that period for both areas and updates the shareable address. **Latest** returns to the newest published period for the chosen dataset. Both sets of bars start at zero and use the same maximum. Read the printed values and quality flags for zeroes or missing observations.

Each area also shows the current estimate minus the estimate one year earlier when both are available. Vacancy rates use percentage points. A difference between two survey estimates does not establish statistical significance.

## Sources and definitions

Vacancies are unfilled positions for which employers are actively recruiting. The vacancy rate is the share of filled and vacant jobs that are vacant. The offered wage is an average across openings, in Canadian dollars per hour. These figures are unadjusted for seasonality, so compare the same month or quarter across years. Published estimates can be revised.

Quality flags accompany individual estimates. A means excellent, B very good, C good, D acceptable, E use with caution and F too unreliable to publish. Missing or suppressed observations are shown as unavailable. Provincial and economic-region estimates may cover the same territory.

- [Statistics Canada · monthly provincial table](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1410037101)
- [Statistics Canada · quarterly regional table](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1410044101)
- [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/reference/licence)

## Compare wages by occupation

[Compare Toronto and Montréal](https://coolcode.ca/vacancywindow/?group=quarterly&a=50&b=37&metric=3). Where both places match Job Bank geography codes, the link below the cards opens [Wage Window](https://coolcode.ca/wagewindow/) with both places selected. Each Job Bank estimate has its own reference period. A survey area that combines multiple economic regions has no direct counterpart. PEI and each territory correspond to a single Job Bank economic region.

The build derives `dist/data/wage-context.json` from the latest published quarter in the local snapshot. It provides geographic identifiers, names, vacancy rates and quality flags. Wage Window can use the snapshot without sending user input. A link from Wage Window opens the given quarter by matching the full economic-region or national/provincial code to the survey DGUID. A missing quarter or an incomplete or ambiguous match produces an explicit message.

## Expand or customize

To support another census edition, review the DGUID rules in both tools’ `web/model.mjs` and verify the area pairs before adding new prefixes. Check the generated file against the quarterly table with `tests/test_build.py`.

Edit `config.json` to add a comparison under `presets`. Pick two area IDs from the matching checked-in `web/data/<group>.json`, the zero-based metric index from the group's configuration, and a unique URL slug. The interactive selectors use every available geography and observation period irrespective of the saved comparisons.

Run `python3 scripts/refresh.py` to collect the official sources without an API key. A weekly GitHub Actions workflow also collects and validates the data. Run **Refresh Vacancy Window** manually under Actions for an extra collection. The collector stages a snapshot only after all the tables pass validation. The guard renews the allowlisted refresh schedule. `checked_at` records collection time. Effective and survey dates come from the individual tables.

Run `node --test tests/*.test.mjs`, `python3 -m unittest discover -s tests -v` and `python3 scripts/build.py`. Serve the offline-built site with `python3 -m http.server --directory dist 8000`. For the phone-width browser test, install `tests/browser-requirements.txt` and Playwright Chromium, then run `python3 tests/browser_smoke.py`. Push to main to publish the validated site with GitHub Pages. Each curated result has a stable canonical URL and a sitemap entry.

The collector checks every area and published period for all requested measures, including withheld values. It compares the area name, geographic identifier where provided and series vectors against the prior release. If areas, series or historical periods disappear or change identity, review the Statistics Canada release and saved comparison links before replacing the snapshot.

The address contains your comparison settings after a change. The Wage Window link carries only the two public area codes and an optional five-digit occupation code. The pages include CoolCode's standard visit counter. Official-source links open external sites.
