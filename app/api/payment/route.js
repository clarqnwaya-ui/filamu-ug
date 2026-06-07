import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY  // service key needed to update payments
)

// POST /api/payment — initiate a MoMo payment
export async function POST(request) {
  const { userId, phone, plan, fullName } = await request.json()

  if (!phone || !plan || !userId) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
  }

  const prices = { monthly: 15000, yearly: 120000 }
  const amount = prices[plan]
  if (!amount) {
    return NextResponse.json({ error: 'Invalid plan' }, { status: 400 })
  }

  // Format Uganda phone number
  const formatted = phone.startsWith('+256')
    ? phone
    : '+256' + phone.replace(/^0/, '')

  // Detect MTN vs Airtel
  const local = formatted.replace('+256', '')
  const network = local.startsWith('77') || local.startsWith('78') || local.startsWith('39')
    ? 'MTN'
    : 'VODAFONE'

  try {
    const txRef = `filamu-${userId}-${Date.now()}`

    const flwRes = await fetch(
      'https://api.flutterwave.com/v3/charges?type=mobile_money_uganda',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.FLUTTERWAVE_SECRET_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tx_ref: txRef,
          amount,
          currency: 'UGX',
          email: `${userId}@filamu.ug`,
          phone_number: formatted,
          network,
          fullname: fullName || 'Filamu User',
          redirect_url: `${process.env.SITE_URL}/payment/callback`,
          meta: { userId, plan },
        }),
      }
    )

    const flwData = await flwRes.json()

    if (flwData.status === 'success') {
      // Save pending payment in database
      await supabase.from('payments').insert({
        user_id: userId,
        amount_ugx: amount,
        plan,
        phone_number: formatted,
        payment_method: network === 'MTN' ? 'mtn_momo' : 'airtel_money',
        flutterwave_ref: flwData.data.flw_ref,
        status: 'pending',
      })

      return NextResponse.json({
        success: true,
        message: 'Check your phone and enter your PIN to confirm payment'
      })
    }

    return NextResponse.json(
      { error: flwData.message || 'Payment failed to start' },
      { status: 400 }
    )
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}