import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

/** Общее хранилище корзины для каталога и страницы корзины. */
export const useCartStore = create(
  persist(
    set => ({
      // Ключ — идентификатор товара, значение — количество единиц.
      cart: {},

      // Используем текущее состояние, чтобы учесть каждое нажатие.
      addProduct: id => set(state => ({
        cart: { ...state.cart, [id]: (state.cart[id] ?? 0) + 1 },
      })),

      // При уменьшении до нуля удаляем товар из корзины.
      decreaseProduct: id => {
        set(state => {
          const quantity = state.cart[id] ?? 0
          if (quantity <= 0) return state

          const cart = { ...state.cart }
          if (quantity === 1) delete cart[id]
          else cart[id] = quantity - 1
          return { cart }
        })
      },
    }),
    {
      // Браузер восстановит корзину из этого ключа при загрузке приложения.
      name: 'basket-template-cart',
      storage: createJSONStorage(() => localStorage),

      // Сохраняем только количество товаров по их идентификаторам.
      partialize: state => ({ cart: state.cart }),
    },
  ),
)
