export function createSupabaseAuthApi(supabase) {
  async function fetchProfile(userId) {
    const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single()
    if (error) return null
    return data
  }

  return {
    async getSession() {
      const { data, error } = await supabase.auth.getSession()
      if (error || !data.session) return { user: null, profile: null }
      return { user: data.session.user, profile: await fetchProfile(data.session.user.id) }
    },

    onAuthStateChange(cb) {
      const { data } = supabase.auth.onAuthStateChange(async (_event, session) => {
        const profile = session?.user ? await fetchProfile(session.user.id) : null
        cb(session?.user ?? null, profile)
      })
      return () => data.subscription.unsubscribe()
    },

    async signIn(email, password) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw new Error(normalizeAuthError(error))
      const profile = await fetchProfile(data.user.id)
      return { user: data.user, profile }
    },

    async signUp({ fullName, email, password, phone, role = 'customer', accessCode = '' }) {
      const meta = { full_name: fullName, phone, role }
      if (accessCode) meta.access_code = accessCode
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: meta },
      })
      if (error) throw new Error(normalizeAuthError(error))
      const profile = data.user ? await fetchProfile(data.user.id) : null
      return { user: data.user, profile }
    },

    async signOut() {
      await supabase.auth.signOut()
    },

    async updateProfile(patch) {
      const { data: userData } = await supabase.auth.getUser()
      if (!userData?.user) throw new Error('You must be signed in.')
      const { id, role, email, ...safe } = patch
      const { data, error } = await supabase
        .from('profiles')
        .update(safe)
        .eq('id', userData.user.id)
        .select()
        .single()
      if (error) throw new Error(normalizeAuthError(error))
      return data
    },

    async sendPasswordReset(email) {
      const { error } = await supabase.auth.resetPasswordForEmail(email)
      if (error) throw new Error(normalizeAuthError(error))
    },
  }
}

function normalizeAuthError(error) {
  const msg = error?.message || 'Authentication failed.'
  if (msg.includes('Invalid login credentials')) return 'Invalid email or password.'
  if (msg.includes('already registered')) return 'An account with this email already exists.'
  if (msg.includes('Email not confirmed'))
    return 'Please confirm your email address before signing in.'
  if (msg.includes('Database error saving new user'))
    return 'Registration failed. If you selected staff or admin, double-check the access code.'
  return msg
}
