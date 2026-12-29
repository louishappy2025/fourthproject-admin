<template>
  <div class="page-container">
    <div class="page-title-bar">
      <div class="page-title-text">
        <h2>AI 审单</h2>
        <span class="page-title-hint">规则发给 AI 判断截图，风控条件由系统判断是否自动通过，准确率页可对比人工审核结果</span>
      </div>
    </div>

    <p v-if="authStore.isSuperAdmin" class="page-desc">请使用系统管理员账号配置 AI 审单规则和风控条件。</p>

    <template v-else>
      <el-tabs v-model="activeTab" v-loading="importing" element-loading-text="正在读取 Word 并由 AI 整理规则，通常需要十几秒到一分钟">
        <el-tab-pane label="审单规则" name="rules">
          <div class="tab-toolbar">
            <p class="page-desc">每个系统最多 30 条规则；示例图全部规则合计最多 15 张，单条规则不单独限制。JPG / PNG 单张不超过 5MB，WEBP 不超过 1MB。也可上传 Word（.docx）由 AI 整理成规则，确认后再追加保存。会员历史、取消撮合、提交速度请用风控条件判断，不要写成审单规则。</p>
            <div class="tab-actions">
              <el-button :icon="Refresh" :loading="rulesLoading" @click="loadRules">刷新</el-button>
              <el-button v-if="canManage" :loading="suggesting" @click="openSuggestDialog">生成规则建议</el-button>
              <el-button v-if="canManage" @click="scamSuggestVisible = true">骗子规则提炼</el-button>
              <el-button v-if="canManage" :disabled="rules.length >= 30" :loading="importing" @click="pickImportFile">从 Word 导入</el-button>
              <el-button v-if="canManage" type="primary" :icon="Plus" :disabled="rules.length >= 30" @click="openRuleForm()">新增规则</el-button>
              <input ref="importInputRef" type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden @change="onImportPicked">
            </div>
          </div>
          <div class="table-card">
            <el-table v-loading="rulesLoading" :data="rules" stripe style="width: 100%">
              <el-table-column label="排序" prop="sortOrder" width="72" align="center" />
              <el-table-column label="标题" prop="title" min-width="140" show-overflow-tooltip />
              <el-table-column label="说明" prop="content" min-width="240" show-overflow-tooltip />
              <el-table-column label="付款方式" width="100" align="center">
                <template #default="{ row }">{{ cashierAiAppLabel(row.app) }}</template>
              </el-table-column>
              <el-table-column label="状态" width="80" align="center">
                <template #default="{ row }">
                  <el-tag :type="row.enabled ? 'success' : 'info'" size="small">{{ row.enabled ? '启用' : '停用' }}</el-tag>
                </template>
              </el-table-column>
              <el-table-column label="示例图" min-width="220">
                <template #default="{ row }">
                  <div v-if="row.images?.length" class="rule-thumbs">
                    <button
                      v-for="image in row.images"
                      :key="image.id"
                      type="button"
                      class="rule-thumb"
                      :title="cashierAiImageKindLabel(image.kind)"
                      @click="previewImage(row.id, image.id)"
                    >
                      <img
                        v-if="imageUrls[imageKey(row.id, image.id)]"
                        :src="imageUrls[imageKey(row.id, image.id)]"
                        alt=""
                        referrerpolicy="no-referrer"
                        decoding="async"
                        @load="onRuleImageLoad(row.id, image.id)"
                        @error="onRuleImageError(row.id, image.id)"
                      >
                      <span v-else>{{ cashierAiImageKindLabel(image.kind) }}</span>
                    </button>
                  </div>
                  <span v-else class="text-muted">-</span>
                </template>
              </el-table-column>
              <el-table-column v-if="canManage" label="操作" width="140" fixed="right" align="center">
                <template #default="{ row }">
                  <el-button text type="primary" size="small" @click="openRuleForm(row)">编辑</el-button>
                  <el-button text type="danger" size="small" @click="removeRule(row)">删除</el-button>
                </template>
              </el-table-column>
            </el-table>
          </div>
        </el-tab-pane>

        <el-tab-pane label="风控条件" name="risk">
          <div class="tab-toolbar">
            <p class="page-desc">启用的条件全部满足才自动通过。每种类型最多一条，创建后只能改参数。未设置可信度门槛时，开启自动审单按「AI 自动审单可信度」判断，未开启时按 90 判断；自动审单时若这里填得更低，仍以自动审单可信度为准。会员历史驳回、异常、取消撮合和提交速度用这里的条件判断，不要写成发给 AI 的审单规则。</p>
            <div class="tab-actions">
              <el-button :icon="Refresh" :loading="riskLoading" @click="loadRisk">刷新</el-button>
              <el-button v-if="canManage" type="primary" :icon="Plus" :disabled="!unusedRiskTypes.length" @click="openRiskForm()">新增条件</el-button>
            </div>
          </div>
          <div class="table-card">
            <el-table v-loading="riskLoading" :data="riskRules" stripe style="width: 100%">
              <el-table-column label="条件" min-width="160">
                <template #default="{ row }">{{ row.label }}</template>
              </el-table-column>
              <el-table-column label="说明" min-width="220" show-overflow-tooltip>
                <template #default="{ row }">{{ row.description }}</template>
              </el-table-column>
              <el-table-column label="参数" min-width="220">
                <template #default="{ row }">{{ riskParamText(row) }}</template>
              </el-table-column>
              <el-table-column label="状态" width="80" align="center">
                <template #default="{ row }">
                  <el-tag :type="row.enabled ? 'success' : 'info'" size="small">{{ row.enabled ? '启用' : '停用' }}</el-tag>
                </template>
              </el-table-column>
              <el-table-column label="备注" min-width="140" show-overflow-tooltip>
                <template #default="{ row }"><span class="text-muted">{{ row.remark || '-' }}</span></template>
              </el-table-column>
              <el-table-column v-if="canManage" label="操作" width="140" fixed="right" align="center">
                <template #default="{ row }">
                  <el-button text type="primary" size="small" @click="openRiskForm(row)">编辑</el-button>
                  <el-button text type="danger" size="small" @click="removeRisk(row)">删除</el-button>
                </template>
              </el-table-column>
            </el-table>
          </div>
        </el-tab-pane>

        <el-tab-pane label="准确率" name="accuracy" lazy>
          <CashierAiAccuracy />
        </el-tab-pane>
      </el-tabs>
    </template>

    <el-dialog v-model="ruleVisible" :title="ruleForm.id ? '编辑审单规则' : '新增审单规则'" width="720px" :close-on-click-modal="false" @closed="resetPolish">
      <el-form label-width="96px">
        <el-form-item label="标题" required>
          <el-input v-model="ruleForm.title" maxlength="50" show-word-limit placeholder="如：转账备注" />
        </el-form-item>
        <el-form-item label="说明" required>
          <div class="rule-content-field">
            <el-input v-model="ruleForm.content" type="textarea" :rows="5" maxlength="1000" show-word-limit placeholder="发给 AI 的判断说明，可先写大概意思" />
            <el-button
              v-if="canManage"
              :disabled="!ruleForm.content.trim() || polishing"
              :loading="polishing"
              @click="polishRule"
            >AI 建议</el-button>
          </div>
          <div v-if="polishResult" class="polish-box">
            <div class="polish-head">
              <strong>AI 建议</strong>
              <span v-if="polishResult.model" class="text-muted">{{ polishResult.model }}</span>
            </div>
            <p class="polish-row" :class="{ 'is-diff': polishTitleDiff }"><span>标题</span><strong>{{ polishResult.title || '-' }}</strong></p>
            <p class="polish-row" :class="{ 'is-diff': polishAppDiff }"><span>付款方式</span><strong>{{ cashierAiAppLabel(polishResult.app) }}</strong></p>
            <p class="polish-content" :class="{ 'is-diff': polishContentDiff }">{{ polishResult.content || '-' }}</p>
            <ul v-if="polishResult.notes?.length" class="polish-notes">
              <li v-for="(note, index) in polishResult.notes" :key="index">{{ note }}</li>
            </ul>
            <p v-if="polishResult.similarRuleId" class="polish-similar">与规则「{{ polishResult.similarRuleTitle || polishResult.similarRuleId }}」相似</p>
            <div class="polish-actions">
              <el-button type="primary" size="small" @click="adoptPolish">采用</el-button>
              <el-button size="small" @click="resetPolish">忽略</el-button>
            </div>
          </div>
        </el-form-item>
        <el-form-item label="付款方式">
          <el-select v-model="ruleForm.app" style="width: 180px">
            <el-option label="全部" value="all" />
            <el-option label="支付宝" value="alipay" />
            <el-option label="微信" value="wechat" />
            <el-option label="银行卡" value="bank" />
          </el-select>
        </el-form-item>
        <el-form-item label="排序">
          <el-input-number v-model="ruleForm.sortOrder" :min="0" :max="9999" :precision="0" controls-position="right" />
        </el-form-item>
        <el-form-item label="启用">
          <el-switch v-model="ruleForm.enabled" />
        </el-form-item>
        <el-form-item v-if="ruleForm.id" label="示例图">
          <div class="image-editor">
            <div v-for="image in editingImages" :key="image.id" class="image-card">
              <img
                v-if="imageUrls[imageKey(ruleForm.id, image.id)]"
                :src="imageUrls[imageKey(ruleForm.id, image.id)]"
                alt=""
                referrerpolicy="no-referrer"
                decoding="async"
                @load="onRuleImageLoad(ruleForm.id, image.id)"
                @error="onRuleImageError(ruleForm.id, image.id)"
                @click="previewImage(ruleForm.id, image.id)"
              >
              <span>{{ cashierAiImageKindLabel(image.kind) }}</span>
              <el-button v-if="canManage" text type="danger" size="small" @click="removeImage(image.id)">删除</el-button>
            </div>
            <div v-if="canManage && totalRuleImageCount < 15" class="image-upload">
              <el-select v-model="uploadKind" style="width: 120px">
                <el-option label="真实样例" value="genuine" />
                <el-option label="伪造样例" value="fake" />
              </el-select>
              <el-button :loading="uploading" @click="pickImage">上传示例图</el-button>
              <input ref="fileInputRef" type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" hidden @change="onImagePicked">
            </div>
            <p class="image-hint">保存规则后才能上传示例图。全部规则合计最多 15 张。</p>
          </div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="ruleVisible = false">取消</el-button>
        <el-button type="primary" :loading="ruleSaving" @click="saveRule">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="riskVisible" :title="riskForm.id ? '编辑风控条件' : '新增风控条件'" width="560px" :close-on-click-modal="false">
      <el-form label-width="120px">
        <el-form-item label="条件类型" required>
          <el-select v-model="riskForm.ruleType" :disabled="!!riskForm.id" style="width: 100%" @change="onRiskTypeChange">
            <el-option
              v-for="item in riskTypeOptions"
              :key="item.ruleType"
              :label="item.label"
              :value="item.ruleType"
            />
          </el-select>
        </el-form-item>
        <p v-if="currentRiskType" class="risk-desc">{{ currentRiskType.description }}</p>
        <el-form-item v-for="param in currentRiskType?.params || []" :key="param.key" :label="param.label" required>
          <el-input-number
            v-if="param.kind === 'AMOUNT'"
            v-model="riskNumbers[param.key]"
            :min="0.01"
            :precision="2"
            :step="1"
            controls-position="right"
          />
          <el-input-number
            v-else-if="param.kind === 'COUNT'"
            v-model="riskNumbers[param.key]"
            :min="1"
            :max="riskCountMax(riskForm.ruleType)"
            :precision="0"
            controls-position="right"
          />
          <el-input-number
            v-else-if="param.kind === 'CONFIDENCE'"
            v-model="riskNumbers[param.key]"
            :min="50"
            :max="100"
            :precision="0"
            controls-position="right"
          />
          <el-select
            v-else-if="param.kind === 'MERCHANT_IDS'"
            v-model="riskMerchantIds"
            multiple
            filterable
            collapse-tags
            collapse-tags-tooltip
            placeholder="选择代收商户"
            style="width: 100%"
          >
            <el-option v-for="m in merchantOptions" :key="m.id" :label="m.merchantName" :value="m.id" />
          </el-select>
          <el-time-picker
            v-else-if="param.kind === 'TIME'"
            v-model="riskTimes[param.key]"
            format="HH:mm"
            value-format="HH:mm"
            placeholder="选择时间"
          />
          <el-select
            v-else-if="param.kind === 'OPTIONS'"
            v-model="riskOptions[param.key]"
            multiple
            collapse-tags
            collapse-tags-tooltip
            placeholder="请选择"
            style="width: 100%"
          >
            <el-option
              v-for="item in param.options || []"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
          <el-input v-else v-model="riskTexts[param.key]" />
        </el-form-item>
        <el-form-item label="启用">
          <el-switch v-model="riskForm.enabled" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="riskForm.remark" maxlength="200" show-word-limit placeholder="选填" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="riskVisible = false">取消</el-button>
        <el-button type="primary" :loading="riskSaving" @click="saveRisk">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="suggestVisible"
      title="规则建议"
      width="min(860px, 96vw)"
      :close-on-click-modal="false"
    >
      <p class="page-desc">根据所选时间内的人工驳回、人工标记异常和 AI 误判，总结可补充或修改的审单规则。只给出建议，确认采用后才会保存。</p>
      <div class="suggest-toolbar">
        <el-date-picker
          v-model="suggestRange"
          type="daterange"
          value-format="YYYY-MM-DD"
          range-separator="至"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          :clearable="false"
          style="width: 280px"
        />
        <el-button type="primary" :loading="suggesting" @click="generateSuggestions">生成建议</el-button>
      </div>
      <div v-loading="suggesting" element-loading-text="正在根据审核记录生成规则建议，通常需要几十秒">
        <p v-if="suggestResult" class="import-count">
          {{ suggestResult.from }} 至 {{ suggestResult.to }}，使用模型 {{ suggestResult.model || '-' }}。
          本次参考驳回 {{ suggestResult.rejectedCount }} 笔、标记异常 {{ suggestResult.abnormalCount }} 笔、AI 与人工不一致 {{ suggestResult.disagreementCount }} 笔。
        </p>
        <p v-if="suggestResult && !suggestItems.length" class="text-muted">这段时间没有需要补充的规则建议</p>
        <div v-for="(item, index) in suggestItems" :key="`${item.ruleId || 'new'}-${index}`" class="suggest-card">
          <div class="suggest-card-head">
            <strong>{{ item.ruleId ? `修改：${item.ruleTitle || item.title}` : '新增' }}</strong>
            <el-tag size="small" type="info">{{ cashierAiAppLabel(item.app) }}</el-tag>
          </div>
          <p class="suggest-title">{{ item.title }}</p>
          <p class="suggest-content">{{ item.content }}</p>
          <p v-if="item.reason" class="suggest-reason">理由：{{ item.reason }}</p>
          <div v-if="item.orderNos?.length" class="suggest-orders">
            依据订单：
            <el-button
              v-for="orderNo in item.orderNos"
              :key="orderNo"
              text
              type="primary"
              size="small"
              @click="openSuggestOrder(orderNo)"
            >{{ orderNo }}</el-button>
          </div>
          <div class="suggest-actions">
            <el-button type="primary" size="small" @click="adoptSuggestion(item, index)">采用</el-button>
            <el-button size="small" @click="ignoreSuggestion(index)">忽略</el-button>
          </div>
        </div>
      </div>
    </el-dialog>

    <el-dialog
      v-model="importVisible"
      title="导入预览"
      width="min(960px, 96vw)"
      :close-on-click-modal="false"
      destroy-on-close
      @closed="resetImport"
    >
      <p class="page-desc">请核对 AI 整理结果。可改标题、说明、付款方式和示例图，也可删掉或重新上传图片。确认后会追加到已有规则之后。预览 30 分钟内有效，补传或删除图片后会重新计时。</p>
      <p class="import-count">已有 {{ importPreview?.existingRuleCount ?? 0 }} 条规则、{{ importPreview?.existingImageCount ?? 0 }} 张示例图。本次将保存 {{ importRules.length }} 条规则、{{ assignedImportImageCount }} 张示例图。</p>
      <el-alert
        v-for="(warning, index) in importPreview?.warnings || []"
        :key="`${index}-${warning}`"
        :title="warning"
        type="warning"
        :closable="false"
        show-icon
        class="import-warning"
      />
      <div v-if="unusedImportImages.length" class="import-unused">
        <div class="import-unused-title">未归入规则的图片</div>
        <div v-for="image in unusedImportImages" :key="image.index" class="import-image-row">
          <img v-if="importImageUrls[image.index]" :src="importImageUrls[image.index]" alt="" @click="previewImportImage(image.index)">
          <el-select v-model="image.kind" style="width: 120px">
            <el-option label="真实样例" value="genuine" />
            <el-option label="伪造样例" value="fake" />
          </el-select>
          <el-select
            :model-value="undefined"
            placeholder="指定到规则"
            style="width: 180px"
            @update:model-value="(ruleIndex: number) => assignImportImage(ruleIndex, image.index)"
          >
            <el-option
              v-for="(rule, ruleIndex) in importRules"
              :key="ruleIndex"
              :label="rule.title || `规则 ${ruleIndex + 1}`"
              :value="ruleIndex"
            />
          </el-select>
          <el-button text type="primary" size="small" :loading="importImageBusy" @click="reuploadImportImage(image.index)">重新上传</el-button>
          <el-button text type="danger" size="small" :loading="importImageBusy" @click="deleteImportImage(image.index)">删掉</el-button>
        </div>
        <div class="import-image-row">
          <el-select v-model="importUploadKind" style="width: 120px">
            <el-option label="真实样例" value="genuine" />
            <el-option label="伪造样例" value="fake" />
          </el-select>
          <el-button :disabled="importImageSlots >= 20" :loading="importImageBusy" @click="pickImportImage()">补传图片</el-button>
        </div>
      </div>
      <div v-else class="import-unused">
        <div class="import-unused-title">补传图片</div>
        <div class="import-image-row">
          <el-select v-model="importUploadKind" style="width: 120px">
            <el-option label="真实样例" value="genuine" />
            <el-option label="伪造样例" value="fake" />
          </el-select>
          <el-button :disabled="importImageSlots >= 20" :loading="importImageBusy" @click="pickImportImage()">补传图片</el-button>
        </div>
      </div>
      <div v-for="(rule, ruleIndex) in importRules" :key="ruleIndex" class="import-rule">
        <div class="import-rule-head">
          <strong>规则 {{ ruleIndex + 1 }}</strong>
          <el-button text type="danger" size="small" @click="removeImportRule(ruleIndex)">删除</el-button>
        </div>
        <el-form label-width="84px">
          <el-form-item label="标题" required>
            <el-input v-model="rule.title" maxlength="50" show-word-limit />
          </el-form-item>
          <el-form-item label="说明" required>
            <el-input v-model="rule.content" type="textarea" :rows="4" maxlength="1000" show-word-limit />
          </el-form-item>
          <el-form-item label="付款方式">
            <el-select v-model="rule.app" style="width: 180px">
              <el-option label="全部" value="all" />
              <el-option label="支付宝" value="alipay" />
              <el-option label="微信" value="wechat" />
              <el-option label="银行卡" value="bank" />
            </el-select>
          </el-form-item>
          <el-form-item label="启用">
            <el-switch v-model="rule.enabled" />
          </el-form-item>
          <el-form-item label="示例图">
            <div class="image-editor">
              <div v-for="image in rule.images" :key="image.index" class="import-image-row">
                <img v-if="importImageUrls[image.index]" :src="importImageUrls[image.index]" alt="" @click="previewImportImage(image.index)">
                <el-select v-model="image.kind" style="width: 120px">
                  <el-option label="真实样例" value="genuine" />
                  <el-option label="伪造样例" value="fake" />
                </el-select>
                <el-button text type="primary" size="small" :loading="importImageBusy" @click="reuploadImportImage(image.index, ruleIndex)">重新上传</el-button>
                <el-button text type="danger" size="small" @click="removeImportRuleImage(ruleIndex, image.index)">去掉</el-button>
                <el-button text type="danger" size="small" :loading="importImageBusy" @click="deleteImportImage(image.index)">删掉</el-button>
              </div>
              <div class="import-image-row">
                <el-button :disabled="importImageSlots >= 20" :loading="importImageBusy" @click="pickImportImage(ruleIndex)">补传到这条规则</el-button>
              </div>
              <p v-if="!rule.images.length" class="image-hint">这条规则还没有示例图</p>
            </div>
          </el-form-item>
        </el-form>
      </div>
      <el-button :disabled="importRules.length + (importPreview?.existingRuleCount ?? 0) >= 30" @click="addImportRule">增加一条规则</el-button>
      <input ref="importImageInputRef" type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" hidden @change="onImportImagePicked">
      <template #footer>
        <el-button @click="importVisible = false">取消</el-button>
        <el-button type="primary" :loading="importSaving" @click="confirmImport">确认保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="previewVisible" title="示例图" width="720px" append-to-body>
      <img
        v-if="previewUrl"
        :src="previewUrl"
        alt="示例图"
        class="preview-img"
        referrerpolicy="no-referrer"
        decoding="async"
        @load="onPreviewImageLoad"
        @error="onPreviewImageError"
      >
    </el-dialog>
    <CashierScamRuleSuggestDialog
      ref="scamSuggestRef"
      v-model="scamSuggestVisible"
      @adopt-risk="adoptScamRisk"
      @adopt-rule="adoptScamRule"
      @open-profile="openScamProfile"
    />
    <PayOrderDetail ref="suggestDetailRef" />
  </div>
