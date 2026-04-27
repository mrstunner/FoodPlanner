'use client'

import { useEffect, useRef, useState } from 'react'
import { getSupabase } from '@/lib/supabase'
import type { Meal } from '@/types'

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

export default function PlannerPage() {
  const [meals, setMeals] = useState<Meal[]>([])
  const [mainSlots, setMainSlots] = useState<(string | null)[]>([null, null, null])
  const [extraSlots, setExtraSlots] = useState<(string | null)[]>([])
  const [planId, setPlanId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const autoSaveEnabled = useRef(false)
  const isSavingRef = useRef(false)
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const weekStart = localDateStr(getMonday())

  useEffect(() => { loadData() }, [])

  // Enable auto-save only after the initial data load settles
  useEffect(() => {
    if (loading) return
    const id = setTimeout(() => { autoSaveEnabled.current = true }, 0)
    return () => clearTimeout(id)
  }, [loading])

  // Debounced auto-save on any slot change
  useEffect(() => {
    if (!autoSaveEnabled.current) return
    const timer = setTimeout(() => handleSave(), 800)
    return () => clearTimeout(timer)
  }, [mainSlots, extraSlots]) // eslint-disable-line react-hooks/exhaustive-deps

  async function loadData() {
    const { data: { user } } = await getSupabase().auth.getUser()
    if (!user) return

    const sb = getSupabase()
    const [{ data: mealsData }, { data: plan }] = await Promise.all([
      sb
        .from('meals')
        .select('id, name')
        .eq('user_id', user.id)
        .order('name'),
      sb
        .from('weekly_plans')
        .select('id, plan_meals(*)')
        .eq('user_id', user.id)
        .eq('week_start', weekStart)
        .maybeSingle(),
    ])

    setMeals((mealsData ?? []) as Meal[])

    if (plan) {
      setPlanId(plan.id)
      const mains: (string | null)[] = [null, null, null]
      const extras: (string | null)[] = []
      for (const pm of (plan.plan_meals ?? [])) {
        if (pm.slot_type === 'main') {
          mains[pm.slot_index] = pm.meal_id
        } else {
          while (extras.length <= pm.slot_index) extras.push(null)
          extras[pm.slot_index] = pm.meal_id
        }
      }
      setMainSlots(mains)
      setExtraSlots(extras)
    }

    setLoading(false)
  }

  async function handleSave() {
    if (isSavingRef.current) return
    isSavingRef.current = true
    setSaving(true)
    setSaved(false)
    if (savedTimerRef.current) clearTimeout(savedTimerRef.current)

    const { data: { user } } = await getSupabase().auth.getUser()
    if (!user) { setSaving(false); isSavingRef.current = false; return }

    let currentPlanId = planId
    if (!currentPlanId) {
      const { data: newPlan } = await getSupabase()
        .from('weekly_plans')
        .insert({ user_id: user.id, week_start: weekStart })
        .select('id')
        .single()
      currentPlanId = newPlan?.id ?? null
      setPlanId(currentPlanId)
    }
    if (!currentPlanId) { setSaving(false); return }

    await getSupabase().from('plan_meals').delete().eq('plan_id', currentPlanId)

    const rows = [
      ...mainSlots.map((meal_id, idx) => ({
        plan_id: currentPlanId!,
        meal_id: meal_id ?? null,
        slot_type: 'main',
        slot_index: idx,
      })),
      ...extraSlots.map((meal_id, idx) => ({
        plan_id: currentPlanId!,
        meal_id: meal_id ?? null,
        slot_type: 'extra',
        slot_index: idx,
      })),
    ]

    if (rows.length > 0) await getSupabase().from('plan_meals').insert(rows)

    isSavingRef.current = false
    setSaving(false)
    setSaved(true)
    savedTimerRef.current = setTimeout(() => setSaved(false), 2000)
  }

  if (loading) return <div className="text-gray-400 text-sm py-8 text-center">Loading...</div>

  return (
    <div>
      <div className="flex items-start justify-between mb-4">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">This Week</h1>
          <p className="text-sm text-gray-500">{formatWeekRange(weekStart)}</p>
        </div>
        <span className="text-sm">
          {saving ? (
            <span className="text-gray-400">Saving...</span>
          ) : saved ? (
            <span className="text-green-600">Saved ✓</span>
          ) : null}
        </span>
      </div>

      {meals.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-6 text-center text-sm text-gray-400">
          Add meals in the <strong className="text-gray-600">Meals</strong> tab first.
        </div>
      ) : (
        <div className="space-y-3">
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 space-y-3">
            <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Meals</p>
            {mainSlots.map((mealId, idx) => (
              <div key={idx} className="flex items-center gap-3">
                <span className="text-sm text-gray-400 w-14 shrink-0">Meal {idx + 1}</span>
                <select
                  value={mealId ?? ''}
                  onChange={e => {
                    const updated = [...mainSlots]
                    updated[idx] = e.target.value || null
                    setMainSlots(updated)
                  }}
                  className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent bg-white"
                >
                  <option value="">— none —</option>
                  {meals.map(m => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Extra meals</p>
              <button
                onClick={() => setExtraSlots([...extraSlots, null])}
                className="text-xs text-green-600 hover:text-green-700 font-medium"
              >
                + Add
              </button>
            </div>
            {extraSlots.length === 0 && (
              <p className="text-sm text-gray-400">No extra meals added.</p>
            )}
            {extraSlots.map((mealId, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <select
                  value={mealId ?? ''}
                  onChange={e => {
                    const updated = [...extraSlots]
                    updated[idx] = e.target.value || null
                    setExtraSlots(updated)
                  }}
                  className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent bg-white"
                >
                  <option value="">— select meal —</option>
                  {meals.map(m => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </select>
                <button
                  onClick={() => setExtraSlots(extraSlots.filter((_, i) => i !== idx))}
                  className="text-gray-400 hover:text-red-500 transition-colors text-lg leading-none"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
