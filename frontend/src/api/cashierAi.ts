import http from './http'
import type {
  CashierAiReviewTestResult,
  CashierAiRiskRule,
  CashierAiRiskRuleForm,
  CashierAiRiskRuleType,
  CashierAiRule,
  CashierAiRuleForm,
  CashierAiRulePolishForm,
  CashierAiRulePolishResult,
  CashierAiRuleImportConfirmRule,
  CashierAiRuleImportImage,
  CashierAiRuleImportPreview,
  CashierAiRuleSuggestQuery,
  CashierAiRuleSuggestResult,
  CashierAiReviewDisagreement,
  CashierAiReviewDisagreementQuery,
  CashierAiReviewStats,
  CashierAiReviewStatsQuery,
  PageResp,
} from '@/types'

export const cashierAiApi = {
  listRules: () =>
    http.get<CashierAiRule[], CashierAiRule[]>('/api/cashier/ai-rules'),

  createRule: (data: CashierAiRuleForm) =>
    http.post<CashierAiRule, CashierAiRule>('/api/cashier/ai-rules', data),

  updateRule: (id: number, data: CashierAiRuleForm) =>
    http.put<CashierAiRule, CashierAiRule>(`/api/cashier/ai-rules/${id}`, data),

  deleteRule: (id: number) =>
    http.delete(`/api/cashier/ai-rules/${id}`),

  addImage: (id: number, kind: string, file: File) => {
    const form = new FormData()
    form.append('kind', kind)
    form.append('file', file)
    return http.post<CashierAiRule, CashierAiRule>(`/api/cashier/ai-rules/${id}/images`, form, {
      timeout: 60000,
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },

  deleteImage: (id: number, imageId: number) =>
    http.delete(`/api/cashier/ai-rules/${id}/images/${imageId}`),

  getImage: (id: number, imageId: number) =>
    http.get<Blob, Blob>(`/api/cashier/ai-rules/${id}/images/${imageId}`, {
      responseType: 'blob',
      skipErrorToast: true,
    }),

  importPreview: (file: File) => {
    const form = new FormData()
    form.append('file', file)
    return http.post<CashierAiRuleImportPreview, CashierAiRuleImportPreview>('/api/cashier/ai-rules/import', form, {
      timeout: 180000,
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },

  getImportImage: (importId: string, index: number) =>
    http.get<Blob, Blob>(`/api/cashier/ai-rules/import/${importId}/images/${index}`, {
      responseType: 'blob',
      skipErrorToast: true,
    }),

  addImportImage: (importId: string, file: File, kind?: string) => {
    const form = new FormData()
    form.append('file', file)
    if (kind) form.append('kind', kind)
    return http.post<CashierAiRuleImportImage, CashierAiRuleImportImage>(`/api/cashier/ai-rules/import/${importId}/images`, form, {
      timeout: 60000,
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },

  deleteImportImage: (importId: string, index: number) =>
    http.delete(`/api/cashier/ai-rules/import/${importId}/images/${index}`),

  confirmImport: (importId: string, rules: CashierAiRuleImportConfirmRule[]) =>
    http.post<CashierAiRule[], CashierAiRule[]>(`/api/cashier/ai-rules/import/${importId}/confirm`, { rules }),

  suggestRules: (params?: CashierAiRuleSuggestQuery) =>
    http.post<CashierAiRuleSuggestResult, CashierAiRuleSuggestResult>('/api/cashier/ai-rules/suggest', {}, {
      timeout: 800000,
      params,
    }),

  polishRule: (data: CashierAiRulePolishForm) =>
    http.post<CashierAiRulePolishResult, CashierAiRulePolishResult>('/api/cashier/ai-rules/polish', data, {
      timeout: 800000,
    }),

  listRiskTypes: () =>
    http.get<CashierAiRiskRuleType[], CashierAiRiskRuleType[]>('/api/cashier/ai-risk-rules/types'),

  listRiskRules: () =>
    http.get<CashierAiRiskRule[], CashierAiRiskRule[]>('/api/cashier/ai-risk-rules'),

  createRiskRule: (data: CashierAiRiskRuleForm) =>
    http.post<CashierAiRiskRule, CashierAiRiskRule>('/api/cashier/ai-risk-rules', data),

  updateRiskRule: (id: number, data: CashierAiRiskRuleForm) =>
    http.put<CashierAiRiskRule, CashierAiRiskRule>(`/api/cashier/ai-risk-rules/${id}`, data),

  deleteRiskRule: (id: number) =>
    http.delete(`/api/cashier/ai-risk-rules/${id}`),

  testConnection: (target?: 'review') =>
    http.post<CashierAiReviewTestResult, CashierAiReviewTestResult>('/api/cashier/ai-review/test', {}, {
      timeout: 500000,
      params: target ? { target } : undefined,
    }),

  getStats: (params?: CashierAiReviewStatsQuery) =>
    http.get<CashierAiReviewStats, CashierAiReviewStats>('/api/cashier/ai-review/stats', { params }),

  getDisagreements: (params?: CashierAiReviewDisagreementQuery) =>
    http.get<PageResp<CashierAiReviewDisagreement>, PageResp<CashierAiReviewDisagreement>>('/api/cashier/ai-review/disagreements', { params }),
}
