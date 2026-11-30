import { Link, useOutletContext } from 'react-router-dom'
import Navbar from '../components/Navbar'
import { useApiResource } from '../api/useApiResource'
import styles from './ProfilePage.module.css'

export default function ProfilePage() {
  const account = useOutletContext()
  const { name, email, is_owner: isHost, created_at: createdAt } = account.data
  const initials = name.trim().split(/\s+/).filter(Boolean)
  const history = useApiResource('/users/me/reservations')
  const listings = useApiResource('/parking-spots', { authenticated: false })
  const byId = new Map(listings.data?.map(spot => [spot.id, spot]))
  const past = history.data?.filter(booking =>
    booking.status === 'cancelled' || booking.status === 'completed',
  )

  return (
    <div className={styles.page}>
      <Navbar accountResource={account} />
      <main className={styles.main}>
        <div className={styles.layout}>
          <div className={styles.card}>
            <div className={styles.avatarCircle} aria-hidden="true">
              {initials[0]?.[0]}{initials.length > 1 && initials.at(-1)[0]}
            </div>
            <h1 className={styles.name}>{name}</h1>
            <p className={styles.emailLabel}>{email}</p>
            <div className={styles.divider} />
            <dl className={styles.fields}>
              <div className={styles.field}><dt className={styles.label}>Name</dt><dd className={styles.value}>{name}</dd></div>
              <div className={styles.field}><dt className={styles.label}>Email</dt><dd className={styles.value}>{email}</dd></div>
              <div className={styles.field}><dt className={styles.label}>Account role</dt><dd className={styles.value}>{isHost ? 'Host and renter' : 'Renter'}</dd></div>
              {createdAt && <div className={styles.field}><dt className={styles.label}>Member since</dt><dd className={styles.value}>{new Date(createdAt).toLocaleDateString()}</dd></div>}
            </dl>
            <div className={styles.divider} />
            <div className={styles.actions}>
              <Link className={styles.editBtn} to="/host">{isHost ? 'Host Dashboard' : 'Become a host'}</Link>
              <Link className={styles.backBtn} to="/home">← Back to home</Link>
            </div>
          </div>
          <section className={styles.pastSection}>
            <h2 className={styles.pastTitle}>🅿 Past Bookings</h2>
            {history.loading && <p role="status">Loading your booking history…</p>}
            {history.error && <p role="alert">{history.error.message} <button onClick={history.reload}>Try again</button></p>}
            {past?.length === 0 && <p className={styles.noPast}>No past bookings yet.</p>}
            {past?.length > 0 && listings.error && <p role="status">Listing details are unavailable. <button onClick={listings.reload}>Try again</button></p>}
            <div className={styles.pastList}>
              {past?.map(booking => {
                const spot = byId.get(booking.spot_id)
                return (
                  <div key={booking.id} className={styles.pastCard}>
                    <div className={styles.pastCardLeft}>
                      <span className={styles.pastTypeBadge}>{booking.status === 'cancelled' ? 'Cancelled' : 'Completed'}</span>
                      <p className={styles.pastCardTitle}>{spot?.title || spot?.address || `Parking spot #${booking.spot_id}`}</p>
                      {spot?.title && <p className={styles.pastCardAddress}>{spot.address}</p>}
                      <p className={styles.pastCardTime}>{new Date(booking.start_time).toLocaleString()} – {new Date(booking.end_time).toLocaleString()}</p>
                    </div>
                    <div className={styles.pastCardRight}>
                      {booking.total_cost != null && <p className={styles.pastCardTotal}>${Number(booking.total_cost).toFixed(2)}</p>}
                      <Link className={styles.viewBtn} to={`/listing/${booking.spot_id}`}>View spot</Link>
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}
