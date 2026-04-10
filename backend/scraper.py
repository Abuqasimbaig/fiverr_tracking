"""
Fiverr Rank Tracker - Core Scraper
====================================
Playwright-based stealth scraper with CAPTCHA handling.
"""

import re
import time
import random
import threading
from urllib.parse import urlparse, urlencode

try:
    from playwright.sync_api import sync_playwright, TimeoutError as PWTimeout
except ImportError:
    raise ImportError("Run: pip install playwright && playwright install chromium")

try:
    from playwright_stealth import stealth_sync
    STEALTH_OK = True
except ImportError:
    STEALTH_OK = False

# ─── CONFIG ───────────────────────────────────────────────────────────────────

HEADLESS     = False
PAGE_TIMEOUT = 60_000
SLOW_MO      = 80

USER_AGENTS = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
]

# ─── BROWSER ──────────────────────────────────────────────────────────────────

def make_browser(pw):
    browser = pw.chromium.launch(
        headless=HEADLESS,
        slow_mo=SLOW_MO,
        args=[
            "--disable-blink-features=AutomationControlled",
            "--no-sandbox",
            "--disable-dev-shm-usage",
            "--no-first-run",
            "--lang=en-US",
            "--window-size=1400,900",
        ],
    )
    ctx = browser.new_context(
        user_agent=random.choice(USER_AGENTS),
        viewport={"width": 1400, "height": 900},
        locale="en-US",
        timezone_id="America/New_York",
        color_scheme="light",
        extra_http_headers={
            "Accept-Language": "en-US,en;q=0.9",
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        },
    )
    ctx.add_init_script("""
        Object.defineProperty(navigator, 'webdriver', {get: () => undefined});
        window.chrome = {runtime: {}};
        Object.defineProperty(navigator, 'languages', {get: () => ['en-US', 'en']});
        const getParam = WebGLRenderingContext.prototype.getParameter;
        WebGLRenderingContext.prototype.getParameter = function(p) {
            if (p === 37445) return 'Intel Inc.';
            if (p === 37446) return 'Intel Iris OpenGL Engine';
            return getParam.apply(this, arguments);
        };
    """)
    return browser, ctx

# ─── CAPTCHA DETECTION ────────────────────────────────────────────────────────

def is_challenge(page) -> bool:
    try:
        title = page.title().lower()
        url   = page.url.lower()
        bad = ["it needs a human touch","just a moment","attention required",
               "checking your browser","please wait","ddos-guard","access denied"]
        if any(t in title for t in bad): return True
        if "captcha" in url or "challenge" in url: return True
        return bool(page.evaluate("""
            () => {
                const txt = (document.body && document.body.innerText || '').toLowerCase();
                return txt.includes('press and hold') ||
                       txt.includes('hold the button') ||
                       txt.includes('verify you are human') ||
                       !!document.querySelector('#captcha,.captcha,[class*="captcha"]');
            }
        """))
    except Exception:
        return False

# ─── URL HELPERS ──────────────────────────────────────────────────────────────

def norm(url: str) -> str:
    url = url.strip().rstrip("/")
    if not url.startswith("http"):
        url = "https://" + url
    return urlparse(url).path.lower().rstrip("/")

def clean_url(url: str) -> str:
    if url.startswith("/"):
        url = "https://www.fiverr.com" + url
    p = urlparse(url)
    return ("https://www.fiverr.com" + p.path).rstrip("/")

def is_gig(url: str) -> bool:
    if not url or "fiverr.com" not in url: return False
    if not re.search(r"fiverr\.com/([a-zA-Z0-9_\-]{3,})/([a-zA-Z0-9_\-]{5,})", url): return False
    skip = ["/categories/","/search/","/login","/register","/start_selling",
            "/help/","/about","/blog","/user/","/inbox","/notifications",
            "/pro","/manage_gigs","/seller_dashboard","/gig_request","/offers"]
    return not any(s in url for s in skip)

def search_url(keyword, page_num):
    return f"https://www.fiverr.com/search/gigs?{urlencode({'query': keyword, 'page': page_num})}"

