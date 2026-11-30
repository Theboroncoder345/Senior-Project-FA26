import assert from 'node:assert/strict'
import { test } from 'node:test'
import { confirmListingAddress, listingAddresses } from '../src/api/listingAddresses.js'

test('uses temporary autocomplete and requests permanent coordinates only on confirmation', async t => {
  const feature = {
    properties: { mapbox_id: 'address-1', name: '12 Main Street', place_formatted: 'Holmdel, NJ' },
    geometry: { coordinates: [-74.18, 40.39] },
  }
  const request = t.mock.method(globalThis, 'fetch', async () => Response.json({
    features: [feature, { ...feature, geometry: { coordinates: [-181, 40] } }],
  }))
  const { signal } = new AbortController()
  assert.deepEqual(await listingAddresses('12 Main', 'test-token', signal), [{
    mapbox_id: 'address-1', name: '12 Main Street', place_formatted: 'Holmdel, NJ',
    address: '12 Main Street, Holmdel, NJ',
  }])
  const [[url, options]] = request.mock.calls.map(call => call.arguments)
  assert.equal(url.origin + url.pathname, 'https://api.mapbox.com/search/geocode/v6/forward')
  assert.equal(url.searchParams.get('q'), '12 Main')
  assert.equal(url.searchParams.get('access_token'), 'test-token')
  assert.equal(url.searchParams.get('permanent'), 'false')
  assert.equal(url.searchParams.get('autocomplete'), 'true')
  assert.equal(url.searchParams.get('types'), 'address')
  assert.equal(options.signal, signal)
  const selected = { mapbox_id: 'address-1' }
  assert.equal(request.mock.callCount(), 1)
  const confirmed = await confirmListingAddress(selected, 'test-token', signal)
  assert.equal(confirmed.latitude, 40.39)
  assert.equal(confirmed.longitude, -74.18)
  assert.equal(request.mock.callCount(), 2)
  const [confirmUrl, confirmOptions] = request.mock.calls[1].arguments
  assert.equal(confirmUrl.searchParams.get('permanent'), 'true')
  assert.equal(confirmUrl.searchParams.get('autocomplete'), 'false')
  assert.equal(confirmUrl.searchParams.get('q'), selected.mapbox_id)
  assert.equal(confirmOptions.signal, signal)
  await assert.rejects(confirmListingAddress({ mapbox_id: 'unrelated' }, 'test-token', signal), /verify/)
})

test('handles empty search results and surfaces provider errors', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ features: [] }))
  assert.deepEqual(await listingAddresses('unknown address', 'test-token'), [])
  fetch.mock.mockImplementation(async () => new Response(null, { status: 403 }))
  await assert.rejects(listingAddresses('unknown address', 'test-token'), /geocoding failed/)
})
