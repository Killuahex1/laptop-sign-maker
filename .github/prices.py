"""Gets Gain City's prices from its ordinary category pages and writes live.js for the web page."""
import datetime, html, json, re, subprocess, sys, time

PAGES = ['brands/hp', 'brands/hp?p=2', 'brands/hp?p=3', 'brands/hp?p=4',
         'computers-and-accessories/microsoft-software', 'computers-and-accessories/mouse']
found = {}
for page in PAGES:
    r = subprocess.run(['curl', '-sSfL', '-m', '40', '-A', 'SignMaker/1.0', 'https://www.gaincity.com/' + page], capture_output=True)
    if r.returncode:
        print(page, 'failed:', r.stderr.decode()[:200])   # keep what arrived; the page marks the rest as saved prices
        break
    for block in r.stdout.decode('utf8', 'ignore').split('class="product-item-link"')[1:]:
        code = re.search(r'product-model-number" title="([^"]+)"', block)
        price = re.search(r'data-price-amount="([\d.]+)"', block)
        usual = re.search(r'gc-up-price">U\.P\. <span class="price">SGD([\d,.]+)', block)
        url = re.search(r'href="(https://www\.gaincity\.com/[a-z0-9\-]+)"', block)
        if code and price and url:
            p = float(price[1])
            found[html.unescape(code[1]).strip().upper()] = [p, float(usual[1].replace(',', '')) if usual else p, url[1]]
    print(page, len(found))
    time.sleep(2)

live = {}
if found:
    now = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8)))   # Singapore
    live = {'gaincity': found, 'stamp': {'gaincity': {'date': now.strftime('%Y-%m-%d'), 'time': now.strftime('%I:%M %p').lstrip('0')}}}
with open(sys.argv[1], 'w', encoding='utf8') as f:
    f.write('window.LIVE=' + json.dumps(live).replace('<', '\\u003c') + ';')