# ─── GIG EXTRACTOR (DOM ORDER) ────────────────────────────────────────────────

def get_gigs_ordered(page) -> list:
    seen, result = set(), []
    try:
        hrefs = page.evaluate("""
            () => {
                const selectors = [
                    '[class*="gig-card"] a[href]',
                    '[class*="GigCard"] a[href]',
                    '[class*="gig-wrapper"] a[href]',
                    '[class*="gig_wrapper"] a[href]',
                    '[class*="listing-card"] a[href]',
                    '[data-impression-collected] a[href]',
                    'li[class*="gig"] a[href]',
                    'article[class*="gig"] a[href]',
                ];
                for (const sel of selectors) {
                    const els = document.querySelectorAll(sel);
                    if (els.length >= 4)
                        return Array.from(els).map(a => a.href || '');
                }
                return Array.from(document.querySelectorAll('a[href]')).map(a => a.href || '');
            }
        """)
        for h in hrefs:
            c = clean_url(h)
            if is_gig(h) and c not in seen:
                seen.add(c)
                result.append(c)
    except Exception as e:
        pass
    return result

# ─── MAIN SCRAPER ─────────────────────────────────────────────────────────────

def find_rank(keyword: str, gig_url: str, max_pages: int = 10,
              log_callback=None, captcha_event: threading.Event = None) -> dict:
    """
    Main rank finding function.
    log_callback(msg, level) - called for each log line
    captcha_event - set this event after solving CAPTCHA
    """

    def log(msg, level="info"):
        if log_callback:
            log_callback(msg, level)

    tpath = norm(gig_url)
    tslug = tpath.split("/")[-1]

    log(f"Target path : {tpath}", "info")
    log(f"Target slug : {tslug}", "info")
    log(f"Keyword     : {keyword}", "info")

    all_gigs    = []
    seen_global = set()
    res = {
        "found": False, "position": None, "page": None,
        "pos_on_page": None, "matched_url": None,
        "total": 0, "keyword": keyword, "gig_url": gig_url,
    }

    with sync_playwright() as pw:
        browser, ctx = make_browser(pw)
        pg = ctx.new_page()

        if STEALTH_OK:
            stealth_sync(pg)
            log("Stealth mode: ON", "success")
        else:
            log("Stealth mode: OFF (install playwright-stealth)", "warn")

        # Warm up homepage
        log("Opening Fiverr homepage...", "info")
        try:
            pg.goto("https://www.fiverr.com", timeout=PAGE_TIMEOUT, wait_until="domcontentloaded")
            time.sleep(random.uniform(3, 5))
            if is_challenge(pg):
                log("CAPTCHA on homepage - please solve in browser window", "warn")
                if captcha_event:
                    captcha_event.wait(timeout=300)
                    captcha_event.clear()
                else:
                    time.sleep(30)
            log(f"Homepage OK: {pg.title()}", "success")
        except Exception as e:
            log(f"Homepage warning: {e}", "warn")

        # Scan pages
        for pnum in range(1, max_pages + 1):
            surl = search_url(keyword, pnum)
            log(f"[Page {pnum}/{max_pages}] Loading...", "info")

            try:
                pg.goto(surl, timeout=PAGE_TIMEOUT, wait_until="domcontentloaded")
                time.sleep(random.uniform(2, 4))

                # Handle CAPTCHA
                retries = 0
                while is_challenge(pg) and retries < 3:
                    retries += 1
                    log(f"CAPTCHA detected! Solve in browser window, then continue.", "warn")
                    if captcha_event:
                        captcha_event.wait(timeout=300)
                        captcha_event.clear()
                    else:
                        time.sleep(30)
                    if is_challenge(pg):
                        pg.goto(surl, timeout=PAGE_TIMEOUT, wait_until="domcontentloaded")
                        time.sleep(3)

                log(f"Page title: {pg.title()}", "info")

                # Human scroll
                total_h = pg.evaluate("document.body.scrollHeight")
                pos = 0
                while pos < total_h:
                    pos = min(pos + random.randint(300, 500), total_h)
                    pg.evaluate(f"window.scrollTo({{top:{pos},behavior:'smooth'}})")
                    time.sleep(random.uniform(0.2, 0.5))
                pg.evaluate("window.scrollTo({top:0,behavior:'smooth'})")
                time.sleep(1)

                # Extract gigs
                page_gigs = get_gigs_ordered(pg)
                log(f"Extracted {len(page_gigs)} gigs on page {pnum}", "info")

                if not page_gigs:
                    log("No gigs found - stopping scan", "warn")
                    break

                # Match check
                found = False
                page_pos = 0
                for gig in page_gigs:
                    if gig in seen_global:
                        continue
                    seen_global.add(gig)
                    all_gigs.append(gig)
                    page_pos += 1
                    gpos  = len(all_gigs)
                    gpath = norm(gig)
                    gslug = gpath.split("/")[-1]

                    is_match = (gpath == tpath or gslug == tslug or
                                tslug in gslug or gslug in tslug)

                    if is_match:
                        log(f"[{gpos:3}] {gpath}  <<< MATCH FOUND!", "success")
                        res.update({
                            "found": True, "position": gpos,
                            "page": pnum, "pos_on_page": page_pos,
                            "matched_url": gig,
                        })
                        found = True
                        break
                    else:
                        log(f"[{gpos:3}] {gpath}", "info")

                if found:
                    break

            except PWTimeout:
                log(f"Timeout on page {pnum}", "error")
                break
            except Exception as e:
                log(f"Error on page {pnum}: {e}", "error")
                break

            delay = random.uniform(4, 8)
            log(f"Waiting {delay:.1f}s before next page...", "info")
            time.sleep(delay)

        res["total"] = len(all_gigs)
        log("Closing browser.", "info")
        browser.close()

    return res


