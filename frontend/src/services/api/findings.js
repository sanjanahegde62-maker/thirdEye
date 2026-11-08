import { apiRequest } from './client'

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

