import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
)

// GET /api/auth — get current user profile
export async function GET(request) {
  const authHeader = request.headers.get('authorization')
  const token = authHeader?.replace('Bearer ', '')

  if (!token) {
    return NextResponse.json({ user: null })
  }

  try {
    // Get user from token
    const { data: { user }, error } = await supabase.auth.getUser(token)
    if (error || !user) return NextResponse.json({ user: null })

    // Get their profile + plan
    const { data: profile } = await supabase
      .from('profiles')
      .select('full_name, phone, plan, plan_expires_at')
      .eq('id', user.id)
      .single()

    const isPremium =
      profile?.plan === 'premium' &&
      (!profile?.plan_expires_at || new Date(profile.plan_expires_at) > new Date())

    return NextResponse.json({
      user: {
        id: user.id,
        phone: user.phone,
        email: user.email,
        ...profile,
        isPremium,
      }
    })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}