# ═══════════════════════════════════════════════════════════════════════════════
# KEYWORD RESEARCH FEATURE
# ═══════════════════════════════════════════════════════════════════════════════

def research_keywords(keywords: list, log_callback=None,
                      captcha_event: threading.Event = None) -> list:
    """
    Multiple keywords Fiverr pe search karo aur total results count karo.
    Returns list of dicts: { keyword, total_results, competition }
    """
    def log(msg, level="info"):
        if log_callback: log_callback(msg, level)

    results = []

    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            headless=HEADLESS,
            slow_mo=0,
            args=[
                "--disable-blink-features=AutomationControlled",
                "--no-sandbox",
                "--disable-dev-shm-usage",
                "--no-first-run",
                "--lang=en-US",
                "--window-size=1280,800",
            ],
        )
        ctx = browser.new_context(
            user_agent=random.choice(USER_AGENTS),
            viewport={"width": 1280, "height": 800},
            locale="en-US",
            timezone_id="America/New_York",
            extra_http_headers={"Accept-Language": "en-US,en;q=0.9"},
        )
        ctx.add_init_script("""
            Object.defineProperty(navigator, 'webdriver', {get: () => undefined});
            window.chrome = {runtime: {}};
        """)
        # Images block - speed ke liye
        ctx.route(
            "**/*.{png,jpg,jpeg,gif,webp,ico,woff,woff2,ttf,mp4,mp3}",
            lambda r: r.abort()
        )

        page = ctx.new_page()
        if STEALTH_OK:
            stealth_sync(page)

        # Homepage warmup
        log("Fiverr kholte hain...", "info")
        try:
            page.goto("https://www.fiverr.com", timeout=PAGE_TIMEOUT,
                      wait_until="domcontentloaded")
            time.sleep(1.5)
            if _is_challenge_kw(page):
                log("CAPTCHA on homepage", "warn")
                _wait_captcha_kw(page, log, captcha_event)
            log("Ready!", "success")
        except Exception as e:
            log(f"Homepage warning: {e}", "warn")

        # Har keyword search karo
        for i, keyword in enumerate(keywords):
            log(f"[{i+1}/{len(keywords)}] Searching: '{keyword}'", "info")
            kw_result = {
                "keyword":      keyword,
                "total_results": None,
                "competition":   "Unknown",
                "error":         None,
            }

            try:
                search_url = f"https://www.fiverr.com/search/gigs?{urlencode({'query': keyword, 'page': 1})}"
                page.goto(search_url, timeout=PAGE_TIMEOUT, wait_until="domcontentloaded")
                time.sleep(1.5)  # Thoda zyada wait - results count render hone do

                # CAPTCHA check
                retries = 0
                while _is_challenge_kw(page) and retries < 3:
                    retries += 1
                    log(f"CAPTCHA on '{keyword}' - solve karein", "warn")
                    _wait_captcha_kw(page, log, captcha_event)
                    if _is_challenge_kw(page):
                        page.goto(search_url, timeout=PAGE_TIMEOUT, wait_until="domcontentloaded")
                        time.sleep(1)

                # Total results count extract karo
                total = _extract_total_results(page)
                kw_result["total_results"] = total

                if total is not None:
                    if total < 5000:
                        kw_result["competition"] = "Low"
                    elif total <= 15000:
                        kw_result["competition"] = "Medium"
                    else:
                        kw_result["competition"] = "High"
                    log(f"  Results: {total:,} → {kw_result['competition']}", "success")
                else:
                    kw_result["competition"] = "Unknown"
                    log(f"  Results count nahi mila", "warn")

            except PWTimeout:
                kw_result["error"] = "Timeout"
                log(f"  Timeout on '{keyword}'", "warn")
            except Exception as e:
                kw_result["error"] = str(e)
                log(f"  Error: {e}", "error")

            results.append(kw_result)
            time.sleep(random.uniform(1.0, 1.8))

        log("Keyword research complete!", "success")
        browser.close()

    return results