</template>

<script setup lang="ts">
defineOptions({ name: 'CashierAiReview' })
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Refresh } from '@element-plus/icons-vue'
import CashierAiAccuracy from '@/views/pay/CashierAiAccuracy.vue'
import CashierScamRuleSuggestDialog from '@/views/pay/CashierScamRuleSuggestDialog.vue'
import PayOrderDetail from '@/views/pay/PayOrderDetail.vue'
import { cashierAiApi } from '@/api/cashierAi'
import { payMerchantApi } from '@/api/merchant'
import { useAuthStore } from '@/stores/auth'
import { useTenantBusinessWrite } from '@/composables/useTenantBusinessWrite'
import { cashierAiAppLabel, cashierAiImageKindLabel } from '@/utils/cashierAi'
import { isDirectProofUrl, PROOF_DIRECT_TIMEOUT_MS, revokeProofUrls } from '@/utils/proofDisplay'
import { addCalendarDays, businessToday } from '@/utils/settlement'
import type {
  CashierAiRiskRule,
  CashierAiRiskRuleType,
  CashierAiRule,
  CashierAiRuleImage,
  CashierAiRuleImportImage,
  CashierAiRuleImportPreview,
  CashierAiRulePolishResult,
  CashierAiRuleSuggestion,
  CashierAiRuleSuggestResult,
  CashierScamReviewRuleSuggestion,
  CashierScamRiskParamSuggestion,
  MerchantOption,
} from '@/types'

