'use client'

import { useEffect, useState } from 'react'
import { getSupabase } from '@/lib/supabase'

interface PlanMeal {
  id: string
  meal_id: string | null
  slot_type: 'main' | 'extra'
  slot_index: number
  meal: { name: string } | null
}

interface Plan {
  id: string
  week_start: string
  plan_meals: PlanMeal[]
}

function getMonday(): string {
  const today = new Date()
  const day = today.getDay()
  const monday = new Date(today)
  monday.setDate(today.getDate() - day + (day === 0 ? -6 : 1))
  monday.setHours(0, 0, 0, 0)
  const y = monday.getFullYear()
  const m = String(monday.getMonth() + 1).padStart(2, '0')
  const d = String(monday.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function formatWeekRange(dateStr: string): string {
  const start = new Date(dateStr + 'T00:00:00')
  const end = new Date(start)
  end.setDate(start.getDate() + 6)
  const opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }
  return `${start.toLocaleDateString('en-US', opts)} – ${end.toLocaleDateString('en-US', { ...opts, year: 'numeric' })}`
}

export default function HistoryPage() {
  const [plans, setPlans] = useState<Plan[]>([])
  const [loading, setLoading] = useState(true)
  const [expanded, setExpanded] = useState<string | null>(null)

  useEffect(() => { loadHistory() }, [])

  async function loadHistory() {
    const { data: { user } } = await getSupabase().auth.getUser()
    if (!user) return

    const { data } = await getSupabase()
      .from('weekly_plans')
      .select('id, week_start, plan_meals(id, meal_id, slot_type, slot_index, meal:meals(name))')
      .eq('user_id', user.id)
      .lt('week_start', getMonday())
      .order('week_start', { ascending: false })

    setPlans((data ?? []) as unknown as Plan[])
    setLoading(false)
  }

  if (loading) return <div className="text-gray-400 text-sm py-8 text-center">Loading...</div>

  return (
    <div>
      <h1 className="text-lg font-semibold text-gray-900 mb-4">History</h1>

      {plans.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-6 text-center text-sm text-gray-400">
          No past weeks yet.
        </div>
      ) : (
        <div className="space-y-2">
          {plans.map(plan => {
            const isOpen = expanded === plan.id
            const mains = plan.plan_meals
              .filter(pm => pm.slot_type === 'main' && pm.meal)
              .sort((a, b) => a.slot_index - b.slot_index)
            const extras = plan.plan_meals
              .filter(pm => pm.slot_type === 'extra' && pm.meal)
              .sort((a, b) => a.slot_index - b.slot_index)

            return (
              <div key={plan.id} className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                <button
                  onClick={() => setExpanded(isOpen ? null : plan.id)}
                  className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-gray-50 transition-colors"
                >
                  <span className="text-sm font-medium text-gray-900">
                    {formatWeekRange(plan.week_start)}
                  </span>
                  <span className="text-gray-400 text-xs ml-2">{isOpen ? '▲' : '▼'}</span>
                </button>

                {isOpen && (
                  <div className="px-4 pb-4 border-t border-gray-100 pt-3 space-y-1">
                    {mains.length === 0 && extras.length === 0 ? (
                      <p className="text-sm text-gray-400">No meals recorded.</p>
                    ) : (
                      <>
                        {mains.map((pm, idx) => (
                          <div key={pm.id} className="flex gap-3 text-sm">
                            <span className="text-gray-400 w-14 shrink-0">Meal {idx + 1}</span>
                            <span className="text-gray-800">{pm.meal?.name}</span>
                          </div>
                        ))}
                        {extras.length > 0 && (
                          <>
                            <p className="pt-2 text-xs font-medium text-gray-400 uppercase tracking-wide">Extra</p>
                            {extras.map(pm => (
                              <div key={pm.id} className="text-sm text-gray-600">
                                {pm.meal?.name}
                              </div>
                            ))}
                          </>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
