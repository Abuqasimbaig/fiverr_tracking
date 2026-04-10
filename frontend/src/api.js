const BASE = '/api'

export async function checkHealth() {
  const r = await fetch(`${BASE}/health`)
  return r.json()
}

export async function startScan({ keyword, gig_url, max_pages = 10 }) {
  const r = await fetch(`${BASE}/scan`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ keyword, gig_url, max_pages }),
  })
  return r.json()
}

// NEW: Competitor analysis
export async function startCompetitor({ keyword, max_pages = 10 }) {
  const r = await fetch(`${BASE}/competitor`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ keyword, max_pages }),
  })
  return r.json()
}

// NEW: Keyword research
export async function startResearch({ keywords }) {
  const r = await fetch(`${BASE}/research`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ keywords }),
  })
  return r.json()
}

export async function signalCaptchaSolved(scanId) {
  const r = await fetch(`${BASE}/captcha/${scanId}`, { method: 'POST' })
  return r.json()
}

export async function getStatus(scanId) {
  const r = await fetch(`${BASE}/status/${scanId}`)
  return r.json()
}

export function streamLogs(scanId, onMessage, onClose) {
  const es = new EventSource(`${BASE}/stream/${scanId}`)
  es.onmessage = (e) => {
    const data = JSON.parse(e.data)
    if (data.type === 'close') { es.close(); onClose && onClose(); return }
    onMessage(data)
  }
  es.onerror = () => { es.close(); onClose && onClose() }
  return () => es.close()
}
