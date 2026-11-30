import { useId, useState } from 'react'

const TYPES = ['Driveway', 'Garage', 'Parking Lot', 'Street / Curbside', 'Covered Parking', 'Carport', 'Private Space']

export default function ParkingTypeField({ initialValue = '', initialOther = false, onChange, className, inputClassName, labelClassName }) {
  const labelId = useId()
  const [choice, setChoice] = useState(() => initialOther || (initialValue && !TYPES.includes(initialValue)) ? 'Other' : initialValue)
  const [custom, setCustom] = useState(() => choice === 'Other' ? initialValue : '')

  return (
    <>
      <label className={className}>
        <span id={labelId} className={labelClassName}>Parking type</span>
        <select className={inputClassName} name="parking-type" aria-labelledby={labelId} value={choice} onChange={event => {
          const next = event.target.value
          setChoice(next)
          onChange?.(next === 'Other' ? custom : next, next === 'Other')
        }}>
          <option value="">Select parking type (optional)</option>
          {TYPES.map(type => <option key={type}>{type}</option>)}
          <option>Other</option>
        </select>
      </label>
      {choice === 'Other' && (
        <label className={className}>
          <span className={labelClassName}>Custom parking type</span>
          <input className={inputClassName} name="custom-parking-type" maxLength={60} required value={custom}
            onChange={event => {
              setCustom(event.target.value)
              onChange?.(event.target.value, true)
            }} />
        </label>
      )}
    </>
  )
}