type ImportRuleDraft = {
  title: string
  content: string
  app: string
  enabled: boolean
  images: { index: number; kind: string }[]
}

const authStore = useAuthStore()
const router = useRouter()
const { canWrite, hasPermission } = useTenantBusinessWrite()
const canManage = computed(() => canWrite.value && hasPermission('cashier.ai_rule.manage'))

const activeTab = ref('rules')
const rules = ref<CashierAiRule[]>([])
const rulesLoading = ref(false)
const riskRules = ref<CashierAiRiskRule[]>([])
const riskTypes = ref<CashierAiRiskRuleType[]>([])
const riskLoading = ref(false)
const merchantOptions = ref<MerchantOption[]>([])
const imageUrls = reactive<Record<string, string>>({})
const imageDirectTimers = new Map<string, number>()
const imageFallbackTried = new Set<string>()
let imageLoadSeq = 0
const suggestVisible = ref(false)
const suggesting = ref(false)
const suggestRange = ref<[string, string]>(defaultSuggestRange())
const suggestResult = ref<CashierAiRuleSuggestResult | null>(null)
const suggestItems = ref<CashierAiRuleSuggestion[]>([])
const adoptingSuggestionIndex = ref<number | null>(null)
const suggestDetailRef = ref<InstanceType<typeof PayOrderDetail> | null>(null)
const scamSuggestVisible = ref(false)
const scamSuggestRef = ref<InstanceType<typeof CashierScamRuleSuggestDialog> | null>(null)
const adoptingScamRuleIndex = ref<number | null>(null)
const adoptingScamRiskIndex = ref<number | null>(null)

