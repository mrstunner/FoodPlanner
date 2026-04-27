'use client'

import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import Link from 'next/link'
import { getSupabase } from '@/lib/supabase'
import type { User } from '@supabase/supabase-js'

const AuthContext = createContext<{ user: User | null; loading: boolean }>({
  user: null,
  loading: true,
})

export function useAuth() {
  return useContext(AuthContext)
}

const TABS = [
  { href: '/config', label: 'Meals' },
  { href: '/planner', label: 'Planner' },
  { href: '/buylist', label: 'Buy List' },
  { href: '/history', label: 'History' },
]

export function Providers({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const router = useRouter()
  const pathname = usePathname()
  const routerRef = useRef(router)
  routerRef.current = router

  useEffect(() => {
    const sb = getSupabase()
    const { data: { subscription } } = sb.auth.onAuthStateChange((_, session) => {
      setUser(session?.user ?? null)
      setAuthReady(true)
    })
    return () => subscription.unsubscribe()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!authReady) return
    if (!user && pathname !== '/auth') routerRef.current.replace('/auth')
    if (user && pathname === '/auth') routerRef.current.replace('/planner')
  }, [authReady, user, pathname])

  const handleSignOut = async () => {
    await getSupabase().auth.signOut()
  }

  const showNav = !!user && pathname !== '/auth'

  return (
    <AuthContext.Provider value={{ user, loading: !authReady }}>
      {showNav && (
        <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
          <div className="max-w-2xl mx-auto px-4 flex items-center justify-between h-12">
            <span className="font-semibold text-gray-900 text-sm">FoodPlanner</span>
            <button
              onClick={handleSignOut}
              className="text-xs text-gray-500 hover:text-gray-700 transition-colors"
            >
              Sign out
            </button>
          </div>
          <nav className="max-w-2xl mx-auto px-4 flex">
            {TABS.map(tab => (
              <Link
                key={tab.href}
                href={tab.href}
                className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                  pathname === tab.href
                    ? 'border-green-600 text-green-700'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                {tab.label}
              </Link>
            ))}
          </nav>
        </header>
      )}
      <main className="max-w-2xl mx-auto px-4 py-6">
        {children}
      </main>
    </AuthContext.Provider>
  )
}
