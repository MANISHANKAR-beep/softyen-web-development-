import {setupUpdates} from './customer/updates.js'
// Render only a confirmed checkout. Keep the bill in memory for this dialog only.
const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2
})
const inChennai = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric',
  hour: 'numeric', minute: '2-digit', hour12: true
})
const money = paise => rupees.format(paise / 100)
const stamp = when => inChennai.format(when).replace(/,? at /, ' · ').replace(/ (am|pm)$/i, m => m.toUpperCase())

export function showReceipt(receipt, order, cart) {
  const lines = Object.values(cart)
  const total = lines.reduce((sum, line) => sum + line.price * line.qty * 100, 0)
  if (receipt.status !== 'confirmed' || total !== receipt.totalPaise ||
      !lines.length || lines.length !== order.items.length) return false

  const bill = document.createElement('dialog')
  if (!bill.showModal) return false
  bill.className = 'sy-bill'
  bill.setAttribute('aria-labelledby', 'sy-confirmation')
  bill.innerHTML = `
    <div class="sy-left" role="timer"></div>
    <div class="sy-window" tabindex="0" autofocus role="region" aria-label="Pickup receipt">
      <div class="sy-machine">
        <div class="sy-housing" aria-hidden="true">
          <div class="sy-lid"></div>
          <div class="sy-panel">
            <span class="sy-vents"></span>
            <span class="sy-press-name">Softyen</span>
            <span class="sy-power"><i></i><b></b></span>
          </div>
          <div class="sy-slot"></div>
        </div>
        <div class="sy-feed">
          <div class="sy-paper">
            <div class="sy-head">
              <img src="logo.jpg" width="76" height="57" alt="Softyen">
              <h2 id="sy-confirmation"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#25724a"/><path d="m6.8 12 3.4 3.5 7-7" fill="none" stroke="white" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>Order confirmed</h2>
              <div>82, Amman Koil Street, Sowcarpet, Chennai</div>
            </div>
            <div class="sy-facts">
              <div><b class="sy-ref"></b><time class="sy-placed"></time></div>
              <div><b class="sy-person"></b><span class="sy-phone"></span></div>
              <div class="sy-booking" hidden><span>Pickup</span><b></b></div>
            </div>
            <table aria-label="Order items">
              <thead><tr><th scope="col">Item</th><th scope="col">Qty</th><th scope="col">Price</th><th scope="col">Amount</th></tr></thead>
              <tbody></tbody>
            </table>
            <div class="sy-amount"><span>Grand total</span><b></b></div>
            <div class="sy-payment"><span class="sy-count"></span><b>Pay at pickup</b></div>
            <div class="sy-signoff">Thank you for choosing Softyen!</div>
          </div>
        </div>
      </div>
    </div>`
  const find = selector => bill.querySelector(selector)
  find('.sy-ref').textContent = 'Order #' + (receipt.orderNumber ?? receipt.id.slice(0, 6).toUpperCase())
  const placed = new Date(receipt.placedAt || Date.now())
  find('.sy-placed').textContent = stamp(placed)
  find('.sy-placed').dateTime = placed.toISOString()
  find('.sy-person').textContent = order.name
  find('.sy-phone').textContent = '•••••• ' + order.phone.slice(-4)
  if (order.pickup) {
    find('.sy-booking').hidden = false
    find('.sy-booking b').textContent = stamp(new Date(order.pickup)) + ' IST'
  }

  let units = 0
  for (const [index, item] of order.items.entries()) {
    const row = find('tbody').insertRow()
    const label = row.insertCell()
    label.textContent = lines[index].name
    if (item.grams) {
      const details = document.createElement('small')
      details.textContent = [item.grams + ' g', ...item.extras].join(' · ')
      label.append(details)
    }
    const lineTotal = receipt.lineTotals?.[index] ?? lines[index].price * 100 * item.quantity
    row.insertCell().textContent = item.quantity
    row.insertCell().textContent = money(lineTotal / item.quantity)
    row.insertCell().textContent = money(lineTotal)
    units += item.quantity
  }
  const method = {cash:'Cash', upi:'UPI', card:'Card'}[order.pickupMethod]
  if (method) find('.sy-payment b').textContent = method + ' · Pay at pickup'
  find('.sy-count').textContent = units + (units === 1 ? ' item' : ' items')
  find('.sy-amount b').textContent = money(receipt.totalPaise)

  const left = find('.sy-left')
  let remaining = 50000
  let timer
  let last
  function tick() {
    const now = performance.now()
    remaining -= now - last
    last = now
    if (remaining <= 0) return bill.close()
    left.textContent = 'Closes in ' + Math.ceil(remaining / 1000) + 's'
  }
  function schedule() {
    clearInterval(timer)
    if (document.hidden || !bill.open) return
    last = performance.now()
    tick()
    timer = setInterval(tick, 250)
  }
  bill.onclose = () => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', schedule)
    bill.remove()
  }
  document.body.append(bill)
  try { bill.showModal() } catch { bill.remove(); return false }
  document.addEventListener('visibilitychange', schedule)
  left.textContent = 'Closes in 50s'
  schedule()
  const api = document.querySelector('meta[name="pickup-api"]')
  if (api) {
    const card = document.createElement('section')
    card.className = 'sy-offer'
    card.innerHTML = '<strong>Stay in the Softyen loop!</strong><p>Get occasional notifications about new flavours, cakes and shop announcements.</p><button type="button">Enable updates</button><small role="status"></small>'
    const button = card.querySelector('button')
    const check = setupUpdates(button, api, true)
    check().then(available => {
      if (available && bill.open) find('.sy-window').append(card)
    })
  }
  return true
}