const ruleVisible = ref(false)
const ruleSaving = ref(false)
const polishing = ref(false)
const polishResult = ref<CashierAiRulePolishResult | null>(null)
let polishSeq = 0
const uploading = ref(false)
const uploadKind = ref('genuine')
const fileInputRef = ref<HTMLInputElement | null>(null)
const ruleForm = reactive({
  id: 0,
  title: '',
  content: '',
  app: 'all',
  enabled: true,
  sortOrder: 0,
})

const riskVisible = ref(false)
const riskSaving = ref(false)
const riskForm = reactive({
  id: 0,
  ruleType: '',
  enabled: true,
  remark: '',
})
const riskNumbers = reactive<Record<string, number | undefined>>({})
const riskTexts = reactive<Record<string, string>>({})
const riskTimes = reactive<Record<string, string>>({})
const riskMerchantIds = ref<number[]>([])
const riskOptions = reactive<Record<string, string[]>>({})

const previewVisible = ref(false)
const previewUrl = ref('')
const importing = ref(false)
const importSaving = ref(false)
const importVisible = ref(false)
const importInputRef = ref<HTMLInputElement | null>(null)
const importPreview = ref<CashierAiRuleImportPreview | null>(null)
const importRules = ref<ImportRuleDraft[]>([])
const importImages = ref<CashierAiRuleImportImage[]>([])
const importImageUrls = reactive<Record<number, string>>({})
const importImageBusy = ref(false)
const importImageSlots = ref(0)
const importUploadKind = ref('genuine')
const importImageInputRef = ref<HTMLInputElement | null>(null)
const importImageTargetRule = ref<number | null>(null)
const importReplaceIndex = ref<number | null>(null)

const editingImages = computed<CashierAiRuleImage[]>(() => {
  const rule = rules.value.find(item => item.id === ruleForm.id)
  return rule?.images || []
})

const totalRuleImageCount = computed(() =>
  rules.value.reduce((count, rule) => count + (rule.images?.length || 0), 0),
)

const unusedRiskTypes = computed(() => {
  const used = new Set(riskRules.value.map(item => item.ruleType))
  return riskTypes.value.filter(item => !used.has(item.ruleType))
})

const riskTypeOptions = computed(() => {
  if (riskForm.id) return riskTypes.value.filter(item => item.ruleType === riskForm.ruleType)
  return unusedRiskTypes.value
})

const currentRiskType = computed(() => riskTypes.value.find(item => item.ruleType === riskForm.ruleType) || null)

const assignedImportIndexes = computed(() => {
  const set = new Set<number>()
  for (const rule of importRules.value) {
    for (const image of rule.images) set.add(image.index)
  }
  return set
})

const unusedImportImages = computed(() =>
  importImages.value.filter(image => !assignedImportIndexes.value.has(image.index)),
)

const assignedImportImageCount = computed(() => assignedImportIndexes.value.size)

function imageKey(ruleId: number, imageId: number) {
  return `${ruleId}-${imageId}`
}

function clearImageDirectTimer(key: string) {
  const timer = imageDirectTimers.get(key)
  if (timer != null) window.clearTimeout(timer)
  imageDirectTimers.delete(key)
}

function revokeImages() {
  imageLoadSeq += 1
  for (const key of [...imageDirectTimers.keys()]) clearImageDirectTimer(key)
  revokeProofUrls(Object.values(imageUrls))
  for (const key of Object.keys(imageUrls)) delete imageUrls[key]
  imageFallbackTried.clear()
}

function isImageBlob(blob: unknown): blob is Blob {
  return blob instanceof Blob && blob.size > 0 && blob.type !== 'application/json'
}

function ruleImageCdnUrl(image: CashierAiRuleImage) {
  const url = image.cdnUrl?.trim() || ''
  return isDirectProofUrl(url) ? url : ''
}

function armRuleImageDirectTimer(ruleId: number, imageId: number) {
  const key = imageKey(ruleId, imageId)
  clearImageDirectTimer(key)
  const url = imageUrls[key]
  if (!url || !isDirectProofUrl(url)) return
  imageDirectTimers.set(key, window.setTimeout(() => {
    imageDirectTimers.delete(key)
    void fallbackRuleImage(ruleId, imageId)
  }, PROOF_DIRECT_TIMEOUT_MS))
}

