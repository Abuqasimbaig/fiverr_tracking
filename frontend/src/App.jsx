import { useState, useEffect, useRef, useCallback } from 'react'
import { startScan, startResearch, startCompetitor, streamLogs, signalCaptchaSolved, checkHealth } from './api.js'

// ─── CURSOR ────────────────────────────────────────────────────────────────────
function Cursor() {
  const dotRef  = useRef(null)
  const ringRef = useRef(null)
  const pos = useRef({ mx:0, my:0, rx:0, ry:0 })

  useEffect(() => {
    const move = e => { pos.current.mx = e.clientX; pos.current.my = e.clientY }
    document.addEventListener('mousemove', move)
    let raf
    const tick = () => {
      const { mx, my } = pos.current
      pos.current.rx += (mx - pos.current.rx) * .14
      pos.current.ry += (my - pos.current.ry) * .14
      if (dotRef.current) {
        dotRef.current.style.left  = mx + 'px'
        dotRef.current.style.top   = my + 'px'
      }
      if (ringRef.current) {
        ringRef.current.style.left = pos.current.rx + 'px'
        ringRef.current.style.top  = pos.current.ry + 'px'
      }
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => { document.removeEventListener('mousemove', move); cancelAnimationFrame(raf) }
  }, [])

  return (
    <>
      <div ref={dotRef} style={{
        position:'fixed', width:8, height:8, background:'var(--accent)',
        borderRadius:'50%', pointerEvents:'none', zIndex:9999,
        transform:'translate(-50%,-50%)', mixBlendMode:'difference',
      }}/>
      <div ref={ringRef} style={{
        position:'fixed', width:32, height:32, border:'1px solid var(--accent)',
        borderRadius:'50%', pointerEvents:'none', zIndex:9998,
        transform:'translate(-50%,-50%)', opacity:.45,
        transition:'width .2s, height .2s',
      }}/>
    </>
  )
}

// ─── NAV ───────────────────────────────────────────────────────────────────────
const PAGES = ['home','features','howitworks','tracker','research','competitor','pricing','about']
const PAGE_LABELS = { home:'Home', features:'Features', howitworks:'How It Works', tracker:'Track Rank', research:'Keyword Research', competitor:'Competitor Analysis', pricing:'Pricing', about:'About' }

function Nav({ current, onNav, backendOk }) {
  return (
    <nav style={{
      position:'fixed', top:0, left:0, right:0, zIndex:100,
      padding:'18px 48px', display:'flex', alignItems:'center',
      justifyContent:'space-between', backdropFilter:'blur(24px)',
      background:'rgba(3,6,8,.75)', borderBottom:'1px solid var(--border)',
    }}>
      <div
        onClick={() => onNav('home')}
        style={{ fontFamily:'var(--font-head)', fontWeight:800, fontSize:'1.35rem',
          letterSpacing:'-1px', cursor:'pointer' }}
      >
        Fiverr<span style={{ color:'var(--accent)' }}>Rank</span>
      </div>

      <div style={{ display:'flex', gap:28, alignItems:'center' }}>
        {PAGES.map(p => (
          <button key={p} onClick={() => onNav(p)} style={{
            background:'none', border:'none', cursor:'pointer',
            fontFamily:'var(--font-mono)', fontSize:'.78rem', letterSpacing:'.5px',
            color: current === p ? 'var(--accent)' : 'var(--muted)',
            transition:'color .2s', padding:'4px 0',
          }}>
            {PAGE_LABELS[p]}
          </button>
        ))}
      </div>

      <button onClick={() => onNav('tracker')} style={{
        background:'var(--accent)', color:'#030608', padding:'10px 22px',
        borderRadius:4, fontFamily:'var(--font-mono)', fontSize:'.78rem',
        fontWeight:500, cursor:'pointer', border:'none', letterSpacing:'.5px',
        transition:'transform .2s, box-shadow .2s',
      }}
        onMouseEnter={e => { e.target.style.transform='translateY(-2px)'; e.target.style.boxShadow='0 8px 28px rgba(0,229,195,.3)' }}
        onMouseLeave={e => { e.target.style.transform=''; e.target.style.boxShadow='' }}
      >
        {backendOk === false ? '⚠ Server Offline' : 'Track Now →'}
      </button>
    </nav>
  )
}

// ─── HOME PAGE ─────────────────────────────────────────────────────────────────
function HomePage({ onNav }) {
  return (
    <div style={{ minHeight:'100vh', padding:'130px 48px 80px', position:'relative', zIndex:2 }}>
      <div style={{ maxWidth:1100, margin:'0 auto', position:'relative' }}>

        {/* Tag */}
        <div style={{
          display:'inline-flex', alignItems:'center', gap:8,
          background:'rgba(0,229,195,.06)', border:'1px solid rgba(0,229,195,.2)',
          padding:'6px 16px', borderRadius:100, fontFamily:'var(--font-mono)',
          fontSize:'.7rem', color:'var(--accent)', letterSpacing:'2px',
          textTransform:'uppercase', marginBottom:32,
          animation:'fadeIn .6s ease forwards',
        }}>
          <span style={{ width:6, height:6, background:'var(--accent)', borderRadius:'50%', animation:'pulse 2s infinite', display:'inline-block' }}/>
          AI-Powered Fiverr Rank Tracker
        </div>

        {/* Headline */}
        <h1 style={{
          fontFamily:'var(--font-head)', fontSize:'clamp(3.2rem,7.5vw,7rem)',
          fontWeight:800, lineHeight:.92, letterSpacing:'-4px', marginBottom:28,
        }}>
          {['Know Your', 'Fiverr Rank.', 'Dominate It.'].map((line, i) => (
            <div key={i} style={{ overflow:'hidden' }}>
              <span style={{
                display:'block',
                color: i === 1 ? 'var(--accent)' : 'var(--text)',
                animation:`slideUp .9s cubic-bezier(.16,1,.3,1) ${i*.12}s both`,
              }}>
                {line}
              </span>
            </div>
          ))}
        </h1>

        {/* Sub */}
        <p style={{
          fontSize:'1.05rem', color:'var(--muted)', maxWidth:520, lineHeight:1.75,
          marginBottom:44, animation:'fadeIn .8s .5s both',
        }}>
          Track exactly where your Fiverr gig appears in search results.
          Page number, position, global rank — powered by Playwright stealth scraping.
        </p>

        {/* CTAs */}
        <div style={{ display:'flex', gap:14, flexWrap:'wrap', animation:'fadeIn .8s .7s both' }}>
          <Btn onClick={() => onNav('tracker')} solid>Track My Gig Now</Btn>
          <Btn onClick={() => onNav('howitworks')}>How It Works</Btn>
        </div>

        {/* Stats */}
        <div style={{
          display:'flex', gap:52, marginTop:72, paddingTop:48,
          borderTop:'1px solid var(--border)',
          animation:'fadeIn .8s .9s both',
        }}>
          {[['10+','Pages Scanned'],['48×','Gigs Per Page'],['100%','DOM Order Accurate'],['0$','API Cost']].map(([n,l]) => (
            <div key={l}>
              <div style={{ fontFamily:'var(--font-head)', fontSize:'2.8rem', fontWeight:800, lineHeight:1 }}>
                <span style={{ color:'var(--accent)' }}>{n}</span>
              </div>
              <div style={{ fontFamily:'var(--font-mono)', fontSize:'.68rem', color:'var(--muted)', letterSpacing:'2px', textTransform:'uppercase', marginTop:6 }}>{l}</div>
            </div>
          ))}
        </div>

        {/* Floating cards */}
        <div style={{ position:'absolute', right:0, top:0, width:340 }}>
          {[['#6','full-stack-web-app','Page 1 · #6'],['#14','responsive-landing-page','Page 1 · #14'],['#28','wordpress-optimization','Page 2 · #4']].map(([rank,slug,badge], i) => (
            <div key={i} style={{
              background:'var(--card)', border:'1px solid var(--border)',
              borderRadius:12, padding:20, marginBottom:14,
              backdropFilter:'blur(20px)',
              animation:`fadeInLeft .7s cubic-bezier(.16,1,.3,1) ${.3+i*.15}s both`,
            }}>
              <div style={{ fontFamily:'var(--font-head)', fontSize:'2.6rem', fontWeight:800, color:'var(--accent)', lineHeight:1 }}>{rank}</div>
              <div style={{ fontFamily:'var(--font-mono)', fontSize:'.78rem', color:'var(--muted)', marginTop:4 }}>{slug}</div>
              <div style={{
                display:'inline-block', background:'rgba(0,229,195,.08)',
                color:'var(--accent)', padding:'3px 10px', borderRadius:100,
                fontSize:'.68rem', fontFamily:'var(--font-mono)', marginTop:8,
                border:'1px solid rgba(0,229,195,.2)',
              }}>{badge}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ─── FEATURES PAGE ─────────────────────────────────────────────────────────────
const FEATURES = [
  { icon:'🎯', title:'Exact Position Tracking', desc:'Get precise global rank, page number, and on-page index. Not approximate — exact DOM order as Fiverr renders it visually.' },
  { icon:'🥷', title:'Stealth Scraping', desc:'Playwright with advanced anti-detection. Spoofs WebGL, navigator.plugins, language headers and browser fingerprint.' },
  { icon:'🔄', title:'CAPTCHA-Aware', desc:'When Cloudflare challenges appear, the script pauses and waits for you to solve. No more auto-exits mid-scan.' },
  { icon:'📊', title:'Multi-Page Deep Scan', desc:'Scans up to 10+ pages with human-like scrolling and random delays between requests to avoid rate limiting.' },
  { icon:'⚡', title:'DOM-Order Accurate', desc:'Uses CSS selector priority to find gig containers first. Position 6 means 6th on the page — exactly as a buyer sees it.' },
  { icon:'🔗', title:'Real-Time Log Stream', desc:'Live SSE logs streamed from Python backend to React frontend. Watch every URL being scanned in real time.' },
  { icon:'🐛', title:'Debug Mode', desc:'Saves debug_page.html when something goes wrong. Open in browser to inspect exactly what Fiverr returned.' },
  { icon:'🖥️', title:'Full-Stack Architecture', desc:'Flask REST API + SSE streaming + Playwright backend. React frontend talks to Python scraper via HTTP.' },
  { icon:'🚀', title:'Zero API Cost', desc:'No paid APIs. No third-party services. Pure browser automation — your computer, your scraper, your data.' },
]

function FeaturesPage() {
  return (
    <div style={{ minHeight:'100vh', padding:'130px 48px 80px', position:'relative', zIndex:2 }}>
      <SectionHeader tag="What We Offer" title={<>Everything to <em style={{color:'var(--accent)',fontStyle:'normal'}}>Rank Higher</em></>} />
      <div style={{
        display:'grid', gridTemplateColumns:'repeat(3,1fr)',
        gap:2, maxWidth:1100, margin:'0 auto',
        background:'var(--border)',
      }}>
        {FEATURES.map((f, i) => (
          <div key={i} style={{
            background:'var(--bg2)', padding:36,
            transition:'background .25s',
            animation:`fadeIn .5s ${i*.06}s both`,
          }}
            onMouseEnter={e => e.currentTarget.style.background='var(--bg3)'}
            onMouseLeave={e => e.currentTarget.style.background='var(--bg2)'}
          >
            <div style={{
              width:44, height:44, borderRadius:8,
              background:'rgba(0,229,195,.07)', border:'1px solid rgba(0,229,195,.15)',
              display:'flex', alignItems:'center', justifyContent:'center',
              fontSize:20, marginBottom:20,
            }}>{f.icon}</div>
            <h3 style={{ fontFamily:'var(--font-head)', fontSize:'1.15rem', fontWeight:700, marginBottom:10, letterSpacing:'-.3px' }}>{f.title}</h3>
            <p style={{ color:'var(--muted)', fontSize:'.875rem', lineHeight:1.7 }}>{f.desc}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── HOW IT WORKS ──────────────────────────────────────────────────────────────
const STEPS = [
  { title:'Enter Your Gig URL', desc:'Paste your full Fiverr gig URL. Query params are auto-stripped — only the clean path is used for matching.' },
  { title:'Enter Search Keyword', desc:'Type the exact keyword buyers use. "website development react", "logo design", "video editing" etc.' },
  { title:'Stealth Browser Launches', desc:'Playwright opens Chromium with full anti-detection. Visits Fiverr homepage first to warm up cookies and session.' },
  { title:'Pages Scanned in Order', desc:'Each search page is loaded, scrolled naturally to trigger lazy-loaded gigs, then URLs extracted in visual DOM order.' },
  { title:'CAPTCHA? No Problem', desc:'If Cloudflare challenges appear, click "CAPTCHA Solved" in the UI after completing it. Scan resumes automatically.' },
  { title:'Your Rank Revealed', desc:'The moment your gig URL matches, the scan stops and reports exact global rank, page, and position on that page.' },
]

function HowItWorksPage() {
  return (
    <div style={{ minHeight:'100vh', padding:'130px 48px 80px', position:'relative', zIndex:2 }}>
      <SectionHeader tag="The Process" title={<>How <em style={{color:'var(--accent)',fontStyle:'normal'}}>FiverrRank</em> Works</>} />
      <div style={{ maxWidth:800, margin:'0 auto' }}>
        {STEPS.map((s, i) => (
          <div key={i} style={{ display:'flex', gap:28, marginBottom:44, animation:`fadeIn .5s ${i*.1}s both` }}>
            <div style={{
              fontFamily:'var(--font-head)', fontSize:'3.5rem', fontWeight:800,
              color:'rgba(0,229,195,.12)', lineHeight:1, minWidth:76, textAlign:'right',
            }}>
              {String(i+1).padStart(2,'0')}
            </div>
            <div style={{ borderLeft:'1px solid var(--border)', paddingLeft:28 }}>
              <h3 style={{ fontFamily:'var(--font-head)', fontSize:'1.3rem', fontWeight:700, marginBottom:8, letterSpacing:'-.3px' }}>{s.title}</h3>
              <p style={{ color:'var(--muted)', lineHeight:1.75 }}>{s.desc}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── TRACKER PAGE ──────────────────────────────────────────────────────────────
function TrackerPage({ backendOk }) {
  const [gigUrl, setGigUrl]     = useState('')
  const [keyword, setKeyword]   = useState('')
  const [maxPages, setMaxPages] = useState(10)
  const [scanId, setScanId]     = useState(null)
  const [status, setStatus]     = useState('idle') // idle|running|captcha|done|error
  const [logs, setLogs]         = useState([])
  const [result, setResult]     = useState(null)
  const [errMsg, setErrMsg]     = useState('')
  const logRef = useRef(null)
  const stopStream = useRef(null)

  const addLog = useCallback((msg, level='info') => {
    setLogs(prev => [...prev, { msg, level, ts: new Date().toLocaleTimeString() }])
  }, [])

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight
  }, [logs])

  const handleStart = async () => {
    if (!gigUrl.trim() || !keyword.trim()) return
    setLogs([]); setResult(null); setErrMsg(''); setStatus('running')

    const data = await startScan({ keyword: keyword.trim(), gig_url: gigUrl.trim(), max_pages: maxPages })
    if (data.error) { setErrMsg(data.error); setStatus('error'); return }

    setScanId(data.scan_id)
    addLog(`Scan started (ID: ${data.scan_id.slice(0,8)}...)`, 'success')

    stopStream.current = streamLogs(
      data.scan_id,
      (event) => {
        if (event.type === 'log') {
          addLog(event.msg, event.level)
          if (event.level === 'warn' && event.msg.toLowerCase().includes('captcha')) {
            setStatus('captcha')
          }
        }
        if (event.type === 'done') { setResult(event.result); setStatus('done') }
        if (event.type === 'error') { setErrMsg(event.msg); setStatus('error') }
      },
      () => { if (status === 'running') setStatus('done') }
    )
  }

  const handleCaptchaSolved = async () => {
    if (!scanId) return
    await signalCaptchaSolved(scanId)
    setStatus('running')
    addLog('CAPTCHA solved signal sent — resuming scan...', 'success')
  }

  const handleReset = () => {
    if (stopStream.current) stopStream.current()
    setStatus('idle'); setLogs([]); setResult(null); setScanId(null); setErrMsg('')
  }

  const isRunning = status === 'running' || status === 'captcha'

  return (
    <div style={{ minHeight:'100vh', padding:'130px 48px 80px', position:'relative', zIndex:2 }}>
      <div style={{ maxWidth:820, margin:'0 auto' }}>

        {/* Backend status banner */}
        {backendOk === false && (
          <div style={{
            background:'rgba(255,76,106,.08)', border:'1px solid rgba(255,76,106,.3)',
            borderRadius:10, padding:'16px 24px', marginBottom:28,
            fontFamily:'var(--font-mono)', fontSize:'.78rem', color:'#ff4c6a',
          }}>
            ⚠ Backend server offline. Start it with: <code style={{color:'var(--accent)'}}>python server.py</code>
          </div>
        )}

        <div style={{
          background:'var(--card)', border:'1px solid var(--border)',
          borderRadius:16, padding:48, backdropFilter:'blur(24px)',
        }}>
          <div style={{ fontFamily:'var(--font-head)', fontSize:'2rem', fontWeight:800, letterSpacing:'-1px', marginBottom:6 }}>Track Your Rank</div>
          <div style={{ fontFamily:'var(--font-mono)', fontSize:'.75rem', color:'var(--muted)', marginBottom:36, letterSpacing:'1px' }}>
            // python backend connected via SSE streaming
          </div>

          {/* Inputs */}
          <Field label="Your Fiverr Gig URL" value={gigUrl} onChange={setGigUrl}
            placeholder="https://www.fiverr.com/username/your-gig-title" disabled={isRunning} />
          <Field label="Search Keyword" value={keyword} onChange={setKeyword}
            placeholder="e.g. website development react" disabled={isRunning} />

          <div style={{ display:'flex', gap:16, alignItems:'flex-end', marginBottom:28 }}>
            <div style={{ flex:1 }}>
              <label style={labelStyle}>Max Pages</label>
              <input type="number" min={1} max={20} value={maxPages}
                onChange={e => setMaxPages(Number(e.target.value))}
                disabled={isRunning}
                style={{ ...inputStyle, width:110 }} />
            </div>
            <div style={{ fontFamily:'var(--font-mono)', fontSize:'.72rem', color:'var(--muted)' }}>
              ~{maxPages * 48} gigs max
            </div>
          </div>

          {/* Action buttons */}
          <div style={{ display:'flex', gap:12 }}>
            {status === 'idle' || status === 'done' || status === 'error' ? (
              <button onClick={handleStart} disabled={!gigUrl.trim() || !keyword.trim() || backendOk === false}
                style={{
                  flex:1, background:'var(--accent)', color:'#030608', padding:18,
                  borderRadius:8, fontFamily:'var(--font-head)', fontSize:'1rem',
                  fontWeight:700, cursor:'pointer', border:'none', letterSpacing:'1px',
                  transition:'all .2s', opacity: (!gigUrl.trim()||!keyword.trim()||backendOk===false) ? .4 : 1,
                }}
                onMouseEnter={e => { if(!e.target.disabled){e.target.style.transform='translateY(-2px)';e.target.style.boxShadow='0 12px 36px rgba(0,229,195,.3)'}}}
                onMouseLeave={e => { e.target.style.transform='';e.target.style.boxShadow=''}}
              >
                ▶ START SCAN
              </button>
            ) : (
              <button onClick={handleReset} style={{
                flex:1, background:'rgba(255,76,106,.1)', color:'var(--accent2)',
                padding:18, borderRadius:8, fontFamily:'var(--font-head)',
                fontSize:'1rem', fontWeight:700, cursor:'pointer',
                border:'1px solid rgba(255,76,106,.3)', letterSpacing:'1px',
              }}>
                ✕ STOP SCAN
              </button>
            )}

            {status === 'captcha' && (
              <button onClick={handleCaptchaSolved} style={{
                flex:1, background:'rgba(255,209,102,.1)', color:'var(--accent3)',
                padding:18, borderRadius:8, fontFamily:'var(--font-head)',
                fontSize:'1rem', fontWeight:700, cursor:'pointer',
                border:'1px solid rgba(255,209,102,.3)', letterSpacing:'1px',
                animation:'glow .8s ease infinite',
              }}>
                ✓ CAPTCHA SOLVED
              </button>
            )}
          </div>

          {/* Status indicator */}
          {isRunning && (
            <div style={{ display:'flex', alignItems:'center', gap:10, marginTop:20,
              fontFamily:'var(--font-mono)', fontSize:'.75rem', color:'var(--muted)' }}>
              <div style={{
                width:10, height:10, borderRadius:'50%',
                border:'2px solid var(--accent)', borderTopColor:'transparent',
                animation:'spin .7s linear infinite',
              }}/>
              {status === 'captcha'
                ? 'Waiting for CAPTCHA solution — solve in browser then click button above'
                : 'Scanning Fiverr pages...'}
            </div>
          )}

          {/* CAPTCHA banner */}
          {status === 'captcha' && (
            <div style={{
              marginTop:20, background:'rgba(255,209,102,.06)',
              border:'1px solid rgba(255,209,102,.25)', borderRadius:10, padding:20,
              fontFamily:'var(--font-mono)', fontSize:'.78rem',
            }}>
              <div style={{ color:'var(--accent3)', fontWeight:500, marginBottom:8 }}>⚠ CAPTCHA DETECTED</div>
              <div style={{ color:'var(--muted)' }}>
                1. Switch to the Chromium browser window<br/>
                2. Complete the human verification (hold button / solve puzzle)<br/>
                3. Come back here and click <strong style={{color:'var(--accent3)'}}>✓ CAPTCHA SOLVED</strong>
              </div>
            </div>
          )}

          {/* Error */}
          {errMsg && (
            <div style={{
              marginTop:20, background:'rgba(255,76,106,.07)',
              border:'1px solid rgba(255,76,106,.25)', borderRadius:10, padding:16,
              fontFamily:'var(--font-mono)', fontSize:'.78rem', color:'var(--accent2)',
            }}>
              ✗ {errMsg}
            </div>
          )}

          {/* Result */}
          {result && <ResultCard result={result} />}

          {/* Live log */}
          {logs.length > 0 && (
            <div ref={logRef} style={{
              marginTop:24, background:'rgba(0,0,0,.45)',
              border:'1px solid var(--border)', borderRadius:10,
              padding:'16px 20px', maxHeight:240, overflowY:'auto',
            }}>
              <div style={{ fontFamily:'var(--font-mono)', fontSize:'.68rem', color:'rgba(0,229,195,.4)', letterSpacing:'2px', marginBottom:10 }}>
                // LIVE LOG
              </div>
              {logs.map((l, i) => (
                <div key={i} style={{
                  fontFamily:'var(--font-mono)', fontSize:'.73rem', marginBottom:3,
                  color: l.level==='success' ? 'var(--accent)'
                       : l.level==='error'   ? 'var(--accent2)'
                       : l.level==='warn'    ? 'var(--accent3)'
                       : 'var(--muted)',
                }}>
                  <span style={{ color:'#333', marginRight:8 }}>{l.ts}</span>
                  {l.msg}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Setup guide */}
        <SetupGuide />
      </div>
    </div>
  )
}

function ResultCard({ result }) {
  return (
    <div style={{
      marginTop:28, background: result.found ? 'rgba(0,229,195,.04)' : 'rgba(255,76,106,.04)',
      border: `1px solid ${result.found ? 'rgba(0,229,195,.25)' : 'rgba(255,76,106,.25)'}`,
      borderRadius:12, padding:32, animation:'fadeIn .4s ease',
    }}>
      {result.found ? (
        <>
          <div style={{ display:'flex', alignItems:'baseline', gap:10, marginBottom:20 }}>
            <div style={{ fontFamily:'var(--font-head)', fontSize:'5.5rem', fontWeight:800, color:'var(--accent)', lineHeight:1 }}>
              #{result.position}
            </div>
            <div style={{ fontFamily:'var(--font-mono)', color:'var(--muted)', fontSize:'.8rem' }}>global rank</div>
          </div>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16, paddingTop:20, borderTop:'1px solid var(--border)' }}>
            {[['Page',result.page],['On Page',`#${result.pos_on_page}`],['Total Scanned',`${result.total} gigs`],['Keyword',result.keyword]].map(([k,v]) => (
              <div key={k}>
                <div style={{ fontFamily:'var(--font-mono)', fontSize:'.68rem', color:'var(--muted)', letterSpacing:'1px', textTransform:'uppercase', marginBottom:4 }}>{k}</div>
                <div style={{ fontWeight:700, fontSize:'1.05rem', wordBreak:'break-all' }}>{v}</div>
              </div>
            ))}
          </div>
          <div style={{ marginTop:16, paddingTop:16, borderTop:'1px solid var(--border)' }}>
            <div style={{ fontFamily:'var(--font-mono)', fontSize:'.68rem', color:'var(--muted)', letterSpacing:'1px', marginBottom:4 }}>MATCHED URL</div>
            <div style={{ fontFamily:'var(--font-mono)', fontSize:'.75rem', color:'var(--accent)', wordBreak:'break-all' }}>{result.matched_url}</div>
          </div>
        </>
      ) : (
        <div>
          <div style={{ fontFamily:'var(--font-head)', fontSize:'1.5rem', fontWeight:700, color:'var(--accent2)', marginBottom:12 }}>
            Gig Not Found
          </div>
          <div style={{ color:'var(--muted)', fontSize:'.9rem', lineHeight:1.7 }}>
            Scanned <strong style={{color:'var(--text)'}}>{result.total} gigs</strong> across pages.
            Your gig was not found. Try a different keyword or increase Max Pages.
          </div>
        </div>
      )}
    </div>
  )
}

function SetupGuide() {
  return (
    <div style={{
      marginTop:28, background:'rgba(0,0,0,.4)',
      border:'1px solid var(--border)', borderRadius:12, padding:28,
    }}>
      <div style={{ fontFamily:'var(--font-mono)', fontSize:'.68rem', color:'var(--accent)', letterSpacing:'2px', marginBottom:16 }}>
        // QUICK SETUP
      </div>
      <pre style={{
        fontFamily:'var(--font-mono)', fontSize:'.78rem', color:'var(--muted)',
        lineHeight:2, whiteSpace:'pre-wrap',
      }}>{`# 1. Install dependencies
pip install playwright playwright-stealth flask flask-cors
playwright install chromium

# 2. Start backend (in /backend folder)
python server.py

# 3. Start frontend (in /frontend folder)
npm install && npm run dev

# 4. Open http://localhost:3000`}</pre>
    </div>
  )
}

// ─── PRICING PAGE ──────────────────────────────────────────────────────────────
const PLANS = [
  {
    name:'Starter', price:'0', period:'forever free', featured:false,
    features:[
      { text:'Python script download', on:true },
      { text:'Up to 10 pages scan', on:true },
      { text:'Single gig tracking', on:true },
      { text:'CAPTCHA-aware mode', on:true },
      { text:'Scheduled auto-scans', on:false },
      { text:'Rank history graph', on:false },
      { text:'Multi-gig tracking', on:false },
    ],
    btn:'Download Free', btnStyle:'outline',
  },
  {
    name:'Pro', price:'19', period:'per month', featured:true,
    features:[
      { text:'Everything in Starter', on:true },
      { text:'Scheduled auto-scans', on:true },
      { text:'Rank history graphs', on:true },
      { text:'Up to 50 gig tracking', on:true },
      { text:'Email alerts on rank change', on:true },
      { text:'CSV export', on:true },
      { text:'Team access', on:false },
    ],
    btn:'Get Pro →', btnStyle:'solid',
  },
  {
    name:'Agency', price:'49', period:'per month', featured:false,
    features:[
      { text:'Everything in Pro', on:true },
      { text:'Unlimited gig tracking', on:true },
      { text:'Team access (5 seats)', on:true },
      { text:'API access', on:true },
      { text:'Priority support', on:true },
      { text:'White-label reports', on:true },
      { text:'Custom scan schedule', on:true },
    ],
    btn:'Contact Us', btnStyle:'outline',
  },
]

function PricingPage() {
  return (
    <div style={{ minHeight:'100vh', padding:'130px 48px 80px', position:'relative', zIndex:2 }}>
      <SectionHeader tag="Simple Pricing" title={<>One Tool. <em style={{color:'var(--accent)',fontStyle:'normal'}}>Zero Fluff.</em></>} />
      <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:24, maxWidth:1000, margin:'0 auto' }}>
        {PLANS.map((plan, i) => (
          <div key={i} style={{
            background:'var(--card)', border:`1px solid ${plan.featured ? 'var(--accent)' : 'var(--border)'}`,
            borderRadius:16, padding:36, position:'relative', overflow:'hidden',
            transition:'transform .2s',
            animation:`fadeIn .5s ${i*.1}s both`,
            boxShadow: plan.featured ? '0 0 40px rgba(0,229,195,.1)' : 'none',
          }}
            onMouseEnter={e => e.currentTarget.style.transform='translateY(-4px)'}
            onMouseLeave={e => e.currentTarget.style.transform=''}
          >
            {plan.featured && (
              <div style={{
                position:'absolute', top:20, right:-30, background:'var(--accent)',
                color:'#030608', fontFamily:'var(--font-mono)', fontSize:'.62rem',
                fontWeight:500, letterSpacing:'2px', padding:'4px 44px',
                transform:'rotate(45deg)',
              }}>POPULAR</div>
            )}
            <div style={{ fontFamily:'var(--font-mono)', fontSize:'.68rem', color:'var(--muted)', letterSpacing:'2px', textTransform:'uppercase', marginBottom:12 }}>{plan.name}</div>
            <div style={{ fontFamily:'var(--font-head)', fontSize:'3rem', fontWeight:800, letterSpacing:'-2px', lineHeight:1 }}>
              <sup style={{ fontSize:'1.2rem', verticalAlign:'top', marginTop:8, color:'var(--muted)', display:'inline-block' }}>$</sup>
              {plan.price}
            </div>
            <div style={{ fontFamily:'var(--font-mono)', fontSize:'.75rem', color:'var(--muted)', marginTop:4, marginBottom:28 }}>{plan.period}</div>
            <ul style={{ listStyle:'none', marginBottom:28 }}>
              {plan.features.map((f, j) => (
                <li key={j} style={{
                  fontSize:'.875rem', color: f.on ? 'var(--text)' : 'var(--muted)',
                  padding:'8px 0', borderBottom:'1px solid var(--border)',
                  display:'flex', alignItems:'center', gap:10,
                }}>
                  <span style={{
                    width:6, height:6, borderRadius:'50%',
                    background: f.on ? 'var(--accent)' : 'rgba(107,138,148,.3)',
                    flexShrink:0,
                  }}/>
                  {f.text}
                </li>
              ))}
            </ul>
            <button style={{
              width:'100%', padding:14, borderRadius:6,
              fontFamily:'var(--font-mono)', fontSize:'.78rem', cursor:'pointer',
              letterSpacing:'.5px', transition:'all .2s',
              background: plan.btnStyle==='solid' ? 'var(--accent)' : 'transparent',
              color: plan.btnStyle==='solid' ? '#030608' : 'var(--text)',
              border: plan.btnStyle==='solid' ? 'none' : '1px solid var(--border)',
            }}
              onMouseEnter={e => {
                if(plan.btnStyle==='solid'){e.target.style.boxShadow='0 8px 28px rgba(0,229,195,.3)';e.target.style.transform='translateY(-1px)'}
                else{e.target.style.borderColor='var(--accent)';e.target.style.color='var(--accent)'}
              }}
              onMouseLeave={e => {
                e.target.style.boxShadow='';e.target.style.transform='';
                e.target.style.borderColor='var(--border)';e.target.style.color=plan.btnStyle==='solid'?'#030608':'var(--text)'
              }}
            >
              {plan.btn}
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── ABOUT PAGE ────────────────────────────────────────────────────────────────
function AboutPage() {
  const arch = [
    ['User Input', 'URL normalizer · Slug extractor · Keyword parser'],
    ['React Frontend', 'Vite + React · SSE streaming · Real-time logs'],
    ['Flask API', 'REST endpoints · CORS · SSE /api/stream · Threading'],
    ['Playwright Scraper', 'Stealth mode · Human scroll · CAPTCHA wait · DOM extractor'],
    ['Fiverr Search', 'Real browser · Cloudflare bypass · DOM-order gig URLs'],
  ]

  return (
    <div style={{ minHeight:'100vh', padding:'130px 48px 80px', position:'relative', zIndex:2 }}>
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:64, maxWidth:1100, margin:'0 auto', alignItems:'start' }}>

        <div>
          <div style={{ fontFamily:'var(--font-mono)', fontSize:'.7rem', color:'var(--accent)', letterSpacing:'3px', textTransform:'uppercase', marginBottom:16 }}>About</div>
          <h2 style={{ fontFamily:'var(--font-head)', fontSize:'clamp(2rem,3.5vw,3rem)', fontWeight:800, letterSpacing:'-2px', lineHeight:1.1, marginBottom:24 }}>
            Built for Sellers Who<br/><em style={{ color:'var(--accent)', fontStyle:'normal' }}>Hate Guessing</em>
          </h2>
          <p style={{ color:'var(--muted)', lineHeight:1.8, marginBottom:18 }}>
            FiverrRank was built out of frustration. Sellers spend hours optimizing gig titles and tags, but have no idea where they actually rank. This tool fixes that.
          </p>
          <p style={{ color:'var(--muted)', lineHeight:1.8, marginBottom:18 }}>
            It uses Playwright — the same browser automation used by professional QA engineers — with advanced stealth techniques to bypass Cloudflare and extract real, ordered search results.
          </p>
          <p style={{ color:'var(--muted)', lineHeight:1.8, marginBottom:32 }}>
            Full-stack architecture: React frontend communicates with a Flask API backend via Server-Sent Events (SSE), streaming live logs as Playwright scrapes each page.
          </p>
          <div style={{ display:'flex', flexWrap:'wrap', gap:10 }}>
            {['Python 3.12','Playwright','playwright-stealth','Flask','Flask-CORS','React 18','Vite','SSE Streaming','DOM Scraping','Chromium'].map(t => (
              <span key={t} style={{
                background:'rgba(255,255,255,.03)', border:'1px solid var(--border)',
                padding:'5px 12px', borderRadius:100, fontFamily:'var(--font-mono)',
                fontSize:'.68rem', color:'var(--muted)',
              }}>{t}</span>
            ))}
          </div>
        </div>

        <div style={{ background:'var(--card)', border:'1px solid var(--border)', borderRadius:16, padding:36, backdropFilter:'blur(20px)' }}>
          <div style={{ fontFamily:'var(--font-mono)', fontSize:'.68rem', color:'var(--accent)', letterSpacing:'2px', marginBottom:24 }}>// ARCHITECTURE</div>
          <div style={{ display:'flex', flexDirection:'column', gap:4 }}>
            {arch.map(([title, sub], i) => (
              <div key={i}>
                <div style={{
                  background:'rgba(0,229,195,.05)', border:'1px solid rgba(0,229,195,.13)',
                  borderRadius:8, padding:'14px 18px',
                }}>
                  <div style={{ fontSize:'.85rem', fontWeight:700, marginBottom:3 }}>{title}</div>
                  <div style={{ fontFamily:'var(--font-mono)', fontSize:'.7rem', color:'var(--muted)' }}>{sub}</div>
                </div>
                {i < arch.length - 1 && (
                  <div style={{ textAlign:'center', color:'var(--accent)', fontSize:'.85rem', padding:'4px 0' }}>↓</div>
                )}
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  )
}

// ─── SHARED COMPONENTS ─────────────────────────────────────────────────────────
function SectionHeader({ tag, title }) {
  return (
    <div style={{ textAlign:'center', marginBottom:60 }}>
      <div style={{ fontFamily:'var(--font-mono)', fontSize:'.7rem', color:'var(--accent)', letterSpacing:'3px', textTransform:'uppercase', marginBottom:16 }}>{tag}</div>
      <h2 style={{ fontFamily:'var(--font-head)', fontSize:'clamp(2.2rem,4.5vw,3.8rem)', fontWeight:800, letterSpacing:'-2px', lineHeight:1.05 }}>{title}</h2>
    </div>
  )
}

function Btn({ children, onClick, solid }) {
  return (
    <button onClick={onClick} style={{
      background: solid ? 'var(--accent)' : 'transparent',
      color: solid ? '#030608' : 'var(--text)',
      padding:'16px 34px', borderRadius:4,
      fontFamily:'var(--font-mono)', fontSize:'.875rem',
      cursor:'pointer', fontWeight: solid ? 500 : 400,
      border: solid ? 'none' : '1px solid rgba(255,255,255,.15)',
      transition:'all .2s', letterSpacing:'.5px',
    }}
      onMouseEnter={e => {
        if(solid){e.target.style.transform='translateY(-3px)';e.target.style.boxShadow='0 12px 36px rgba(0,229,195,.3)'}
        else{e.target.style.borderColor='var(--accent)';e.target.style.color='var(--accent)'}
      }}
      onMouseLeave={e => {
        e.target.style.transform='';e.target.style.boxShadow='';
        e.target.style.borderColor='rgba(255,255,255,.15)';
        if(!solid) e.target.style.color='var(--text)'
      }}
    >{children}</button>
  )
}

const labelStyle = {
  display:'block', fontFamily:'var(--font-mono)', fontSize:'.68rem',
  color:'var(--accent)', letterSpacing:'2px', textTransform:'uppercase', marginBottom:8,
}
const inputStyle = {
  width:'100%', background:'rgba(255,255,255,.03)', border:'1px solid rgba(0,229,195,.15)',
  borderRadius:8, padding:'13px 16px', color:'var(--text)', fontFamily:'var(--font-mono)',
  fontSize:'.875rem', outline:'none',
}

function Field({ label, value, onChange, placeholder, disabled, type='text' }) {
  const [focused, setFocused] = useState(false)
  return (
    <div style={{ marginBottom:22 }}>
      <label style={labelStyle}>{label}</label>
      <input
        type={type} value={value} placeholder={placeholder} disabled={disabled}
        onChange={e => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{
          ...inputStyle,
          borderColor: focused ? 'var(--accent)' : 'rgba(0,229,195,.15)',
          opacity: disabled ? .5 : 1,
        }}
      />
    </div>
  )
}

// ─── FOOTER ────────────────────────────────────────────────────────────────────
function Footer({ onNav }) {
  return (
    <footer style={{
      background:'var(--bg2)', borderTop:'1px solid var(--border)',
      padding:'48px', textAlign:'center', position:'relative', zIndex:2,
    }}>
      <div style={{ fontFamily:'var(--font-head)', fontWeight:800, fontSize:'1.5rem', letterSpacing:'-1px', marginBottom:12 }}>
        Fiverr<span style={{ color:'var(--accent)' }}>Rank</span>
      </div>
      <div style={{ display:'flex', gap:24, justifyContent:'center', marginBottom:20 }}>
        {PAGES.map(p => (
          <button key={p} onClick={() => onNav(p)} style={{
            background:'none', border:'none', cursor:'pointer',
            fontFamily:'var(--font-mono)', fontSize:'.72rem', color:'var(--muted)',
            letterSpacing:'.5px', transition:'color .2s',
          }}
            onMouseEnter={e => e.target.style.color='var(--accent)'}
            onMouseLeave={e => e.target.style.color='var(--muted)'}
          >
            {PAGE_LABELS[p]}
          </button>
        ))}
      </div>
      <p style={{ fontFamily:'var(--font-mono)', fontSize:'.7rem', color:'var(--muted)', letterSpacing:'1px' }}>
        Built with Playwright + Flask + React · Open Source · For Fiverr Sellers
      </p>
    </footer>
  )
}


// ─── KEYWORD RESEARCH PAGE ─────────────────────────────────────────────────
function ResearchPage({ backendOk }) {
  const [input, setInput]       = useState('')
  const [scanId, setScanId]     = useState(null)
  const [status, setStatus]     = useState('idle')
  const [logs, setLogs]         = useState([])
  const [results, setResults]   = useState([])
  const [errMsg, setErrMsg]     = useState('')
  const [sortCol, setSortCol]   = useState('competition')
  const [sortDir, setSortDir]   = useState('asc')
  const stopStream = useRef(null)

  const addLog = useCallback((msg, level='info') => {
    setLogs(p => [...p, { msg, level, ts: new Date().toLocaleTimeString() }])
  }, [])

  const parseKeywords = (text) => {
    return text
      .split(/[\n,]+/)
      .map(k => k.trim())
      .filter(k => k.length > 0)
  }

  const handleStart = async () => {
    const keywords = parseKeywords(input)
    if (!keywords.length) return
    setLogs([]); setResults([]); setErrMsg(''); setStatus('running')

    const data = await startResearch({ keywords })
    if (data.error) { setErrMsg(data.error); setStatus('error'); return }

    setScanId(data.scan_id)
    addLog(`Research started — ${data.count} keywords`, 'success')

    stopStream.current = streamLogs(
      data.scan_id,
      (ev) => {
        if (ev.type === 'log') addLog(ev.msg, ev.level)
        if (ev.type === 'done') { setResults(ev.result || []); setStatus('done') }
        if (ev.type === 'error') { setErrMsg(ev.msg); setStatus('error') }
      },
      () => { if (status === 'running') setStatus('done') }
    )
  }

  const handleStop = () => {
    if (stopStream.current) stopStream.current()
    setStatus('idle')
  }

  // Export to CSV
  const handleExport = () => {
    if (!results.length) return
    const header = 'Keyword,Total Results,Competition'
    const rows = results.map(r =>
      `"${r.keyword}",${r.total_results ?? 'N/A'},${r.competition}`
    )
    const csv = [header, ...rows].join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href = url; a.download = 'keyword_research.csv'; a.click()
    URL.revokeObjectURL(url)
  }

  // Sort results
  const sorted = [...results].sort((a, b) => {
    let av, bv
    if (sortCol === 'keyword') { av = a.keyword; bv = b.keyword }
    else if (sortCol === 'total') { av = a.total_results ?? -1; bv = b.total_results ?? -1 }
    else {
      const order = { Low:0, Medium:1, High:2, Unknown:3 }
      av = order[a.competition] ?? 3; bv = order[b.competition] ?? 3
    }
    if (av < bv) return sortDir === 'asc' ? -1 : 1
    if (av > bv) return sortDir === 'asc' ? 1 : -1
    return 0
  })

  const toggleSort = (col) => {
    if (sortCol === col) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortCol(col); setSortDir('asc') }
  }

  const compColor = (c) => ({
    Low:    { bg:'rgba(0,229,195,.12)',    color:'var(--accent)',   border:'rgba(0,229,195,.3)' },
    Medium: { bg:'rgba(255,209,102,.12)', color:'var(--accent3)',  border:'rgba(255,209,102,.3)' },
    High:   { bg:'rgba(255,76,106,.12)',  color:'var(--accent2)',  border:'rgba(255,76,106,.3)' },
    Unknown:{ bg:'rgba(255,255,255,.05)', color:'var(--muted)',    border:'var(--border)' },
  }[c] || { bg:'rgba(255,255,255,.05)', color:'var(--muted)', border:'var(--border)' })

  const isRunning = status === 'running'
  const kwCount   = parseKeywords(input).length

  // Summary counts
  const low    = results.filter(r => r.competition === 'Low').length
  const medium = results.filter(r => r.competition === 'Medium').length
  const high   = results.filter(r => r.competition === 'High').length

  return (
    <div style={{ minHeight:'100vh', padding:'130px 48px 80px', position:'relative', zIndex:2 }}>
      <div style={{ maxWidth:900, margin:'0 auto' }}>

        {/* Header */}
        <div style={{ marginBottom:40 }}>
          <div style={{ fontFamily:'var(--font-mono)', fontSize:'.7rem', color:'var(--accent)', letterSpacing:'3px', textTransform:'uppercase', marginBottom:12 }}>
            New Feature
          </div>
          <h1 style={{ fontFamily:'var(--font-head)', fontSize:'clamp(2rem,4vw,3.5rem)', fontWeight:800, letterSpacing:'-2px', lineHeight:1.05, marginBottom:16 }}>
            Keyword <em style={{ color:'var(--accent)', fontStyle:'normal' }}>Research</em>
          </h1>
          <p style={{ color:'var(--muted)', fontSize:'1rem', lineHeight:1.7, maxWidth:580 }}>
            1 ya 50 keywords daalo — har keyword ka Fiverr pe total results count milega.
            Competition automatically judge hogi: <span style={{ color:'var(--accent)' }}>Low</span> / <span style={{ color:'var(--accent3)' }}>Medium</span> / <span style={{ color:'var(--accent2)' }}>High</span>
          </p>
        </div>

        {backendOk === false && (
          <div style={{ background:'rgba(255,76,106,.08)', border:'1px solid rgba(255,76,106,.3)', borderRadius:10, padding:'14px 22px', marginBottom:24, fontFamily:'var(--font-mono)', fontSize:'.78rem', color:'#ff4c6a' }}>
            ⚠ Backend offline. Run: <code style={{ color:'var(--accent)' }}>python server.py</code>
          </div>
        )}

        {/* Competition legend */}
        <div style={{ display:'flex', gap:16, marginBottom:28, flexWrap:'wrap' }}>
          {[['Low','< 5,000','var(--accent)'],['Medium','5,000 – 15,000','var(--accent3)'],['High','> 15,000','var(--accent2)']].map(([label, range, color]) => (
            <div key={label} style={{ display:'flex', alignItems:'center', gap:8, fontFamily:'var(--font-mono)', fontSize:'.72rem' }}>
              <span style={{ width:10, height:10, borderRadius:'50%', background:color, display:'inline-block' }}/>
              <span style={{ color }}>{label}</span>
              <span style={{ color:'var(--muted)' }}>{range}</span>
            </div>
          ))}
        </div>

        <div style={{ background:'var(--card)', border:'1px solid var(--border)', borderRadius:16, padding:44, backdropFilter:'blur(24px)' }}>

          {/* Textarea */}
          <div style={{ marginBottom:22 }}>
            <label style={{ display:'block', fontFamily:'var(--font-mono)', fontSize:'.68rem', color:'var(--accent)', letterSpacing:'2px', textTransform:'uppercase', marginBottom:8 }}>
              KEYWORDS (comma ya new line se alag karo)
            </label>
            <textarea
              value={input}
              onChange={e => setInput(e.target.value)}
              disabled={isRunning}
              placeholder={"logo design\nweb development\nreact developer\nvideo editing\n..."}
              rows={8}
              style={{ width:'100%', background:'rgba(255,255,255,.03)', border:'1px solid rgba(0,229,195,.15)', borderRadius:8, padding:'13px 16px', color:'var(--text)', fontFamily:'var(--font-mono)', fontSize:'.85rem', outline:'none', resize:'vertical', opacity: isRunning ? .5 : 1 }}
            />
            <div style={{ fontFamily:'var(--font-mono)', fontSize:'.68rem', color:'var(--muted)', marginTop:6 }}>
              {kwCount} keyword{kwCount !== 1 ? 's' : ''} ready · max 100
            </div>
          </div>

          {/* Buttons */}
          <div style={{ display:'flex', gap:12 }}>
            {!isRunning ? (
              <button
                onClick={handleStart}
                disabled={!kwCount || backendOk === false}
                style={{ flex:1, background:'var(--accent)', color:'#030608', padding:16, borderRadius:8, fontFamily:'var(--font-head)', fontSize:'.95rem', fontWeight:700, cursor:'pointer', border:'none', letterSpacing:'1px', opacity:(!kwCount || backendOk === false) ? .4 : 1 }}
              >
                ▶ START RESEARCH
              </button>
            ) : (
              <button onClick={handleStop} style={{ flex:1, background:'rgba(255,76,106,.1)', color:'var(--accent2)', padding:16, borderRadius:8, fontFamily:'var(--font-head)', fontSize:'.95rem', fontWeight:700, cursor:'pointer', border:'1px solid rgba(255,76,106,.3)', letterSpacing:'1px' }}>
                ✕ STOP
              </button>
            )}
            {results.length > 0 && (
              <button onClick={handleExport} style={{ padding:'16px 24px', borderRadius:8, background:'rgba(0,229,195,.08)', color:'var(--accent)', border:'1px solid rgba(0,229,195,.2)', fontFamily:'var(--font-mono)', fontSize:'.8rem', cursor:'pointer', letterSpacing:'.5px' }}>
                ↓ Export CSV
              </button>
            )}
          </div>

          {errMsg && (
            <div style={{ marginTop:16, background:'rgba(255,76,106,.07)', border:'1px solid rgba(255,76,106,.25)', borderRadius:10, padding:14, fontFamily:'var(--font-mono)', fontSize:'.78rem', color:'var(--accent2)' }}>
              ✗ {errMsg}
            </div>
          )}

          {/* Summary */}
          {results.length > 0 && (
            <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:12, marginTop:28 }}>
              {[
                ['Total', results.length, 'var(--text)'],
                ['Low', low, 'var(--accent)'],
                ['Medium', medium, 'var(--accent3)'],
                ['High', high, 'var(--accent2)'],
              ].map(([label, val, color]) => (
                <div key={label} style={{ background:'rgba(0,229,195,.04)', border:'1px solid var(--border)', borderRadius:10, padding:'14px 16px' }}>
                  <div style={{ fontFamily:'var(--font-mono)', fontSize:'.65rem', color:'var(--muted)', letterSpacing:'1px', textTransform:'uppercase', marginBottom:6 }}>{label}</div>
                  <div style={{ fontFamily:'var(--font-head)', fontSize:'1.8rem', fontWeight:800, color, lineHeight:1 }}>{val}</div>
                </div>
              ))}
            </div>
          )}

          {/* Results Table */}
          {results.length > 0 && (
            <div style={{ marginTop:24 }}>
              <div style={{ background:'rgba(0,0,0,.35)', border:'1px solid var(--border)', borderRadius:12, overflow:'hidden' }}>
                {/* Table header */}
                <div style={{ display:'grid', gridTemplateColumns:'1fr 160px 130px', background:'rgba(0,229,195,.06)', padding:'10px 20px', borderBottom:'1px solid var(--border)' }}>
                  {[['keyword','Keyword'],['total','Total Results'],['competition','Competition']].map(([col, label]) => (
                    <div key={col} onClick={() => toggleSort(col)} style={{ fontFamily:'var(--font-mono)', fontSize:'.65rem', color: sortCol === col ? 'var(--accent)' : 'var(--muted)', letterSpacing:'2px', textTransform:'uppercase', cursor:'pointer', userSelect:'none' }}>
                      {label} {sortCol === col ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                    </div>
                  ))}
                </div>
                {/* Rows */}
                <div style={{ maxHeight:460, overflowY:'auto' }}>
                  {sorted.map((r, i) => {
                    const cc = compColor(r.competition)
                    return (
                      <div key={i} style={{ display:'grid', gridTemplateColumns:'1fr 160px 130px', padding:'12px 20px', borderBottom:'1px solid rgba(0,229,195,.04)', background: i%2===0 ? 'transparent' : 'rgba(255,255,255,.01)', transition:'background .15s' }}
                        onMouseEnter={e => e.currentTarget.style.background='rgba(0,229,195,.04)'}
                        onMouseLeave={e => e.currentTarget.style.background=i%2===0?'transparent':'rgba(255,255,255,.01)'}
                      >
                        <div style={{ fontFamily:'var(--font-mono)', fontSize:'.8rem', color:'var(--text)', paddingRight:12 }}>{r.keyword}</div>
                        <div style={{ fontFamily:'var(--font-head)', fontSize:'1rem', fontWeight:700, color:'var(--text)' }}>
                          {r.total_results != null ? r.total_results.toLocaleString() : <span style={{ color:'var(--muted)' }}>N/A</span>}
                        </div>
                        <div>
                          <span style={{ display:'inline-block', padding:'3px 14px', borderRadius:100, fontFamily:'var(--font-mono)', fontSize:'.7rem', fontWeight:500, background:cc.bg, color:cc.color, border:`1px solid ${cc.border}` }}>
                            {r.competition}
                          </span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Log */}
          {logs.length > 0 && (
            <div style={{ marginTop:20, background:'rgba(0,0,0,.45)', border:'1px solid var(--border)', borderRadius:10, padding:'14px 18px', maxHeight:200, overflowY:'auto' }}>
              <div style={{ fontFamily:'var(--font-mono)', fontSize:'.65rem', color:'rgba(0,229,195,.35)', letterSpacing:'2px', marginBottom:8 }}>// LIVE LOG</div>
              {logs.map((l, i) => (
                <div key={i} style={{ fontFamily:'var(--font-mono)', fontSize:'.72rem', marginBottom:2, color: l.level==='success'?'var(--accent)':l.level==='error'?'var(--accent2)':l.level==='warn'?'var(--accent3)':'var(--muted)' }}>
                  <span style={{ color:'#333', marginRight:8 }}>{l.ts}</span>{l.msg}
                </div>
              ))}
            </div>
          )}

        </div>
      </div>
    </div>
  )
}


// ─── COMPETITOR ANALYSIS PAGE ──────────────────────────────────────────────
function CompetitorPage({ backendOk }) {
  const [keyword, setKeyword]   = useState('')
  const [maxPages, setMaxPages] = useState(10)
  const [scanId, setScanId]     = useState(null)
  const [status, setStatus]     = useState('idle')
  const [logs, setLogs]         = useState([])
  const [result, setResult]     = useState(null)
  const [errMsg, setErrMsg]     = useState('')
  const [activeTab, setActiveTab] = useState('gigs')
  const stopStream = useRef(null)

  const addLog = useCallback((msg, level='info') => {
    setLogs(p => [...p, { msg, level, ts: new Date().toLocaleTimeString() }])
  }, [])

  const handleStart = async () => {
    if (!keyword.trim()) return
    setLogs([]); setResult(null); setErrMsg(''); setStatus('running')
    const data = await startCompetitor({ keyword: keyword.trim(), max_pages: maxPages })
    if (data.error) { setErrMsg(data.error); setStatus('error'); return }
    setScanId(data.scan_id)
    addLog(`Competitor analysis started...`, 'success')
    stopStream.current = streamLogs(data.scan_id,
      (ev) => {
        if (ev.type === 'log') addLog(ev.msg, ev.level)
        if (ev.type === 'done') { setResult(ev.result); setStatus('done') }
        if (ev.type === 'error') { setErrMsg(ev.msg); setStatus('error') }
      },
      () => {}
    )
  }

  const exportCSV = () => {
    if (!result?.gigs?.length) return
    const headers = ['Title','Basic Price','Standard Price','Premium Price','Orders','Tags']
    const rows = result.gigs.map(g => [
      `"${(g.title||'').replace(/"/g,'""')}"`,
      g.packages?.basic ?? '',
      g.packages?.standard ?? '',
      g.packages?.premium ?? '',
      g.orders ?? '',
      `"${(g.tags||[]).join(', ')}"`,
    ])
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href = url; a.download = `competitor_${keyword.replace(/\s+/g,'_')}.csv`; a.click()
    URL.revokeObjectURL(url)
  }

  const isRunning = status === 'running'
  const an = result?.analysis || {}
  const tabs = [
    { id:'gigs',     label:'All Gigs' },
    { id:'keywords', label:'Top Keywords' },
    { id:'pricing',  label:'Pricing Analysis' },
    { id:'titles',   label:'Best Titles' },
  ]

  return (
    <div style={{ minHeight:'100vh', padding:'130px 48px 80px', position:'relative', zIndex:2 }}>
      <div style={{ maxWidth:1100, margin:'0 auto' }}>

        {/* Header */}
        <div style={{ marginBottom:36 }}>
          <div style={{ fontFamily:'var(--font-mono)', fontSize:'.7rem', color:'var(--accent)', letterSpacing:'3px', textTransform:'uppercase', marginBottom:12 }}>
            Final Feature
          </div>
          <h1 style={{ fontFamily:'var(--font-head)', fontSize:'clamp(2rem,4vw,3.5rem)', fontWeight:800, letterSpacing:'-2px', lineHeight:1.05, marginBottom:14 }}>
            Competitor <em style={{ color:'var(--accent)', fontStyle:'normal' }}>Analysis</em>
          </h1>
          <p style={{ color:'var(--muted)', fontSize:'1rem', lineHeight:1.7, maxWidth:620 }}>
            Keyword daalo — top 10 pages ke saare competitors ka data scrape hoga. Title, tags, pricing, orders — sab kuch. End mein most common keywords, best pricing aur effective titles milenge.
          </p>
        </div>

        {backendOk === false && (
          <div style={{ background:'rgba(255,76,106,.08)', border:'1px solid rgba(255,76,106,.3)', borderRadius:10, padding:'14px 22px', marginBottom:20, fontFamily:'var(--font-mono)', fontSize:'.78rem', color:'#ff4c6a' }}>
            ⚠ Backend offline. Run: <code style={{ color:'var(--accent)' }}>python server.py</code>
          </div>
        )}

        <div style={{ background:'var(--card)', border:'1px solid var(--border)', borderRadius:16, padding:36, backdropFilter:'blur(24px)', marginBottom:24 }}>
          <div style={{ display:'flex', gap:16, alignItems:'flex-end', flexWrap:'wrap' }}>
            <div style={{ flex:1, minWidth:280 }}>
              <label style={{ display:'block', fontFamily:'var(--font-mono)', fontSize:'.68rem', color:'var(--accent)', letterSpacing:'2px', textTransform:'uppercase', marginBottom:8 }}>
                KEYWORD
              </label>
              <input value={keyword} onChange={e => setKeyword(e.target.value)}
                disabled={isRunning} placeholder="e.g. logo design, react developer"
                onKeyDown={e => e.key==='Enter' && !isRunning && handleStart()}
                style={{ width:'100%', background:'rgba(255,255,255,.03)', border:'1px solid rgba(0,229,195,.15)', borderRadius:8, padding:'13px 16px', color:'var(--text)', fontFamily:'var(--font-mono)', fontSize:'.875rem', outline:'none', opacity:isRunning?.5:1 }}/>
            </div>
            <div>
              <label style={{ display:'block', fontFamily:'var(--font-mono)', fontSize:'.68rem', color:'var(--accent)', letterSpacing:'2px', textTransform:'uppercase', marginBottom:8 }}>
                PAGES
              </label>
              <input type="number" min={1} max={10} value={maxPages}
                onChange={e => setMaxPages(Number(e.target.value))} disabled={isRunning}
                style={{ width:90, background:'rgba(255,255,255,.03)', border:'1px solid rgba(0,229,195,.15)', borderRadius:8, padding:'13px 16px', color:'var(--text)', fontFamily:'var(--font-mono)', fontSize:'.875rem', outline:'none', opacity:isRunning?.5:1 }}/>
            </div>
            <div style={{ display:'flex', gap:10 }}>
              {!isRunning ? (
                <button onClick={handleStart} disabled={!keyword.trim()||backendOk===false}
                  style={{ background:'var(--accent)', color:'#030608', padding:'13px 28px', borderRadius:8, fontFamily:'var(--font-head)', fontSize:'.9rem', fontWeight:700, cursor:'pointer', border:'none', letterSpacing:'1px', opacity:(!keyword.trim()||backendOk===false)?.4:1 }}>
                  ▶ ANALYZE
                </button>
              ) : (
                <button onClick={() => { if(stopStream.current) stopStream.current(); setStatus('idle') }}
                  style={{ background:'rgba(255,76,106,.1)', color:'var(--accent2)', padding:'13px 24px', borderRadius:8, fontFamily:'var(--font-head)', fontSize:'.9rem', fontWeight:700, cursor:'pointer', border:'1px solid rgba(255,76,106,.3)', letterSpacing:'1px' }}>
                  ✕ STOP
                </button>
              )}
              {result && (
                <button onClick={exportCSV}
                  style={{ background:'rgba(0,229,195,.08)', color:'var(--accent)', padding:'13px 20px', borderRadius:8, fontFamily:'var(--font-mono)', fontSize:'.78rem', cursor:'pointer', border:'1px solid rgba(0,229,195,.2)', letterSpacing:'.5px' }}>
                  ↓ CSV
                </button>
              )}
            </div>
          </div>

          {errMsg && (
            <div style={{ marginTop:14, background:'rgba(255,76,106,.07)', border:'1px solid rgba(255,76,106,.25)', borderRadius:8, padding:12, fontFamily:'var(--font-mono)', fontSize:'.78rem', color:'var(--accent2)' }}>
              ✗ {errMsg}
            </div>
          )}

          {/* Log */}
          {logs.length > 0 && (
            <div style={{ marginTop:16, background:'rgba(0,0,0,.4)', border:'1px solid var(--border)', borderRadius:8, padding:'12px 16px', maxHeight:160, overflowY:'auto' }}>
              <div style={{ fontFamily:'var(--font-mono)', fontSize:'.62rem', color:'rgba(0,229,195,.3)', letterSpacing:'2px', marginBottom:6 }}>// LOG</div>
              {logs.slice(-30).map((l, i) => (
                <div key={i} style={{ fontFamily:'var(--font-mono)', fontSize:'.7rem', marginBottom:2, color: l.level==='success'?'var(--accent)':l.level==='error'?'var(--accent2)':l.level==='warn'?'var(--accent3)':'var(--muted)' }}>
                  <span style={{ color:'#333', marginRight:6 }}>{l.ts}</span>{l.msg}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Results */}
        {result && (
          <>
            {/* Summary */}
            <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:12, marginBottom:24 }}>
              {[
                ['Gigs Analyzed', result.total_gigs, 'var(--text)'],
                ['Unique Tags', an.top_tags?.length || 0, 'var(--accent)'],
                ['Avg Basic Price', an.pricing?.basic ? `$${an.pricing.basic.avg}` : 'N/A', 'var(--accent3)'],
                ['Avg Orders', an.orders?.avg || 'N/A', 'var(--accent2)'],
              ].map(([label, val, color]) => (
                <div key={label} style={{ background:'rgba(0,229,195,.04)', border:'1px solid var(--border)', borderRadius:10, padding:'14px 16px' }}>
                  <div style={{ fontFamily:'var(--font-mono)', fontSize:'.62rem', color:'var(--muted)', letterSpacing:'1px', textTransform:'uppercase', marginBottom:6 }}>{label}</div>
                  <div style={{ fontFamily:'var(--font-head)', fontSize:'1.6rem', fontWeight:800, color, lineHeight:1 }}>{String(val)}</div>
                </div>
              ))}
            </div>

            {/* Tabs */}
            <div style={{ display:'flex', gap:4, marginBottom:0, borderBottom:'1px solid var(--border)' }}>
              {tabs.map(t => (
                <button key={t.id} onClick={() => setActiveTab(t.id)} style={{
                  padding:'10px 20px', fontFamily:'var(--font-mono)', fontSize:'.75rem',
                  cursor:'pointer', border:'none', letterSpacing:'.5px',
                  background: activeTab===t.id ? 'var(--bg3)' : 'transparent',
                  color: activeTab===t.id ? 'var(--accent)' : 'var(--muted)',
                  borderBottom: activeTab===t.id ? '2px solid var(--accent)' : '2px solid transparent',
                  transition:'all .2s',
                }}>{t.label}</button>
              ))}
            </div>

            <div style={{ background:'var(--card)', border:'1px solid var(--border)', borderTop:'none', borderRadius:'0 0 16px 16px', padding:24 }}>

              {/* Tab: All Gigs */}
              {activeTab === 'gigs' && (
                <div style={{ overflowX:'auto' }}>
                  <table style={{ width:'100%', borderCollapse:'collapse', fontFamily:'var(--font-mono)', fontSize:'.75rem' }}>
                    <thead>
                      <tr style={{ borderBottom:'1px solid var(--border)' }}>
                        {['#','Title','Basic','Standard','Premium','Orders','Tags'].map(h => (
                          <th key={h} style={{ padding:'8px 12px', textAlign:'left', color:'var(--muted)', fontWeight:400, letterSpacing:'1px', fontSize:'.62rem', textTransform:'uppercase', whiteSpace:'nowrap' }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {result.gigs.map((g, i) => (
                        <tr key={i} style={{ borderBottom:'1px solid rgba(0,229,195,.04)' }}
                          onMouseEnter={e => e.currentTarget.style.background='rgba(0,229,195,.03)'}
                          onMouseLeave={e => e.currentTarget.style.background='transparent'}>
                          <td style={{ padding:'10px 12px', color:'var(--muted)' }}>{i+1}</td>
                          <td style={{ padding:'10px 12px', color:'var(--text)', maxWidth:280 }}>
                            <a href={g.url} target="_blank" rel="noreferrer"
                              style={{ color:'var(--text)', textDecoration:'none' }}
                              onMouseEnter={e => e.target.style.color='var(--accent)'}
                              onMouseLeave={e => e.target.style.color='var(--text)'}>
                              {g.title || '—'}
                            </a>
                          </td>
                          <td style={{ padding:'10px 12px', color:'var(--accent)' }}>{g.packages?.basic ? `$${g.packages.basic}` : '—'}</td>
                          <td style={{ padding:'10px 12px', color:'var(--accent3)' }}>{g.packages?.standard ? `$${g.packages.standard}` : '—'}</td>
                          <td style={{ padding:'10px 12px', color:'var(--accent2)' }}>{g.packages?.premium ? `$${g.packages.premium}` : '—'}</td>
                          <td style={{ padding:'10px 12px', color:'var(--text)' }}>{g.orders ?? '—'}</td>
                          <td style={{ padding:'10px 12px', color:'var(--muted)', maxWidth:200 }}>
                            <div style={{ display:'flex', flexWrap:'wrap', gap:4 }}>
                              {(g.tags||[]).slice(0,4).map((tag,j) => (
                                <span key={j} style={{ background:'rgba(0,229,195,.08)', color:'var(--accent)', padding:'2px 8px', borderRadius:100, fontSize:'.62rem', border:'1px solid rgba(0,229,195,.15)' }}>{tag}</span>
                              ))}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Tab: Top Keywords */}
              {activeTab === 'keywords' && (
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:24 }}>
                  <div>
                    <div style={{ fontFamily:'var(--font-mono)', fontSize:'.68rem', color:'var(--accent)', letterSpacing:'2px', marginBottom:14 }}>MOST USED TAGS</div>
                    {(an.top_tags||[]).slice(0,15).map((t, i) => (
                      <div key={i} style={{ display:'flex', alignItems:'center', gap:10, marginBottom:8 }}>
                        <div style={{ flex:1, background:'rgba(0,229,195,.08)', border:'1px solid rgba(0,229,195,.15)', borderRadius:6, padding:'6px 12px', fontFamily:'var(--font-mono)', fontSize:'.78rem', color:'var(--text)' }}>{t.tag}</div>
                        <div style={{ fontFamily:'var(--font-head)', fontWeight:700, color:'var(--accent)', minWidth:30, textAlign:'right' }}>{t.count}</div>
                        <div style={{ width:80, height:6, background:'rgba(255,255,255,.05)', borderRadius:3 }}>
                          <div style={{ height:'100%', background:'var(--accent)', borderRadius:3, width:`${Math.min(100, (t.count / ((an.top_tags||[])[0]?.count||1)) * 100)}%` }}/>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div>
                    <div style={{ fontFamily:'var(--font-mono)', fontSize:'.68rem', color:'var(--accent3)', letterSpacing:'2px', marginBottom:14 }}>TOP TITLE WORDS</div>
                    {(an.top_title_words||[]).slice(0,15).map((t, i) => (
                      <div key={i} style={{ display:'flex', alignItems:'center', gap:10, marginBottom:8 }}>
                        <div style={{ flex:1, background:'rgba(255,209,102,.06)', border:'1px solid rgba(255,209,102,.15)', borderRadius:6, padding:'6px 12px', fontFamily:'var(--font-mono)', fontSize:'.78rem', color:'var(--text)' }}>{t.word}</div>
                        <div style={{ fontFamily:'var(--font-head)', fontWeight:700, color:'var(--accent3)', minWidth:30, textAlign:'right' }}>{t.count}</div>
                        <div style={{ width:80, height:6, background:'rgba(255,255,255,.05)', borderRadius:3 }}>
                          <div style={{ height:'100%', background:'var(--accent3)', borderRadius:3, width:`${Math.min(100, (t.count / ((an.top_title_words||[])[0]?.count||1)) * 100)}%` }}/>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Tab: Pricing Analysis */}
              {activeTab === 'pricing' && (
                <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:20 }}>
                  {[['Basic','basic','var(--accent)'],['Standard','standard','var(--accent3)'],['Premium','premium','var(--accent2)']].map(([label, tier, color]) => {
                    const p = an.pricing?.[tier]
                    if (!p) return (
                      <div key={tier} style={{ background:'rgba(255,255,255,.03)', border:'1px solid var(--border)', borderRadius:12, padding:24 }}>
                        <div style={{ fontFamily:'var(--font-mono)', fontSize:'.68rem', color, letterSpacing:'2px', marginBottom:12 }}>{label.toUpperCase()}</div>
                        <div style={{ color:'var(--muted)', fontFamily:'var(--font-mono)', fontSize:'.8rem' }}>Data not available</div>
                      </div>
                    )
                    return (
                      <div key={tier} style={{ background:'rgba(255,255,255,.03)', border:`1px solid ${color}33`, borderRadius:12, padding:24 }}>
                        <div style={{ fontFamily:'var(--font-mono)', fontSize:'.68rem', color, letterSpacing:'2px', marginBottom:16 }}>{label.toUpperCase()} PACKAGE</div>
                        {[
                          ['Min Price', `$${p.min}`],
                          ['Max Price', `$${p.max}`],
                          ['Average', `$${p.avg}`],
                          ['Median', `$${p.median}`],
                          ['Recommended', `$${p.recommended}`],
                          ['Sample Size', `${p.count} gigs`],
                        ].map(([k, v]) => (
                          <div key={k} style={{ display:'flex', justifyContent:'space-between', marginBottom:10, paddingBottom:10, borderBottom:'1px solid rgba(255,255,255,.04)' }}>
                            <span style={{ fontFamily:'var(--font-mono)', fontSize:'.72rem', color:'var(--muted)' }}>{k}</span>
                            <span style={{ fontFamily:'var(--font-head)', fontWeight:700, fontSize:'.95rem', color: k==='Recommended' ? color : 'var(--text)' }}>{v}</span>
                          </div>
                        ))}
                        <div style={{ marginTop:12, background:`${color}15`, border:`1px solid ${color}33`, borderRadius:8, padding:'10px 14px', fontFamily:'var(--font-mono)', fontSize:'.72rem' }}>
                          <span style={{ color }}>💡 Recommended: </span>
                          <span style={{ color:'var(--text)' }}>Set your {label} at <strong>${p.recommended}</strong> to be competitive</span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              {/* Tab: Best Titles */}
              {activeTab === 'titles' && (
                <div>
                  <div style={{ fontFamily:'var(--font-mono)', fontSize:'.68rem', color:'var(--accent)', letterSpacing:'2px', marginBottom:20 }}>
                    TOP PERFORMING TITLES (highest keyword overlap)
                  </div>
                  {(an.best_titles||[]).map((title, i) => (
                    <div key={i} style={{ display:'flex', gap:16, alignItems:'flex-start', marginBottom:14, background:'rgba(0,229,195,.03)', border:'1px solid rgba(0,229,195,.1)', borderRadius:10, padding:'14px 18px' }}>
                      <div style={{ fontFamily:'var(--font-head)', fontSize:'2rem', fontWeight:800, color:'rgba(0,229,195,.25)', minWidth:40, lineHeight:1 }}>
                        {String(i+1).padStart(2,'0')}
                      </div>
                      <div style={{ fontFamily:'var(--font-mono)', fontSize:'.85rem', color:'var(--text)', lineHeight:1.6 }}>{title}</div>
                    </div>
                  ))}

                  {an.top_keywords?.length > 0 && (
                    <div style={{ marginTop:24 }}>
                      <div style={{ fontFamily:'var(--font-mono)', fontSize:'.68rem', color:'var(--muted)', letterSpacing:'2px', marginBottom:14 }}>
                        TOP DESCRIPTION KEYWORDS
                      </div>
                      <div style={{ display:'flex', flexWrap:'wrap', gap:8 }}>
                        {(an.top_keywords||[]).slice(0,20).map((k, i) => (
                          <span key={i} style={{ background:'rgba(255,255,255,.04)', border:'1px solid var(--border)', padding:'5px 14px', borderRadius:100, fontFamily:'var(--font-mono)', fontSize:'.72rem', color:'var(--muted)' }}>
                            {k.word} <span style={{ color:'var(--accent)', marginLeft:4 }}>{k.count}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

// ─── APP ───────────────────────────────────────────────────────────────────────
export default function App() {
  const [page, setPage] = useState('home')
  const [backendOk, setBackendOk] = useState(null)

  useEffect(() => {
    checkHealth()
      .then(d => setBackendOk(d.ok && d.scraper))
      .catch(() => setBackendOk(false))
  }, [])

  const nav = (p) => { setPage(p); window.scrollTo(0,0) }

  return (
    <>
      <Cursor />
      <Nav current={page} onNav={nav} backendOk={backendOk} />
      {page === 'home'       && <HomePage onNav={nav} />}
      {page === 'features'   && <FeaturesPage />}
      {page === 'howitworks' && <HowItWorksPage />}
      {page === 'tracker'    && <TrackerPage backendOk={backendOk} />}
      {page === 'pricing'    && <PricingPage />}
      {page === 'about'      && <AboutPage />}
      {page === 'research'    && <ResearchPage backendOk={backendOk} />}
      {page === 'competitor'  && <CompetitorPage backendOk={backendOk} />}
      <Footer onNav={nav} />
    </>
  )
}
