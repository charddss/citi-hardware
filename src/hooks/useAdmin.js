import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getAdminApi } from '../services'

const api = () => getAdminApi()

function useAdminQuery(key, fn, options = {}) {
  return useQuery({ queryKey: key, queryFn: fn, ...options })
}

export function useDashboardStats() {
  return useAdminQuery(['admin', 'stats'], () => api().getDashboardStats())
}

export function useAdminQuotations(filters) {
  return useAdminQuery(['admin', 'quotations', filters], () => api().listQuotations(filters))
}

export function useAdminQuotation(id) {
  return useAdminQuery(['admin', 'quotation', id], () => api().adminGetQuotation(id), {
    enabled: Boolean(id),
  })
}

export function useAdminUpdateQuotation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload) => api().adminUpdateQuotation(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'quotations'] })
      qc.invalidateQueries({ queryKey: ['admin', 'quotation'] })
    },
  })
}

export function useAdminReservations(filters) {
  return useAdminQuery(['admin', 'reservations', filters], () => api().listReservations(filters))
}

export function useAdminReservation(id) {
  return useAdminQuery(['admin', 'reservation', id], () => api().adminGetReservation(id), {
    enabled: Boolean(id),
  })
}

function useReservationAction() {
  const qc = useQueryClient()
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['admin', 'reservations'] })
    qc.invalidateQueries({ queryKey: ['admin', 'reservation'] })
    qc.invalidateQueries({ queryKey: ['admin', 'stats'] })
    qc.invalidateQueries({ queryKey: ['admin', 'inventory'] })
    qc.invalidateQueries({ queryKey: ['products'] })
    qc.invalidateQueries({ queryKey: ['availability'] })
  }
  return invalidate
}

export function useConfirmReservation() {
  const invalidate = useReservationAction()
  return useMutation({ mutationFn: (id) => api().confirmReservation(id), onSuccess: invalidate })
}

export function useRejectReservation() {
  const invalidate = useReservationAction()
  return useMutation({
    mutationFn: ({ id, reason }) => api().rejectReservation(id, reason),
    onSuccess: invalidate,
  })
}

export function useMarkReadyForPickup() {
  const invalidate = useReservationAction()
  return useMutation({
    mutationFn: ({ id, instructions }) => api().markReadyForPickup(id, instructions),
    onSuccess: invalidate,
  })
}

export function useCompleteReservation() {
  const invalidate = useReservationAction()
  return useMutation({ mutationFn: (id) => api().completeReservation(id), onSuccess: invalidate })
}

export function useAdminCancelReservation() {
  const invalidate = useReservationAction()
  return useMutation({
    mutationFn: ({ id, reason }) => api().adminCancelReservation(id, reason),
    onSuccess: invalidate,
  })
}

export function useAdminProducts(filters) {
  return useAdminQuery(['admin', 'products', filters], () => api().listProductsAdmin(filters))
}

export function useAdminProduct(id) {
  return useAdminQuery(['admin', 'product', id], () => api().getProductAdmin(id), {
    enabled: Boolean(id),
  })
}

export function useCreateProduct() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data) => api().createProduct(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin'] })
      qc.invalidateQueries({ queryKey: ['products'] })
      qc.invalidateQueries({ queryKey: ['categories'] })
    },
  })
}

export function useUpdateProduct() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }) => api().updateProduct(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin'] })
      qc.invalidateQueries({ queryKey: ['products'] })
    },
  })
}

export function useSetProductActive() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, active }) => api().setProductActive(id, active),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin'] })
      qc.invalidateQueries({ queryKey: ['products'] })
    },
  })
}

export function useAdminInventory(filters) {
  return useAdminQuery(['admin', 'inventory', filters], () => api().listInventory(filters))
}

export function useStockMove() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload) => api().stockMove(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'inventory'] })
      qc.invalidateQueries({ queryKey: ['admin', 'movements'] })
      qc.invalidateQueries({ queryKey: ['admin', 'stats'] })
      qc.invalidateQueries({ queryKey: ['products'] })
      qc.invalidateQueries({ queryKey: ['availability'] })
    },
  })
}

export function useMovements(filters) {
  return useAdminQuery(['admin', 'movements', filters], () => api().listMovements(filters))
}

export function useCustomers(filters) {
  return useAdminQuery(['admin', 'customers', filters], () => api().listCustomers(filters))
}

export function useSetUserRole() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, role }) => api().setUserRole(userId, role),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'customers'] }),
  })
}

export function useSetUserActive() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, active }) => api().setUserActive(userId, active),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'customers'] }),
  })
}

export function useAuditLogs(filters) {
  return useAdminQuery(['admin', 'audit', filters], () => api().listAuditLogs(filters))
}

export function useUpdateSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (entries) => api().updateSettings(entries),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['settings'] }),
  })
}

export function useUploadProductImage() {
  return useMutation({ mutationFn: (file) => api().uploadProductImage(file) })
}
