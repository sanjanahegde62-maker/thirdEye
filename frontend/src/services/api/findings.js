import { apiRequest } from './client'

export const getAllFindings = (params = {}) => {
    const query = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '' && v !== 'all') {
            query.set(k, String(v))
        }
    })
    const qs = query.toString()
    return apiRequest(`/api/findings${qs ? `?${qs}` : ''}`, {
        method: 'GET',
    })
}

export const getFindingsByReview = (reviewId) =>
    apiRequest(`/api/reviews/${reviewId}/findings`, {
        method: 'GET',
    })

export const createFinding = (reviewId, finding) =>
    apiRequest(`/api/reviews/${reviewId}/findings`, {
        method: 'POST',
        body: finding,
    })

export const ignoreFinding = (reviewId, findingId, reason) =>
    apiRequest(`/api/reviews/${reviewId}/findings/${findingId}/ignore`, {
        method: 'PATCH',
        body: reason ? { reason } : {},
    })

export const unignoreFinding = (reviewId, findingId) =>
    apiRequest(`/api/reviews/${reviewId}/findings/${findingId}/unignore`, {
        method: 'PATCH',
    })

export const getFindingsSummary = (reviewId) =>
    apiRequest(`/api/reviews/${reviewId}/findings/summary`, {
        method: 'GET',
    })

