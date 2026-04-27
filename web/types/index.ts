export interface Meal {
  id: string
  user_id: string
  name: string
  created_at: string
  ingredients?: Ingredient[]
}

export interface Ingredient {
  id: string
  meal_id: string
  product_name: string
  amount: string
  sort_order: number
}

export interface WeeklyPlan {
  id: string
  user_id: string
  week_start: string
  created_at: string
  plan_meals?: PlanMeal[]
}

export interface PlanMeal {
  id: string
  plan_id: string
  meal_id: string | null
  slot_type: 'main' | 'extra'
  slot_index: number
  meal?: { name: string } | null
}