async function fallbackRuleImage(ruleId: number, imageId: number) {
  const key = imageKey(ruleId, imageId)
  const current = imageUrls[key]
  if (!current || !isDirectProofUrl(current) || imageFallbackTried.has(key)) return
  imageFallbackTried.add(key)
  clearImageDirectTimer(key)
  const seq = imageLoadSeq
  try {
    const blob = await cashierAiApi.getImage(ruleId, imageId)
    if (seq !== imageLoadSeq) return
    if (!isImageBlob(blob)) return
    const blobUrl = URL.createObjectURL(blob)
    if (previewUrl.value === current) previewUrl.value = blobUrl
    imageUrls[key] = blobUrl
  } catch { /* 单张失败时继续展示其余示例图 */ }
}

function onRuleImageLoad(ruleId: number, imageId: number) {
  clearImageDirectTimer(imageKey(ruleId, imageId))
}

function onRuleImageError(ruleId: number, imageId: number) {
  void fallbackRuleImage(ruleId, imageId)
}

function findRuleImageByUrl(url: string) {
  for (const rule of rules.value) {
    for (const image of rule.images || []) {
      if (imageUrls[imageKey(rule.id, image.id)] === url) return { ruleId: rule.id, imageId: image.id }
    }
  }
  return null
}

function onPreviewImageLoad() {
  const found = findRuleImageByUrl(previewUrl.value)
  if (found) onRuleImageLoad(found.ruleId, found.imageId)
}

function onPreviewImageError() {
  const found = findRuleImageByUrl(previewUrl.value)
  if (found) onRuleImageError(found.ruleId, found.imageId)
}

async function loadRuleImages(list: CashierAiRule[]) {
  revokeImages()
  const seq = imageLoadSeq
  await Promise.all(list.flatMap(rule => (rule.images || []).map(async (image) => {
    const key = imageKey(rule.id, image.id)
    const cdnUrl = ruleImageCdnUrl(image)
    if (cdnUrl) {
      if (seq !== imageLoadSeq) return
      imageUrls[key] = cdnUrl
      armRuleImageDirectTimer(rule.id, image.id)
      return
    }
    try {
      const blob = await cashierAiApi.getImage(rule.id, image.id)
      if (seq !== imageLoadSeq) return
      if (isImageBlob(blob)) imageUrls[key] = URL.createObjectURL(blob)
    } catch { /* 单张失败时继续展示其余示例图 */ }
  })))
}

async function loadRules() {
  rulesLoading.value = true
  try {
    rules.value = await cashierAiApi.listRules() || []
    await loadRuleImages(rules.value)
  } finally {
    rulesLoading.value = false
  }
}

async function loadRisk() {
  riskLoading.value = true
  try {
    const [types, list] = await Promise.all([
      cashierAiApi.listRiskTypes(),
      cashierAiApi.listRiskRules(),
    ])
    riskTypes.value = types || []
    riskRules.value = list || []
  } finally {
    riskLoading.value = false
  }
}

async function loadMerchants() {
  try {
    merchantOptions.value = await payMerchantApi.getOptions() || []
  } catch {
    merchantOptions.value = []
  }
}

function ymd(date: { year: number; month: number; day: number }) {
  return `${date.year}-${String(date.month).padStart(2, '0')}-${String(date.day).padStart(2, '0')}`
}

function defaultSuggestRange(): [string, string] {
  const end = businessToday()
  return [ymd(addCalendarDays(end, -29)), ymd(end)]
}

function daysBetween(from: string, to: string) {
  const start = Date.parse(`${from}T00:00:00`)
  const end = Date.parse(`${to}T00:00:00`)
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 0
  return Math.round((end - start) / 86400000) + 1
}

function riskCountMax(ruleType: string) {
  return ruleType === 'member_recent_rejected' ? 20 : 100000
}

function openSuggestDialog() {
  if (!suggestRange.value?.[0] || !suggestRange.value?.[1]) {
    suggestRange.value = defaultSuggestRange()
  }
  suggestVisible.value = true
}

async function generateSuggestions() {
  const [from, to] = suggestRange.value || []
  if (!from || !to) {
    ElMessage.warning('请选择统计日期')
    return
  }
  if (from > to) {
    ElMessage.warning('开始日期不能晚于结束日期')
    return
  }
  if (daysBetween(from, to) > 92) {
    ElMessage.warning('统计时间范围最多 92 天')
    return
  }
  suggesting.value = true
  try {
    const result = await cashierAiApi.suggestRules({ from, to })
    suggestResult.value = result
    suggestItems.value = [...(result.suggestions || [])]
    if (!suggestItems.value.length) ElMessage.success('这段时间没有需要补充的规则建议')
  } finally {
    suggesting.value = false
  }
}

function ignoreSuggestion(index: number) {
  suggestItems.value.splice(index, 1)
}

function openSuggestOrder(orderNo: string) {
  suggestDetailRef.value?.open(orderNo, { cashier: true })
}

function adoptSuggestion(item: CashierAiRuleSuggestion, index: number) {
  if (item.ruleId) {
    const existing = rules.value.find(rule => rule.id === item.ruleId)
    if (!existing) {
      ElMessage.warning('原规则已不存在，请刷新后再试')
      return
    }
    openRuleForm(existing)
  } else {
    if (rules.value.length >= 30) {
      ElMessage.warning('规则已满 30 条，请先删除不用的规则')
      return
    }
    openRuleForm()
  }
  ruleForm.title = item.title || ''
  ruleForm.content = item.content || ''
  ruleForm.app = item.app || 'all'
  adoptingSuggestionIndex.value = index
}

function openScamProfile(id: number) {
  void router.push({ path: '/pay/cashier-scam-profiles', query: { id: String(id) } })
}

function adoptScamRule(item: CashierScamReviewRuleSuggestion, index: number) {
  if (rules.value.length >= 30) {
    ElMessage.warning('规则已满 30 条，请先删除不用的规则')
    return
  }
  openRuleForm()
  ruleForm.title = item.title || ''
  ruleForm.content = item.content || ''
  ruleForm.app = item.app || 'all'
  adoptingScamRuleIndex.value = index
}

function adoptScamRisk(item: CashierScamRiskParamSuggestion, index: number) {
  const existing = riskRules.value.find(rule => rule.ruleType === item.ruleType)
  if (existing) {
    openRiskForm(existing)
  } else {
    if (!riskTypes.value.some(type => type.ruleType === item.ruleType)) {
      ElMessage.warning('当前系统没有这种风控条件，无法直接采用')
      return
    }
    openRiskForm()
    riskForm.ruleType = item.ruleType
  }
  fillRiskParams(riskTypes.value.find(type => type.ruleType === item.ruleType) || null, item.params)
  if (item.currentEnabled != null) riskForm.enabled = item.currentEnabled
  adoptingScamRiskIndex.value = index
}

const polishTitleDiff = computed(() => !!polishResult.value && (polishResult.value.title || '') !== ruleForm.title.trim())
const polishContentDiff = computed(() => !!polishResult.value && (polishResult.value.content || '') !== ruleForm.content.trim())
const polishAppDiff = computed(() => !!polishResult.value && (polishResult.value.app || 'all') !== (ruleForm.app || 'all'))

