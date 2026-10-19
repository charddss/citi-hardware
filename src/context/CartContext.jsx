import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

const CartContext = createContext(null)
const STORAGE_KEY = 'citihardware_cart_v1'

function loadStored() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(loadStored)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
    } catch {
      /* storage unavailable */
    }
  }, [items])

  const addItem = useCallback((product, quantity = 1) => {
    setItems((list) => {
      const existing = list.find((i) => i.product.id === product.id)
      if (existing) {
        return list.map((i) =>
          i.product.id === product.id ? { ...i, quantity: i.quantity + quantity } : i,
        )
      }
      return [...list, { product, quantity }]
    })
  }, [])

  const setQuantity = useCallback((productId, quantity) => {
    setItems((list) =>
      quantity <= 0
        ? list.filter((i) => i.product.id !== productId)
        : list.map((i) => (i.product.id === productId ? { ...i, quantity } : i)),
    )
  }, [])

  const removeItem = useCallback((productId) => {
    setItems((list) => list.filter((i) => i.product.id !== productId))
  }, [])

  const clear = useCallback(() => setItems([]), [])

  const value = useMemo(() => {
    const count = items.reduce((sum, i) => sum + i.quantity, 0)
    const subtotal = items.reduce((sum, i) => sum + i.quantity * Number(i.product.price || 0), 0)
    return { items, count, subtotal, addItem, setQuantity, removeItem, clear }
  }, [items, addItem, setQuantity, removeItem, clear])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used within CartProvider')
  return ctx
}
