import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
)

// GET /api/movies — fetch all published movies
export async function GET(request) {
  const { searchParams } = new URL(request.url)
  const genre     = searchParams.get('genre')
  const freeOnly  = searchParams.get('free') === 'true'
  const search    = searchParams.get('search')
  const page      = parseInt(searchParams.get('page') || '1')
  const limit     = 20

  try {
    let query = supabase
      .from('movies')
      .select(`
        id, title, title_luganda, description, year,
        duration_min, rating, imdb_score, poster_url,
        is_free, is_featured, origin,
        movie_genres ( genres ( name ) )
      `)
      .eq('is_published', true)
      .order('created_at', { ascending: false })
      .range((page - 1) * limit, page * limit - 1)

    if (freeOnly) query = query.eq('is_free', true)
    if (search)   query = query.ilike('title', `%${search}%`)

    const { data, error } = await query
    if (error) throw error

    return NextResponse.json({ movies: data })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}