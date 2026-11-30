import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'

// Run against a disposable, seeded database with a Mapbox-disabled frontend.
const { chromium } = await import(process.env.PARKSHARE_PLAYWRIGHT || 'playwright')
const base = process.env.PARKSHARE_TEST_FRONTEND || 'http://localhost:5173'
const api = process.env.PARKSHARE_TEST_API || 'http://127.0.0.1:8000'
const browser = await chromium.launch({ executablePath: process.env.PARKSHARE_CHROME || undefined })
try {
  const page = await browser.newPage({ timezoneId: 'America/New_York' })
  page.setDefaultTimeout(8000)
  let mapboxRequests = 0
  let outage = false
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.hostname === 'mapbox.com' || url.hostname.endsWith('.mapbox.com')) {
      mapboxRequests++
      return route.abort()
    }
    if (outage && url.origin === api) return route.abort()
    return route.continue()
  })
  page.on('dialog', dialog => dialog.accept())

  const visit = path => page.goto(new URL(path, base).href)
  const heading = name => page.getByRole('heading', { name, exact: true }).waitFor()
  const button = name => page.getByRole('button', { name, exact: true })
  const text = value => page.getByText(value, { exact: true }).first().waitFor()
  const menu = () => button('User menu').click()
  const unavailable = () => page.getByRole('alert').filter({ hasText: 'Unable to connect to the server.' }).first().waitFor()
  const id = randomUUID().slice(0, 8)
  const password = randomUUID()
  const title = `Demo: Smoke space ${id}`
  const updatedTitle = `${title} updated`
  const host = { first: 'Demo', last: 'Host', email: `host-${id}@example.com` }
  const renter = { first: 'Demo', last: 'Renter', email: `renter-${id}@example.com` }

  async function register(user) {
    await visit('/signup')
    await heading('Create your account')
    await page.getByPlaceholder('Chris').fill(user.first)
    await page.getByPlaceholder('Smith').fill(user.last)
    await page.getByPlaceholder('you@example.com').fill(user.email)
    await page.getByPlaceholder('Min. 8 characters').fill(password)
    await page.getByPlaceholder('Re-enter your password').fill(password)
    await button('Create account').click()
    await page.waitForURL('**/login')
    await text('Account created. Sign in to continue.')
  }

  async function login(user) {
    await visit('/login')
    await page.locator('#email').fill(user.email)
    await page.locator('#password').fill(password)
    await button('Sign in').click()
    await page.waitForURL('**/home')
  }

  async function logout() {
    await menu()
    await page.getByRole('button', { name: /Sign out/ }).click()
    await page.waitForURL('**/login')
  }

  for (const path of ['/profile', '/bookings', '/saved', '/host', '/listings/new']) {
    await visit(path)
    await page.waitForURL('**/login')
  }
  await visit('/home')
  await heading('Find parking near you')
  await menu()
  await text('Guest')
  await page.evaluate(() => localStorage.setItem('access_token', 'expired-demo-token'))
  await visit('/profile')
  await page.waitForURL('**/login')
  await text('Your session has expired. Please sign in again.')
  console.log('Passed guest route guards, guest Navbar, and expired session redirect')

  await register(host)
  await login(host)
  await visit('/listings/new')
  await text('You need to be a host to list parking.')
  await page.getByRole('link', { name: 'Become a host', exact: true }).click()
  await button('Become a host').click()
  await heading('My listings')
  await visit('/listings/new')
  await page.locator('#listing-address').fill('Fictional classroom space, PNC Bank Arts Center area')
  await page.getByLabel('Listing title').fill(title)
  await page.getByLabel('Parking type', { exact: true }).selectOption('Other')
  await button('Continue →').click()
  await text('Enter a custom parking type.')
  await page.getByLabel('Custom parking type').fill('Tandem bay')
  await page.getByText('Map coordinates (optional)', { exact: true }).click()
  await page.locator('#listing-latitude').fill('40.3899')
  await page.locator('#listing-longitude').fill('-74.1822')
  await button('Continue →').click()
  await page.locator('#listing-price').fill('7.50')
  await page.locator('#listing-description').fill('Fictional classroom listing. No parking is offered.')
  await page.getByLabel('Covered', { exact: true }).check()
  await button('Continue →').click()
  const publish = page.getByRole('button', { name: /Publish listing/ })
  const [upload] = await Promise.all([
    page.waitForResponse(response => response.url().includes('/parking-photos?')),
    page.locator('input[type=file]').setInputFiles(fileURLToPath(new URL('../public/demo-assets/driveway.jpg', import.meta.url))),
  ])
  assert.equal(upload.status(), 201)
  await publish.click()
  await heading('Your listing is live!')
  await visit('/host')
  await page.getByRole('link', { name: title }).waitFor()
  await button('Edit').click()
  assert.equal(await page.getByLabel('Parking type', { exact: true }).inputValue(), 'Other')
  assert.equal(await page.getByLabel('Custom parking type').inputValue(), 'Tandem bay')
  await page.getByLabel('Parking type', { exact: true }).selectOption('Driveway')
  await page.getByLabel('Listing title').fill(updatedTitle)
  await button('Save').click()
  const href = await page.getByRole('link', { name: updatedTitle }).getAttribute('href')
  assert.ok(href?.startsWith('/listing/'))
  await button('Pause').click()
  await button('Unpause').click()
  await button('Pause').waitFor()
  await page.reload()
  await page.getByRole('link', { name: updatedTitle }).waitFor()
  await button('Pause').waitFor()
  await logout()
  console.log('Passed host promotion, custom and standard parking types, manual address, upload, publish, edit, pause/unpause, and refresh')

  await register(renter)
  await login(renter)
  await page.getByText(/PNC Bank Arts Center area/).first().waitFor()
  await page.locator('#parking-search').fill(updatedTitle)
  await page.getByLabel('Maximum price per hour').fill('6')
  await text('No spots match your search')
  await page.getByLabel('Maximum price per hour').fill('8')
  await heading(updatedTitle)
  await visit(href)
  await heading(updatedTitle)
  await heading('Amenities')
  await text('Covered')
  const image = page.locator('img[src*="/uploads/"]').first()
  await image.waitFor()
  await page.waitForFunction(() => [...document.images].some(img => img.src.includes('/uploads/') && img.naturalWidth > 0))
  await page.getByRole('button', { name: /Save parking at/ }).click()
  await page.getByRole('button', { name: /Remove saved parking at/ }).waitFor()
  await menu()
  await page.getByRole('link', { name: 'Saved parking', exact: true }).click()
  await heading('Saved parking')
  await heading(updatedTitle)

  const localTime = hours => new Date(Date.now() + hours * 3600000).toISOString().slice(0, 16)
  const start = localTime(48)
  const end = localTime(50)
  await visit(href)
  await page.locator('#booking-start').fill(localTime(-24))
  await page.locator('#booking-end').fill(end)
  await button('Reserve parking').click()
  await text('Choose a reservation that starts in the future.')
  await page.locator('#booking-start').fill(start)
  await page.route(`${api}/reservations`, route => route.abort())
  await button('Reserve parking').click()
  await unavailable()
  assert.equal(await page.getByRole('heading', { name: 'Parking reserved!' }).count(), 0)
  await page.unroute(`${api}/reservations`)
  await button('Reserve parking').click()
  await heading('Parking reserved!')
  await button('View reservation').click()
  await text('Upcoming')
  await visit('/home')
  await page.locator('#parking-search').fill(updatedTitle)
  await page.locator('#search-start').fill(start)
  await page.locator('#search-end').fill(end)
  await text('No parking spots match this time window and filters')
  await visit('/bookings')
  await button('Cancel').click()
  await text('Reservation cancelled.')
  await visit('/home')
  await page.locator('#parking-search').fill(updatedTitle)
  await page.locator('#search-start').fill(start)
  await page.locator('#search-end').fill(end)
  await heading(updatedTitle)
  await visit('/profile')
  await heading('Demo Renter')
  await text(renter.email)
  await text('Renter')
  await text('Cancelled')
  assert.equal(await page.getByRole('link', { name: 'View spot' }).getAttribute('href'), href)
  assert.equal(await page.getByRole('button', { name: 'Save changes' }).count(), 0)
  await logout()
  console.log('Passed renter registration/login, real search and price/time filtering, photos/amenities, Saved, past-start rejection, booking, cancellation, restored availability, and real Profile/history')

  await login(host)
  await visit('/host')
  await text('Cancelled')
  await text('Demo Renter')
  await button('Delete').click()
  await text('Cannot delete a parking spot with reservations')
  await page.reload()
  await page.getByRole('link', { name: updatedTitle }).waitFor()
  console.log('Passed host reservation history, deletion restriction, and persistence')

  // Load the account, then fail just the bookings request to exercise its own retry state.
  await page.route(`${api}/users/me/reservations`, route => route.abort())
  await visit('/bookings')
  await unavailable()
  assert.equal(await page.getByText('142 Main St, Springfield').count(), 0)
  await page.unroute(`${api}/users/me/reservations`)
  await button('Try again').click()
  await text('No bookings here')

  outage = true
  for (const path of ['/home', '/host', '/profile']) {
    await visit(path)
    await unavailable()
    assert.equal(await page.getByText(/Private Driveway|Christopher M|Profile updated|Your listing is live/).count(), 0)
  }
  outage = false
  await button('Try again').click()
  await heading('Demo Host')
  assert.equal(mapboxRequests, 0)
  console.log('Passed outage handling and recovery with zero Mapbox requests')
} finally {
  await browser.close()
}
