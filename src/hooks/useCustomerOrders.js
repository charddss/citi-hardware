import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getReservationApi } from '../services'

export function useMyReservations() {
  return useQuery({
    queryKey: ['my-reservations'],
    queryFn: () => getReservationApi().listMyReservations(),
  })
}

export function useReservation(id) {
  return useQuery({
    queryKey: ['reservation', id],
    queryFn: () => getReservationApi().getReservation(id),
    enabled: Boolean(id),
  })
}

export function useSubmitReservation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload) => getReservationApi().submitReservation(payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['my-reservations'] }),
  })
}

export function useCancelReservation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, reason }) => getReservationApi().cancelReservation(id, reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['my-reservations'] })
      qc.invalidateQueries({ queryKey: ['reservation'] })
      qc.invalidateQueries({ queryKey: ['products'] })
    },
  })
}
