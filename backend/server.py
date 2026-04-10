"""
Fiverr Rank Tracker - Flask API Server
========================================
Endpoints:
  POST /api/scan              - Single keyword rank scan
  POST /api/research          - Keyword research (multiple keywords)
  GET  /api/stream/<id>       - SSE live logs
  POST /api/captcha/<id>      - CAPTCHA solved signal
  GET  /api/status/<id>       - Scan result
  GET  /api/health            - Server health
"""

import uuid
import json
import queue
import threading
from flask import Flask, request, jsonify, Response, stream_with_context
from flask_cors import CORS

try:
    from scraper import find_rank, research_keywords, analyze_competitors
    SCRAPER_OK    = True
    SCRAPER_ERROR = None
except ImportError as e:
    SCRAPER_OK    = False
    SCRAPER_ERROR = str(e)

app = Flask(__name__)
CORS(app, origins=["http://localhost:3000", "http://localhost:5173"])

SCANS = {}

# ─── HELPERS ──────────────────────────────────────────────────────────────────

def create_scan(mode="single"):
    scan_id = str(uuid.uuid4())
    SCANS[scan_id] = {
        "id":            scan_id,
        "mode":          mode,
        "status":        "pending",
        "log_queue":     queue.Queue(),
        "captcha_event": threading.Event(),
        "result":        None,
        "error":         None,
    }
    return scan_id


def _run_single(scan_id, keyword, gig_url, max_pages):
    scan = SCANS[scan_id]
    lq, ce = scan["log_queue"], scan["captcha_event"]
    def push(msg, level="info"):
        lq.put({"type": "log", "level": level, "msg": msg})
    try:
        scan["status"] = "running"
        result = find_rank(keyword=keyword, gig_url=gig_url,
                           max_pages=max_pages, log_callback=push, captcha_event=ce)
        scan["result"] = result
        scan["status"] = "done"
        lq.put({"type": "done", "result": result})
    except Exception as e:
        scan["status"] = "error"
        scan["error"]  = str(e)
        lq.put({"type": "error", "msg": str(e)})
    finally:
        lq.put(None)


def _run_research(scan_id, keywords):
    scan = SCANS[scan_id]
    lq, ce = scan["log_queue"], scan["captcha_event"]
    def push(msg, level="info"):
        lq.put({"type": "log", "level": level, "msg": msg})
    try:
        scan["status"] = "running"
        results = research_keywords(keywords=keywords, log_callback=push, captcha_event=ce)
        scan["result"] = results
        scan["status"] = "done"
        lq.put({"type": "done", "result": results})
    except Exception as e:
        scan["status"] = "error"
        scan["error"]  = str(e)
        lq.put({"type": "error", "msg": str(e)})
    finally:
        lq.put(None)

# ─── ROUTES ───────────────────────────────────────────────────────────────────

@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"ok": True, "scraper": SCRAPER_OK, "error": SCRAPER_ERROR})


@app.route("/api/scan", methods=["POST"])
def start_scan():
    if not SCRAPER_OK:
        return jsonify({"error": SCRAPER_ERROR}), 500
    data    = request.json or {}
    keyword = (data.get("keyword") or "").strip()
    gig_url = (data.get("gig_url") or "").strip()
    max_pgs = int(data.get("max_pages") or 10)
    if not keyword or not gig_url:
        return jsonify({"error": "keyword and gig_url required"}), 400

    scan_id = create_scan("single")
    threading.Thread(target=_run_single,
                     args=(scan_id, keyword, gig_url, max_pgs), daemon=True).start()
    return jsonify({"scan_id": scan_id, "status": "started"})


@app.route("/api/research", methods=["POST"])
def start_research():
    """Keyword research — multiple keywords ka total results count karo."""
    if not SCRAPER_OK:
        return jsonify({"error": SCRAPER_ERROR}), 500
    data     = request.json or {}
    keywords = data.get("keywords") or []

    # String bhi accept karo (comma/newline separated)
    if isinstance(keywords, str):
        keywords = [k.strip() for k in keywords.replace("\n", ",").split(",") if k.strip()]

    keywords = [k.strip() for k in keywords if k.strip()]
    if not keywords:
        return jsonify({"error": "keywords list required"}), 400
    if len(keywords) > 100:
        return jsonify({"error": "Max 100 keywords allowed"}), 400

    scan_id = create_scan("research")
    threading.Thread(target=_run_research,
                     args=(scan_id, keywords), daemon=True).start()
    return jsonify({"scan_id": scan_id, "status": "started", "count": len(keywords)})


@app.route("/api/stream/<scan_id>", methods=["GET"])
def stream_logs(scan_id):
    scan = SCANS.get(scan_id)
    if not scan:
        return jsonify({"error": "Scan not found"}), 404
    def generate():
        lq = scan["log_queue"]
        while True:
            item = lq.get()
            if item is None:
                yield 'data: {"type":"close"}\n\n'
                break
            yield f"data: {json.dumps(item)}\n\n"
    return Response(stream_with_context(generate()), mimetype="text/event-stream",
                    headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@app.route("/api/captcha/<scan_id>", methods=["POST"])
def captcha_solved(scan_id):
    scan = SCANS.get(scan_id)
    if not scan:
        return jsonify({"error": "Scan not found"}), 404
    scan["captcha_event"].set()
    return jsonify({"ok": True})


@app.route("/api/status/<scan_id>", methods=["GET"])
def get_status(scan_id):
    scan = SCANS.get(scan_id)
    if not scan:
        return jsonify({"error": "Scan not found"}), 404
    return jsonify({"scan_id": scan_id, "status": scan["status"],
                    "mode": scan["mode"], "result": scan["result"], "error": scan["error"]})



@app.route("/api/competitor", methods=["POST"])
def start_competitor():
    """Competitor analysis — keyword ke top gigs ka data scrape karo."""
    if not SCRAPER_OK:
        return jsonify({"error": SCRAPER_ERROR}), 500
    data      = request.json or {}
    keyword   = (data.get("keyword") or "").strip()
    max_pages = int(data.get("max_pages") or 10)
    if not keyword:
        return jsonify({"error": "keyword required"}), 400

    scan_id = create_scan("competitor")
    def _run():
        scan = SCANS[scan_id]
        lq, ce = scan["log_queue"], scan["captcha_event"]
        def push(msg, level="info"):
            lq.put({"type": "log", "level": level, "msg": msg})
        try:
            scan["status"] = "running"
            result = analyze_competitors(
                keyword=keyword, max_pages=max_pages,
                log_callback=push, captcha_event=ce
            )
            scan["result"] = result
            scan["status"] = "done"
            lq.put({"type": "done", "result": result})
        except Exception as e:
            scan["status"] = "error"
            scan["error"]  = str(e)
            lq.put({"type": "error", "msg": str(e)})
        finally:
            lq.put(None)

    threading.Thread(target=_run, daemon=True).start()
    return jsonify({"scan_id": scan_id, "status": "started"})


if __name__ == "__main__":
    print("""
╔══════════════════════════════════════════════╗
║   FIVERR RANK TRACKER - API SERVER          ║
╚══════════════════════════════════════════════╝
  POST /api/scan        - Rank scan
  POST /api/research    - Keyword research
  GET  /api/stream/<id> - Live logs
  POST /api/captcha/<id>- CAPTCHA solved
  GET  /api/status/<id> - Result
""")
    app.run(host="0.0.0.0", port=5000, debug=False, threaded=True)
