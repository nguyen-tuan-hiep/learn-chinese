// Checks /live: a push reaches the key's other devices, and nobody else. Run by test.sh.
import assert from 'node:assert'

const base = process.argv[2]
const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'[b & 31]).join('')
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const open = (key, device) => new Promise((resolve, reject) => {
  const ws = new WebSocket(`${base.replace(/^http/, 'ws')}/live?device=${device}`, ['baobao', key])
  const heard = []
  ws.onmessage = (e) => heard.push(e.data)
  ws.onopen = () => resolve({ ws, heard }); ws.onerror = () => reject(new Error('refused'))
})
const push = (key, device, changes) => fetch(`${base}/sync`, {
  method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ since: 0, device, changes }),
}).then((r) => assert.equal(r.status, 200))

const key = newKey()
const [a, b, other] = await Promise.all([open(key, 'A'), open(key, 'B'), open(newKey(), 'B')])
await push(key, 'A', [{ kind: 'card', id: 'x', data: {}, updatedAt: Date.now() }])
await wait(1000)
assert.deepEqual([a.heard, b.heard, other.heard], [[], ['new'], []])
await push(key, 'A', []) // a pull alone is no news
await push(key, 'A', [{ kind: 'day', id: 'd', data: {}, updatedAt: Date.now() }]) // nor is study time, which every sync sends
b.ws.send('ping')
await wait(1000)
assert.deepEqual(b.heard, ['new', 'pong'])
await assert.rejects(open('bad', 'A'))
for (const s of [a, b, other]) s.ws.close()
console.log('ok  live: the other device is told, its own pushes, pulls, study time and other keys are not, bad key refused')
