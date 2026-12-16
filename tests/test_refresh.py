"""Replaying a release must preserve bookmarked areas and coverage."""
import csv
from io import BytesIO, StringIO
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from zipfile import ZipFile

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import data_common
from refresh import parse_table


def release(transform=lambda rows: rows):
    labels = ['COORDINATE', 'GEO', 'DGUID', 'VECTOR', 'REF_DATE', 'Statistics', 'UOM', 'SCALAR_FACTOR', 'STATUS', 'VALUE']
    rows = [[f'{n}.1', f'Area {n}', f'g{n}', f'v{n}', f'2026-{m:02}', 'Job vacancies', 'Number', 'units', 'F', '']
            for n in range(1, 15) for m in range(1, 13)]
    text, raw = StringIO(), BytesIO()
    csv.writer(text).writerows([labels, *transform(rows)])
    with ZipFile(raw, 'w') as archive:
        archive.writestr('example.csv', text.getvalue())
    spec = {'table': 'example', 'metrics': [{'name': 'Job vacancies'}]}
    return parse_table(raw.getvalue(), 'monthly', spec)


class ReleaseChecks(unittest.TestCase):
    def test_missing_entire_area_month_is_not_a_withheld_estimate(self):
        self.assertEqual(release()['areas']['1']['rows']['2026-01'], [[None, 'F']])
        with self.assertRaisesRegex(ValueError, 'area-period'):
            release(lambda rows: rows[1:])

    def test_vector_cannot_name_two_series(self):
        with self.assertRaisesRegex(ValueError, 'source identity'):
            release(lambda rows: [row[:3] + ['v1'] + row[4:] for row in rows])

    def test_additional_area_period_and_new_metadata(self):
        with TemporaryDirectory() as tmp, patch.object(data_common, 'DATA', Path(tmp)):
            target = Path(tmp) / 'monthly.json'
            prior = release()
            prior['areas']['1']['dguid'] = ''
            del prior['areas']['14']
            del prior['periods']['2026-12']
            for area in prior['areas'].values():
                del area['rows']['2026-12']
            target.write_text(json.dumps(prior))
            data_common.publish({'monthly': release()})
            self.assertEqual(json.loads(target.read_text()), release())

    def test_reassignment_or_losses_fail_before_writing(self):
        with TemporaryDirectory() as tmp, patch.object(data_common, 'DATA', Path(tmp)):
            target = Path(tmp) / 'monthly.json'
            baseline = release()
            target.write_text(json.dumps(baseline))
            initial = target.read_bytes()
            swapped = release()
            a = swapped['areas']
            a['1'], a['2'] = a['2'], a['1']
            renamed = release()
            renamed['areas']['1']['vectors']['Job vacancies'] = 'v999'
            redefined = release()
            redefined['areas']['1']['dguid'] = 'g999'
            no_area = release()
            del no_area['areas']['1']
            no_period = release()
            del no_period['periods']['2026-01']
            for broken in [swapped, renamed, redefined, no_area, no_period]:
                with self.assertRaises(ValueError):
                    data_common.publish({'monthly': broken})
                self.assertEqual(initial, target.read_bytes())
            self.assertEqual(release(lambda rows: reversed(rows)), baseline)