def _is_challenge_kw(page) -> bool:
    """Keyword research ke liye CAPTCHA check."""
    try:
        title = page.title().lower()
        bad = ["it needs a human touch", "just a moment", "attention required",
               "checking your browser", "ddos-guard", "access denied"]
        if any(t in title for t in bad): return True
        if "captcha" in page.url.lower(): return True
        return bool(page.evaluate("""
            () => {
                const txt = (document.body?.innerText || '').toLowerCase();
                return txt.includes('press and hold') || txt.includes('verify you are human');
            }
        """))
    except:
        return False


def _wait_captcha_kw(page, log, captcha_event=None, max_wait=300):
    """CAPTCHA solve hone ka wait karo."""
    import threading as _th
    solved = [False]
    def inp():
        try: input("\n  CAPTCHA solve karein phir Enter: ")
        except: pass
        solved[0] = True
    _th.Thread(target=inp, daemon=True).start()

    start = time.time()
    while time.time() - start < max_wait:
        if captcha_event and captcha_event.is_set():
            captcha_event.clear(); solved[0] = True; break
        if solved[0]: break
        try:
            if not _is_challenge_kw(page) and "fiverr.com" in page.url:
                solved[0] = True; break
        except: pass
        time.sleep(0.8)
    time.sleep(1.5)


