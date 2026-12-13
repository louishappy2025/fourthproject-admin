<template>
  <div class="page-container">
    <div class="page-title-bar">
      <div class="page-title-text">
        <h2>收银台加密</h2>
        <span class="page-title-hint">看旧版页面的明文请求是否已经降下来，再决定要不要强制加密</span>
      </div>
      <div class="page-title-bar-actions">
        <el-radio-group v-model="hours" size="small" @change="loadData">
          <el-radio-button :value="24">最近24小时</el-radio-button>
          <el-radio-button :value="48">最近48小时</el-radio-button>
          <el-radio-button :value="72">最近72小时</el-radio-button>
        </el-radio-group>
        <el-button type="primary" :icon="Refresh" @click="loadData">刷新</el-button>
      </div>
    </div>

    <el-alert v-if="loaded && !keyIds.length" class="tip" type="error" :closable="false" show-icon title="还没有配置私钥。加密请求会失败，先不要发布加密版收银台。" />
    <el-alert v-else-if="loaded && encryptionRequired" class="tip" type="success" :closable="false" show-icon title="已开启强制加密。旧版页面会提示刷新。" />
    <el-alert v-else-if="loaded" class="tip" type="info" :closable="false" show-icon title="尚未强制加密。明文连续 24 小时为 0 后，到系统配置把「收银台强制加密」打开。" />

    <div class="summary" v-if="loaded">
      <span>密钥编号 {{ keyIds.length ? keyIds.join('、') : '未配置' }}</span>
      <span>强制加密 {{ encryptionRequired ? '已开启' : '未开启' }}</span>
    </div>

    <div class="table-card">
      <el-table v-loading="loading" :data="rows" stripe style="width: 100%">
        <el-table-column label="小时" prop="hour" min-width="160" />
        <el-table-column label="明文" min-width="100" align="right">
          <template #default="{ row }">{{ row.plain ?? 0 }}</template>
        </el-table-column>
        <el-table-column label="加密" min-width="100" align="right">
          <template #default="{ row }">{{ row.encrypted ?? 0 }}</template>
        </el-table-column>
        <el-table-column label="被拒" min-width="100" align="right">
          <template #default="{ row }">
            <span :class="{ 'is-hot': Number(row.rejected) > 0 }">{{ row.rejected ?? 0 }}</span>
          </template>
        </el-table-column>
      </el-table>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { Refresh } from '@element-plus/icons-vue'
import { platformApi } from '@/api/platform'
import type { CashierCryptoHourStat } from '@/types'

const hours = ref(48)
const loading = ref(false)
const loaded = ref(false)
const encryptionRequired = ref(false)
const keyIds = ref<string[]>([])
const rows = ref<CashierCryptoHourStat[]>([])

async function loadData() {
  loading.value = true
  try {
    const data = await platformApi.getCashierCryptoStats(hours.value)
    encryptionRequired.value = !!data?.encryptionRequired
    keyIds.value = data?.keyIds ?? []
    rows.value = data?.hours ?? []
    loaded.value = true
  } finally {
    loading.value = false
  }
}

onMounted(loadData)
</script>

<style scoped>
.tip { margin-bottom: 12px; }
.summary { display: flex; gap: 24px; margin: 0 0 12px; color: #334155; font-size: 13px; }
.is-hot { color: #e02020; font-weight: 700; }
</style>
