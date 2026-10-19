import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getQuotationApi, getReservationApi } from '../services'

export function useMyQuotations() {
  return useQuery({
    queryKey: ['my-quotations'],
    queryFn: () => getQuotationApi().listMyQuotations(),
  })
}

export function useQuotation(id) {
  return useQuery({
    queryKey: ['quotation', id],
    queryFn: () => getQuotationApi().getQuotation(id),
    enabled: Boolean(id),
  })
}

export function useSubmitQuotation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload) => getQuotationApi().submitQuotation(payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['my-quotations'] }),
  })
}

export function useCancelQuotation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id) => getQuotationApi().cancelQuotation(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['my-quotations'] })
      qc.invalidateQueries({ queryKey: ['quotation'] })
    },
  })
}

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
