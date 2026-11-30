import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import Navbar from '../components/Navbar'
import styles from './ProfilePage.module.css'

const MOCK_USER = { firstName: 'Christopher', lastName: 'M', email: 'chris@example.com' }

const PAST_BOOKINGS = [
  {
    id: 1,
    title: 'Private Driveway — Downtown',
    address: '142 Main St, Springfield',
    date: 'Nov 10, 2026',
    time: '9:00 AM – 12:00 PM',
    total: 24,
    type: 'Driveway',
  },
  {
    id: 2,
    title: 'Covered Spot Near Stadium',
    address: '88 Park Ave, Springfield',
    date: 'Oct 28, 2026',
    time: '6:00 PM – 10:00 PM',
    total: 48,
    type: 'Covered',
  },
  {
    id: 3,
    title: 'Garage Spot — Midtown',
    address: '500 Commerce Dr, Springfield',
    date: 'Oct 5, 2026',
    time: '8:00 AM – 5:00 PM',
    total: 135,
    type: 'Garage',
  },
]

const TYPE_COLORS = {
  Driveway: { bg: '#eff8ff', color: '#1a7fd4' },
  Covered:  { bg: '#f0fdf4', color: '#16a34a' },
  Lot:      { bg: '#fff7ed', color: '#ea580c' },
  Garage:   { bg: '#faf5ff', color: '#9333ea' },
}

export default function ProfilePage() {
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [firstName, setFirstName] = useState(MOCK_USER.firstName)
  const [lastName, setLastName]   = useState(MOCK_USER.lastName)
  const [email, setEmail]         = useState(MOCK_USER.email)
  const [saved, setSaved]         = useState(false)
  const [profilePic, setProfilePic] = useState(null)
  const fileInputRef = useRef(null)

  const handleSave = () => {
    // TODO: PATCH /users/me with updated fields
    setSaved(true)
    setEditing(false)
    setTimeout(() => setSaved(false), 3000)
  }

  const handlePicChange = (e) => {
    const file = e.target.files[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => setProfilePic(ev.target.result)
    reader.readAsDataURL(file)
  }

  return (
    <div className={styles.page}>
      <Navbar user={{ firstName, lastName, email }} />

      <main className={styles.main}>
        <div className={styles.layout}>
        <div className={styles.card}>
          {/* Avatar */}
          <div className={styles.avatarWrapper} onClick={() => fileInputRef.current.click()} title="Change photo">
            {profilePic ? (
              <img src={profilePic} alt="Profile" className={styles.avatarImg} />
            ) : (
              <div className={styles.avatarCircle}>
                {firstName[0]}{lastName[0]}
              </div>
            )}
            <div className={styles.avatarOverlay}>📷</div>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={handlePicChange}
          />
          <p className={styles.picHint}>Click photo to change</p>

          <h1 className={styles.name}>{firstName} {lastName}</h1>
          <p className={styles.emailLabel}>{email}</p>

          {saved && (
            <div className={styles.savedBanner}>✅ Profile updated!</div>
          )}

          <div className={styles.divider} />

          {/* Fields */}
          <div className={styles.fields}>
            <div className={styles.field}>
              <label className={styles.label}>First name</label>
              {editing ? (
                <input
                  className={styles.input}
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                />
              ) : (
                <p className={styles.value}>{firstName}</p>
              )}
            </div>

            <div className={styles.field}>
              <label className={styles.label}>Last name</label>
              {editing ? (
                <input
                  className={styles.input}
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                />
              ) : (
                <p className={styles.value}>{lastName}</p>
              )}
            </div>

            <div className={styles.field}>
              <label className={styles.label}>Email</label>
              {editing ? (
                <input
                  className={styles.input}
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              ) : (
                <p className={styles.value}>{email}</p>
              )}
            </div>

            <div className={styles.field}>
              <label className={styles.label}>Password</label>
              <p className={styles.value}>••••••••</p>
            </div>
          </div>

          <div className={styles.divider} />

          {/* Actions */}
          <div className={styles.actions}>
            {editing ? (
              <>
                <button className={styles.saveBtn} onClick={handleSave}>Save changes</button>
                <button className={styles.cancelBtn} onClick={() => setEditing(false)}>Cancel</button>
              </>
            ) : (
              <button className={styles.editBtn} onClick={() => setEditing(true)}>Edit profile</button>
            )}
            <button className={styles.backBtn} onClick={() => navigate('/home')}>← Back to home</button>
          </div>
        </div>

        {/* Past Bookings */}
        <div className={styles.pastSection}>
          <h2 className={styles.pastTitle}>🅿 Past Bookings</h2>
          {PAST_BOOKINGS.length === 0 ? (
            <p className={styles.noPast}>No past bookings yet.</p>
          ) : (
            <div className={styles.pastList}>
              {PAST_BOOKINGS.map((b) => {
                const typeStyle = TYPE_COLORS[b.type] ?? { bg: '#f1f5f9', color: '#475569' }
                return (
                  <div key={b.id} className={styles.pastCard}>
                    <div className={styles.pastCardLeft}>
                      <span
                        className={styles.pastTypeBadge}
                        style={{ background: typeStyle.bg, color: typeStyle.color }}
                      >
                        {b.type}
                      </span>
                      <p className={styles.pastCardTitle}>{b.title}</p>
                      <p className={styles.pastCardAddress}>📍 {b.address}</p>
                      <p className={styles.pastCardTime}>📅 {b.date} &nbsp;·&nbsp; 🕐 {b.time}</p>
                    </div>
                    <div className={styles.pastCardRight}>
                      <p className={styles.pastCardTotal}>${b.total}</p>
                      <button
                        className={styles.viewBtn}
                        onClick={() => navigate(`/listing/${b.id}`)}
                      >
                        View spot
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        </div>
      </main>
    </div>
  )
}