function resetPolish() {
  polishSeq += 1
  polishing.value = false
  polishResult.value = null
}

async function polishRule() {
  const content = ruleForm.content.trim()
  if (!content || polishing.value) return
  const seq = ++polishSeq
  polishing.value = true
  try {
    const result = await cashierAiApi.polishRule({
      content,
      title: ruleForm.title.trim() || undefined,
      app: ruleForm.app || 'all',
      ruleId: ruleForm.id || undefined,
    })
    if (seq !== polishSeq || !ruleVisible.value) return
    polishResult.value = result
  } finally {
    if (seq === polishSeq) polishing.value = false
  }
}

function adoptPolish() {
  if (!polishResult.value) return
  ruleForm.title = polishResult.value.title || ''
  ruleForm.content = polishResult.value.content || ''
  ruleForm.app = polishResult.value.app || 'all'
  resetPolish()
}

function openRuleForm(row?: CashierAiRule) {
  adoptingSuggestionIndex.value = null
  adoptingScamRuleIndex.value = null
  resetPolish()
  ruleForm.id = row?.id || 0
  ruleForm.title = row?.title || ''
  ruleForm.content = row?.content || ''
  ruleForm.app = row?.app || 'all'
  ruleForm.enabled = row?.enabled ?? true
  ruleForm.sortOrder = row?.sortOrder ?? 0
  uploadKind.value = 'genuine'
  ruleVisible.value = true
}

async function saveRule() {
  const title = ruleForm.title.trim()
  const content = ruleForm.content.trim()
  if (!title) {
    ElMessage.warning('请填写规则标题（最多 50 字）')
    return
  }
  if (!content) {
    ElMessage.warning('请填写规则说明（最多 1000 字）')
    return
  }
  ruleSaving.value = true
  try {
    const payload = {
      title,
      content,
      app: ruleForm.app,
      enabled: ruleForm.enabled,
      sortOrder: ruleForm.sortOrder,
    }
    if (ruleForm.id) await cashierAiApi.updateRule(ruleForm.id, payload)
    else await cashierAiApi.createRule(payload)
    ElMessage.success('保存成功')
    ruleVisible.value = false
    if (adoptingSuggestionIndex.value != null) {
      ignoreSuggestion(adoptingSuggestionIndex.value)
      adoptingSuggestionIndex.value = null
    }
    if (adoptingScamRuleIndex.value != null) {
      scamSuggestRef.value?.removeAdoptedRule(adoptingScamRuleIndex.value)
      adoptingScamRuleIndex.value = null
    }
    await loadRules()
  } finally {
    ruleSaving.value = false
  }
}

async function removeRule(row: CashierAiRule) {
  await ElMessageBox.confirm(`确认删除规则「${row.title}」？示例图会一并删除。`, '删除确认', { type: 'warning' })
  await cashierAiApi.deleteRule(row.id)
  ElMessage.success('已删除')
  await loadRules()
}

function pickImage() {
  fileInputRef.value?.click()
}

async function onImagePicked(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || !ruleForm.id) return
  if (totalRuleImageCount.value >= 15) {
    ElMessage.warning('示例图合计最多 15 张')
    return
  }
  uploading.value = true
  try {
    await cashierAiApi.addImage(ruleForm.id, uploadKind.value, file)
    ElMessage.success('示例图已上传')
    await loadRules()
  } finally {
    uploading.value = false
  }
}

async function removeImage(imageId: number) {
  if (!ruleForm.id) return
  await ElMessageBox.confirm('确认删除这张示例图？', '删除确认', { type: 'warning' })
  await cashierAiApi.deleteImage(ruleForm.id, imageId)
  ElMessage.success('已删除')
  await loadRules()
}

function previewImage(ruleId: number, imageId: number) {
  const url = imageUrls[imageKey(ruleId, imageId)]
  if (!url) return
  previewUrl.value = url
  previewVisible.value = true
}

function previewImportImage(index: number) {
  const url = importImageUrls[index]
  if (!url) return
  previewUrl.value = url
  previewVisible.value = true
}

function revokeImportImages() {
  for (const url of Object.values(importImageUrls)) URL.revokeObjectURL(url)
  for (const key of Object.keys(importImageUrls)) delete importImageUrls[Number(key)]
}

function resetImport() {
  importPreview.value = null
  importRules.value = []
  importImages.value = []
  importImageSlots.value = 0
  importUploadKind.value = 'genuine'
  importImageTargetRule.value = null
  importReplaceIndex.value = null
  revokeImportImages()
}

function pickImportFile() {
  importInputRef.value?.click()
}

async function onImportPicked(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  const name = file.name.toLowerCase()
  if (!name.endsWith('.docx')) {
    ElMessage.warning('仅支持 Word（.docx）文件，.doc 文件请先另存为 .docx')
    return
  }
  if (file.size > 5 * 1024 * 1024) {
    ElMessage.warning('导入文件不能超过 5MB')
    return
  }
  importing.value = true
  try {
    const preview = await cashierAiApi.importPreview(file)
    resetImport()
    importPreview.value = preview
    importImageSlots.value = (preview.images || []).length
    importImages.value = (preview.images || []).map(image => ({ ...image, kind: image.kind || 'genuine' }))
    importRules.value = (preview.rules || []).map(rule => ({
      title: rule.title || '',
      content: rule.content || '',
      app: rule.app || 'all',
      enabled: true,
      images: (rule.images || []).map(image => ({
        index: image.index,
        kind: image.kind || importImages.value.find(item => item.index === image.index)?.kind || 'genuine',
      })),
    }))
    await Promise.all(importImages.value.map(async (image) => {
      try {
        const blob = await cashierAiApi.getImportImage(preview.importId, image.index)
        if (isImageBlob(blob)) importImageUrls[image.index] = URL.createObjectURL(blob)
      } catch { /* 单张预览图失败时继续展示其余图片 */ }
    }))
    importVisible.value = true
    ElMessage.success('已整理出预览，请核对后确认保存')
  } finally {
    importing.value = false
  }
}

function addImportRule() {
  importRules.value.push({
    title: '',
    content: '',
    app: 'all',
    enabled: true,
    images: [],
  })
}

function removeImportRule(ruleIndex: number) {
  importRules.value.splice(ruleIndex, 1)
}

function removeImportRuleImage(ruleIndex: number, imageIndex: number) {
  const rule = importRules.value[ruleIndex]
  if (!rule) return
  rule.images = rule.images.filter(image => image.index !== imageIndex)
}

function forgetImportImage(imageIndex: number) {
  importImages.value = importImages.value.filter(image => image.index !== imageIndex)
  for (const rule of importRules.value) {
    rule.images = rule.images.filter(image => image.index !== imageIndex)
  }
  const url = importImageUrls[imageIndex]
  if (url) URL.revokeObjectURL(url)
  delete importImageUrls[imageIndex]
}

async function loadImportImage(importId: string, index: number) {
  try {
    const blob = await cashierAiApi.getImportImage(importId, index)
    if (isImageBlob(blob)) importImageUrls[index] = URL.createObjectURL(blob)
  } catch { /* 单张预览图失败时继续展示其余图片 */ }
}

function pickImportImage(ruleIndex?: number) {
  importReplaceIndex.value = null
  importImageTargetRule.value = ruleIndex ?? null
  importImageInputRef.value?.click()
}