def _extract_total_results(page) -> int | None:
    """
    Fiverr search results page se total gig count extract karo.
    Image mein dikh raha tha: '51,000+ results' — yeh plain text hai page mein.
    """
    try:
        total = page.evaluate("""
            () => {
                // ── Method 1: Known Fiverr selectors ──
                const selectors = [
                    '[class*="results-count"]',
                    '[class*="ResultsCount"]',
                    '[class*="total-results"]',
                    '[class*="totalResults"]',
                    '[class*="results-header"]',
                    '[class*="ResultsHeader"]',
                    '[class*="search-results-header"]',
                    '[class*="count"]',
                    'p[class*="results"]',
                    'span[class*="results"]',
                    'div[class*="results"] > p',
                    'div[class*="results"] > span',
                ];
                for (const sel of selectors) {
                    const el = document.querySelector(sel);
                    if (el) {
                        const txt = el.innerText.trim();
                        // Match "51,000+" or "51,000" or "51000"
                        const m = txt.match(/([0-9][0-9,]*)[+]?/);
                        if (m) {
                            const n = parseInt(m[1].replace(/,/g, ''));
                            if (n > 0) return n;
                        }
                    }
                }

                // ── Method 2: Body text scan — "51,000+ results" ──
                // Walk all text nodes to find the results count line
                const allEls = document.querySelectorAll('p, span, div, h1, h2, h3');
                for (const el of allEls) {
                    // Only check elements with short text (count line is short)
                    const txt = (el.childNodes.length === 1 || el.childNodes.length <= 3)
                        ? el.innerText.trim()
                        : '';
                    if (!txt || txt.length > 60) continue;

                    // Pattern: "51,000+ results" or "51,000 results" or "1,234 services"
                    const m = txt.match(/^([0-9][0-9,]*)[+]?\\s*(results?|services?|gigs?)/i);
                    if (m) {
                        const n = parseInt(m[1].replace(/,/g, ''));
                        if (n > 0) return n;
                    }
                }

                // ── Method 3: Broad body text scan ──
                const bodyText = document.body.innerText;
                const patterns = [
                    /([0-9][0-9,]+)[+]?\\s+results/i,
                    /([0-9][0-9,]+)[+]?\\s+services/i,
                    /([0-9][0-9,]+)[+]?\\s+gigs/i,
                    /Results\\s+for[^\\n]*\\n[^\\n]*?([0-9][0-9,]+)[+]?/i,
                ];
                for (const pat of patterns) {
                    const m = bodyText.match(pat);
                    if (m) {
                        const n = parseInt(m[1].replace(/,/g, ''));
                        if (n > 10) return n;
                    }
                }

                return null;
            }
        """)
        return int(total) if total else None
    except:
        return None


# ═══════════════════════════════════════════════════════════════════════════════
# COMPETITOR ANALYSIS FEATURE
# ═══════════════════════════════════════════════════════════════════════════════

