import { loadDb, saveDb, nextId, nowIso } from './db.js'

const listeners = new Set()

function toUser(profile) {
  return { id: profile.id, email: profile.email }
}

function notify(profile) {
  listeners.forEach((cb) => {
    try {
      cb(profile ? toUser(profile) : null, profile || null)
    } catch {
      /* listener error must not break auth */
    }
  })
}

export function createDemoAuthApi() {
  return {
    async getSession() {
      const db = loadDb()
      if (!db.session?.userId) return { user: null, profile: null }
      const profile = db.profiles.find((p) => p.id === db.session.userId) || null
      return { user: profile ? toUser(profile) : null, profile }
    },

    onAuthStateChange(cb) {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },

    async signIn(email, password) {
      const db = loadDb()
      const profile = db.profiles.find(
        (p) => p.email.toLowerCase() === email.trim().toLowerCase(),
      )
      if (!profile) throw new Error('No account found for this email address.')
      if (profile.password !== password) throw new Error('Incorrect password.')
      if (profile.is_active === false) throw new Error('This account has been deactivated.')
      db.session = { userId: profile.id, at: nowIso() }
      saveDb(db)
      notify(profile)
      return { user: toUser(profile), profile }
    },

    async signUp({ fullName, email, password, phone, role = 'customer', accessCode = '' }) {
      const db = loadDb()
      if (db.profiles.some((p) => p.email.toLowerCase() === email.trim().toLowerCase())) {
        throw new Error('An account with this email already exists.')
      }
      let assignedRole = ['customer', 'staff', 'admin'].includes(role) ? role : 'customer'
      if (assignedRole === 'staff' || assignedRole === 'admin') {
        // Mirrors the database trigger: the access code is verified server-side.
        const expected = String(db.settings?.staff_registration_code ?? '').trim()
        if (!expected || String(accessCode ?? '').trim() !== expected) {
          throw new Error('Invalid access code for staff or admin registration.')
        }
      } else {
        assignedRole = 'customer'
      }
      const profile = {
        id: nextId(db, 'demo-user'),
        email: email.trim(),
        password,
        full_name: fullName.trim(),
        phone: phone?.trim() || '',
        role: assignedRole,
        is_active: true,
        created_at: nowIso(),
        updated_at: nowIso(),
      }
      db.profiles.push(profile)
      db.session = { userId: profile.id, at: nowIso() }
      saveDb(db)
      notify(profile)
      return { user: toUser(profile), profile }
    },

    async signOut() {
      const db = loadDb()
      db.session = null
      saveDb(db)
      notify(null)
    },

    async updateProfile(patch) {
      const db = loadDb()
      const profile = db.profiles.find((p) => p.id === db.session?.userId)
      if (!profile) throw new Error('You must be signed in.')
      const { role, id, email, password, ...safe } = patch
      Object.assign(profile, safe, { updated_at: nowIso() })
      saveDb(db)
      notify(profile)
      return profile
    },

    async sendPasswordReset(email) {
      const db = loadDb()
      if (!db.profiles.some((p) => p.email.toLowerCase() === email.trim().toLowerCase())) {
        throw new Error('No account found for this email address.')
      }
      /* Demo mode cannot send real emails. */
    },

    async getUserById(id) {
      const db = loadDb()
      return db.profiles.find((p) => p.id === id) || null
    },
  }
}