function reuploadImportImage(imageIndex: number, ruleIndex?: number) {
  importReplaceIndex.value = imageIndex
  importImageTargetRule.value = ruleIndex ?? null
  const current = importImages.value.find(image => image.index === imageIndex)
  if (current?.kind) importUploadKind.value = current.kind
  importImageInputRef.value?.click()
}

function validImportImageFile(file: File) {
  const name = file.name.toLowerCase()
  const webp = name.endsWith('.webp') || file.type === 'image/webp'
  const ok = webp || name.endsWith('.jpg') || name.endsWith('.jpeg') || name.endsWith('.png')
    || file.type === 'image/jpeg' || file.type === 'image/png'
  if (!ok) {
    ElMessage.warning('示例图仅支持 JPG、PNG、WEBP 格式')
    return false
  }
  if (webp && file.size > 1024 * 1024) {
    ElMessage.warning('WEBP 示例图不能超过 1MB，请改用 JPG 或 PNG')
    return false
  }
  if (file.size > 5 * 1024 * 1024) {
    ElMessage.warning('示例图不能超过 5MB')
    return false
  }
  return true
}

async function onImportImagePicked(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  const preview = importPreview.value
  if (!file || !preview) return
  if (!validImportImageFile(file)) return
  if (importImageSlots.value >= 20) {
    ElMessage.warning('导入预览中的图片最多 20 张')
    return
  }
  importImageBusy.value = true
  try {
    const replaceIndex = importReplaceIndex.value
    const targetRule = importImageTargetRule.value
    const kind = importUploadKind.value || 'genuine'
    if (replaceIndex != null) {
      await cashierAiApi.deleteImportImage(preview.importId, replaceIndex)
      forgetImportImage(replaceIndex)
    }
    const added = await cashierAiApi.addImportImage(preview.importId, file, kind)
    importImageSlots.value += 1
    importImages.value.push({
      index: added.index,
      kind: added.kind || kind,
      fileSize: added.fileSize,
      url: added.url,
    })
    await loadImportImage(preview.importId, added.index)
    if (targetRule != null) assignImportImage(targetRule, added.index)
    ElMessage.success(replaceIndex != null ? '图片已重新上传' : '图片已补传')
  } finally {
    importImageBusy.value = false
    importReplaceIndex.value = null
    importImageTargetRule.value = null
  }
}

async function deleteImportImage(imageIndex: number) {
  const preview = importPreview.value
  if (!preview) return
  importImageBusy.value = true
  try {
    await cashierAiApi.deleteImportImage(preview.importId, imageIndex)
    forgetImportImage(imageIndex)
    ElMessage.success('图片已删掉')
  } finally {
    importImageBusy.value = false
  }
}

function assignImportImage(ruleIndex: number, imageIndex: number) {
  const rule = importRules.value[ruleIndex]
  const image = importImages.value.find(item => item.index === imageIndex)
  if (!rule || !image) return
  if (rule.images.some(item => item.index === imageIndex)) return
  rule.images.push({ index: imageIndex, kind: image.kind || 'genuine' })
}

async function confirmImport() {
  const preview = importPreview.value
  if (!preview) return
  if (!importRules.value.length) {
    ElMessage.warning('请至少保留一条规则')
    return
  }
  for (const rule of importRules.value) {
    if (!rule.title.trim()) {
      ElMessage.warning('请填写规则标题（最多 50 字）')
      return
    }
    if (!rule.content.trim()) {
      ElMessage.warning('请填写规则说明（最多 1000 字）')
      return
    }
  }
  if (preview.existingRuleCount + importRules.value.length > 30) {
    ElMessage.warning('AI 审单规则最多 30 条，请先删减预览中的规则')
    return
  }
  if (preview.existingImageCount + assignedImportImageCount.value > 15) {
    ElMessage.warning('示例图合计最多 15 张，请先去掉多余图片')
    return
  }
  importSaving.value = true
  try {
    await cashierAiApi.confirmImport(preview.importId, importRules.value.map(rule => ({
      title: rule.title.trim(),
      content: rule.content.trim(),
      app: rule.app,
      enabled: rule.enabled,
      images: rule.images.map(image => ({ index: image.index, kind: image.kind })),
    })))
    ElMessage.success('规则已追加保存')
    importVisible.value = false
    await loadRules()
  } finally {
    importSaving.value = false
  }
}

const DEFAULT_BEHAVIOR_HINTS = ['page_not_opened', 'no_page_events', 'never_left', 'short_away']

function resetRiskParams() {
  for (const key of Object.keys(riskNumbers)) delete riskNumbers[key]
  for (const key of Object.keys(riskTexts)) delete riskTexts[key]
  for (const key of Object.keys(riskTimes)) delete riskTimes[key]
  for (const key of Object.keys(riskOptions)) delete riskOptions[key]
  riskMerchantIds.value = []
}

function fillRiskParams(type: CashierAiRiskRuleType | null, params?: Record<string, unknown>) {
  resetRiskParams()
  if (!type) return
  for (const param of type.params || []) {
    const raw = params?.[param.key]
    if (param.kind === 'AMOUNT' || param.kind === 'COUNT' || param.kind === 'CONFIDENCE') {
      const n = raw == null || raw === '' ? undefined : Number(raw)
      riskNumbers[param.key] = Number.isFinite(n) ? n : undefined
    } else if (param.kind === 'MERCHANT_IDS') {
      riskMerchantIds.value = Array.isArray(raw) ? raw.map(item => Number(item)).filter(item => Number.isFinite(item)) : []
    } else if (param.kind === 'TIME') {
      riskTimes[param.key] = typeof raw === 'string' ? raw : ''
    } else if (param.kind === 'OPTIONS') {
      const allowed = new Set((param.options || []).map(item => item.value))
      const picked = Array.isArray(raw) ? raw.map(item => String(item)).filter(item => allowed.has(item)) : []
      riskOptions[param.key] = picked.length
        ? picked
        : (type.ruleType === 'behavior_hints' && !params ? DEFAULT_BEHAVIOR_HINTS.filter(item => allowed.has(item)) : [])
    } else {
      riskTexts[param.key] = raw == null ? '' : String(raw)
    }
  }
}

function onRiskTypeChange() {
  fillRiskParams(currentRiskType.value)
}

function openRiskForm(row?: CashierAiRiskRule) {
  adoptingScamRiskIndex.value = null
  riskForm.id = row?.id || 0
  riskForm.ruleType = row?.ruleType || unusedRiskTypes.value[0]?.ruleType || ''
  riskForm.enabled = row?.enabled ?? true
  riskForm.remark = row?.remark || ''
  fillRiskParams(riskTypes.value.find(item => item.ruleType === riskForm.ruleType) || null, row?.params)
  riskVisible.value = true
}

