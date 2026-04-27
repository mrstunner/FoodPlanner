'use client'

import { useEffect, useRef, useState } from 'react'
import { getSupabase } from '@/lib/supabase'

interface ProductGroup {
  key: string
  product_name: string
  amounts: string[]
}

function combineAmounts(amounts: string[]): string {
  if (amounts.length === 0) return ''
  if (amounts.length === 1) return amounts[0]

  const parsed = amounts.map(a => {
    const m = a.trim().match(/^([\d.]+)\s*([a-zA-Z]*)$/)
    if (!m) return null
    const v = parseFloat(m[1])
    return isNaN(v) ? null : { value: v, unit: m[2].toLowerCase() }
  })

  if (parsed.every(p => p !== null)) {
    const units = new Set(parsed.map(p => p!.unit))
    if (units.size === 1) {
      const total = parsed.reduce((sum, p) => sum + p!.value, 0)
      const unit = parsed[0]!.unit
      const formatted = Number.isInteger(total) ? String(total) : String(parseFloat(total.toFixed(3)))
      return unit ? `${formatted}${unit}` : formatted
    }
  }

  return amounts.join(' + ')
}

function getMonday(): Date {
  const today = new Date()
  const day = today.getDay()
  const monday = new Date(today)
  monday.setDate(today.getDate() - day + (day === 0 ? -6 : 1))
  monday.setHours(0, 0, 0, 0)
  return monday
}

function localDateStr(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function formatWeekRange(dateStr: string): string {
  const start = new Date(dateStr + 'T00:00:00')
  const end = new Date(start)
  end.setDate(start.getDate() + 6)
  const opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }
  return `${start.toLocaleDateString('en-US', opts)} – ${end.toLocaleDateString('en-US', { ...opts, year: 'numeric' })}`
}

export default function BuyListPage() {
  const [products, setProducts] = useState<ProductGroup[]>([])
  const [checked, setChecked] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [hasPlan, setHasPlan] = useState(false)
  const userIdRef = useRef<string | null>(null)

  const weekStart = localDateStr(getMonday())

  useEffect(() => { loadBuyList() }, [])

  async function persistChecked(keys: Set<string>) {
    const uid = userIdRef.current
    if (!uid) return
    await getSupabase()
      .from('buylist_checked')
      .upsert({ user_id: uid, week_start: weekStart, product_keys: [...keys], updated_at: new Date().toISOString() },
        { onConflict: 'user_id,week_start' })
  }

  async function loadBuyList() {
    const { data: { user } } = await getSupabase().auth.getUser()
    if (!user) return
    userIdRef.current = user.id

    const { data: plan } = await getSupabase()
      .from('weekly_plans')
      .select(`
        id,
        plan_meals (
          meal:meals (
            name,
            ingredients:meal_ingredients ( product_name, amount, sort_order )
          )
        )
      `)
      .eq('user_id', user.id)
      .eq('week_start', weekStart)
      .maybeSingle()

    if (!plan) { setLoading(false); return }

    setHasPlan(true)

    // Collect all ingredients, grouped by normalised product name
    const map = new Map<string, ProductGroup>()

    for (const pm of (plan.plan_meals ?? []) as any[]) {
      const meal = pm.meal
      if (!meal) continue
      const sorted = [...(meal.ingredients ?? []) as any[]].sort((a, b) => a.sort_order - b.sort_order)
      for (const ing of sorted) {
        const name = ing.product_name?.trim()
        if (!name) continue
        const key = name.toLowerCase()
        if (!map.has(key)) {
          map.set(key, { key, product_name: name, amounts: [] })
        }
        if (ing.amount?.trim()) {
          map.get(key)!.amounts.push(ing.amount.trim())
        }
      }
    }

    setProducts([...map.values()])

    const { data: checkedData } = await getSupabase()
      .from('buylist_checked')
      .select('product_keys')
      .eq('user_id', user.id)
      .eq('week_start', weekStart)
      .maybeSingle()
    if (checkedData?.product_keys) setChecked(new Set(checkedData.product_keys))

    setLoading(false)
  }

  function toggleChecked(key: string) {
    setChecked(prev => {
      const next = new Set(prev)
      next.has(key) ? next.delete(key) : next.add(key)
      persistChecked(next)
      return next
    })
  }

  const unchecked = products.filter(p => !checked.has(p.key))
  const checkedItems = products.filter(p => checked.has(p.key))

  if (loading) return <div className="text-gray-400 text-sm py-8 text-center">Loading...</div>

  return (
    <div>
      <div className="mb-4">
        <h1 className="text-lg font-semibold text-gray-900">Buy List</h1>
        <p className="text-sm text-gray-500">{formatWeekRange(weekStart)}</p>
      </div>

      {!hasPlan ? (
        <div className="bg-white rounded-xl border border-gray-200 p-6 text-center text-sm text-gray-400">
          No plan for this week yet. Go to the <strong className="text-gray-600">Planner</strong> tab to set one up.
        </div>
      ) : products.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-6 text-center text-sm text-gray-400">
          No ingredients found. Add ingredients to your meals in the <strong className="text-gray-600">Meals</strong> tab.
        </div>
      ) : (
        <div className="space-y-3">
          {unchecked.length > 0 && (
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
              <ul className="divide-y divide-gray-100">
                {unchecked.map(item => (
                  <li key={item.key}>
                    <button
                      onClick={() => toggleChecked(item.key)}
                      className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-gray-50 transition-colors"
                    >
                      <span className="w-4 h-4 rounded border-2 border-gray-300 shrink-0" />
                      <span className="flex-1 text-sm text-gray-800">{item.product_name}</span>
                      {item.amounts.length > 0 && (
                        <span className="text-sm text-gray-400">{combineAmounts(item.amounts)}</span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {checkedItems.length > 0 && (
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="px-4 py-2.5 bg-gray-50 border-b border-gray-100 flex items-center justify-between">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">
                  Done ({checkedItems.length})
                </p>
                <button
                  onClick={() => { const empty = new Set<string>(); setChecked(empty); persistChecked(empty) }}
                  className="text-xs text-gray-400 hover:text-gray-600"
                >
                  Uncheck all
                </button>
              </div>
              <ul className="divide-y divide-gray-100">
                {checkedItems.map(item => (
                  <li key={item.key}>
                    <button
                      onClick={() => toggleChecked(item.key)}
                      className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-gray-50 transition-colors"
                    >
                      <span className="w-4 h-4 rounded border-2 border-green-500 bg-green-500 shrink-0 flex items-center justify-center">
                        <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 10 8">
                          <path d="M1 4l3 3 5-6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                      </span>
                      <span className="flex-1 text-sm text-gray-400 line-through">{item.product_name}</span>
                      {item.amounts.length > 0 && (
                        <span className="text-sm text-gray-300">{combineAmounts(item.amounts)}</span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
