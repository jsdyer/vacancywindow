"""Collect the two Statistics Canada JVWS tables at their published frequencies."""
import argparse
import csv
from datetime import datetime
from io import BytesIO, TextIOWrapper
import json
import math
from pathlib import Path
from zipfile import ZipFile

from data_common import CONFIG, fetch, publish

UNITS = {'Job vacancies': 'Number', 'Payroll employees': 'Number', 'Job vacancy rate': 'Percent',
         'Average offered hourly wage': 'Dollars'}
RATINGS = {'', 'A', 'B', 'C', 'D', 'E', 'F', 'x', '..', '...'}


def parse_table(content, key, spec):
    metrics = [m['name'] for m in spec['metrics']]
    periods, areas, series = {}, {}, {}
    table = spec['table']
    with ZipFile(BytesIO(content)) as archive, archive.open(table + '.csv') as raw:
        reader = csv.DictReader(TextIOWrapper(raw, encoding='utf-8-sig'))
        for r in reader:
            name = r['Statistics']
            if name not in metrics:
                continue
            area = r['COORDINATE'].split('.')[0]
            date = r['REF_DATE']
            month = datetime.strptime(date, '%Y-%m')
            if key == 'quarterly' and month.month not in (1, 4, 7, 10):
                raise ValueError('Unexpected quarterly reference period')
            periods[date] = month.strftime('%B %Y') if key == 'monthly' else f'{month.year} Q{1 + (month.month - 1) // 3}'
            label = r['GEO']
            if r['DGUID'].startswith('2021S') and label in ('Yukon', 'Northwest Territories', 'Nunavut', 'Prince Edward Island'):
                label += ' (economic region)'
            # Coordinates drive bookmarked comparisons. Check the source series
            # independently, including combined regions with no published DGUID.
            vector = r['VECTOR'].strip()
            if not area.isdigit() or not label.strip() or not vector:
                raise ValueError('Missing geography or series identifier')
            record = areas.setdefault(area, {'name': label, 'dguid': r['DGUID'], 'vectors': {}, 'rows': {}})
            if (record['dguid'] != r['DGUID']
                    or record['vectors'].setdefault(name, vector) != vector
                    or series.setdefault(vector, (area, name)) != (area, name)):
                raise ValueError(f'Inconsistent source identity for {area} / {name}')
            quality = r['STATUS'].strip()
            if record['name'] != label or r['UOM'] != UNITS[name] or r['SCALAR_FACTOR'] != 'units' or quality not in RATINGS:
                raise ValueError(f'Unexpected geography, units or quality for {r["VECTOR"]}')
            value = float(r['VALUE']) if r['VALUE'] else None
            if value is not None and (not math.isfinite(value) or value < 0 or quality in ('F', 'x', '..', '...')):
                raise ValueError('Invalid publishable value')
            if name in ('Job vacancies', 'Payroll employees') and value is not None:
                if not value.is_integer():
                    raise ValueError('Unexpected fractional count')
                value = int(value)
            row = record['rows'].setdefault(date, [None] * len(metrics))
            i = metrics.index(name)
            if row[i] is not None:
                raise ValueError('Duplicate observation')
            row[i] = [value, quality]
    if len(areas) < (14 if key == 'monthly' else 70) or len(periods) < 12:
        raise ValueError('Incomplete coverage')
    if any(a['rows'].keys() != periods.keys() for a in areas.values()):
        raise ValueError('Missing area-period observations')
    if any(None in row for a in areas.values() for row in a['rows'].values()):
        raise ValueError('Incomplete measurement set')
    return {'periods': periods, 'areas': areas}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, help='Use downloaded official ZIP files for an offline replay')
    args = parser.parse_args()
    groups = {}
    for key, spec in CONFIG['groups'].items():
        table = spec['table']
        if args.cache:
            raw = (args.cache / (table + '.zip')).read_bytes()
        else:
            service = 'https://www150.statcan.gc.ca/t1/wds/rest/getFullTableDownloadCSV/'
            download = json.loads(fetch(service + table + '/en'))
            if download['status'] != 'SUCCESS' or not download['object'].startswith('https://www150.statcan.gc.ca/'):
                raise ValueError('Unexpected Statistics Canada download response')
            raw = fetch(download['object'])
        groups[key] = parse_table(raw, key, spec)
    publish(groups)


if __name__ == '__main__':
    main()