def analyze_competitors(keyword: str, max_pages: int = 10,
                        log_callback=None,
                        captcha_event: threading.Event = None) -> dict:
    """
    Keyword ke under top gigs ka data scrape karo:
    - Title, tags, pricing (basic/standard/premium), orders
    - Analysis: most common keywords, best pricing, effective titles
    """
    def log(msg, level="info"):
        if log_callback: log_callback(msg, level)

    log(f"Competitor analysis shuru: '{keyword}'", "info")
    log(f"Max pages: {max_pages}", "info")

    gig_urls  = []
    gigs_data = []

    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            headless=HEADLESS, slow_mo=0,
            args=[
                "--disable-blink-features=AutomationControlled",
                "--no-sandbox", "--disable-dev-shm-usage",
                "--no-first-run", "--lang=en-US", "--window-size=1280,800",
            ],
        )
        ctx = browser.new_context(
            user_agent=random.choice(USER_AGENTS),
            viewport={"width": 1280, "height": 800},
            locale="en-US", timezone_id="America/New_York",
            extra_http_headers={"Accept-Language": "en-US,en;q=0.9"},
        )
        ctx.add_init_script("""
            Object.defineProperty(navigator, 'webdriver', {get: () => undefined});
            window.chrome = {runtime: {}};
        """)
        ctx.route(
            "**/*.{png,jpg,jpeg,gif,webp,ico,woff,woff2,ttf,mp4,mp3}",
            lambda r: r.abort()
        )
        page = ctx.new_page()
        if STEALTH_OK:
            stealth_sync(page)

        # ── Step 1: Homepage warmup ──
        log("Fiverr kholte hain...", "info")
        try:
            page.goto("https://www.fiverr.com", timeout=PAGE_TIMEOUT,
                      wait_until="domcontentloaded")
            time.sleep(1.5)
            if _is_challenge_kw(page):
                _wait_captcha_kw(page, log, captcha_event)
            log("Ready!", "success")
        except Exception as e:
            log(f"Warning: {e}", "warn")

        # ── Step 2: Search pages se gig URLs collect karo ──
        log(f"Step 1: Gig URLs collect ho rahe hain ({max_pages} pages)...", "info")
        seen = set()

        for pnum in range(1, max_pages + 1):
            surl = f"https://www.fiverr.com/search/gigs?{urlencode({'query': keyword, 'page': pnum})}"
            log(f"  Page {pnum}/{max_pages} scan ho raha hai...", "info")
            try:
                page.goto(surl, timeout=PAGE_TIMEOUT, wait_until="domcontentloaded")
                time.sleep(1.0)

                retries = 0
                while _is_challenge_kw(page) and retries < 3:
                    retries += 1
                    _wait_captcha_kw(page, log, captcha_event)
                    if _is_challenge_kw(page):
                        page.goto(surl, timeout=PAGE_TIMEOUT, wait_until="domcontentloaded")
                        time.sleep(1)

                # Scroll for lazy load
                page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
                time.sleep(0.4)
                page.evaluate("window.scrollTo(0, 0)")
                time.sleep(0.2)

                # Gig URLs extract karo
                hrefs = page.evaluate("""
                    () => {
                        const sels = [
                            '[class*="gig-card"] a[href]',
                            '[class*="GigCard"] a[href]',
                            '[class*="gig-wrapper"] a[href]',
                            '[class*="listing-card"] a[href]',
                            '[data-impression-collected] a[href]',
                        ];
                        for (const s of sels) {
                            const els = document.querySelectorAll(s);
                            if (els.length >= 4)
                                return Array.from(els).map(a => a.href || '');
                        }
                        return Array.from(
                            document.querySelectorAll('a[href]')
                        ).map(a => a.href || '');
                    }
                """)

                page_count = 0
                for h in hrefs:
                    if not h or "fiverr.com" not in h: continue
                    m = re.search(r"fiverr\.com/([a-zA-Z0-9_\-]{3,})/([a-zA-Z0-9_\-]{5,})", h)
                    if not m: continue
                    skip = ["/categories/", "/search/", "/login", "/user/",
                            "/inbox", "/notifications", "/manage_gigs"]
                    if any(s in h for s in skip): continue
                    clean = f"https://www.fiverr.com/{m.group(1)}/{m.group(2)}"
                    if clean not in seen:
                        seen.add(clean)
                        gig_urls.append(clean)
                        page_count += 1

                log(f"  Page {pnum}: {page_count} gigs mili", "success")
                if page_count == 0:
                    log("  Koi gig nahi mili - stopping", "warn")
                    break

            except PWTimeout:
                log(f"  Timeout page {pnum}", "warn")
                continue
            except Exception as e:
                log(f"  Error: {e}", "error")
                break

            time.sleep(random.uniform(1.0, 1.5))

        log(f"\nTotal {len(gig_urls)} gig URLs collected", "success")

        # ── Step 3: Har gig ka detail scrape karo ──
        log(f"\nStep 2: Har gig ka data scrape ho raha hai...", "info")

        for i, gig_url in enumerate(gig_urls):
            log(f"  [{i+1}/{len(gig_urls)}] {gig_url.split('fiverr.com')[1]}", "info")
            gig_data = _scrape_gig_detail(page, gig_url, log, captcha_event)
            if gig_data:
                gigs_data.append(gig_data)
            time.sleep(random.uniform(0.8, 1.3))

        browser.close()

    # ── Step 4: Analysis ──
    log(f"\nStep 3: Analysis ho raha hai...", "info")
    analysis = _analyze_gigs_data(gigs_data, keyword, log)

    log("Competitor analysis complete!", "success")
    return {
        "keyword":   keyword,
        "total_gigs": len(gigs_data),
        "gigs":      gigs_data,
        "analysis":  analysis,
    }


