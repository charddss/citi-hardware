import { beforeEach, describe, expect, it } from 'vitest'
import { createDemoAuthApi } from './auth.js'
import { createDemoAdminApi } from './admin.js'
import { createDemoCatalogApi } from './catalog.js'
import { resetDb } from './db.js'
import { signInAs, signOut } from '../../test/demo-helpers.js'

const auth = createDemoAuthApi()
const admin = createDemoAdminApi()
const catalog = createDemoCatalogApi()

const base = {
  fullName: 'Test Person',
  email: 'person@example.com',
  password: 'Secret123',
  phone: '09171234567',
}

describe('demo registration with roles', () => {
  beforeEach(async () => {
    resetDb()
    await signOut()
  })

  it('registers a customer without any access code', async () => {
    const { profile } = await auth.signUp({ ...base })
    expect(profile.role).toBe('customer')
  })

  it('registers staff with the correct access code', async () => {
    const { profile } = await auth.signUp({
      ...base,
      role: 'staff',
      accessCode: 'CITIHARD2026',
    })
    expect(profile.role).toBe('staff')
  })

  it('registers admin with the correct access code', async () => {
    const { profile } = await auth.signUp({
      ...base,
      role: 'admin',
      accessCode: 'CITIHARD2026',
    })
    expect(profile.role).toBe('admin')
  })

  it('rejects staff/admin registration with a wrong or missing code', async () => {
    await expect(auth.signUp({ ...base, role: 'staff' })).rejects.toThrow('Invalid access code')
    await expect(
      auth.signUp({ ...base, email: 'b@example.com', role: 'admin', accessCode: 'wrong' }),
    ).rejects.toThrow('Invalid access code')
  })

  it('honours an admin-changed access code', async () => {
    await signInAs('admin')
    await admin.updateSettings({ staff_registration_code: 'NEWCODE99' })
    await signOut()

    await expect(
      auth.signUp({ ...base, role: 'staff', accessCode: 'CITIHARD2026' }),
    ).rejects.toThrow('Invalid access code')

    const { profile } = await auth.signUp({
      ...base,
      role: 'staff',
      accessCode: 'NEWCODE99',
    })
    expect(profile.role).toBe('staff')
  })

  it('never exposes the access code to signed-out users or customers', async () => {
    let settings = await catalog.getSettings()
    expect(settings.staff_registration_code).toBe('')

    await signInAs('customer')
    settings = await catalog.getSettings()
    expect(settings.staff_registration_code).toBe('')

    await signOut()
    await signInAs('staff')
    settings = await catalog.getSettings()
    expect(settings.staff_registration_code).toBe('CITIHARD2026')
  })
})
