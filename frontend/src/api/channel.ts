import http from './http'
import type { PageResp, Channel, ChannelForm, ChannelQuery } from '@/types'

export const channelApi = {
  getList: (params: ChannelQuery) =>
    http.get<PageResp<Channel>, PageResp<Channel>>('/api/channels', { params }),

  getDetail: (id: number) =>
    http.get<Channel, Channel>(`/api/channels/${id}`),

  save: (data: ChannelForm) =>
    http.post<Channel, Channel>('/api/channels', data),

  updateStatus: (id: number, data: { status: number }) =>
    http.put(`/api/channels/${id}/status`, data),

  updatePriority: (id: number, data: { priorityStatus: number }) =>
    http.put(`/api/channels/${id}/priority`, data),

  delete: (id: number) =>
    http.delete(`/api/channels/${id}`),
}
