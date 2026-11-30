import { useEffect, useId, useRef, useState } from 'react'
import { mapboxAccessToken } from './parkingApi'
import { confirmListingAddress, listingAddresses } from './api/listingAddresses'
import styles from './DestinationSearch.module.css'

const MIN_QUERY_LENGTH = 3
const DEBOUNCE_MS = 500
const SEARCH_BOX_URL = 'https://api.mapbox.com/search/searchbox/v1'

async function searchBox(path, sessionToken, signal, params = {}) {
  const url = new URL(`${SEARCH_BOX_URL}/${path}`)
  url.search = new URLSearchParams({
    ...params, access_token: mapboxAccessToken, session_token: sessionToken,
  })
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error('Mapbox search failed')
  return response.json()
}

export default function DestinationSearch({
  onSelect, onQueryChange, inputClassName, id, placeholder = 'Enter a destination...',
  value, name, required, maxLength, listingAddress = false,
}) {
  const listId = useId()
  const root = useRef(null)
  const retrieval = useRef(null)
  const session = useRef(null)
  const confirmed = useRef(null)
  const [addressChoice, setAddressChoice] = useState(null)
  const [input, setInput] = useState('')
  const query = value ?? input
  const [selected, setSelected] = useState(() => Boolean(value))
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [result, setResult] = useState(null)
  const [resolving, setResolving] = useState(false)
  const [selectionError, setSelectionError] = useState('')

  const searchQuery = selected ? '' : query.trim()
  const eligible = searchQuery.length >= MIN_QUERY_LENGTH
  const popupOpen = open && eligible && !resolving && !addressChoice
  const current = result?.query === searchQuery ? result : null
  const suggestions = current?.suggestions ?? []
  const hasOptions = popupOpen && suggestions.length > 0

  useEffect(() => {
    if (!popupOpen || current) return
    const controller = new AbortController()
    const timeout = setTimeout(async () => {
      try {
        let suggestions
        if (listingAddress) {
          suggestions = await listingAddresses(searchQuery, mapboxAccessToken, controller.signal)
        } else {
          const now = Date.now()
          if (!session.current || now - session.current.started >= 180000 || session.current.count >= 49) {
            session.current = { token: crypto.randomUUID(), started: now, count: 0 }
          }
          session.current.count += 1
          const { token, started } = session.current
          const data = await searchBox('suggest', token, controller.signal, { q: searchQuery, limit: '5' })
          suggestions = (data.suggestions ?? []).map(suggestion => ({ ...suggestion, token, started }))
        }
        if (!controller.signal.aborted) {
          setResult({ query: searchQuery, suggestions })
        }
      } catch {
        if (!controller.signal.aborted) {
          setResult({ query: searchQuery, error: 'Location suggestions are unavailable.' })
        }
      }
    }, DEBOUNCE_MS)
    return () => {
      clearTimeout(timeout)
      controller.abort()
    }
  }, [popupOpen, current, searchQuery, listingAddress])

  useEffect(() => {
    function handleOutside(event) {
      if (!root.current?.contains(event.target)) {
        setOpen(false)
        setActiveIndex(-1)
      }
    }

    document.addEventListener('pointerdown', handleOutside)
    return () => {
      document.removeEventListener('pointerdown', handleOutside)
      retrieval.current?.abort()
    }
  }, [])

  useEffect(() => {
    if (hasOptions && activeIndex >= 0) {
      document.getElementById(`${listId}-${activeIndex}`)?.scrollIntoView({ block: 'nearest' })
    }
  }, [hasOptions, activeIndex, listId])

  function close() {
    setOpen(false)
    setActiveIndex(-1)
  }

  function changeQuery(value) {
    retrieval.current?.abort()
    retrieval.current = null
    setAddressChoice(null)
    if (!listingAddress) setInput(value)
    setSelected(false)
    setResolving(false)
    setResult(null)
    setSelectionError('')
    setActiveIndex(-1)
    setOpen(true)
    onQueryChange?.(value)
  }

  async function selectDestination(suggestion) {
    if (listingAddress) {
      close()
      setAddressChoice(suggestion)
      setSelectionError('')
      return
    }

    if (Date.now() - suggestion.started >= 180000) {
      setResult(null)
      setSelectionError('Search session refreshed. Select a new suggestion.')
      return
    }
    retrieval.current?.abort()
    const controller = new AbortController()
    retrieval.current = controller
    close()
    setResolving(true)
    setSelectionError('')

    session.current = null
    try {
      const data = await searchBox(
        `retrieve/${encodeURIComponent(suggestion.mapbox_id)}`, suggestion.token, controller.signal,
      )
      if (controller.signal.aborted) return
      const feature = data.features?.[0]
      const [longitude, latitude] = feature?.geometry?.coordinates ?? []
      if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) throw new Error('Invalid coordinates')

      const address = feature.properties?.full_address || suggestion.full_address
        || [suggestion.name, suggestion.place_formatted].filter(Boolean).join(', ')
      setInput(suggestion.feature_type === 'address' ? address : suggestion.name)
      setSelected(true)
      setResult(null)
      onSelect({ name: suggestion.name, address, latitude, longitude })
    } catch {
      if (!controller.signal.aborted) setSelectionError('Could not select that location. Please try again.')
    } finally {
      if (!controller.signal.aborted) setResolving(false)
    }
  }

  async function confirmAddress() {
    if (!addressChoice || retrieval.current) return
    const controller = new AbortController()
    retrieval.current = controller
    setResolving(true)
    setSelectionError('')
    try {
      const address = confirmed.current?.mapbox_id === addressChoice.mapbox_id
        ? confirmed.current
        : await confirmListingAddress(addressChoice, mapboxAccessToken, controller.signal)
      if (controller.signal.aborted) return
      confirmed.current = address
      setSelected(true)
      setAddressChoice(null)
      setResult(null)
      onSelect(address)
    } catch {
      if (!controller.signal.aborted) setSelectionError('Could not confirm that address. Try again or enter it manually.')
    } finally {
      if (retrieval.current === controller) retrieval.current = null
      if (!controller.signal.aborted) setResolving(false)
    }
  }

  function handleKeyDown(event) {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Escape' && popupOpen) {
      event.preventDefault()
      close()
    }
    if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && eligible && !resolving) {
      event.preventDefault()
      setOpen(true)
      if (suggestions.length) {
        const direction = event.key === 'ArrowDown' ? 1 : -1
        setActiveIndex(index => index < 0
          ? (direction > 0 ? 0 : suggestions.length - 1)
          : (index + direction + suggestions.length) % suggestions.length)
      }
    }
    if (event.key === 'Enter' && popupOpen) {
      const suggestion = suggestions[activeIndex] ?? (listingAddress ? suggestions[0] : null)
      if (suggestion || (listingAddress && !current)) event.preventDefault()
      if (suggestion) selectDestination(suggestion)
    }
  }

  return (
    <div ref={root} className={styles.root}>
      <input
        id={id}
        name={name}
        required={required}
        maxLength={maxLength}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={popupOpen}
        aria-controls={hasOptions ? listId : undefined}
        aria-activedescendant={hasOptions && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
        autoComplete="off"
        className={inputClassName}
        placeholder={placeholder}
        value={query}
        onChange={event => changeQuery(event.target.value)}
        onFocus={() => setOpen(true)}
        onBlur={close}
        onKeyDown={handleKeyDown}
      />

      {popupOpen && (
        <div className={styles.dropdown}>
          {hasOptions ? (
            <ul id={listId} role="listbox" aria-label={listingAddress ? 'Address suggestions' : 'Destination suggestions'} className={styles.options}>
              {suggestions.map((suggestion, index) => (
                <li
                  id={`${listId}-${index}`}
                  key={suggestion.mapbox_id}
                  role="option"
                  aria-selected={index === activeIndex}
                  className={styles.option}
                  onPointerDown={event => event.preventDefault()}
                  onClick={() => selectDestination(suggestion)}
                >
                  <strong>{suggestion.name}</strong>
                  <span className={styles.location}>
                    {suggestion.place_formatted || suggestion.full_address || suggestion.address}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.status} role="status">
              {current ? current.error ?? (listingAddress ? 'No addresses found' : 'No locations found') : 'Searching…'}
            </p>
          )}
        </div>
      )}
      {addressChoice && (
        <div>
          <p>{addressChoice.address}</p>
          <button type="button" disabled={resolving} onClick={confirmAddress}>Confirm address</button>
          <button type="button" disabled={resolving} onClick={() => {
            setAddressChoice(null)
            setSelectionError('')
          }}>Use manual address</button>
        </div>
      )}
      {resolving && <p className={styles.status} role="status">Loading location…</p>}
      {selectionError && <p className={styles.status} role="status">{selectionError}</p>}
    </div>
  )
}
