"""Exercise the release at a nested Pages-style path on a phone-sized screen."""
import functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
cfg=json.loads((ROOT/'config.json').read_text())
slug=json.loads((ROOT/'tool.json').read_text())['id']
with TemporaryDirectory() as tmp:
    (Path(tmp)/slug).symlink_to(ROOT/'dist', target_is_directory=True)
    handler=functools.partial(SimpleHTTPRequestHandler,directory=tmp)
    with ThreadingHTTPServer(('127.0.0.1',0),handler) as server, sync_playwright() as p:
        Thread(target=server.serve_forever,daemon=True).start()
        browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
        page=browser.new_page(viewport={'width':390,'height':844})
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        url=f'http://127.0.0.1:{server.server_port}/{slug}/'
        page.goto(url)
        page.wait_for_function("document.querySelector('#a').options.length > 10")
        assert page.locator('.cards article').count()==2
        latest=page.locator('#period').input_value()
        earlier=page.locator('#season .season-row').nth(1)
        chosen=earlier.get_attribute('data-date')
        assert chosen < latest and chosen[-2:]==latest[-2:]
        page.locator('#jump').click()
        earlier.press('Enter')
        page.wait_for_function("document.querySelector('#period').value === '"+chosen+"'")
        assert 'period='+chosen in page.url
        assert earlier.get_attribute('aria-pressed')=='true'
        assert earlier.evaluate('e=>e===document.activeElement')
        assert page.locator('.cards strong').all_text_contents()==earlier.locator('span').all_text_contents()
        page.reload()
        page.wait_for_function("document.querySelector('#period').value === '"+chosen+"'")
        page.locator('#latest').click()
        page.wait_for_function("document.querySelector('#period').value === '"+latest+"'")
        assert page.locator('#latest').is_disabled()
        other=list(cfg['groups'])[1]
        page.locator('#group').select_option(other)
        page.wait_for_function("location.search.includes('group='+document.querySelector('#group').value)")
        page.locator('#a').select_option(index=5)
        page.wait_for_function("new URLSearchParams(location.search).get('a') === document.querySelector('#a').value")
        assert page.locator('#season .credit a').get_attribute('href').endswith(cfg['groups'][other]['table']+'01')
        assert page.locator('.cards h3').first.inner_text()==page.locator('#a option:checked').inner_text()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        folder=ROOT/'browser-checks'
        folder.mkdir(exist_ok=True)
        page.screenshot(path=str(folder/'mobile-comparison.png'),full_page=True)
        page.goto(url+'results/'+cfg['presets'][1]['slug']+'/')
        assert page.locator('table').count()==2
        page.get_by_role('link',name='Change areas or period').click()
        page.wait_for_function("document.querySelector('#b').options.length > 10")
        assert page.locator('#b').input_value()==cfg['presets'][1]['b']
        page.goto(url+'?metric=constructor&a=unknown')
        page.wait_for_function("document.querySelector('#measure').options.length > 0")
        assert page.locator('.cards article').count()==2
        current=json.loads((ROOT/'dist/data/wage-context.json').read_text())['period']
        query=f'?via=wagewindow&group=quarterly&period={current}&region=ER1250&other=ER5920&noc=31301'
        page.goto(url+query)
        page.locator('.wage-link a').wait_for()
        assert page.locator('#measure option:checked').inner_text()=='Job vacancy rate'
        assert page.locator('#a option:checked').inner_text()=='Halifax, Nova Scotia'
        assert page.locator('#b option:checked').inner_text()=='Lower Mainland-Southwest, British Columbia'
        assert page.locator('.wage-link a').get_attribute('href')=='https://coolcode.ca/wagewindow/?via=vacancywindow&region=ER1250&other=ER5920&noc=31301#wage-compare'
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.locator('#measure').select_option('3')
        page.reload()
        page.locator('.wage-link a').wait_for()
        assert 'noc=31301' in page.locator('.wage-link a').get_attribute('href')
        page.locator('#a').select_option(label='Toronto, Ontario')
        page.wait_for_function("document.querySelector('.wage-link a')?.href.includes('region=ER3530')")
        page.goto(url+query.replace('ER5920','ER0000'))
        page.wait_for_function("document.querySelector('#status').textContent.includes('unavailable')")
        assert page.locator('#output article, .wage-link a').count()==0
        assert not errors,errors
        browser.close()
        server.shutdown()