function buildRiskParams(): Record<string, unknown> | null {
  const type = currentRiskType.value
  if (!type) return null
  const params: Record<string, unknown> = {}
  for (const param of type.params || []) {
    if (param.kind === 'AMOUNT') {
      const n = riskNumbers[param.key]
      if (n == null || n <= 0) {
        ElMessage.warning(`${param.label}须大于 0`)
        return null
      }
      params[param.key] = n.toFixed(2)
    } else if (param.kind === 'COUNT' || param.kind === 'CONFIDENCE') {
      const n = riskNumbers[param.key]
      if (n == null) {
        ElMessage.warning(`请填写${param.label}`)
        return null
      }
      if (param.kind === 'COUNT' && n > riskCountMax(riskForm.ruleType)) {
        ElMessage.warning(`${param.label}须在 1-${riskCountMax(riskForm.ruleType)} 之间`)
        return null
      }
      params[param.key] = n
    } else if (param.kind === 'MERCHANT_IDS') {
      if (!riskMerchantIds.value.length) {
        ElMessage.warning('请至少选择一个代收商户')
        return null
      }
      params[param.key] = riskMerchantIds.value
    } else if (param.kind === 'TIME') {
      const value = riskTimes[param.key]
      if (!value) {
        ElMessage.warning(`请选择${param.label}`)
        return null
      }
      params[param.key] = value
    } else if (param.kind === 'OPTIONS') {
      const picked = (riskOptions[param.key] || []).filter(Boolean)
      if (!picked.length) {
        ElMessage.warning(`请至少选择一项${param.label}`)
        return null
      }
      params[param.key] = picked
    } else {
      params[param.key] = riskTexts[param.key] || ''
    }
  }
  return params
}

async function saveRisk() {
  if (!riskForm.ruleType) {
    ElMessage.warning('请选择风控条件类型')
    return
  }
  const params = buildRiskParams()
  if (!params) return
  riskSaving.value = true
  try {
    const payload = {
      ruleType: riskForm.ruleType,
      params,
      enabled: riskForm.enabled,
      remark: riskForm.remark.trim() || undefined,
    }
    if (riskForm.id) await cashierAiApi.updateRiskRule(riskForm.id, payload)
    else await cashierAiApi.createRiskRule(payload)
    ElMessage.success('保存成功')
    riskVisible.value = false
    if (adoptingScamRiskIndex.value != null) {
      scamSuggestRef.value?.removeAdoptedRisk(adoptingScamRiskIndex.value)
      adoptingScamRiskIndex.value = null
    }
    await loadRisk()
  } finally {
    riskSaving.value = false
  }
}

async function removeRisk(row: CashierAiRiskRule) {
  await ElMessageBox.confirm(`确认删除风控条件「${row.label}」？`, '删除确认', { type: 'warning' })
  await cashierAiApi.deleteRiskRule(row.id)
  ElMessage.success('已删除')
  await loadRisk()
}

function riskParamText(row: CashierAiRiskRule) {
  const type = riskTypes.value.find(item => item.ruleType === row.ruleType)
  const params = row.params || {}
  if (!type) return JSON.stringify(params)
  return (type.params || []).map((param) => {
    const raw = params[param.key]
    if (param.kind === 'MERCHANT_IDS' && Array.isArray(raw)) {
      const names = raw.map((id) => merchantOptions.value.find(item => item.id === Number(id))?.merchantName || String(id))
      return `${param.label}：${names.join('、') || '-'}`
    }
    if (param.kind === 'OPTIONS' && Array.isArray(raw)) {
      const labels = raw.map((value) => param.options?.find(item => item.value === value)?.label || String(value))
      return `${param.label}：${labels.join('、') || '-'}`
    }
    return `${param.label}：${raw == null || raw === '' ? '-' : String(raw)}`
  }).join('；')
}

onMounted(async () => {
  if (authStore.isSuperAdmin) return
  await Promise.all([loadRules(), loadRisk(), loadMerchants()])
})

onBeforeUnmount(() => {
  revokeImages()
  revokeImportImages()
})
</script>

<style scoped>
.page-title-text {
  display: flex;
  align-items: baseline;
  gap: 12px;
}
.page-title-hint {
  font-size: 13px;
  color: #64748b;
}
.page-desc {
  margin: 0 0 12px;
  font-size: 13px;
  color: #475569;
  line-height: 1.6;
}
.tab-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  margin-bottom: 12px;
}
.tab-toolbar .page-desc {
  margin: 0;
  flex: 1;
}
.tab-actions {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
}
.import-count {
  margin: 0 0 12px;
  font-size: 13px;
  color: #334155;
}
.import-warning {
  margin-bottom: 8px;
}
.import-unused,
.import-rule {
  margin: 12px 0;
  padding: 12px;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  background: #f8fafc;
}
.import-unused-title,
.import-rule-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
  font-size: 13px;
  font-weight: 600;
  color: #334155;
}
.import-image-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 8px;
}
.import-image-row img {
  width: 64px;
  height: 64px;
  object-fit: cover;
  border-radius: 6px;
  cursor: pointer;
}
.rule-thumbs {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.rule-thumb {
  width: 48px;
  height: 48px;
  padding: 0;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  overflow: hidden;
  background: #f8fafc;
  cursor: pointer;
}
.rule-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.rule-content-field {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  width: 100%;
}
.rule-content-field .el-textarea,
.rule-content-field :deep(.el-textarea) {
  flex: 1;
  min-width: 0;
}
.polish-box {
  width: 100%;
  margin-top: 10px;
  padding: 12px;
  border: 1px solid #dbeafe;
  border-radius: 8px;
  background: #f8fbff;
}
.polish-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 13px;
  color: #1e293b;
}
.polish-row {
  display: grid;
  grid-template-columns: 64px minmax(0, 1fr);
  gap: 8px;
  margin: 0 0 6px;
  font-size: 13px;
  color: #334155;
}
.polish-row strong { color: #0f172a; font-weight: 650; }
.polish-content {
  margin: 0 0 8px;
  font-size: 13px;
  line-height: 1.6;
  color: #1e293b;
  white-space: pre-wrap;
}
.polish-row.is-diff,
.polish-content.is-diff {
  padding: 6px 8px;
  border-radius: 6px;
  background: #fff7ed;
}
.polish-notes {
  margin: 0 0 8px;
  padding-left: 18px;
  font-size: 13px;
  line-height: 1.6;
  color: #334155;
}
.polish-similar {
  margin: 0 0 8px;
  font-size: 13px;
  color: #b45309;
}
.polish-actions {
  display: flex;
  gap: 8px;
}
.image-editor {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
}
.image-card {
  display: flex;
  align-items: center;
  gap: 8px;
}
.image-card img {
  width: 64px;
  height: 64px;
  object-fit: cover;
  border-radius: 6px;
  cursor: pointer;
}
.image-upload {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.image-hint,
.risk-desc {
  margin: 0 0 12px;
  font-size: 12px;
  color: #64748b;
  line-height: 1.5;
}
.preview-img {
  display: block;
  max-width: 100%;
  margin: 0 auto;
}
.text-muted {
  color: #94a3b8;
}
.suggest-toolbar {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}
.suggest-card {
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 12px 14px;
  margin-bottom: 10px;
}
.suggest-card-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}
.suggest-title {
  margin: 0 0 6px;
  font-size: 14px;
  font-weight: 600;
  color: #1e293b;
}
.suggest-content,
.suggest-reason {
  margin: 0 0 6px;
  font-size: 13px;
  color: #334155;
  line-height: 1.6;
  white-space: pre-wrap;
}
.suggest-orders {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  margin-bottom: 8px;
  font-size: 13px;
  color: #475569;
}
.suggest-actions {
  display: flex;
  gap: 8px;
}
</style>
