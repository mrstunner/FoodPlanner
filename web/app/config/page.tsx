'use client'

import { useEffect, useState } from 'react'
import { getSupabase } from '@/lib/supabase'
import type { Meal } from '@/types'

interface IngredientDraft {
  id?: string
  product_name: string
  amount: string
}

interface MealForm {
  id?: string
  name: string
  ingredients: IngredientDraft[]
}

function emptyForm(): MealForm {
  return { name: '', ingredients: [{ product_name: '', amount: '' }] }
}

export default function ConfigPage() {
  const [meals, setMeals] = useState<Meal[]>([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState<MealForm | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { loadMeals() }, [])

  async function loadMeals() {
    const { data: { user } } = await getSupabase().auth.getUser()
    if (!user) return
    const { data } = await getSupabase()
      .from('meals')
      .select('*, ingredients:meal_ingredients(*)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: true })
    setMeals(data ?? [])
    setLoading(false)
  }

  function openEdit(meal: Meal) {
    setError('')
    setForm({
      id: meal.id,
      name: meal.name,
      ingredients: meal.ingredients?.length
        ? [...meal.ingredients]
            .sort((a, b) => a.sort_order - b.sort_order)
            .map(i => ({ id: i.id, product_name: i.product_name, amount: i.amount }))
        : [{ product_name: '', amount: '' }],
    })
  }

  function updateIngredient(idx: number, field: 'product_name' | 'amount', value: string) {
    if (!form) return
    const updated = [...form.ingredients]
    updated[idx] = { ...updated[idx], [field]: value }
    setForm({ ...form, ingredients: updated })
  }

  async function handleSave() {
    if (!form) return
    setError('')
    if (!form.name.trim()) { setError('Meal name is required'); return }

    setSaving(true)
    const { data: { user } } = await getSupabase().auth.getUser()
    if (!user) { setSaving(false); return }

    const validIngredients = form.ingredients.filter(
      i => i.product_name.trim() || i.amount.trim()
    )

    if (form.id) {
      await getSupabase().from('meals').update({ name: form.name.trim() }).eq('id', form.id)
      await getSupabase().from('meal_ingredients').delete().eq('meal_id', form.id)
      if (validIngredients.length > 0) {
        await getSupabase().from('meal_ingredients').insert(
          validIngredients.map((i, idx) => ({
            meal_id: form.id,
            product_name: i.product_name.trim(),
            amount: i.amount.trim(),
            sort_order: idx,
          }))
        )
      }
    } else {
      const { data: newMeal } = await getSupabase()
        .from('meals')
        .insert({ user_id: user.id, name: form.name.trim() })
        .select()
        .single()
      if (newMeal && validIngredients.length > 0) {
        await getSupabase().from('meal_ingredients').insert(
          validIngredients.map((i, idx) => ({
            meal_id: newMeal.id,
            product_name: i.product_name.trim(),
            amount: i.amount.trim(),
            sort_order: idx,
          }))
        )
      }
    }

    setSaving(false)
    setForm(null)
    loadMeals()
  }

  async function handleDelete(mealId: string) {
    if (!confirm('Delete this meal?')) return
    await getSupabase().from('meals').delete().eq('id', mealId)
    setMeals(meals.filter(m => m.id !== mealId))
  }

  if (loading) return <div className="text-gray-400 text-sm py-8 text-center">Loading...</div>

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-lg font-semibold text-gray-900">Meals</h1>
        {!form && (
          <button
            onClick={() => { setError(''); setForm(emptyForm()) }}
            className="bg-green-600 hover:bg-green-700 text-white text-sm font-medium px-3 py-1.5 rounded-lg transition-colors"
          >
            + Add meal
          </button>
        )}
      </div>

      {form && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 mb-4">
          <h2 className="text-sm font-semibold text-gray-700 mb-3">
            {form.id ? 'Edit meal' : 'New meal'}
          </h2>

          <div className="mb-3">
            <input
              type="text"
              placeholder="Meal name"
              value={form.name}
              onChange={e => setForm({ ...form, name: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
            />
          </div>

          <div className="space-y-2 mb-3">
            <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Ingredients</p>
            {form.ingredients.map((ing, idx) => (
              <div key={idx} className="flex gap-2 items-center">
                <input
                  type="text"
                  placeholder="Product"
                  value={ing.product_name}
                  onChange={e => updateIngredient(idx, 'product_name', e.target.value)}
                  className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
                />
                <input
                  type="text"
                  placeholder="Amount"
                  value={ing.amount}
                  onChange={e => updateIngredient(idx, 'amount', e.target.value)}
                  className="w-28 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
                />
                {form.ingredients.length > 1 && (
                  <button
                    onClick={() =>
                      setForm({ ...form, ingredients: form.ingredients.filter((_, i) => i !== idx) })
                    }
                    className="text-gray-400 hover:text-red-500 transition-colors text-lg leading-none pb-0.5"
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
            <button
              onClick={() =>
                setForm({ ...form, ingredients: [...form.ingredients, { product_name: '', amount: '' }] })
              }
              className="text-sm text-green-600 hover:text-green-700 font-medium"
            >
              + Add ingredient
            </button>
          </div>

          {error && <p className="text-red-600 text-sm mb-2">{error}</p>}

          <div className="flex gap-2 justify-end">
            <button
              onClick={() => { setForm(null); setError('') }}
              className="text-sm text-gray-600 hover:text-gray-800 px-3 py-1.5 rounded-lg border border-gray-200 hover:border-gray-300 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white text-sm font-medium px-3 py-1.5 rounded-lg transition-colors"
            >
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {meals.length === 0 && !form && (
          <div className="text-center py-12 text-gray-400 text-sm">
            No meals yet. Add your first meal above.
          </div>
        )}
        {meals.map(meal => (
          <div key={meal.id} className="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h3 className="font-medium text-gray-900">{meal.name}</h3>
                {meal.ingredients && meal.ingredients.length > 0 && (
                  <ul className="mt-1 space-y-0.5">
                    {[...meal.ingredients]
                      .sort((a, b) => a.sort_order - b.sort_order)
                      .map(ing => (
                        <li key={ing.id} className="text-sm text-gray-500">
                          {ing.product_name}
                          {ing.amount && (
                            <span className="text-gray-400"> — {ing.amount}</span>
                          )}
                        </li>
                      ))}
                  </ul>
                )}
              </div>
              <div className="flex gap-2 shrink-0">
                <button
                  onClick={() => openEdit(meal)}
                  className="text-xs text-gray-500 hover:text-gray-800 border border-gray-200 hover:border-gray-300 px-2 py-1 rounded-md transition-colors"
                >
                  Edit
                </button>
                <button
                  onClick={() => handleDelete(meal.id)}
                  className="text-xs text-gray-500 hover:text-red-600 border border-gray-200 hover:border-red-200 px-2 py-1 rounded-md transition-colors"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
