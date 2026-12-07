import { apiRequest } from './client'

export const getDashboardSummary = () =>
  apiRequest('/api/dashboard/summary', {
    method: 'GET',
  })

export const getSystemStatus = () =>
  apiRequest('/api/system/status', {
    method: 'GET',
  })