def _scrape_gig_detail(page, gig_url: str, log, captcha_event=None) -> dict | None:
    """Ek gig ka detail page scrape karo."""
    try:
        page.goto(gig_url, timeout=PAGE_TIMEOUT, wait_until="domcontentloaded")
        time.sleep(1.0)

        if _is_challenge_kw(page):
            _wait_captcha_kw(page, log, captcha_event)

        data = page.evaluate("""
            () => {
                const r = {
                    url: window.location.href,
                    title: '',
                    description_keywords: [],
                    tags: [],
                    orders: null,
                    packages: { basic: null, standard: null, premium: null },
                };

                // ── Title ──
                const titleEl = document.querySelector(
                    'h1.title-wrapper, h1[class*="title"], .gig-title, h1'
                );
                if (titleEl) r.title = titleEl.innerText.trim();

                // ── Tags ──
                document.querySelectorAll(
                    'a[href*="query="], [class*="tag"] a, [class*="Tag"] a, [class*="search-tag"]'
                ).forEach(el => {
                    const t = el.innerText.trim();
                    if (t && t.length > 1 && t.length < 50) r.tags.push(t);
                });
                r.tags = [...new Set(r.tags)].slice(0, 10);

                // ── Description keywords ──
                const descEl = document.querySelector(
                    '[class*="description"], [class*="Description"], #description'
                );
                if (descEl) {
                    const words = descEl.innerText.toLowerCase()
                        .replace(/[^a-z0-9 ]/g, ' ')
                        .split(/\\s+/)
                        .filter(w => w.length > 3);
                    // Count frequency
                    const freq = {};
                    words.forEach(w => freq[w] = (freq[w] || 0) + 1);
                    // Top keywords
                    r.description_keywords = Object.entries(freq)
                        .filter(([w]) => !['this','that','with','your','will','have',
                            'from','they','been','were','when','what','which',
                            'their','there','about','would','could','should',
                            'also','more','than','then','into','some','over'].includes(w))
                        .sort((a, b) => b[1] - a[1])
                        .slice(0, 15)
                        .map(([word, count]) => ({ word, count }));
                }

                // ── Orders ──
                const orderSelectors = [
                    '[class*="orders-in-queue"]',
                    '[class*="OrdersInQueue"]',
                    '[class*="orders-count"]',
                    '[class*="rating-count"]',
                    'span[class*="rating"]',
                ];
                for (const sel of orderSelectors) {
                    const el = document.querySelector(sel);
                    if (el) {
                        const txt = el.innerText.trim();
                        const m = txt.match(/([0-9,]+)/);
                        if (m) { r.orders = parseInt(m[1].replace(/,/g, '')); break; }
                    }
                }

                // ── Pricing ──
                // Package tabs
                const pkgSelectors = {
                    basic:    '[class*="basic"] [class*="price"], [data-scope="basic"] [class*="price"]',
                    standard: '[class*="standard"] [class*="price"], [data-scope="standard"] [class*="price"]',
                    premium:  '[class*="premium"] [class*="price"], [data-scope="premium"] [class*="price"]',
                };

                for (const [tier, sel] of Object.entries(pkgSelectors)) {
                    const el = document.querySelector(sel);
                    if (el) {
                        const txt = el.innerText.trim();
                        const m = txt.match(/\\$?([0-9]+(?:\\.[0-9]+)?)/);
                        if (m) r.packages[tier] = parseFloat(m[1]);
                    }
                }

                // Fallback: all price elements
                if (!r.packages.basic) {
                    const priceEls = document.querySelectorAll(
                        '[class*="price"]:not([class*="compare"]):not([class*="original"])'
                    );
                    const prices = [];
                    priceEls.forEach(el => {
                        const txt = el.innerText.trim();
                        const m = txt.match(/\\$?([0-9]+(?:\\.[0-9]+)?)/);
                        if (m) {
                            const p = parseFloat(m[1]);
                            if (p > 0 && p < 10000) prices.push(p);
                        }
                    });
                    const unique = [...new Set(prices)].sort((a, b) => a - b);
                    if (unique[0]) r.packages.basic    = unique[0];
                    if (unique[1]) r.packages.standard = unique[1];
                    if (unique[2]) r.packages.premium  = unique[2];
                }

                return r;
            }
        """)

        return data if data and data.get('title') else None

    except Exception as e:
        return None


