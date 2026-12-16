# Vacancy Window

Compare job vacancy rates, open positions and average offered hourly wages across Canadian provinces, territories and economic regions.

<!-- coolcode:guide -->
Choose monthly provincial and territorial vacancy rates or quarterly economic-region wages. Compare the same month or quarter in earlier years and keep the letter quality flags beside each estimate. The average offered wage covers openings and does not measure pay for everyone currently employed.
<!-- /coolcode:guide -->

## Sources and definitions

Vacancies are unfilled positions for which employers are actively recruiting. The vacancy rate is the share of filled and vacant jobs that are vacant. The offered wage is an average across openings, in Canadian dollars per hour. These figures are unadjusted for seasonality, so compare the same month or quarter across years. Published estimates can be revised.

Quality flags accompany individual estimates. A means excellent, B very good, C good, D acceptable, E use with caution and F too unreliable to publish. Missing or suppressed observations are shown as unavailable. Provincial and economic-region estimates may cover the same territory.

- [Statistics Canada · monthly provincial table](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1410037101)
- [Statistics Canada · quarterly regional table](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1410044101)
- [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/reference/licence)

## Expand or customize

Edit `config.json` to add a comparison under `presets`. Pick two area IDs from the matching checked-in `web/data/<group>.json`, the zero-based metric index from the group's configuration, and a unique URL slug. The interactive selectors use every available geography and observation period irrespective of the saved comparisons.

Run `python3 scripts/refresh.py` to collect the official sources without an API key. A weekly GitHub Actions workflow also collects and validates the data. Run **Refresh Vacancy Window** manually under Actions for an extra collection. The collector stages a snapshot only after all the tables pass validation. The guard renews the allowlisted refresh schedule. `checked_at` records collection time. Effective and survey dates come from the individual tables.

Run `node --test tests/*.test.mjs`, `python3 -m unittest discover -s tests -v` and `python3 scripts/build.py`. Serve the offline-built site with `python3 -m http.server --directory dist 8000`. For the phone-width browser test, install `tests/browser-requirements.txt` and Playwright Chromium, then run `python3 tests/browser_smoke.py`. Push to main to publish the validated site with GitHub Pages. Each curated result has a stable canonical URL and a sitemap entry.

The collector checks every area and published period for all requested measures, including withheld values. It compares the area name, geographic identifier where provided and series vectors against the prior release. If areas, series or historical periods disappear or change identity, review the Statistics Canada release and saved comparison links before replacing the snapshot.

All region selections stay in the browser and can be shared through the URL. The pages include CoolCode's standard visit counter. Official-source links open external sites.