def _analyze_gigs_data(gigs: list, keyword: str, log) -> dict:
    """
    Collected gig data se insights nikalo:
    - Most common tags/keywords
    - Most effective title patterns
    - Best pricing ranges
    """
    if not gigs:
        return {}

    from collections import Counter

    # ── 1. Most common tags ──
    all_tags = []
    for g in gigs:
        all_tags.extend([t.lower().strip() for t in g.get('tags', []) if t])
    top_tags = Counter(all_tags).most_common(20)

    # ── 2. Most common description keywords ──
    all_desc_words = []
    for g in gigs:
        for kw in g.get('description_keywords', []):
            all_desc_words.extend([kw['word']] * kw['count'])
    top_desc_words = Counter(all_desc_words).most_common(20)

    # ── 3. Title word analysis ──
    title_words = []
    noise = {'will','your','and','the','for','with','from','that','this',
             'create','make','build','develop','design','using','professional',
             'provide','you','can','all','any','get','give','help','need',
             'want','have','been','were','high','quality','best','great',
             'also','into','more','than','then','some','over','very','just',
             'i','a','an','of','to','in','is','it','be','as','at','so',
             'we','he','she','do','if','or','but','not','by','on','up',
             'service','services','gig','fiverr','level','seller','top'}
    for g in gigs:
        title = g.get('title', '').lower()
        words = re.findall(r'[a-z]{3,}', title)
        title_words.extend([w for w in words if w not in noise])
    top_title_words = Counter(title_words).most_common(20)

    # ── 4. Pricing analysis ──
    basics    = [g['packages']['basic']    for g in gigs if g.get('packages',{}).get('basic')]
    standards = [g['packages']['standard'] for g in gigs if g.get('packages',{}).get('standard')]
    premiums  = [g['packages']['premium']  for g in gigs if g.get('packages',{}).get('premium')]

    def price_stats(prices):
        if not prices: return None
        prices_sorted = sorted(prices)
        n = len(prices_sorted)
        return {
            "min":    round(min(prices_sorted), 2),
            "max":    round(max(prices_sorted), 2),
            "avg":    round(sum(prices_sorted) / n, 2),
            "median": round(prices_sorted[n // 2], 2),
            "recommended": round(
                sorted(prices_sorted)[int(n * 0.25)], 2
            ),  # 25th percentile = competitive price
            "count":  n,
        }

    pricing_analysis = {
        "basic":    price_stats(basics),
        "standard": price_stats(standards),
        "premium":  price_stats(premiums),
    }

    # ── 5. Orders analysis ──
    orders_list = [g.get('orders') for g in gigs if g.get('orders') is not None]
    orders_analysis = None
    if orders_list:
        orders_sorted = sorted(orders_list)
        n = len(orders_sorted)
        orders_analysis = {
            "min":    min(orders_sorted),
            "max":    max(orders_sorted),
            "avg":    round(sum(orders_sorted) / n, 1),
            "median": orders_sorted[n // 2],
            "count":  n,
        }

    # ── 6. Effective title patterns ──
    # Titles with high word overlap with top keywords
    top_kw_set = {w for w, _ in top_title_words[:10]}
    title_scores = []
    for g in gigs:
        title = g.get('title', '')
        words = set(re.findall(r'[a-z]{3,}', title.lower()))
        score = len(words & top_kw_set)
        title_scores.append((score, title))
    best_titles = [t for _, t in sorted(title_scores, reverse=True)[:5]]

    log(f"  Top tags: {[t for t, _ in top_tags[:5]]}", "info")
    log(f"  Top title words: {[w for w, _ in top_title_words[:5]]}", "info")
    if pricing_analysis['basic']:
        log(f"  Basic price avg: ${pricing_analysis['basic']['avg']}", "info")

    return {
        "top_tags":          [{"tag": t, "count": c} for t, c in top_tags],
        "top_keywords":      [{"word": w, "count": c} for w, c in top_desc_words],
        "top_title_words":   [{"word": w, "count": c} for w, c in top_title_words],
        "pricing":           pricing_analysis,
        "orders":            orders_analysis,
        "best_titles":       best_titles,
        "total_analyzed":    len(gigs),
    }
