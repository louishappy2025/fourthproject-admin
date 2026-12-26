<template>
  <div class="cashier-page">
    <div v-if="bootLoading" class="cashier-shell">
      <div class="state-block">
        <div class="state-icon is-muted">
          <el-icon class="spin" :size="28"><Loading /></el-icon>
        </div>
        <p>正在加载支付信息…</p>
      </div>
    </div>

    <div v-else-if="loadError" class="cashier-shell">
      <div class="state-block">
        <div class="state-icon is-warn">
          <el-icon :size="32"><WarningFilled /></el-icon>
        </div>
        <h2>{{ loadErrorTitle }}</h2>
        <p>{{ loadError }}</p>
        <button type="button" class="state-retry" @click="boot">重新加载</button>
      </div>
    </div>

    <template v-else-if="session">
      <div class="cashier-shell" :class="{ 'has-footer': showFooter, 'is-native': showPayLink, 'is-matched': session.phase === 'matched', 'is-expire': session.phase === 'order_expired', 'is-abnormal': session.phase === 'abnormal', 'is-cancelled': session.phase === 'cancelled', 'is-name': session.phase === 'input_name' && (nameConfirmRequired || !knownRealName) }">
        <section v-if="session.phase === 'abnormal'" class="page-body page-abnormal">
          <header class="native-nav">
            <button type="button" class="native-nav-side" aria-label="返回" @click="goBack">‹</button>
            <h1>订单支付</h1>
            <button type="button" class="native-nav-side native-nav-cs" aria-label="客服" @click="contactCashierCs">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#1677ff" stroke-width="1.8">
                <path d="M5 14v-1a7 7 0 0 1 14 0v1" />
                <rect x="3.5" y="13" width="4.5" height="6.5" rx="1.4" />
                <rect x="16" y="13" width="4.5" height="6.5" rx="1.4" />
                <path d="M8 19h8" />
              </svg>
            </button>
          </header>

          <div class="abnormal-hero">
            <h2>订单异常处理中</h2>
            <p>系统检测到订单存在异常，正在加急处理</p>
          </div>

          <div class="abnormal-guide">
            <div class="abnormal-guide-warn">
              <div class="abnormal-guide-label">
                <span class="abnormal-guide-bang" aria-hidden="true">!</span>
                <strong>异常说明</strong>
              </div>
              <div v-if="extraAbnormalRemark" class="abnormal-guide-copy">
                <p>{{ extraAbnormalRemark }}</p>
              </div>
            </div>
            <div v-if="showReceiptUpload" class="abnormal-guide-mail">
              <span class="abnormal-guide-clip" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#fff" stroke-width="1.8">
                  <rect x="7" y="5" width="10" height="15" rx="1.6" />
                  <rect x="9" y="3" width="6" height="3.2" rx="1" fill="#fff" stroke="none" />
                  <path d="M10 11h4M10 14h4M10 17h3" stroke-linecap="round" />
                </svg>
              </span>
              <p>请前往支付宝账单界面，点击该笔转账<em>账单详情底部</em>，点击<em>申请电子回单</em>，发送至我们指定的邮箱！</p>
              <div v-if="receiptEmail" class="abnormal-guide-addr">
                <span class="abnormal-guide-env" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#2f7bff" stroke-width="1.8">
                    <rect x="3" y="6" width="18" height="12" rx="2" />
                    <path d="M4 7.5 12 13l8-5.5" />
                  </svg>
                </span>
                <strong>{{ receiptEmail }}</strong>
                <button type="button" @click="copyReceiptEmailAddress(receiptEmail)">
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#fff" stroke-width="1.8" aria-hidden="true">
                    <rect x="8" y="8" width="11" height="12" rx="2" />
                    <path d="M6 15V6a2 2 0 0 1 2-2h9" />
                  </svg>
                  复制
                </button>
              </div>
            </div>
            <button v-if="showReceiptUpload" type="button" class="abnormal-open-ali" @click="openAlipayForReceipt">
              <img src="/cashier/icon-ali-on-blue.svg" alt="">
              打开支付宝
            </button>
            <div v-if="showReceiptUpload && receiptEmail" class="receipt-check-bar is-abnormal">
              <span class="receipt-check-ico" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#fff" stroke-width="1.8">
                  <rect x="3" y="6" width="18" height="12" rx="2" />
                  <path d="M4 7.5 12 13l8-5.5" />
                </svg>
              </span>
              <div class="receipt-check-copy">
                <strong>电子回单检测</strong>
                <em>发送后可点击检测，系统将自动查收并核验</em>
              </div>
              <button
                type="button"
                class="receipt-check-btn"
                :disabled="receiptChecking || receiptCheckCooling"
                @click="checkReceipt"
              >
                <img src="/cashier/icon-refresh.svg" alt="">
                {{ receiptChecking ? '检测中' : '检测电子回单' }}
              </button>
            </div>
          </div>

          <div class="abnormal-steps">
            <div class="abnormal-step is-done">
              <span class="abnormal-step-dot">✓</span>
              <em>提交订单</em>
            </div>
            <i class="abnormal-step-line is-on"></i>
            <div class="abnormal-step is-on">
              <span class="abnormal-step-dot">···</span>
              <em>异常处理</em>
            </div>
            <i class="abnormal-step-line"></i>
            <div class="abnormal-step">
              <span class="abnormal-step-dot"></span>
              <em>处理完成</em>
            </div>
          </div>

          <div class="expire-card">
            <div class="expire-card-title">
              <img src="/cashier/abnormal-bill.png" alt="">
              订单详情
            </div>
            <div class="expire-row">
              <span>订单号</span>
              <strong>
                {{ displayOrderNo || '-' }}
                <button v-if="displayOrderNo" type="button" @click="copyText(displayOrderNo, 'copy_order_no')">复制</button>
              </strong>
            </div>
            <div class="expire-row">
              <span>充值金额</span>
              <strong>{{ formatCnyYuan(payAmount) }}</strong>
            </div>
            <div class="expire-row">
              <span>支付方式</span>
              <strong>{{ payMethodLabel }}</strong>
            </div>
            <div class="expire-row">
              <span>提交时间</span>
              <strong>{{ submittedAtText }}</strong>
            </div>
            <div class="expire-row">
              <span>订单状态</span>
              <em class="abnormal-status">异常处理中</em>
            </div>
          </div>

          <div v-if="canMemberResubmit && resubmitOpen" class="resubmit-box">
            <div v-if="resubmitPayeeVisible" class="resubmit-payee">
              <p>请确认是否转账到以下账户</p>
              <div v-if="resubmitPayee?.bankName">{{ resubmitPayee.bankName }}</div>
              <div v-if="resubmitPayee?.accountName">{{ resubmitPayee.accountName }}</div>
              <div v-if="resubmitPayee?.accountNo" class="resubmit-payee-no">
                <strong>{{ resubmitPayee.accountNo }}</strong>
                <button type="button" @click="copyText(resubmitPayee.accountNo, 'copy_account')">复制</button>
              </div>
              <div v-if="resubmitPayee?.transferAmount != null">应转 {{ formatCnyYuan(resubmitPayee.transferAmount) }}</div>
            </div>
            <p class="resubmit-count">请在 <em>{{ resubmitCountdown }}</em> 内重新上传凭证</p>
            <div v-if="proofItems.length" class="proof-picks">
              <div v-for="item in proofItems" :key="item.id" class="proof-pick">
                <img :src="item.url" alt="付款截图">
                <button type="button" class="proof-pick-x" aria-label="删除" @click="removeProof(item.id)">×</button>
              </div>
              <button v-if="proofItems.length < PROOF_MAX_COUNT" type="button" class="proof-pick-add" @click="pickAlbum">+</button>
            </div>
            <button v-else class="upload-shot" type="button" @click="pickAlbum">
              <img src="/cashier/icon-photo-plus.svg" class="upload-illus-img" alt="">
              <strong>点击上传付款截图</strong>
              <em>最多 5 张，超时需重新申请</em>
            </button>
            <button type="button" class="expire-recreate resubmit-submit" :disabled="!canUpload" @click="onPaidUpload">
              {{ uploading ? '上传中…' : '提交凭证' }}
            </button>
          </div>

          <div class="expire-actions">
            <button v-if="canMemberResubmit && !resubmitOpen" type="button" class="expire-recreate" :disabled="requestingResubmit" @click="requestResubmit">
              {{ requestingResubmit ? '申请中…' : '重新上传凭证' }}
            </button>
            <button type="button" class="expire-cs" :disabled="refreshingAbnormal" @click="refreshAbnormal">
              <span class="abnormal-refresh-ico" aria-hidden="true">↻</span>
              {{ refreshingAbnormal ? '刷新中…' : '刷新订单状态' }}
            </button>
            <button type="button" class="expire-cs" @click="contactCashierCs">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8">
                <path d="M5 14v-1a7 7 0 0 1 14 0v1" />
                <rect x="3.5" y="13" width="4.5" height="6.5" rx="1.4" />
                <rect x="16" y="13" width="4.5" height="6.5" rx="1.4" />
                <path d="M8 19h8" />
              </svg>
              联系客服
            </button>
          </div>
        </section>

        <section v-else-if="proofSubmitted" class="page-body page-review">
          <div class="wait-hero">
            <button v-if="displayOrderNo" type="button" class="review-hero-clip" aria-label="复制订单号" @click="copyText(displayOrderNo, 'copy_order_no')">
              <svg viewBox="2.6 2.6 34.4 38.9" width="22" height="22" aria-hidden="true">
                <mask id="review-clip-cut" maskUnits="userSpaceOnUse" x="0" y="0" width="40" height="44">
                  <rect x="2.6" y="6.3" width="34.4" height="35.2" rx="6.5" fill="#fff" />
                  <rect x="15.5" y="2.6" width="11" height="6" rx="3" fill="#fff" />
                  <path d="M25.6 33.6H9V12h23v14.6M16.6 17.2v2.4H32M15.6 26H32M20.5 6v6" fill="none" stroke="#000" stroke-width="2.4" />
                </mask>
                <rect x="0" y="0" width="40" height="44" fill="#fff" mask="url(#review-clip-cut)" />
              </svg>
            </button>
            <p class="wait-hero-amount">{{ formatCnyYuan(payAmount) }}</p>
            <p class="wait-hero-order">
              订单号：{{ displayOrderNo || '-' }}
              <button v-if="displayOrderNo" type="button" class="wait-hero-copy" @click="copyText(displayOrderNo, 'copy_order_no')">复制</button>
            </p>
          </div>

          <div class="review-banner">
            <img src="/cashier/review-clock.svg" alt="">
            <span>凭证已提交，请耐心等待审核结果。</span>
          </div>

          <div class="review-card">
            <div class="step-title"><span class="step-no">1</span>付款信息</div>
            <div class="pay-row">
              <span class="pay-row-l">收款方式</span>
              <span class="pay-row-r pay-method">
                <img src="/cashier/icon-ali.svg" class="ali-logo" alt="">
                {{ payMethodLabel }}
              </span>
            </div>
            <div class="pay-row">
              <span class="pay-row-l">订单金额</span>
              <button type="button" class="pay-row-r copy-val" @click="copyText(String(payAmount), 'copy_amount')">
                <strong class="amt-red">{{ formatCnyYuan(payAmount) }}</strong><em>复制</em>
              </button>
            </div>
          </div>

          <div class="receipt-nudge">
            <div class="receipt-nudge-hero">
              <div class="receipt-nudge-title">
                <p>支付宝申请电子回单，</p>
                <p class="receipt-nudge-fast">
                  <span>更快到账</span>
                  <svg class="receipt-swoosh" viewBox="0 0 190 36" aria-hidden="true">
                    <defs>
                      <linearGradient id="receiptSwooshGrad" x1="0" x2="1" y1="0" y2="0">
                        <stop offset="0" stop-color="#ffd21f" />
                        <stop offset="1" stop-color="#ff8a00" />
                      </linearGradient>
                    </defs>
                    <path d="M2 31Q100 31 170 26" fill="none" stroke="url(#receiptSwooshGrad)" stroke-width="3.2" stroke-linecap="round" />
                    <path d="M184 24.6 168.6 32.2 167.4 20.2z" fill="#ff8a00" />
                  </svg>
                </p>
              </div>
            </div>
            <div class="receipt-nudge-panel">
              <div class="receipt-mail-row">
                <span class="receipt-mail-ico" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#2448d8" stroke-width="1.7">
                    <rect x="3" y="6" width="18" height="12" rx="2" />
                    <path d="M4 7.5 12 13l8-5.5" />
                  </svg>
                </span>
                <span class="receipt-mail-label">回单邮箱</span>
                <i class="receipt-mail-split"></i>
                <strong>{{ reviewReceiptEmail }}</strong>
                <button type="button" @click="copyReceiptEmailAddress(reviewReceiptEmail)">复制</button>
              </div>
              <div class="receipt-nudge-actions">
                <button type="button" class="receipt-open" @click="openAlipayForReceipt">
                  <svg viewBox="0.7 1 30.1 47.1" width="24" height="24" fill="none" stroke="#2448d8" stroke-width="2.6" stroke-linejoin="round" aria-hidden="true">
                    <path d="M2 40.6V5.8a3.5 3.5 0 0 1 3.5-3.5H26a3.5 3.5 0 0 1 3.5 3.5v34.8" />
                    <path d="M2 40.6h11.1v3.7a2.6 2.6 0 0 1-2.6 2.5H4.6A2.6 2.6 0 0 1 2 44.3zM29.5 40.6H18.9v3.7a2.6 2.6 0 0 0 2.6 2.5h5.4a2.6 2.6 0 0 0 2.6-2.5z" />
                  </svg>
                  <span>打开支付宝App<br>发送电子回单</span>
                </button>
                <button type="button" class="receipt-sent" @click="confirmReceiptSent">
                  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                    <circle cx="12" cy="12" r="10" fill="#fff" />
                    <path d="M7.8 12.3 10.7 15.1 16.2 9.4" fill="none" stroke="#2448d8" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                  我已发送回单
                </button>
              </div>
              <button type="button" class="receipt-tutorial" @click="openReceiptTutorial">
                <svg viewBox="3.6 2.1 59.7 45.9" width="28" height="28" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M33.5 10.6C30.5 8 24 5 17.2 4.8 12 4.7 6.1 5 6.1 10.4v31.4c2.9-1.2 7.4-1.9 10.4-1.9 3.5 0 7 .7 10 2 2.5 1.1 5 2.3 7 3.7 2-1.4 4.5-2.6 7-3.7 3-1.3 6.5-2 10-2 3 0 7.5.7 10.5 1.9V10.4C61 5 55 4.7 49.8 4.8 43 5 36.5 8 33.5 10.6z" />
                  <path d="M33.5 10.6v35" />
                </svg>
                查看教程
                <span class="receipt-tutorial-go" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#ff7a00" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M9 5.5 15.5 12 9 18.5" />
                  </svg>
                </span>
              </button>
            </div>
          </div>

          <div class="review-card">
            <div class="step-title"><span class="step-no">2</span>提交的付款凭证</div>
            <div class="review-proof">
              <div class="review-receipt">
                <span class="review-receipt-ok">✓</span>
                <img v-if="proofItems.length" :src="proofItems[0].url" class="review-receipt-img" alt="付款截图">
                <template v-else>
                  <img src="/cashier/icon-ali.svg" class="review-receipt-ali" alt="">
                  <strong>付款成功</strong>
                  <em>{{ formatCnyYuan(payAmount) }}</em>
                </template>
              </div>
              <div class="review-proof-copy">
                <p>您已上传付款截图</p>
                <p>我们正在审核中...</p>
                <div class="review-progress">
                  <span class="is-on"></span>
                  <i></i>
                  <span></span>
                  <i></i>
                  <span></span>
                </div>
                <div class="review-progress-labels">
                  <em>凭证已提交</em>
                  <span>正在审核</span>
                  <span>审核完成</span>
                </div>
              </div>
            </div>
          </div>

          <div class="wait-tips review-tips">
            <h3><img src="/cashier/review-tips-info.svg" alt="">温馨提示</h3>
            <ul>
              <li>审核一般在 5 分钟内完成，请耐心等待。</li>
              <li>请保持页面畅通，审核结果将自动更新。</li>
              <li>如长时间未到账，可联系在线客服协助处理。</li>
            </ul>
          </div>

          <button type="button" class="review-cs" @click="contactCashierCs">
            <img src="/cashier/review-cs-line.svg" alt="">
            联系在线客服
            <span>›</span>
          </button>
        </section>

        <section v-else-if="showIframePay" class="page-body page-iframe">
          <div v-if="hasPayDeadline" class="iframe-remain">
            <img src="/cashier/icon-clock.svg" class="remain-clock-ico" alt="">
            <span>剩余付款时间：</span><em>{{ payCountdown }}</em>
          </div>
          <iframe
            class="pay-iframe"
            :src="session.payUrl || ''"
            allow="payment *; fullscreen"
            allowfullscreen
            title="支付页面"
          />
        </section>

        <section v-else-if="session.phase === 'input_name' && knownRealName && !nameConfirmRequired" class="page-body state-block">
          <div class="state-icon is-info"><el-icon class="spin" :size="30"><Loading /></el-icon></div>
          <h2>正在进入支付</h2>
          <p>请稍候，不要关闭页面</p>
          <button v-if="autoStartFailed" class="cta" type="button" :disabled="submitting" @click="retryKnownNameStart">
            {{ submitting ? '提交中…' : '重试' }}
          </button>
        </section>

        <section v-else-if="session.phase === 'input_name'" class="page-body page-name">
          <p class="amount">{{ formatCnyYuan(session.amount) }}</p>
          <p v-if="displayOrderNo" class="order-line">
            订单号 {{ displayOrderNo }}
            <button type="button" class="copy-link" @click="copyText(displayOrderNo, 'copy_order_no')">复制</button>
          </p>
          <div class="name-panel">
            <label class="field-label" for="cashier-real-name">{{ nameConfirmRequired ? '请确认您的真实姓名' : '首次充值，请输入您的真实姓名' }}</label>
            <input
              id="cashier-real-name"
              v-model="realName"
              class="name-input"
              maxlength="32"
              placeholder="请输入真实姓名"
              autocomplete="name"
              @keyup.enter="submitName"
            >
            <p class="name-hint">{{ nameConfirmRequired ? '请核对姓名后再确认。' : '输入姓名后无法更改，请联系客服。' }}</p>
            <button class="cta" type="button" :disabled="submitting" @click="submitName">
              {{ submitting ? '提交中…' : '确认' }}
            </button>
          </div>
        </section>

        <section v-else-if="session.phase === 'matched'" class="page-body page-matched" :class="{ 'has-payee-qr': payeeQrUrl || codeQrImageUrl }">
          <header class="native-nav">
            <button type="button" class="native-nav-side" aria-label="返回" @click="goBack">‹</button>
            <h1>订单支付</h1>
            <span class="native-nav-side native-nav-cs" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8">
                <path d="M5 14v-1a7 7 0 0 1 14 0v1" />
                <rect x="3.5" y="13" width="4.5" height="6.5" rx="1.4" />
                <rect x="16" y="13" width="4.5" height="6.5" rx="1.4" />
                <path d="M8 19h8" />
              </svg>
            </span>
          </header>

          <div class="pay-hero">
            <p class="pay-hero-label">应付金额</p>
            <p class="pay-hero-amount">{{ formatCnyYuan(payAmount) }}</p>
            <p class="pay-hero-order">
              订单号：{{ displayOrderNo || '-' }}
              <button v-if="displayOrderNo" type="button" class="pay-hero-copy" @click="copyText(displayOrderNo, 'copy_order_no')">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
                  <rect x="8" y="8" width="11" height="13" rx="2" />
                  <path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h3" />
                </svg>
              </button>
            </p>
          </div>

          <div class="match-card">
            <div class="match-card-head">
              <div class="step-title"><span class="step-no">1</span>付款信息</div>
              <div class="remain-chip">
                <img src="/cashier/icon-clock.svg" class="remain-clock-ico" alt="">
                <span class="remain-chip-label">剩余付款时间：</span><em>{{ matchCountdown }}</em>
              </div>
            </div>
            <div class="pay-row">
              <span class="pay-row-l"><img src="/cashier/icon-wallet.svg" class="row-ico" alt="">收款方式</span>
              <span class="pay-row-r pay-method">
                <img src="/cashier/icon-ali.svg" class="ali-logo" alt="">
                {{ matchPayMethodLabel }}
              </span>
            </div>
            <div class="pay-row">
              <span class="pay-row-l"><img src="/cashier/icon-user.svg" class="row-ico" alt="">收款姓名</span>
              <button type="button" class="pay-row-r copy-val" @click="copyText(session.accountName || '', 'copy_name')">
                <strong>{{ session.accountName || '-' }}</strong><em>复制</em>
              </button>
            </div>
            <div v-if="showAccountRow" class="pay-row">
              <span class="pay-row-l"><img src="/cashier/icon-card.svg" class="row-ico" alt="">{{ isAlipayMatch ? '支付宝账号' : '收款账户' }}</span>
              <button type="button" class="pay-row-r copy-val" @click="copyText(session.accountNo || '', 'copy_account')">
                <strong class="card-no">{{ session.accountNo || '-' }}</strong><em>复制</em>
              </button>
            </div>
            <div v-if="!isAlipayMatch" class="pay-row">
              <span class="pay-row-l"><img src="/cashier/icon-bank.svg" class="row-ico" alt="">收款银行</span>
              <button type="button" class="pay-row-r copy-val" @click="copyText(session.bankName || '')">
                <strong>{{ session.bankName || '-' }}</strong><em>复制</em>
              </button>
            </div>
            <div class="pay-row">
              <span class="pay-row-l"><img src="/cashier/icon-bill.svg" class="row-ico" alt="">订单金额</span>
              <button type="button" class="pay-row-r copy-val" @click="copyText(String(payAmount), 'copy_amount')">
                <strong class="amt-red">{{ formatCnyYuan(payAmount) }}</strong><em>复制</em>
              </button>
            </div>
            <button v-if="showOpenAlipay" type="button" class="open-ali" :disabled="matchTimedOut" @click="openAlipayApp">
              <img src="/cashier/icon-ali-on-blue.svg" class="ali-logo on-blue" alt="">
              打开支付宝
              <span class="open-ali-arrow">›</span>
            </button>
            <p v-if="proofNotRequired" class="match-wait-note">付款后请等待确认，无需上传凭证。</p>
            <button v-if="!proofNotRequired" type="button" class="rematch-btn" :disabled="rematching || matchTimedOut || rematchExhausted" @click="rematchAccount">
              <img src="/cashier/icon-refresh.svg" class="refresh-ico" alt="">
              {{ rematchButtonLabel }}
            </button>
          </div>

          <div v-if="codeQrImageUrl || payeeQrUrl" class="match-card payee-qr-card">
            <div class="step-title"><span class="step-no">2</span>支付宝收款码</div>
            <div class="payee-qr-frame">
              <span class="payee-qr-corner is-tl"></span>
              <span class="payee-qr-corner is-tr"></span>
              <span class="payee-qr-corner is-bl"></span>
              <span class="payee-qr-corner is-br"></span>
              <img v-if="codeQrImageUrl" class="payee-qr-img" :src="codeQrImageUrl" alt="支付宝收款码" @contextmenu="onSaveQr" @touchstart.passive="onQrPressStart" @touchend="onQrPressEnd" @touchcancel="onQrPressEnd">
              <img v-else-if="payeeQrDataUrl" class="payee-qr-img" :src="payeeQrDataUrl" alt="支付宝收款码" @contextmenu="onSaveQr" @touchstart.passive="onQrPressStart" @touchend="onQrPressEnd" @touchcancel="onQrPressEnd">
              <img v-if="!codeQrImageUrl" class="payee-qr-logo" src="/cashier/icon-ali.svg" alt="">
            </div>
            <p class="payee-qr-hint">使用支付宝扫码付款</p>
            <p class="payee-qr-expire">
              <img src="/cashier/icon-clock.svg" class="remain-clock-ico" alt="">
              请在 <em>{{ matchCountdown }}</em> 内完成付款，超时订单将自动取消
            </p>
          </div>

          <div v-if="!proofNotRequired" class="match-card upload-card">
            <div class="step-title"><span class="step-no">{{ payeeQrUrl ? 3 : 2 }}</span>{{ showRecommendReceipt ? '提交付款凭证（任选一种）' : '付款成功后，截图明细，点击上传截图' }}</div>
            <div class="upload-choice" :class="{ 'is-split': showRecommendReceipt }">
              <div class="upload-choice-main">
                <div v-if="proofItems.length" class="proof-picks">
                  <div v-for="item in proofItems" :key="item.id" class="proof-pick">
                    <img :src="item.url" alt="付款截图">
                    <button type="button" class="proof-pick-x" aria-label="删除" @click="removeProof(item.id)">×</button>
                  </div>
                  <button v-if="proofItems.length < PROOF_MAX_COUNT" type="button" class="proof-pick-add" :disabled="matchTimedOut" @click="pickAlbum">+</button>
                </div>
                <button v-else class="upload-shot" type="button" :disabled="matchTimedOut" @click="pickAlbum">
                  <img src="/cashier/icon-photo-plus.svg" class="upload-illus-img" alt="">
                  <strong>{{ showRecommendReceipt ? '上传付款截图' : '点击上传付款截图' }}</strong>
                  <em>{{ showRecommendReceipt ? '上传转账成功的截图' : '不上传截图无法到账，最多 5 张' }}</em>
                </button>
              </div>
              <button
                v-if="showRecommendReceipt"
                type="button"
                class="receipt-apply-card"
                @click="openReceiptApplyGuide"
              >
                <span class="receipt-apply-badge">
                  <svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true">
                    <path d="M8.2 11.2V20H5.6A1.6 1.6 0 0 1 4 18.4v-5.6A1.6 1.6 0 0 1 5.6 11.2h2.6zm1.6-.3 2.3-5.1A1.7 1.7 0 0 1 13.7 4.8c.9 0 1.6.8 1.5 1.7l-.4 2.7h3.5c1.2 0 2.1 1.1 1.8 2.3l-1.2 5.2A2 2 0 0 1 17 18.4h-5.4a1.8 1.8 0 0 1-1.8-1.8v-5.9z" fill="#fff"/>
                  </svg>
                  推荐
                </span>
                <img src="/cashier/icon-receipt-plus.png" class="receipt-apply-ico" alt="">
                <strong>申请并发送电子回单</strong>
                <em>前往支付宝申请电子回单<br>发送至指定邮箱</em>
              </button>
            </div>
            <div v-if="showRecommendReceipt" class="receipt-check-bar">
              <span class="receipt-check-ico" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#fff" stroke-width="1.8">
                  <rect x="3" y="6" width="18" height="12" rx="2" />
                  <path d="M4 7.5 12 13l8-5.5" />
                </svg>
              </span>
              <div class="receipt-check-copy">
                <strong>电子回单检测</strong>
                <em>发送后可点击检测，系统将自动查收并核验</em>
              </div>
              <button
                type="button"
                class="receipt-check-btn"
                :disabled="receiptChecking || receiptCheckCooling || matchTimedOut"
                @click="checkReceipt"
              >
                <img src="/cashier/icon-refresh.svg" alt="">
                {{ receiptChecking ? '检测中' : '检测电子回单' }}
              </button>
            </div>
          </div>

          <div class="match-rules">
            <p v-if="proofNotRequired">1.请按页面金额付款，付款后等待确认，无需上传凭证。</p>
            <p v-else-if="showRecommendReceipt">1.付款完成后，可上传付款截图，或发送电子回单后点击检测。</p>
            <p v-else>1.付款完成后，请及时截图付款明细并上传截图。</p>
            <p>2.请在订单成功后 <em>{{ matchPayWindowText }}</em> 完成付款。</p>
            <p>3.重复支付、修改金额、超时支付将不予退款或补款。</p>
            <p>4.已支付，取消订单不予退款或补款。</p>
          </div>
        </section>

        <section v-else-if="showPayLink" class="page-body page-native">
          <header class="native-nav">
            <button type="button" class="native-nav-side" aria-label="返回" @click="goBack">‹</button>
            <h1>订单支付</h1>
            <span class="native-nav-side native-nav-cs" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8">
                <path d="M5 14v-1a7 7 0 0 1 14 0v1" />
                <rect x="3.5" y="13" width="4.5" height="6.5" rx="1.4" />
                <rect x="16" y="13" width="4.5" height="6.5" rx="1.4" />
                <path d="M8 19h8" />
              </svg>
            </span>
          </header>

          <div class="native-hero">
            <div>
              <p class="native-hero-label">应付金额</p>
              <p class="native-hero-amount">{{ formatCnyYuan(payAmount) }}</p>
            </div>
            <div class="native-hero-badge" aria-hidden="true">
              <svg viewBox="0 0 72 72" width="56" height="56">
                <rect x="16" y="8" width="34" height="46" rx="7" fill="#fff"/>
                <rect x="24" y="18" width="18" height="3.2" rx="1.6" fill="#9fd0ff"/>
                <rect x="24" y="26" width="18" height="3.2" rx="1.6" fill="#9fd0ff"/>
                <rect x="24" y="34" width="12" height="3.2" rx="1.6" fill="#9fd0ff"/>
                <circle cx="50" cy="52" r="12" fill="#2f7dff"/>
                <path d="M44.8 52.2l3.6 3.6 7.4-7.6" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </div>
          </div>

          <div class="native-order">
            <span>订单号：{{ displayOrderNo || '-' }}</span>
            <button v-if="displayOrderNo" type="button" class="native-copy-pill" @click="copyText(displayOrderNo, 'copy_order_no')">复制</button>
          </div>

          <div class="match-card">
            <div class="match-card-head">
              <div class="step-title"><span class="step-no">1</span>付款信息</div>
              <div class="remain-chip">
                <img src="/cashier/icon-clock.svg" class="remain-clock-ico" alt="">
                <span class="remain-chip-label">剩余付款时间：</span><em>{{ payCountdown }}</em>
              </div>
            </div>
            <div class="pay-row">
              <span class="pay-row-l">收款方式</span>
              <span class="pay-row-r pay-method">
                <img src="/cashier/icon-ali.svg" class="ali-logo" alt="">
                支付宝
              </span>
            </div>
            <div class="pay-row">
              <span class="pay-row-l">订单金额</span>
              <button type="button" class="pay-row-r copy-val" @click="copyText(String(payAmount), 'copy_amount')">
                <strong class="amt-red">{{ formatCnyYuan(payAmount) }}</strong>
                <em class="copy-pill">复制</em>
              </button>
            </div>
            <button type="button" class="open-ali" :disabled="!session.payUrl" @click="openNativePay">
              <img src="/cashier/icon-ali-on-blue.svg" class="ali-logo on-blue" alt="">
              立即支付
            </button>
            <p class="native-name-warn">
              请使用 <em>{{ displayPayerName || '实名' }}</em> 付款，否则可能被冻结
            </p>
          </div>

          <div class="match-card upload-card">
            <div class="step-title"><span class="step-no">2</span>上传付款截图</div>
            <div v-if="proofItems.length" class="proof-picks">
              <div v-for="item in proofItems" :key="item.id" class="proof-pick">
                <img :src="item.url" alt="付款截图">
                <button type="button" class="proof-pick-x" aria-label="删除" @click="removeProof(item.id)">×</button>
              </div>
              <button v-if="proofItems.length < PROOF_MAX_COUNT" type="button" class="proof-pick-add" @click="pickAlbum">+</button>
            </div>
            <button v-else class="upload-shot" type="button" @click="pickAlbum">
              <img src="/cashier/icon-photo-plus.svg" class="upload-illus-img" alt="">
              <strong>点击上传付款截图</strong>
              <em>不上传截图无法到账，最多 5 张</em>
            </button>
          </div>

          <div class="native-rules">
            <span class="native-rules-ico">!</span>
            <div>
              <p>1.付款完成后，请及时截图付款明细并上传。</p>
              <p>2.请在订单成功后 <em>{{ payWindowText }}</em> 完成付款。</p>
              <p>3.重复支付，修改金额，超时支付将不予退款或补款。</p>
            </div>
          </div>
        </section>

        <section v-else-if="session.phase === 'waiting_match'" class="page-body page-wait">
          <header class="native-nav">
            <button type="button" class="native-nav-side" aria-label="返回" @click="goBack">‹</button>
            <h1>订单支付</h1>
            <span class="native-nav-side native-nav-cs" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8">
                <path d="M5 14v-1a7 7 0 0 1 14 0v1" />
                <rect x="3.5" y="13" width="4.5" height="6.5" rx="1.4" />
                <rect x="16" y="13" width="4.5" height="6.5" rx="1.4" />
                <path d="M8 19h8" />
              </svg>
            </span>
          </header>

          <div class="wait-hero">
            <p class="wait-hero-amount">{{ formatCnyYuan(session.amount) }}</p>
            <p class="wait-hero-order">
              订单号：{{ displayOrderNo || '-' }}
              <button v-if="displayOrderNo" type="button" class="wait-hero-copy" @click="copyText(displayOrderNo, 'copy_order_no')">复制</button>
            </p>
          </div>

          <div class="wait-status">
            <span class="wait-ring" aria-hidden="true"></span>
            <div>
              <template v-if="matchWaitRemainSec > 0">
                <h2>正在创建充值订单...</h2>
                <p>预计 <em>{{ matchWaitRemainSec }}</em> 秒完成，请耐心等待。</p>
              </template>
              <template v-else>
                <h2>正在为您分配支付方式</h2>
                <p>请稍候，不要关闭或刷新页面。</p>
              </template>
            </div>
          </div>

          <div class="wait-steps">
            <div class="wait-step is-on">
              <img src="/cashier/wait-step-order.svg" alt="">
              <span>创建订单</span>
            </div>
            <div class="wait-step">
              <span class="wait-step-ali">支</span>
              <span>等待支付</span>
            </div>
            <div class="wait-step">
              <img src="/cashier/wait-step-shot.svg" alt="">
              <span>上传截图</span>
            </div>
            <div class="wait-step">
              <img src="/cashier/wait-step-done.svg" alt="">
              <span>完成充值</span>
            </div>
          </div>

          <div class="wait-tips">
            <h3><img src="/cashier/wait-info.svg" alt="">温馨提示</h3>
            <ul>
              <li>订单创建中，请勿关闭或刷新页面。</li>
              <li v-if="matchWaitRemainSec > 0">系统正在为您生成充值订单，预计 <em>{{ matchWaitRemainSec }}</em> 秒。</li>
              <li v-else>正在为您分配支付方式，请稍候，勿关闭或刷新页面。</li>
              <li>订单生成后，将自动跳转到支付页面完成充值。</li>
            </ul>
          </div>

          <div class="wait-trust">
            <img src="/cashier/wait-banner.jpg" alt="安全快捷稳定">
          </div>

          <button type="button" class="wait-cancel" :disabled="!canCancelWait" @click="cancelPay">
            {{ cancelling ? '取消中…' : '取消订单' }}
          </button>
        </section>

        <section v-else-if="session.phase === 'processing'" class="page-body state-block">
          <div class="state-icon is-info"><el-icon class="spin" :size="30"><Loading /></el-icon></div>
          <h2>订单处理中</h2>
          <p>请稍候，不要关闭页面</p>
        </section>

        <section v-else-if="session.phase === 'success'" class="page-body page-success">
          <header class="native-nav">
            <button type="button" class="native-nav-side" aria-label="返回" @click="goBack">‹</button>
            <h1>订单支付</h1>
            <span class="native-nav-side native-nav-cs" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8">
                <path d="M5 14v-1a7 7 0 0 1 14 0v1" />
                <rect x="3.5" y="13" width="4.5" height="6.5" rx="1.4" />
                <rect x="16" y="13" width="4.5" height="6.5" rx="1.4" />
                <path d="M8 19h8" />
              </svg>
            </span>
          </header>

          <div class="success-hero">
            <img src="/cashier/success-ok.svg" alt="">
            <h2>充值成功</h2>
            <p>{{ formatCnyYuan(payAmount) }} 已到账</p>
          </div>

          <div class="success-card">
            <div class="success-row">
              <span><img src="/cashier/icon-bill.svg" alt="">订单号</span>
              <strong>
                {{ displayOrderNo || '-' }}
                <button v-if="displayOrderNo" type="button" @click="copyText(displayOrderNo, 'copy_order_no')">复制</button>
              </strong>
            </div>
            <div class="success-row">
              <span><img src="/cashier/icon-wallet.svg" alt="">支付方式</span>
              <strong class="pay-method">
                <img src="/cashier/icon-ali.svg" class="ali-logo" alt="">
                {{ payMethodLabel }}
              </strong>
            </div>
            <div class="success-row">
              <span><img src="/cashier/icon-card.svg" alt="">充值金额</span>
              <strong class="amt-red">{{ formatCnyYuan(payAmount) }}</strong>
            </div>
            <div class="success-row">
              <span><img src="/cashier/icon-clock.svg" alt="">到账时间</span>
              <strong>{{ successAtText }}</strong>
            </div>
            <div class="success-row">
              <span><img src="/cashier/icon-bill.svg" alt="">订单状态</span>
              <em class="success-status">充值成功</em>
            </div>
            <button type="button" class="success-detail">查看订单详情</button>
          </div>

          <div class="success-trust">
            <h3>
              <img src="/cashier/success-safe.svg" alt="">
              安全充值 · 快速到账
            </h3>
            <div class="success-trust-list">
              <div>
                <img src="/cashier/success-safe.svg" alt="">
                <span>资金安全</span>
              </div>
              <div>
                <img src="/cashier/success-fast.svg" alt="">
                <span>极速审核</span>
              </div>
              <div>
                <img src="/cashier/success-cs.svg" alt="">
                <span>24小时服务</span>
              </div>
            </div>
          </div>
        </section>

        <section v-else-if="session.phase === 'order_expired'" class="page-body page-expire">
          <img class="expire-waves" src="/cashier/expire-waves.svg" alt="">
          <header class="native-nav">
            <button type="button" class="native-nav-side" aria-label="返回" @click="goBack">‹</button>
            <h1>订单支付</h1>
            <button type="button" class="native-nav-side native-nav-cs" aria-label="客服" @click="contactCashierCs">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8">
                <path d="M5 14v-1a7 7 0 0 1 14 0v1" />
                <rect x="3.5" y="13" width="4.5" height="6.5" rx="1.4" />
                <rect x="16" y="13" width="4.5" height="6.5" rx="1.4" />
                <path d="M8 19h8" />
              </svg>
            </button>
          </header>

          <div class="expire-hero">
            <img src="/cashier/expire-hero.svg" alt="">
            <h2>订单已超时</h2>
            <p>该订单已超过支付时限，订单已失效</p>
            <div class="expire-banner">如需继续充值，请重新创建订单。</div>
          </div>

          <div class="expire-card">
            <div class="expire-card-title">
              <img src="/cashier/expire-bill.svg" alt="">
              订单详情
            </div>
            <div class="expire-row">
              <span>订单号</span>
              <strong>
                {{ displayOrderNo || '-' }}
                <button v-if="displayOrderNo" type="button" @click="copyText(displayOrderNo, 'copy_order_no')">复制</button>
              </strong>
            </div>
            <div class="expire-row">
              <span>充值金额</span>
              <strong>{{ formatCnyYuan(payAmount) }}</strong>
            </div>
            <div class="expire-row">
              <span>支付方式</span>
              <strong>{{ payMethodLabel }}</strong>
            </div>
            <div class="expire-row">
              <span>创建时间</span>
              <strong>{{ createdAtText }}</strong>
            </div>
            <div class="expire-row">
              <span>超时时间</span>
              <strong>{{ expireAtText }}</strong>
            </div>
            <div class="expire-row">
              <span>订单状态</span>
              <em class="expire-status">已超时 (已失效)</em>
            </div>
          </div>

          <div class="expire-actions">
            <button type="button" class="expire-recreate" @click="recreateOrder">
              <svg class="expire-recreate-ico" viewBox="0 0 24 24" fill="none">
                <path d="M19.2 12a7.2 7.2 0 1 1-2.1-5.1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                <path d="M17 3.8v4.6h4.6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
              重新创建订单
            </button>
            <button type="button" class="expire-cs" @click="contactCashierCs">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8">
                <path d="M5 14v-1a7 7 0 0 1 14 0v1" />
                <rect x="3.5" y="13" width="4.5" height="6.5" rx="1.4" />
                <rect x="16" y="13" width="4.5" height="6.5" rx="1.4" />
                <path d="M8 19h8" />
              </svg>
              联系客服
            </button>
          </div>
        </section>

        <section v-else-if="session.phase === 'failed'" class="page-body page-fail">
          <header class="native-nav">
            <button type="button" class="native-nav-side" aria-label="返回" @click="goBack">‹</button>
            <h1>订单支付</h1>
            <span class="native-nav-side native-nav-cs" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8">
                <path d="M5 14v-1a7 7 0 0 1 14 0v1" />
                <rect x="3.5" y="13" width="4.5" height="6.5" rx="1.4" />
                <rect x="16" y="13" width="4.5" height="6.5" rx="1.4" />
                <path d="M8 19h8" />
              </svg>
            </span>
          </header>

          <div class="fail-hero">
            <img src="/cashier/fail-hero.svg" alt="">
            <h2>{{ isProofRejectFail ? '凭证审核失败' : '支付失败' }}</h2>
            <p>{{ failHeroText }}</p>
            <div v-if="!showSuggestedAmounts" class="fail-reason">失败原因：{{ failReasonText }}</div>
          </div>

          <div v-if="showSuggestedAmounts" class="suggest-card">
            <p class="suggest-title">现有金额</p>
            <div class="suggest-list">
              <div v-for="amount in suggestedAmounts" :key="amount" class="suggest-row">
                <span class="suggest-amt">{{ formatCnyYuan(amount) }}</span>
                <button type="button" class="suggest-buy" @click="recreateOrder">前往购买</button>
              </div>
            </div>
          </div>

          <div v-if="!showSuggestedAmounts" class="fail-card">
            <div class="fail-card-title">
              <img src="/cashier/icon-bill.svg" alt="">
              订单详情
            </div>
            <div class="success-row">
              <span>订单号</span>
              <strong>
                {{ displayOrderNo || '-' }}
                <button v-if="displayOrderNo" type="button" @click="copyText(displayOrderNo, 'copy_order_no')">复制</button>
              </strong>
            </div>
            <div class="success-row">
              <span>充值金额</span>
              <strong class="amt-red">{{ formatCnyYuan(payAmount) }}</strong>
            </div>
            <div class="success-row">
              <span>支付方式</span>
              <strong>{{ payMethodLabel }}</strong>
            </div>
            <div class="success-row">
              <span>提交时间</span>
              <strong>{{ failProofAtText }}</strong>
            </div>
            <div class="success-row">
              <span>{{ isProofRejectFail ? '审核结果' : '订单状态' }}</span>
              <em class="fail-result">{{ isProofRejectFail ? '凭证审核失败' : '支付失败' }}</em>
            </div>
          </div>

          <button v-if="!showSuggestedAmounts" type="button" class="review-cs fail-cs" @click="contactCashierCs">
            <img src="/cashier/review-cs.svg" alt="">
            联系客服
          </button>
        </section>

        <section v-else-if="session.phase === 'expired'" class="page-body state-block">
          <div class="state-icon is-muted"><el-icon :size="32"><WarningFilled /></el-icon></div>
          <h2>链接已过期</h2>
          <p>请返回重新发起支付</p>
        </section>

        <section v-else-if="session.phase === 'cancelled'" class="page-body page-cancelled">
          <header class="native-nav">
            <button type="button" class="native-nav-side" aria-label="返回" @click="goBack">‹</button>
            <h1>订单支付</h1>
            <button type="button" class="native-nav-side native-nav-cs" aria-label="客服" @click="contactCashierCs">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#1677ff" stroke-width="1.8">
                <path d="M5 14v-1a7 7 0 0 1 14 0v1" />
                <rect x="3.5" y="13" width="4.5" height="6.5" rx="1.4" />
                <rect x="16" y="13" width="4.5" height="6.5" rx="1.4" />
                <path d="M8 19h8" />
              </svg>
            </button>
          </header>

          <div class="cancelled-hero">
            <img src="/cashier/cancelled-hero.png" alt="">
            <h2>充值失败</h2>
            <p>很抱歉，您的订单充值未成功</p>
            <div class="cancelled-reason">失败原因：{{ cancelledReasonText }}</div>
          </div>

          <div class="expire-card">
            <div class="expire-card-title">
              <img src="/cashier/cancelled-bill.png" alt="">
              订单详情
            </div>
            <div class="expire-row">
              <span>订单号</span>
              <strong>
                {{ displayOrderNo || '-' }}
                <button v-if="displayOrderNo" type="button" @click="copyText(displayOrderNo, 'copy_order_no')">复制</button>
              </strong>
            </div>
            <div class="expire-row">
              <span>充值金额</span>
              <strong>{{ formatCnyYuan(payAmount) }}</strong>
            </div>
            <div class="expire-row">
              <span>支付方式</span>
              <strong>{{ payMethodLabel }}</strong>
            </div>
            <div class="expire-row">
              <span>提交时间</span>
              <strong>{{ submittedAtText }}</strong>
            </div>
            <div class="expire-row">
              <span>订单状态</span>
              <em class="cancelled-status">充值失败</em>
            </div>
          </div>

          <div class="cancelled-tips">
            <h3><img src="/cashier/cancelled-info.png" alt="">温馨提示</h3>
            <img class="cancelled-tips-cs" src="/cashier/abnormal-headphone.png" alt="">
            <ul>
              <li>请确认是否已成功付款并核对支付账号与金额。</li>
              <li>如已付款但仍显示失败，请联系客服处理。</li>
              <li>您可重新创建订单进行充值。</li>
            </ul>
          </div>

          <div class="expire-actions">
            <button type="button" class="expire-recreate" @click="recreateOrder">
              <span class="abnormal-refresh-ico" aria-hidden="true">↻</span>
              重新充值
            </button>
            <button type="button" class="expire-cs" @click="contactCashierCs">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8">
                <path d="M5 14v-1a7 7 0 0 1 14 0v1" />
                <rect x="3.5" y="13" width="4.5" height="6.5" rx="1.4" />
                <rect x="16" y="13" width="4.5" height="6.5" rx="1.4" />
                <path d="M8 19h8" />
              </svg>
              联系客服
            </button>
          </div>
        </section>

        <section v-else class="page-body state-block">
          <div class="state-icon is-muted"><el-icon class="spin" :size="28"><Loading /></el-icon></div>
          <p>正在处理…</p>
        </section>

        <div v-if="showFooter" class="pay-dock">
          <div v-if="showIframePay && proofItems.length" class="proof-strip">
            <div class="proof-picks">
              <div v-for="item in proofItems" :key="item.id" class="proof-pick">
                <img :src="item.url" alt="已选付款截图">
                <button type="button" class="proof-pick-x" aria-label="删除" @click="removeProof(item.id)">×</button>
              </div>
              <button v-if="proofItems.length < PROOF_MAX_COUNT" type="button" class="proof-pick-add" @click="pickAlbum">+</button>
            </div>
            <p>已选择 {{ proofItems.length }} 张付款截图，确认后点右下角提交</p>
          </div>
          <div v-if="(session.phase === 'matched' && !proofNotRequired) || showIframePay || showPayLink" class="fast-bar">
            <img :src="session.phase === 'matched' ? '/cashier/icon-upload-arrow.svg' : '/cashier/icon-upload.svg'" class="fast-badge-img" alt="">
            <div class="fast-copy">
              <strong>已付款？上传付款截图后，资金方可到账！</strong>
              <span>请在规定时间内前完成上传，避免到账延迟。</span>
            </div>
            <button type="button" :disabled="session.phase === 'matched' && matchTimedOut" @click="pickAlbum">立即上传图片 ›</button>
          </div>
          <footer class="foot-bar">
            <button type="button" class="foot-cancel" :disabled="!canCancel" @click="cancelPay">
              {{ cancelling ? '取消中…' : '取消订单' }}
            </button>
            <span v-if="proofNotRequired" class="foot-wait">付款后请等待确认</span>
            <button
              v-else
              type="button"
              class="foot-ok"
              :disabled="!canSubmitProof"
              @click="onPaidUpload"
            >
              {{ uploading ? '上传中…' : '我已付款，上传截图快速到账' }}
            </button>
          </footer>
        </div>

        <input
          ref="albumInputRef"
          class="file-input"
          type="file"
          name="files"
          multiple
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif"
          @change="onFileChange"
        >

        <div v-if="showIntro" class="overlay overlay-intro">
          <div class="intro-dialog" role="dialog" aria-label="付款说明">
            <img class="intro-sample" src="/cashier/proof-example.webp" alt="付款后，请上传转账截图（账单），否则无法到账。转账截图示例如下">
            <button type="button" class="intro-close" aria-label="关闭" @click="dismissIntro"></button>
            <button type="button" class="intro-ok" @click="dismissIntro">我已知晓</button>
          </div>
        </div>

        <div v-if="showCancelConfirm" class="overlay overlay-remind">
          <div class="cancel-card">
            <div class="cancel-frame" aria-hidden="true">
              <img src="/cashier/cancel-dialog-top.png" alt="">
              <i class="cancel-frame-mid"></i>
              <img src="/cashier/cancel-dialog-bottom.png" alt="">
            </div>
            <div class="cancel-close-wrap">
              <button type="button" class="cancel-close" aria-label="关闭" @click="showCancelConfirm = false"></button>
            </div>
            <div class="cancel-body">
              <h3>取消订单</h3>
              <p class="cancel-lead">请选择取消原因：</p>
              <div class="cancel-reasons">
                <button
                  v-for="(item, index) in CANCEL_REASONS"
                  :key="item"
                  type="button"
                  class="cancel-reason-item"
                  :class="{ 'is-on': cancelPick === item }"
                  @click="cancelPick = item"
                >
                  <span>{{ index + 1 }}. {{ item }}</span>
                  <i class="cancel-radio"></i>
                </button>
              </div>
              <div class="cancel-warn">
                <span class="cancel-warn-ico">!</span>
                <p>确认取消本次支付？<br>取消后需返回商户重新发起。</p>
              </div>
              <div class="cancel-actions">
                <button type="button" class="cancel-keep" @click="showCancelConfirm = false">返回</button>
                <button type="button" class="cancel-sure" :disabled="cancelling" @click="confirmCancelPay">
                  {{ cancelling ? '取消中…' : '确认取消' }}
                </button>
              </div>
            </div>
          </div>
        </div>

        <div v-if="showRematchConfirm" class="overlay overlay-remind">
          <div class="cancel-card">
            <div class="cancel-frame" aria-hidden="true">
              <img src="/cashier/cancel-dialog-top.png" alt="">
              <i class="cancel-frame-mid"></i>
              <img src="/cashier/cancel-dialog-bottom.png" alt="">
            </div>
            <div class="cancel-close-wrap">
              <button type="button" class="cancel-close" aria-label="关闭" @click="showRematchConfirm = false"></button>
            </div>
            <div class="cancel-body">
              <h3>重新获取账号</h3>
              <p class="cancel-lead">请选择无法转账的原因：</p>
              <div class="cancel-reasons">
                <button
                  v-for="(item, index) in REMATCH_REASONS"
                  :key="item"
                  type="button"
                  class="cancel-reason-item"
                  :class="{ 'is-on': rematchPick === item }"
                  @click="rematchPick = item"
                >
                  <span>{{ reasonLetter(index) }}. {{ item }}</span>
                  <i class="cancel-radio"></i>
                </button>
              </div>
              <div class="cancel-warn">
                <span class="cancel-warn-ico">!</span>
                <p>确认更换收款账号？<br>当前账号将被释放。</p>
              </div>
              <div class="cancel-actions">
                <button type="button" class="cancel-keep" :disabled="rematching" @click="showRematchConfirm = false">返回</button>
                <button type="button" class="cancel-sure" :disabled="rematching" @click="confirmRematch">
                  {{ rematching ? '正在获取…' : '确认更换' }}
                </button>
              </div>
            </div>
          </div>
        </div>

        <div v-if="showExpireWarn" class="overlay overlay-remind overlay-expire">
          <div class="expire-warn-card">
            <div class="expire-warn-clock" aria-hidden="true">
              <svg viewBox="0 0 140 124" width="108" height="96">
                <defs>
                  <linearGradient id="ewBell" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stop-color="#7ec8ff"/>
                    <stop offset="1" stop-color="#2b86f5"/>
                  </linearGradient>
                  <linearGradient id="ewRim" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stop-color="#6ec4ff"/>
                    <stop offset="0.45" stop-color="#2f8fff"/>
                    <stop offset="1" stop-color="#1560e0"/>
                  </linearGradient>
                  <radialGradient id="ewFace" cx="38%" cy="32%" r="70%">
                    <stop offset="0" stop-color="#ffffff"/>
                    <stop offset="1" stop-color="#d9eeff"/>
                  </radialGradient>
                </defs>
                <path d="M32 36c-10-12-6-24 8-26" fill="none" stroke="#9ad4ff" stroke-width="6" stroke-linecap="round"/>
                <path d="M108 36c10-12 6-24-8-26" fill="none" stroke="#9ad4ff" stroke-width="6" stroke-linecap="round"/>
                <ellipse cx="38" cy="26" rx="16" ry="12" fill="url(#ewBell)"/>
                <ellipse cx="102" cy="26" rx="16" ry="12" fill="url(#ewBell)"/>
                <ellipse cx="38" cy="23" rx="9" ry="5.5" fill="#b7e4ff"/>
                <ellipse cx="102" cy="23" rx="9" ry="5.5" fill="#b7e4ff"/>
                <circle cx="70" cy="68" r="40" fill="url(#ewRim)"/>
                <circle cx="70" cy="68" r="32" fill="url(#ewFace)"/>
                <circle cx="70" cy="68" r="32" fill="none" stroke="#eef7ff" stroke-width="2.4"/>
                <path d="M70 68V44" stroke="#1a6ef0" stroke-width="5.5" stroke-linecap="round"/>
                <path d="M70 68l18 12" stroke="#1a6ef0" stroke-width="5.5" stroke-linecap="round"/>
                <circle cx="70" cy="68" r="4.6" fill="#1a6ef0"/>
                <path d="M44 104l-8 12M96 104l8 12" stroke="#1f73ea" stroke-width="7" stroke-linecap="round"/>
                <path d="M18 48l-10-7M22 60l-12 1M122 48l10-7M118 60l12 1" stroke="#b7e4ff" stroke-width="4" stroke-linecap="round"/>
              </svg>
            </div>
            <button type="button" class="expire-warn-close" aria-label="关闭" @click="dismissExpireWarn">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
                <path d="M6 6l12 12M18 6L6 18"/>
              </svg>
            </button>
            <div class="expire-warn-body">
              <h3>
                <i class="expire-warn-spark is-left" aria-hidden="true"></i>
                【即将超时】
                <i class="expire-warn-spark is-right" aria-hidden="true"></i>
              </h3>
              <div class="expire-warn-box">
                <span class="expire-warn-ico">!</span>
                <span class="expire-warn-split" aria-hidden="true"></span>
                <p><span class="expire-warn-line">充值订单倒计时仅剩 <em>1 分钟</em>，</span><br>请立即处理！</p>
              </div>
              <div class="expire-warn-actions" :class="{ 'is-two': proofNotRequired }">
                <button type="button" class="expire-warn-ghost" @click="dismissExpireWarn">我已知晓</button>
                <button type="button" class="expire-warn-ghost" :disabled="extending" @click="extendPayTime">
                  {{ extending ? '延长中…' : '延长5分钟' }}
                </button>
                <button v-if="!proofNotRequired" type="button" class="expire-warn-go" @click="uploadFromExpireWarn">立即上传凭证</button>
              </div>
            </div>
          </div>
        </div>

        <div v-if="showProofRequired" class="overlay overlay-remind overlay-proof-required">
          <div class="proof-required-card">
            <button type="button" class="proof-required-close" aria-label="关闭" @click="showProofRequired = false">×</button>
            <h3>请先上传付款凭证</h3>
            <p>未上传付款截图可能无法到账</p>
            <button type="button" class="proof-required-go" @click="goUploadProof">上传付款截图</button>
          </div>
        </div>

        <div v-if="showReceiptApply" class="overlay overlay-remind overlay-receipt-apply" @click.self="showReceiptApply = false; showReceiptApplyTutorial = false">
          <div class="receipt-apply-dialog">
            <button type="button" class="receipt-apply-close" aria-label="关闭" @click="showReceiptApply = false; showReceiptApplyTutorial = false">×</button>
            <img src="/cashier/receipt-apply-hero.png" class="receipt-apply-hero" alt="">
            <h3>申请并发送电子回单</h3>
            <div class="receipt-apply-timer">
              <p>
                <img src="/cashier/icon-clock.svg" alt="">
                剩余付款时间：<em>{{ matchCountdown }}</em>
              </p>
              <span>复制邮箱后前往支付宝，剩余不足5分钟时会自动延长付款时间</span>
            </div>
            <div class="receipt-apply-steps-head">
              <div class="receipt-apply-steps-title">操作步骤</div>
              <button type="button" class="receipt-apply-tutorial-btn" @click="openReceiptApplyTutorial">教程图</button>
            </div>
            <ol class="receipt-apply-steps">
              <li>
                <span>1</span>
                <p>打开支付宝，进入该笔转账的账单详情页面</p>
                <img src="/cashier/icon-ali.svg" alt="">
              </li>
              <li>
                <span>2</span>
                <p>点击页面底部「申请电子回单」</p>
                <i class="receipt-apply-mini">申请电子回单</i>
              </li>
              <li>
                <span>3</span>
                <p>填写下方指定邮箱并确认发送</p>
                <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="#5b8def" stroke-width="1.7" aria-hidden="true">
                  <rect x="3" y="6" width="18" height="12" rx="2" />
                  <path d="M4 7.5 12 13l8-5.5" />
                  <circle cx="18.2" cy="16.6" r="3.1" fill="#1677ff" stroke="none" />
                  <path d="M18.2 15.2v2.8M16.8 16.6h2.8" stroke="#fff" stroke-width="1.4" />
                </svg>
              </li>
            </ol>
            <div v-if="recommendReceiptEmail" class="receipt-apply-mail">
              <div>
                <span>指定邮箱</span>
                <strong>{{ recommendReceiptEmail }}</strong>
              </div>
              <button type="button" @click="copyReceiptEmail">
                <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                  <rect x="8" y="8" width="11" height="11" rx="2" />
                  <path d="M5 16V6a2 2 0 0 1 2-2h10" />
                </svg>
                复制
              </button>
            </div>
            <p class="receipt-apply-note">系统实际收到电子回单后，将自动核验您的付款信息，无需重复发送。</p>
            <button type="button" class="receipt-apply-open" @click="openReceiptApplyAlipay">
              <img src="/cashier/icon-ali-on-blue.svg" alt="">
              打开支付宝
            </button>
            <button type="button" class="receipt-apply-back" @click="showReceiptApply = false; showReceiptApplyTutorial = false">
              <img src="/cashier/icon-refresh.svg" alt="">
              返回订单
            </button>
          </div>
        </div>

        <div v-if="showReceiptPopup" class="overlay overlay-remind overlay-receipt-pop" @click.self="showReceiptPopup = false">
          <div class="receipt-pop">
            <img src="/cashier/receipt-popup.webp" class="receipt-pop-art" alt="支付宝申请电子回单，加速到账">
            <button type="button" class="receipt-pop-hit receipt-pop-close" aria-label="关闭" @click="showReceiptPopup = false"></button>
            <div class="receipt-pop-mail">
              <span>回单邮箱</span>
              <i></i>
              <strong>{{ reviewReceiptEmail }}</strong>
              <button type="button" @click="copyReceiptEmailAddress(reviewReceiptEmail)">复制</button>
            </div>
            <button type="button" class="receipt-pop-hit receipt-pop-open" aria-label="打开支付宝App发送电子回单" @click="openAlipayForReceipt"></button>
            <button type="button" class="receipt-pop-hit receipt-pop-sent" aria-label="我已发送回单" @click="confirmPopupReceiptSent"></button>
            <button type="button" class="receipt-pop-hit receipt-pop-tutorial" aria-label="查看操作教程" @click="openReceiptTutorial"></button>
          </div>
        </div>

        <div v-if="showReceiptApplyTutorial" class="overlay overlay-remind overlay-receipt-apply-tutorial" @click.self="showReceiptApplyTutorial = false">
          <div class="receipt-apply-tutorial-card">
            <button type="button" class="receipt-apply-tutorial-close" aria-label="关闭" @click="showReceiptApplyTutorial = false">×</button>
            <img src="/cashier/receipt-apply-tutorial.jpg" alt="支付宝申请电子回单操作教程">
          </div>
        </div>

        <div v-if="showReceiptTutorial" class="overlay overlay-remind" @click.self="showReceiptTutorial = false">
          <div class="receipt-tutorial-card">
            <button type="button" class="receipt-tutorial-close" aria-label="关闭" @click="showReceiptTutorial = false">×</button>
            <h3>如何申请电子回单</h3>
            <ol>
              <li>打开支付宝，进入「我的」-「账单」。</li>
              <li>找到刚才这笔转账，点进账单详情。</li>
              <li>滑到详情最底部，点击「申请电子回单」。</li>
              <li>接收邮箱填写 {{ reviewReceiptEmail }}，然后发送。</li>
              <li>回到本页，点击「我已发送回单」。</li>
            </ol>
            <button type="button" class="receipt-tutorial-ok" @click="showReceiptTutorial = false">我知道了</button>
          </div>
        </div>

        <div v-if="showRemind" class="overlay overlay-remind overlay-pay-remind">
          <div class="remind-card">
            <button type="button" class="remind-close" aria-label="关闭" @click="showRemind = false">×</button>
            <h3>付款完成了吗？</h3>
            <p class="remind-lead">请上传付款截图核实到账</p>
            <p class="remind-desc">已付款请立即上传付款截图，<br>未上传可能无法到账。</p>
            <div class="remind-actions">
              <button type="button" class="remind-no" @click="showRemind = false">还未付款</button>
              <button type="button" class="remind-yes" @click="confirmPaidUpload">
                <img src="/cashier/icon-upload-white.svg" class="remind-yes-ico" alt="">
                上传付款截图
              </button>
            </div>
          </div>
        </div>

        <div v-if="pendingOrderTip" class="overlay overlay-remind">
          <div class="pending-order-card">
            <img class="pending-order-bg" src="/cashier/pending-order-bg.png" alt="">
            <div class="pending-order-body">
              <h3>{{ pendingOrderTip.isAbnormal ? '您有一笔异常订单需要处理' : '操作提示' }}</h3>
              <p v-if="pendingOrderTip.isAbnormal">您有一笔金额为 <em>{{ pendingAmountText }}</em> 的订单处于审核异常状态，请先前往处理后再发起新订单。</p>
              <p v-else-if="pendingReviewing">您有一笔金额为 <em>{{ pendingAmountText }}</em> 的订单正在审核中，请等待审核完成后再发起新订单。</p>
              <p v-else>您有一笔金额为 <em>{{ pendingAmountText }}</em> 的订单尚未完成支付，请先完成或取消后再继续下单。</p>
              <div class="pending-order-actions">
                <button type="button" class="pending-order-go" :class="{ 'is-only': pendingOrderTip.isAbnormal || pendingReviewing }" @click="goPendingOrder">{{ pendingReviewing ? '前往查看' : '前往完成' }}</button>
                <button v-if="pendingCanCancel" type="button" class="pending-order-cancel" :disabled="cancellingPending" @click="cancelPendingOrder">
                  {{ cancellingPending ? '取消中…' : '取消订单' }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import QRCode from 'qrcode'
import { ElMessage } from 'element-plus'
import { Loading, WarningFilled } from '@element-plus/icons-vue'
import { publicApi } from '@/api/public'
import { CashierApiUnreachableError, ensureCashierApi } from '@/utils/apiProbe'
import { noteCashierPhase, startCashierEvents, stopCashierEvents, trackCashierEvent } from '@/utils/cashierEvents'
import { copyProofFile, isProofImageFile, unsupportedProofMessage } from '@/utils/proofImage'
import { openPayTarget, rememberCashierPage } from '@/utils/cashierReturn'
import { getApiBaseUrl } from '@/api/http'
import { cashierCryptoEnabled, cashierFetch } from '@/utils/cashierCrypto'
import { formatCnyYuan } from '@/utils/amountFormat'
import { applySettlementProfile } from '@/utils/settlement'
import { isHttpLink } from '@/utils/order'
import { nowMsWithSkew } from '@/utils/serverClock'
import type { CashierPhase, CashierResubmitResult, PublicCashierSession } from '@/types'

const CANCEL_REASONS = [
  '收款账号限制收款',
  '账号或户名错误',
  '收款账号设置隐私，查不到账号',
  '银行卡状态异常',
  '支付宝反诈风险',
  '我想更换账号',
]
const REMATCH_REASONS = [
  '收款账号限制收款',
  '账号或户名错误',
  '收款账号设置隐私，查不到账号',
  '银行卡状态异常',
  '支付宝反诈风险',
  '银行名称有误',
  '我想更换账号',
]
const PROOF_MAX_BYTES = 10 * 1024 * 1024
const PROOF_MAX_COUNT = 5
const PAY_PHASES: CashierPhase[] = ['input_name', 'matched', 'pay_link', 'iframe']
const INTRO_PHASES: CashierPhase[] = ['matched', 'pay_link', 'iframe']

const route = useRoute()
const token = computed(() => String(route.params.token || ''))

const bootLoading = ref(true)
const loadError = ref('')
const loadErrorTitle = computed(() => {
  if (loadError.value.includes('支付受限')) return '支付受限'
  if (loadError.value === '网络异常，请切换网络后刷新重试') return '网络异常'
  return '链接无效'
})
const session = ref<PublicCashierSession | null>(null)
const realName = ref('')
let namePrefillApplied = false
const submitting = ref(false)
const autoStartFailed = ref(false)
const uploading = ref(false)
const rematching = ref(false)
const receiptChecking = ref(false)
const receiptCheckCooling = ref(false)
let receiptCheckCoolTimer = 0
const cancelling = ref(false)
const showIntro = ref(false)
const showRemind = ref(false)
const showReceiptTutorial = ref(false)
const showReceiptPopup = ref(false)
const showReceiptApply = ref(false)
const showReceiptApplyTutorial = ref(false)
const receiptEmailCopied = ref(false)
const REVIEW_RECEIPT_EMAIL = 'didipay88@gmail.com'
const rememberedReceiptEmail = ref('')
const showProofRequired = ref(false)
const showCancelConfirm = ref(false)
const cancelPick = ref('')
const showRematchConfirm = ref(false)
const rematchPick = ref('')
const showExpireWarn = ref(false)
const extending = ref(false)
const warnedDeadline = ref<number | null>(null)
const albumInputRef = ref<HTMLInputElement | null>(null)
interface ProofPick { id: number; file: File; url: string }
let proofSeq = 0
const proofItems = ref<ProofPick[]>([])
const knownRealName = computed(() => session.value?.knownRealName?.trim() || '')
const nameConfirmRequired = computed(() => session.value?.nameConfirmRequired === true)
const pendingOrderTip = computed(() => {
  const pending = session.value?.pendingOrder
  if (session.value?.phase !== 'input_name' || !pending?.token) return null
  return pending
})
const pendingReviewing = computed(() => {
  const pending = pendingOrderTip.value
  return !!pending && pending.isAbnormal !== true && pending.canCancel === false
})
const pendingCanCancel = computed(() => {
  const pending = pendingOrderTip.value
  return !!pending && pending.isAbnormal !== true && pending.canCancel !== false
})
const pendingAmountText = computed(() => {
  const amount = Number(pendingOrderTip.value?.amount)
  if (!Number.isFinite(amount)) return '-'
  return Number.isInteger(amount) ? String(amount) : String(amount)
})
const cancellingPending = ref(false)
const showPayLink = computed(() => {
  const s = session.value
  if (!s) return false
  return s.phase === 'pay_link' || (s.phase === 'iframe' && s.channelType === 'native')
})
const showIframePay = computed(() => {
  const s = session.value
  return !!s && s.phase === 'iframe' && !!s.payUrl && s.channelType !== 'native'
})
const displayOrderNo = computed(() => {
  const s = session.value
  return (s?.mchOrderNo || s?.platformOrderNo || s?.orderNo || '').trim()
})
const payAmount = computed(() => session.value?.transferAmount ?? session.value?.amount ?? 0)
const DEFAULT_FAIL_REASON = '截图不清晰或关键信息不完整，请上传显示付款成功的完整截图。'
const isProofRejectFail = computed(() => {
  const s = session.value
  if (s?.phase !== 'failed') return false
  if (s.proofAt) return true
  try {
    if (token.value && sessionStorage.getItem(`cashier-proof-at-${token.value}`)) return true
  } catch {
    /* ignore */
  }
  return /审核|凭证|截图|驳回/.test(s.failReason || '')
})
const failReasonText = computed(() => {
  const raw = session.value?.failReason?.trim()
  if (raw) return raw
  return isProofRejectFail.value ? DEFAULT_FAIL_REASON : '支付失败，请联系客服'
})
const suggestedAmounts = computed(() => sanitizeSuggestedAmounts(session.value?.suggestedAmounts))
const showSuggestedAmounts = computed(() => suggestedAmounts.value.length > 0 && !isProofRejectFail.value)
const failHeroText = computed(() => {
  if (isProofRejectFail.value) return '您上传的付款截图审核未通过'
  if (showSuggestedAmounts.value) return '请返回商户，按参考金额重新下单'
  return '支付未完成，请联系客服或重新发起'
})
const failProofAtText = computed(() => {
  const at = parseDateMs(session.value?.proofAt)
  if (at != null) return formatLocalDateTime(at)
  try {
    const saved = sessionStorage.getItem(`cashier-proof-at-${token.value}`)
    if (saved) return saved
  } catch {
    /* ignore */
  }
  return '-'
})
const proofSubmitted = computed(() => session.value?.phase === 'pending_review')
watch(proofSubmitted, (submitted) => {
  showReceiptPopup.value = submitted
})
const displayPayerName = computed(() => {
  const typed = realName.value.trim()
  if (typed) return typed
  const known = knownRealName.value
  if (known) return known
  if (!token.value) return ''
  try {
    return sessionStorage.getItem(`cashier-payer-${token.value}`)?.trim() || ''
  } catch {
    return ''
  }
})
const isAlipayMatch = computed(() => detectAlipayPayee(session.value))
const proofNotRequired = computed(() => session.value?.proofRequired === false)
const codeQrImageUrl = ref('')
let codeQrOwnedUrl = ''
let codeQrSeq = 0

function releaseCodeQr() {
  if (!codeQrOwnedUrl) return
  URL.revokeObjectURL(codeQrOwnedUrl)
  codeQrOwnedUrl = ''
}

watch(
  () => (proofNotRequired.value ? session.value?.qrImageUrl?.trim() || '' : ''),
  async (path) => {
    const seq = ++codeQrSeq
    releaseCodeQr()
    codeQrImageUrl.value = ''
    if (!path) return
    const absolute = /^https?:\/\//i.test(path) ? path : `${getApiBaseUrl()}${path}`
    const apiPath = path.includes('/api/public/cashier/')
      ? path.slice(path.indexOf('/api/public/cashier/'))
      : ''
    if (cashierCryptoEnabled() && apiPath) {
      try {
        const loaded = await cashierFetch(getApiBaseUrl(), apiPath)
        if (seq !== codeQrSeq) return
        if (loaded instanceof Blob) {
          codeQrOwnedUrl = URL.createObjectURL(loaded)
          codeQrImageUrl.value = codeQrOwnedUrl
        }
      } catch {
        codeQrImageUrl.value = ''
      }
      return
    }
    if (seq !== codeQrSeq) return
    codeQrImageUrl.value = absolute
  },
)
const showAccountRow = computed(() => {
  if (proofNotRequired.value) return !!session.value?.accountNo?.trim()
  return !payeeQrUrl.value
})
const showOpenAlipay = computed(() => session.value?.codeType !== 'bank_card')
const payeeQrUrl = computed(() => {
  if (proofNotRequired.value) {
    if (codeQrImageUrl.value) return ''
    return session.value?.qrLink?.trim() || ''
  }
  const no = session.value?.accountNo?.trim() || ''
  return isHttpLink(no) ? no : ''
})
const payeeQrDataUrl = ref('')
const rematchExhausted = computed(() => session.value?.rematchRemaining === 0)
const rematchButtonLabel = computed(() => {
  if (rematching.value) return '正在获取…'
  if (rematchExhausted.value) return '更换次数已用完'
  return '无法转账，重新获取账号'
})
watch(payeeQrUrl, async (url) => {
  if (!url) {
    payeeQrDataUrl.value = ''
    return
  }
  try {
    payeeQrDataUrl.value = await QRCode.toDataURL(url, {
      width: 280,
      margin: 1,
      errorCorrectionLevel: 'H',
    })
  } catch {
    payeeQrDataUrl.value = ''
  }
}, { immediate: true })
const matchPayMethodLabel = computed(() => {
  if (proofNotRequired.value && session.value?.codeTypeName) return session.value.codeTypeName
  return isAlipayMatch.value ? '支付宝' : '支付宝转卡'
})
const payMethodLabel = computed(() => {
  const s = session.value
  if (!s) return '-'
  if (s.phase === 'matched' || s.phase === 'pending_review' || s.phase === 'abnormal' || s.phase === 'success' || s.phase === 'failed' || s.phase === 'order_expired' || s.phase === 'cancelled') {
    return matchPayMethodLabel.value
  }
  const url = (s.payUrl || '').toLowerCase()
  if (url.includes('alipay') || url.includes('alipays')) return '支付宝'
  return '在线支付'
})

function detectAlipayPayee(s: PublicCashierSession | null): boolean {
  if (!s) return false
  const method = String(s.paymentMethod || s.cardType || '').toLowerCase()
  if (method === 'alipay' || method.includes('alipay')) return true
  if (method === 'bank_card' || method === '0') return false
  const bank = s.bankName || ''
  if (/支付宝|alipay/i.test(bank)) return true
  const no = (s.accountNo || '').replace(/\s/g, '')
  if (no.includes('@')) return true
  if (/^1[3-9]\d{9}$/.test(no)) return true
  if (/^\d{15,19}$/.test(no)) return false
  return !bank.trim()
}
const showFooter = computed(() => {
  if (proofSubmitted.value || session.value?.phase === 'abnormal') return false
  if (session.value?.phase === 'waiting_match') return false
  if (showPayLink.value || showIframePay.value) return true
  if (session.value?.phase === 'input_name') return false
  return !!session.value && PAY_PHASES.includes(session.value.phase)
})
const canCancel = computed(() => {
  if (cancelling.value || uploading.value) return false
  if (showPayLink.value || showIframePay.value) return true
  return session.value?.phase === 'matched'
})
const canCancelWait = computed(() => !cancelling.value && session.value?.phase === 'waiting_match')
const canSubmitProof = computed(() => {
  if (uploading.value || proofSubmitted.value) return false
  if (session.value?.phase === 'abnormal') return resubmitWindowOpen()
  if (showPayLink.value || showIframePay.value) return true
  return session.value?.phase === 'matched' && !matchTimedOut.value
})
const canUpload = computed(() => canSubmitProof.value && proofItems.value.length > 0)
const nowMs = ref(nowMsWithSkew())
const successAtText = ref('-')
let pollTimer: ReturnType<typeof setInterval> | null = null
let tickTimer: ReturnType<typeof setInterval> | null = null
let remindNextAt = 0

function introStorageKey() {
  return `cashier-intro-${token.value}`
}

function maybeShowIntro() {
  const phase = session.value?.phase
  if (proofNotRequired.value || proofSubmitted.value || phase === 'abnormal') {
    showIntro.value = false
    return
  }
  if (!phase || (!INTRO_PHASES.includes(phase) && !showPayLink.value && !showIframePay.value)) {
    showIntro.value = false
    return
  }
  showIntro.value = sessionStorage.getItem(introStorageKey()) !== '1'
}

function dismissIntro() {
  sessionStorage.setItem(introStorageKey(), '1')
  showIntro.value = false
}

function parseDateMs(value?: string | null): number | null {
  if (!value) return null
  const iso = value.trim().replace(' ', 'T')
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?(.*)$/)
  if (!m) return null
  const sec = m[6] ? Number(m[6]) : 0
  const milli = m[7] ? Number(m[7].slice(0, 3).padEnd(3, '0')) : 0
  const rest = (m[8] || '').trim()
  const offset = rest.match(/^([zZ]|[+-]\d{2}:?\d{2})$/)
  if (!offset || offset[1] === 'Z' || offset[1] === 'z') {
    // 无时区按东八区；带 Z 则为 UTC。禁止 Date.parse（Safari 无时区 ISO 会当本地时间）
    const hour = Number(m[4]) - (offset ? 0 : 8)
    return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), hour, Number(m[5]), sec, milli)
  }
  const raw = offset[1]
  const sign = raw.startsWith('-') ? -1 : 1
  const digits = raw.replace(/[+-]/, '').replace(':', '')
  const offHour = Number(digits.slice(0, 2))
  const offMin = Number(digits.slice(2, 4) || '0')
  return Date.UTC(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]),
    Number(m[4]) - sign * offHour,
    Number(m[5]) - sign * offMin,
    sec,
    milli,
  )
}

const payDeadlineMs = computed(() => {
  const s = session.value
  if (!s) return null
  if (s.phase === 'matched') {
    return parseDateMs(s.matchExpireAt) ?? parseDateMs(s.expireAt)
  }
  return parseDateMs(s.expireAt) ?? parseDateMs(s.matchExpireAt)
})
const hasPayDeadline = computed(() => payDeadlineMs.value != null)
const payRemainMs = computed(() => {
  if (payDeadlineMs.value == null) return 0
  return payDeadlineMs.value - nowMs.value
})
const matchTimedOut = computed(() => hasPayDeadline.value && payRemainMs.value <= 0)
const payCountdown = computed(() => {
  const totalSec = Math.max(0, Math.ceil(payRemainMs.value / 1000))
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
})
const matchCountdown = payCountdown

function minutesFromRemain(remainMs: number): number {
  const totalSec = Math.max(0, Math.ceil(remainMs / 1000))
  return Math.max(1, Math.ceil(totalSec / 60))
}

const payWindowMinutes = ref<number | null>(null)

watch(
  () => session.value?.expireAt || session.value?.matchExpireAt,
  (at, prev) => {
    if (at !== prev) payWindowMinutes.value = null
    if (!at || payWindowMinutes.value != null) return
    const expire = parseDateMs(at)
    if (expire == null) return
    payWindowMinutes.value = minutesFromRemain(expire - nowMsWithSkew())
  },
)

const payWindowText = computed(() => `${payWindowMinutes.value ?? minutesFromRemain(payRemainMs.value)} 分钟内`)
const matchPayWindowText = payWindowText

const matchWaitMs = computed(() => parseDateMs(session.value?.matchWaitUntil))
const matchWaitRemainSec = computed(() => {
  if (matchWaitMs.value == null) return 0
  return Math.max(0, Math.ceil((matchWaitMs.value - nowMs.value) / 1000))
})

function stopPoll() {
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }
}

function stopTick() {
  if (tickTimer) {
    clearInterval(tickTimer)
    tickTimer = null
  }
}

function stopRemind() {
  remindNextAt = 0
}

function startPoll(intervalMs: number) {
  if (pollTimer) return
  pollTimer = setInterval(() => {
    refresh().catch(() => {})
  }, intervalMs)
}

function ensureTick() {
  if (tickTimer) return
  startNowTick()
}

function ensurePoll(intervalMs: number) {
  if (pollTimer) return
  startPoll(intervalMs)
}

const REMIND_PHASES: CashierPhase[] = ['matched', 'iframe', 'pay_link']

function payRemindActive() {
  const phase = session.value?.phase
  if (proofNotRequired.value) return false
  if (!phase || !REMIND_PHASES.includes(phase) || showIntro.value || uploading.value || showCancelConfirm.value || showRematchConfirm.value || showProofRequired.value) return false
  if (phase === 'matched' && matchTimedOut.value) return false
  if (payDeadlineMs.value != null && payRemainMs.value <= 0) return false
  return true
}

function startRemind() {
  if (remindNextAt) return
  remindNextAt = Date.now() + 10_000
}

function tickPayRemind() {
  if (!remindNextAt || Date.now() < remindNextAt) return
  remindNextAt = Date.now() + 30_000
  if (!payRemindActive()) return
  showRemind.value = true
}

const EXTEND_PHASES: CashierPhase[] = ['matched', 'iframe', 'pay_link']

function dismissExpireWarn() {
  showExpireWarn.value = false
}

function maybeOpenExpireWarn() {
  const phase = session.value?.phase
  const deadline = payDeadlineMs.value
  if (!phase || !EXTEND_PHASES.includes(phase) || showIntro.value || deadline == null) {
    showExpireWarn.value = false
    return
  }
  const remain = payRemainMs.value
  if (remain <= 0 || remain > 60_000) {
    if (remain <= 0) showExpireWarn.value = false
    return
  }
  if (warnedDeadline.value === deadline) return
  warnedDeadline.value = deadline
  showExpireWarn.value = true
}

function applyExtendedExpireAt(expireAt?: string | null) {
  const cur = session.value
  if (!cur || !expireAt) return
  applySession({
    ...cur,
    expireAt,
    matchExpireAt: cur.phase === 'matched' ? expireAt : cur.matchExpireAt,
  })
}

function canAutoExtendAfterReceiptCopy() {
  const phase = session.value?.phase
  if (!receiptEmailCopied.value || !token.value || !phase) return false
  if (!EXTEND_PHASES.includes(phase) || matchTimedOut.value) return false
  const remain = payRemainMs.value
  return remain > 0 && remain <= 5 * 60_000
}

async function extendPayTime() {
  if (extending.value || !token.value) return
  extending.value = true
  try {
    const res = await publicApi.extendCashier(token.value)
    applyExtendedExpireAt(res?.expireAt)
    showExpireWarn.value = false
    ElMessage.success('已延长 5 分钟')
  } catch (err) {
    ElMessage.error(axiosMessage(err, '延长失败，请刷新页面'))
    refresh().catch(() => {})
  } finally {
    extending.value = false
  }
}

async function maybeExtendAfterReceiptCopy() {
  if (extending.value || !canAutoExtendAfterReceiptCopy()) return
  extending.value = true
  try {
    const res = await publicApi.extendCashier(token.value)
    applyExtendedExpireAt(res?.expireAt)
    showExpireWarn.value = false
    if (document.visibilityState !== 'hidden') ElMessage.success('已延长 5 分钟')
  } catch {
    if (document.visibilityState !== 'hidden') refresh().catch(() => {})
  } finally {
    extending.value = false
  }
}

function uploadFromExpireWarn() {
  showExpireWarn.value = false
  pickAlbum()
}

function pollIntervalMs(phase: CashierPhase): number | null {
  if (phase === 'waiting_match') return 1000
  if (phase === 'pending_review' || phase === 'abnormal') return 5000
  if (phase === 'processing' || phase === 'iframe' || phase === 'pay_link') return 3000
  return null
}

function isFastPollPhase(phase?: CashierPhase | null): boolean {
  return phase === 'waiting_match'
}

function startNowTick(onTick?: () => void) {
  stopTick()
  nowMs.value = nowMsWithSkew()
  // 250ms 刷新：1s 定时器有抖动，跨秒边界时会一次少两秒
  tickTimer = setInterval(() => {
    nowMs.value = nowMsWithSkew()
    onTick?.()
    tickPayRemind()
  }, 250)
}

function syncMatchedTimers() {
  startNowTick(() => {
    if (!matchTimedOut.value) return
    if (!pollTimer) void refresh()
    startPoll(3000)
  })
  if (matchTimedOut.value || proofNotRequired.value || showRecommendReceipt.value) startPoll(3000)
}

const TERMINAL_PHASES: CashierPhase[] = ['success', 'failed', 'cancelled', 'order_expired', 'expired']
/** 已经离开填姓名后，轮询不应再把页面打回 input_name，否则会反复自动 start */
const PAST_INPUT_PHASES: CashierPhase[] = [
  'waiting_match',
  'matched',
  'iframe',
  'pay_link',
  'processing',
  'pending_review',
  'abnormal',
]

function restartLiveTimers() {
  const phase = session.value?.phase
  if (!phase || TERMINAL_PHASES.includes(phase)) {
    stopPoll()
    stopTick()
    return
  }
  stopPoll()
  stopTick()
  if (phase === 'matched') {
    syncMatchedTimers()
    return
  }
  if (phase === 'pay_link' || phase === 'iframe') {
    startNowTick()
    startPoll(3000)
    return
  }
  if (phase === 'waiting_match') {
    startNowTick()
    startPoll(1000)
    return
  }
  const interval = pollIntervalMs(phase)
  if (interval) startPoll(interval)
}

function sanitizeSuggestedAmounts(raw: unknown): number[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const amounts: number[] = []
  for (const item of raw) {
    const amount = typeof item === 'number' ? item : Number(item)
    if (!Number.isFinite(amount) || amount <= 0) continue
    const key = amount.toFixed(2)
    if (seen.has(key)) continue
    seen.add(key)
    amounts.push(amount)
    if (amounts.length >= 5) break
  }
  return amounts
}

function applySession(next: PublicCashierSession) {
  noteCashierPhase(next.phase)
  const currency = next.currency?.trim()
  if (currency) {
    applySettlementProfile({
      currency,
      digits: next.currencyDigits === 0 ? 0 : 2,
      locale: next.locale?.trim() || undefined,
    })
  }
  const prev = session.value
  if (prev && next.phase === 'input_name' && PAST_INPUT_PHASES.includes(prev.phase)) return
  rememberCreatedAt(next)
  nowMs.value = nowMsWithSkew()
  const prevPhase = prev?.phase
  const phaseChanged = !!prevPhase && prevPhase !== next.phase
  session.value = {
    ...prev,
    ...(phaseChanged
      ? { expireAt: null, matchExpireAt: null, matchWaitUntil: null }
      : {}),
    ...next,
    pendingOrder: next.pendingOrder ?? null,
    mchOrderNo: next.mchOrderNo || prev?.mchOrderNo || '',
    platformOrderNo: next.platformOrderNo || prev?.platformOrderNo,
    orderNo: next.orderNo || prev?.orderNo,
    resubmitDeadline: next.phase === 'abnormal' && next.allowResubmit !== false ? (next.resubmitDeadline ?? null) : null,
    allowResubmit: next.phase === 'abnormal' ? next.allowResubmit !== false : false,
    showReceiptUpload: next.phase === 'abnormal' ? next.showReceiptUpload === true : false,
    recommendReceipt: next.phase === 'matched' && next.proofRequired !== false ? next.recommendReceipt === true : false,
    receiptEmail: resolveReceiptEmail(next, prev),
    suggestedAmounts: next.phase === 'failed' ? sanitizeSuggestedAmounts(next.suggestedAmounts) : [],
  }
  if (next.phase === 'abnormal') restoreResubmitPayee()
  else rememberResubmitPayee(null)
  maybeShowIntro()
  if (!next.phase || !REMIND_PHASES.includes(next.phase)) {
    showRemind.value = false
    showProofRequired.value = false
  }
  if (next.phase !== 'matched' || next.recommendReceipt !== true) {
    showReceiptApply.value = false
    showReceiptApplyTutorial.value = false
  }
  if (next.phase === 'pending_review' || next.phase === 'abnormal') {
    stopPoll()
    stopTick()
    startPoll(5000)
    if (next.phase === 'abnormal' && resubmitWindowOpen()) startNowTick()
    return
  }
  if (isFastPollPhase(prevPhase) && isFastPollPhase(next.phase)) {
    if (next.phase === 'waiting_match') ensureTick()
    else stopTick()
    ensurePoll(1000)
    return
  }
  stopPoll()
  stopTick()
  if (next.phase === 'matched') {
    syncMatchedTimers()
    return
  }
  if (next.phase === 'pay_link' || next.phase === 'iframe') {
    startNowTick()
    startPoll(3000)
    return
  }
  if (isFastPollPhase(next.phase)) {
    if (next.phase === 'waiting_match') startNowTick()
    startPoll(1000)
    return
  }
  const interval = pollIntervalMs(next.phase)
  if (interval) startPoll(interval)
}

watch(
  () => [session.value?.phase, showIntro.value] as const,
  ([phase, intro]) => {
    if (phase && REMIND_PHASES.includes(phase) && !intro) startRemind()
    else stopRemind()
  },
)

watch(matchTimedOut, (timedOut) => {
  if (!timedOut) return
  const phase = session.value?.phase
  if (phase !== 'matched' && phase !== 'pay_link' && phase !== 'iframe') return
  startPoll(3000)
  void refresh()
})

watch([payRemainMs, () => session.value?.phase, showIntro], () => {
  maybeOpenExpireWarn()
})

watch(matchWaitRemainSec, (sec, prev) => {
  if (session.value?.phase !== 'waiting_match') return
  if (sec === 0 && (prev == null || prev > 0)) void refresh()
})

function formatLocalDateTime(ms: number) {
  const d = new Date(ms)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

const createdAtText = computed(() => {
  const ms = parseDateMs(session.value?.createdAt)
  if (ms != null) return formatLocalDateTime(ms)
  try {
    const saved = token.value ? sessionStorage.getItem(`cashier-created-at-${token.value}`) : null
    if (saved) return saved
  } catch {
    /* ignore */
  }
  return '-'
})
const expireAtText = computed(() => {
  const ms = parseDateMs(session.value?.expireAt) ?? parseDateMs(session.value?.matchExpireAt)
  return ms != null ? formatLocalDateTime(ms) : '-'
})
const extraAbnormalRemark = computed(() => session.value?.abnormalRemark?.trim() ?? '')
const showReceiptUpload = computed(() => session.value?.phase === 'abnormal' && session.value.showReceiptUpload === true)
const receiptEmail = computed(() => (showReceiptUpload.value ? session.value?.receiptEmail?.trim() ?? '' : ''))
const showRecommendReceipt = computed(() =>
  session.value?.phase === 'matched'
  && session.value.proofRequired !== false
  && session.value.recommendReceipt === true,
)
const recommendReceiptEmail = computed(() =>
  showRecommendReceipt.value ? session.value?.receiptEmail?.trim() ?? '' : '',
)
const reviewReceiptEmail = computed(() =>
  session.value?.receiptEmail?.trim()
  || rememberedReceiptEmail.value
  || REVIEW_RECEIPT_EMAIL,
)
const abnormalAtText = computed(() => {
  const ms = parseDateMs(session.value?.abnormalAt)
  return ms != null ? formatLocalDateTime(ms) : '-'
})
const cancelledReasonText = computed(() => {
  const raw = session.value?.failReason?.trim()
  if (raw) return raw
  return '支付未完成或支付超时，请核实支付状态后重新充值。'
})
const submittedAtText = computed(() => {
  try {
    const saved = token.value ? sessionStorage.getItem(`cashier-proof-at-${token.value}`) : null
    if (saved) return saved
  } catch {
    /* ignore */
  }
  const proof = parseDateMs(session.value?.proofAt)
  if (proof != null) return formatLocalDateTime(proof)
  if (abnormalAtText.value !== '-') return abnormalAtText.value
  return createdAtText.value
})
const refreshingAbnormal = ref(false)
const requestingResubmit = ref(false)
const knownNameStarted = ref(false)
const resubmitPayee = ref<Pick<CashierResubmitResult, 'bankName' | 'accountName' | 'accountNo' | 'transferAmount'> | null>(null)

function resubmitPayeeKey() {
  return `cashier-resubmit-payee:${token.value}`
}

function rememberResubmitPayee(payee: typeof resubmitPayee.value) {
  resubmitPayee.value = payee
  try {
    if (!token.value) return
    if (!payee) sessionStorage.removeItem(resubmitPayeeKey())
    else sessionStorage.setItem(resubmitPayeeKey(), JSON.stringify(payee))
  } catch { /* 隐私模式写入失败时仅保留本次内存 */ }
}

function restoreResubmitPayee() {
  if (resubmitPayee.value || !token.value) return
  try {
    const raw = sessionStorage.getItem(resubmitPayeeKey())
    if (raw) resubmitPayee.value = JSON.parse(raw)
  } catch { /* ignore */ }
}

function resubmitWindowOpen() {
  if (session.value?.phase !== 'abnormal') return false
  const deadline = parseDateMs(session.value.resubmitDeadline)
  return deadline != null && deadline > nowMs.value
}

const canMemberResubmit = computed(() => session.value?.phase === 'abnormal' && session.value.allowResubmit !== false)
const resubmitOpen = computed(() => canMemberResubmit.value && resubmitWindowOpen())
const resubmitPayeeVisible = computed(() => {
  const payee = resubmitPayee.value
  if (!resubmitOpen.value || !payee) return false
  return !!(payee.bankName || payee.accountName || payee.accountNo || payee.transferAmount != null)
})
const resubmitCountdown = computed(() => {
  const deadline = parseDateMs(session.value?.resubmitDeadline)
  const remain = deadline == null ? 0 : Math.max(0, deadline - nowMs.value)
  const totalSec = Math.ceil(remain / 1000)
  const minutes = Math.floor(totalSec / 60)
  const seconds = totalSec % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
})

function rememberCreatedAt(next: PublicCashierSession) {
  if (!token.value) return
  const key = `cashier-created-at-${token.value}`
  try {
    if (sessionStorage.getItem(key)) return
    const ms = parseDateMs(next.createdAt)
    if (ms != null) {
      sessionStorage.setItem(key, formatLocalDateTime(ms))
      return
    }
    if (next.phase === 'matched' || next.phase === 'pay_link' || next.phase === 'iframe' || next.phase === 'pending_review') {
      sessionStorage.setItem(key, formatLocalDateTime(Date.now()))
    }
  } catch {
    /* ignore */
  }
}

watch(
  () => session.value?.phase,
  (phase) => {
    if (phase !== 'success' || !token.value) return
    const key = `cashier-success-at-${token.value}`
    try {
      const saved = sessionStorage.getItem(key)
      if (saved) {
        successAtText.value = saved
        return
      }
    } catch {
      /* ignore */
    }
    const text = formatLocalDateTime(Date.now())
    successAtText.value = text
    try {
      sessionStorage.setItem(key, text)
    } catch {
      /* ignore */
    }
  },
  { immediate: true },
)

watch(token, () => { namePrefillApplied = false })

watch(
  () => [session.value?.phase, knownRealName.value, nameConfirmRequired.value, session.value?.prefillRealName] as const,
  ([phase, name, confirmRequired]) => {
    if (confirmRequired) {
      applyNamePrefill()
      return
    }
    if (name) rememberPayerName(name)
    if (phase === 'input_name' && name && !session.value?.pendingOrder?.token) void autoStartKnownName()
  },
)

function axiosMessage(err: unknown, fallback: string): string {
  const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
  return typeof msg === 'string' && msg.trim() ? msg.trim() : fallback
}

function httpStatus(err: unknown): number | undefined {
  return (err as { response?: { status?: number } })?.response?.status
}

async function handleStartError(err: unknown) {
  const status = httpStatus(err)
  const msg = axiosMessage(err, '提交失败，请重试')
  if (status === 409 && msg.includes('正在进行中')) {
    await refresh().catch(() => {})
    return
  }
  if (status === 400 && (msg.includes('尚未完成支付') || msg.includes('需要先处理异常') || msg.includes('正在审核中'))) {
    ElMessage.warning(msg)
    await refresh().catch(() => {})
    return
  }
  if (status === 400 && (msg.includes('已过期') || msg.includes('无效') || msg.includes('支付受限'))) {
    loadError.value = msg
    return
  }
  ElMessage.error(msg)
}

function rememberPayerName(name?: string) {
  const value = (name || '').trim()
  if (!value || !token.value) return
  realName.value = value
  try {
    sessionStorage.setItem(`cashier-payer-${token.value}`, value)
  } catch {
    /* ignore quota */
  }
}

function goBack() {
  if (window.history.length > 1) window.history.back()
}

function recreateOrder() {
  if (window.history.length > 1) {
    window.history.back()
    return
  }
  window.close()
  const referrer = document.referrer
  window.setTimeout(() => {
    if (document.visibilityState === 'visible' && referrer && referrer !== window.location.href) {
      window.location.replace(referrer)
    }
  }, 200)
}

function openNativePay() {
  const url = session.value?.payUrl?.trim()
  if (!url) {
    ElMessage.warning('支付链接无效，请刷新页面')
    return
  }
  window.open(url, '_blank', 'noopener,noreferrer')
}

function confirmReceiptSent() {
  trackCashierEvent('receipt_sent')
  ElMessage.success('已记录。回单到达后会自动核对，请保持页面打开')
}

function receiptEmailStorageKey() {
  return token.value ? `cashier-receipt-email:${token.value}` : ''
}

function rememberReceiptEmail(email: string) {
  const value = email.trim()
  if (!value) return
  rememberedReceiptEmail.value = value
  const key = receiptEmailStorageKey()
  if (!key) return
  try { sessionStorage.setItem(key, value) } catch { /* ignore quota / private mode */ }
}

function readRememberedReceiptEmail() {
  if (rememberedReceiptEmail.value) return rememberedReceiptEmail.value
  const key = receiptEmailStorageKey()
  if (!key) return ''
  try {
    const stored = sessionStorage.getItem(key)?.trim() || ''
    if (stored) rememberedReceiptEmail.value = stored
    return stored
  } catch {
    return ''
  }
}

function resolveReceiptEmail(next: PublicCashierSession, prev: PublicCashierSession | null) {
  const incoming = next.receiptEmail?.trim() || ''
  if (incoming) {
    rememberReceiptEmail(incoming)
    return incoming
  }
  if (next.phase === 'pending_review' || next.phase === 'abnormal' || next.phase === 'matched') {
    return prev?.receiptEmail?.trim() || readRememberedReceiptEmail() || null
  }
  return null
}

function startReceiptCheckCooldown() {
  receiptCheckCooling.value = true
  if (receiptCheckCoolTimer) window.clearTimeout(receiptCheckCoolTimer)
  receiptCheckCoolTimer = window.setTimeout(() => {
    receiptCheckCooling.value = false
    receiptCheckCoolTimer = 0
  }, 10000)
}

async function checkReceipt() {
  if (!token.value || receiptChecking.value || receiptCheckCooling.value) return
  receiptChecking.value = true
  try {
    const data = await publicApi.checkCashierReceipt(token.value)
    const message = data.message?.trim() || '检测完成'
    if (data.result === 'approved') {
      ElMessage.success(message)
      await refresh().catch(() => {})
    } else if (data.result === 'received') {
      ElMessage.warning(message)
    } else {
      ElMessage.info(message)
    }
  } catch (err) {
    ElMessage.error(axiosMessage(err, '检测失败，请稍后重试'))
    const status = httpStatus(err)
    if (status === 400 || status === 409) await refresh().catch(() => {})
  } finally {
    receiptChecking.value = false
    startReceiptCheckCooldown()
  }
}

function confirmPopupReceiptSent() {
  showReceiptPopup.value = false
  confirmReceiptSent()
}

function openAlipayApp() {
  trackCashierEvent('open_alipay')
  const link = proofNotRequired.value ? session.value?.qrLink?.trim() : ''
  if (link) {
    openPayTarget(link)
    return
  }
  const acc = session.value?.accountNo?.trim()
  if (acc && !isHttpLink(acc)) void copyText(acc)
  openPayTarget('alipays://platformapi/startapp')
}

function openAlipayForReceipt() {
  trackCashierEvent('open_alipay_receipt')
  openPayTarget('alipays://platformapi/startapp')
}

function openReceiptApplyGuide() {
  showReceiptApply.value = true
  trackCashierEvent('receipt_guide')
}

function openReceiptApplyTutorial() {
  showReceiptApplyTutorial.value = true
  trackCashierEvent('view_receipt_tutorial')
}

function openReceiptApplyAlipay() {
  void maybeExtendAfterReceiptCopy()
  openAlipayForReceipt()
}

async function copyReceiptEmailAddress(email: string) {
  const value = email.trim()
  if (!value) return false
  trackCashierEvent('copy_receipt_email')
  return copyText(value)
}

async function copyReceiptEmail() {
  const email = recommendReceiptEmail.value
  if (!email) return
  const copied = await copyReceiptEmailAddress(email)
  if (copied) receiptEmailCopied.value = true
}

function reasonLetter(index: number) {
  return String.fromCharCode(97 + index)
}

function rematchAccount() {
  if (rematchExhausted.value || matchTimedOut.value || rematching.value) return
  rematchPick.value = REMATCH_REASONS[0]
  showRemind.value = false
  showRematchConfirm.value = true
}

async function confirmRematch() {
  if (rematching.value || rematchExhausted.value) return
  const reason = rematchPick.value.trim()
  if (!reason) return
  rematching.value = true
  try {
    const data = await publicApi.rematchCashier(token.value, reason)
    const expireAt = data.expireAt ?? null
    const amount = Number(data.amount)
    const nextAmount = Number.isFinite(amount) ? amount : session.value?.amount ?? 0
    applySession({
      ...(session.value as PublicCashierSession),
      ...data,
      phase: data.phase || 'matched',
      amount: nextAmount,
      transferAmount: nextAmount,
      expireAt,
      matchExpireAt: expireAt,
    })
    showExpireWarn.value = false
    warnedDeadline.value = null
    showRematchConfirm.value = false
    ElMessage.success('已重新获取账号')
  } catch (err) {
    const message = axiosMessage(err, '暂时无法更换账号，请稍后再试')
    if (message.includes('次数已达上限') && session.value) {
      session.value = { ...session.value, rematchRemaining: 0 }
      showRematchConfirm.value = false
    }
    ElMessage.error(message)
  } finally {
    rematching.value = false
  }
}

function openReceiptTutorial() {
  showReceiptTutorial.value = true
  trackCashierEvent('view_receipt_tutorial')
}

let saveQrAt = 0
let qrPressTimer = 0

function onSaveQr() {
  const now = Date.now()
  if (now - saveQrAt < 800) return
  saveQrAt = now
  trackCashierEvent('save_qr')
}

function onQrPressStart() {
  window.clearTimeout(qrPressTimer)
  qrPressTimer = window.setTimeout(onSaveQr, 500)
}

function onQrPressEnd() {
  window.clearTimeout(qrPressTimer)
}

async function copyText(text: string, eventType?: 'copy_name' | 'copy_account' | 'copy_amount' | 'copy_order_no') {
  const value = text.trim()
  if (!value) return false
  if (eventType) trackCashierEvent(eventType)
  try {
    await navigator.clipboard.writeText(value)
    ElMessage.success('已复制')
    return true
  } catch {
    ElMessage.warning('复制失败，请长按手动复制')
    return false
  }
}

function contactCashierCs() {
  ElMessage.info('请联系在线客服协助处理')
}

function goUploadProof() {
  showProofRequired.value = false
  pickAlbum()
}

function onPaidUpload() {
  if (!canSubmitProof.value) return
  if (!proofItems.value.length) {
    showProofRequired.value = true
    return
  }
  void submitProof(proofItems.value.map(item => item.file))
}

function confirmPaidUpload() {
  showRemind.value = false
  pickAlbum()
}

let refreshInflight = false
let refreshQueued = false

async function refresh(_opts?: { force?: boolean }) {
  if (refreshInflight) {
    refreshQueued = true
    return
  }
  refreshInflight = true
  try {
    const data = await publicApi.getCashier(token.value)
    applySession(data)
  } catch (err) {
    if (!session.value) throw err
  } finally {
    refreshInflight = false
    if (refreshQueued) {
      refreshQueued = false
      void refresh()
    }
  }
}

async function refreshAbnormal() {
  refreshingAbnormal.value = true
  try {
    await refresh({ force: true })
  } finally {
    refreshingAbnormal.value = false
  }
}

async function requestResubmit() {
  if (requestingResubmit.value || !canMemberResubmit.value || !token.value) return
  requestingResubmit.value = true
  try {
    const res = await publicApi.requestResubmit(token.value)
    rememberResubmitPayee({
      bankName: res.bankName,
      accountName: res.accountName,
      accountNo: res.accountNo,
      transferAmount: res.transferAmount,
    })
    applySession({
      ...(session.value as PublicCashierSession),
      phase: 'abnormal',
      resubmitDeadline: res.resubmitDeadline,
    })
  } catch (err) {
    ElMessage.error(axiosMessage(err, '暂时无法重新上传，请稍后重试'))
  } finally {
    requestingResubmit.value = false
  }
}

async function boot() {
  if (!token.value) {
    loadError.value = '收银台链接无效或已过期'
    bootLoading.value = false
    return
  }
  rememberCashierPage()
  bootLoading.value = true
  loadError.value = ''
  try {
    let lastError: unknown
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        await ensureCashierApi(token.value)
        await refresh()
        startCashierEvents(token.value)
        noteCashierPhase(session.value?.phase)
        return
      } catch (err) {
        lastError = err
        const retryable = err instanceof CashierApiUnreachableError || httpStatus(err) == null
        if (!retryable || attempt === 2) break
        await new Promise(resolve => window.setTimeout(resolve, 600))
      }
    }
    loadError.value = lastError instanceof CashierApiUnreachableError
      ? lastError.message
      : axiosMessage(lastError, '收银台链接无效或已过期')
  } finally {
    bootLoading.value = false
  }
}

async function startWithName(name?: string): Promise<boolean> {
  submitting.value = true
  try {
    rememberPayerName(name || knownRealName.value)
    const data = await publicApi.startCashier(token.value, name)
    applySession(data)
    return true
  } catch (err) {
    await handleStartError(err)
    return false
  } finally {
    submitting.value = false
  }
}

function applyNamePrefill() {
  if (namePrefillApplied || !nameConfirmRequired.value || session.value?.phase !== 'input_name') return
  const prefill = session.value?.prefillRealName?.trim()
  if (!prefill) return
  if (!realName.value.trim()) realName.value = prefill
  namePrefillApplied = true
}

async function autoStartKnownName() {
  if (nameConfirmRequired.value) return
  if (knownNameStarted.value || submitting.value || session.value?.phase !== 'input_name' || !knownRealName.value) return
  if (session.value.pendingOrder?.token) return
  autoStartFailed.value = false
  const ok = await startWithName()
  if (ok && session.value?.phase && session.value.phase !== 'input_name') knownNameStarted.value = true
  else if (!ok && session.value?.phase === 'input_name') autoStartFailed.value = true
}

function retryKnownNameStart() {
  void autoStartKnownName()
}

function goPendingOrder() {
  const pendingToken = pendingOrderTip.value?.token
  if (!pendingToken) return
  const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '')
  window.location.assign(`${base}/cashier/${encodeURIComponent(pendingToken)}`)
}

async function cancelPendingOrder() {
  const pendingToken = pendingOrderTip.value?.token
  if (!pendingToken || cancellingPending.value || !pendingCanCancel.value) return
  cancellingPending.value = true
  try {
    await publicApi.cancelCashier(pendingToken)
    if (session.value) applySession({ ...session.value, pendingOrder: null })
    await refresh()
    if (session.value?.phase === 'input_name' && knownRealName.value && !nameConfirmRequired.value && !session.value.pendingOrder?.token) {
      await autoStartKnownName()
    }
  } catch (err) {
    ElMessage.error(axiosMessage(err, '取消失败，请刷新页面'))
  } finally {
    cancellingPending.value = false
  }
}

function submitName() {
  if (pendingOrderTip.value) return
  const name = realName.value.trim()
  if (!name) {
    ElMessage.warning('请输入您的真实姓名')
    return
  }
  void startWithName(name)
}

function cancelPay() {
  cancelPick.value = CANCEL_REASONS[CANCEL_REASONS.length - 1]
  showRemind.value = false
  showCancelConfirm.value = true
}

async function confirmCancelPay() {
  if (cancelling.value) return
  cancelling.value = true
  try {
    const reason = cancelPick.value
    const res = await publicApi.cancelCashier(token.value, reason || undefined)
    const phase = (res?.phase || 'cancelled') as CashierPhase
    showCancelConfirm.value = false
    applySession({ ...(session.value as PublicCashierSession), phase })
  } catch (err) {
    ElMessage.error(axiosMessage(err, '取消失败，请刷新页面'))
    refresh().catch(() => {})
  } finally {
    cancelling.value = false
  }
}

let albumPicking = false
let albumResumeTimer = 0

function pickAlbum() {
  const input = albumInputRef.value
  if (!input) return
  // 相册是全屏系统界面。返回时 focus 会早于 change，这段时间先别刷新页面。
  albumPicking = true
  input.click()
}

function removeProof(id: number) {
  const index = proofItems.value.findIndex(item => item.id === id)
  if (index < 0) return
  URL.revokeObjectURL(proofItems.value[index].url)
  proofItems.value.splice(index, 1)
}

function clearProofPreview() {
  for (const item of proofItems.value) URL.revokeObjectURL(item.url)
  proofItems.value = []
}

async function onFileChange(ev: Event) {
  const input = ev.target as HTMLInputElement
  const picked = Array.from(input.files || [])
  albumPicking = false
  if (!picked.length) return
  // 先把字节读进内存，再清空 input。iOS 上先清空会把相册引用废掉，读出来是空文件。
  const copies: File[] = []
  for (const file of picked) {
    const copy = await copyProofFile(file)
    if (copy) copies.push(copy)
    else ElMessage.warning('图片读取失败，请重新选择截图后上传')
  }
  input.value = ''
  if (copies.length) void acceptProofFiles(copies)
}

async function acceptProofFiles(picked: File[]) {
  const room = PROOF_MAX_COUNT - proofItems.value.length
  if (room <= 0) {
    ElMessage.warning('最多上传5张凭证图片')
    return
  }
  const batch = picked.slice(0, room)
  if (picked.length > room) ElMessage.warning('最多上传5张凭证图片')
  let added = 0
  for (const file of batch) {
    if (file.size === 0) {
      ElMessage.warning('图片读取失败，请重新选择截图后上传')
      continue
    }
    if (file.size > PROOF_MAX_BYTES) {
      ElMessage.warning('图片过大，请上传付款页面的手机截图')
      continue
    }
    let headerOk = false
    try {
      headerOk = await isProofImageFile(file)
    } catch {
      ElMessage.warning('图片读取失败，请重新选择截图后上传')
      continue
    }
    if (!headerOk) {
      ElMessage.warning(await unsupportedProofMessage(file))
      continue
    }
    proofItems.value.push({ id: ++proofSeq, file, url: URL.createObjectURL(file) })
    added += 1
  }
  if (!added) return
  showRemind.value = false
  try {
    sessionStorage.setItem(`cashier-proof-at-${token.value}`, formatLocalDateTime(Date.now()))
  } catch {
    /* ignore */
  }
}

function proofUploadRejected(err: unknown) {
  if (httpStatus(err) !== 400) return false
  const msg = axiosMessage(err, '')
  return msg.includes('请上传支付凭证') || msg.includes('图片读取失败，请重新选择截图后上传')
}

async function submitProof(files: File[]) {
  uploading.value = true
  showRemind.value = false
  try {
    let res: PublicCashierSession
    try {
      res = await publicApi.uploadCashierProof(token.value, files)
    } catch (err) {
      // 部分浏览器会把 multipart 里的图片弄成空文件。先不提示，改用 JSON 把同一批内存副本再传一次。
      if (!(httpStatus(err) === 400 && axiosMessage(err, '').includes('请上传支付凭证'))) throw err
      res = await publicApi.uploadCashierProofJson(token.value, files)
    }
    if (res?.phase) {
      applySession({
        ...(session.value as PublicCashierSession),
        ...res,
        phase: res.phase as CashierPhase,
      })
    }
    await refresh({ force: true })
  } catch (err) {
    const fallback = httpStatus(err) === 413
      ? '上传图片过大：单张不能超过 10MB，请减少张数或重新截图后上传'
      : httpStatus(err) === 409
        ? '凭证保存失败，请重试'
        : '上传失败，请重试'
    const msg = axiosMessage(err, fallback)
    if (proofUploadRejected(err) || (err instanceof Error && err.message === 'empty proof')) {
      clearProofPreview()
      ElMessage.error('图片已失效，请重新选择截图后上传')
      return
    }
    ElMessage.error(msg)
  } finally {
    uploading.value = false
  }
}

function onCashierPageHide() {
  void maybeExtendAfterReceiptCopy()
}

function resumeLiveSession() {
  if (document.visibilityState === 'hidden') {
    onCashierPageHide()
    return
  }
  if (albumPicking) {
    window.clearTimeout(albumResumeTimer)
    albumResumeTimer = window.setTimeout(() => {
      albumPicking = false
      resumeLiveSession()
    }, 700)
    return
  }
  nowMs.value = nowMsWithSkew()
  if (!session.value && token.value && !bootLoading.value) {
    void boot()
    return
  }
  const phase = session.value?.phase
  if (!phase || TERMINAL_PHASES.includes(phase)) return
  // Safari / iOS 切去支付宝或进 bfcache 后 interval 会冻住，回前台必须重建
  restartLiveTimers()
  void refresh()
}

onMounted(() => {
  void boot()
  document.addEventListener('visibilitychange', resumeLiveSession)
  window.addEventListener('pageshow', resumeLiveSession)
  window.addEventListener('focus', resumeLiveSession)
  window.addEventListener('pagehide', onCashierPageHide)
})
onBeforeUnmount(() => {
  stopCashierEvents()
  releaseCodeQr()
  window.clearTimeout(qrPressTimer)
  document.removeEventListener('visibilitychange', resumeLiveSession)
  window.removeEventListener('pageshow', resumeLiveSession)
  window.removeEventListener('focus', resumeLiveSession)
  window.removeEventListener('pagehide', onCashierPageHide)
  window.clearTimeout(albumResumeTimer)
  window.clearTimeout(receiptCheckCoolTimer)
  stopPoll()
  stopTick()
  stopRemind()
  clearProofPreview()
})
</script>

<style scoped>
.cashier-page {
  min-height: 100vh;
  min-height: 100svh;
  background: #f2f3f5;
  display: flex;
  justify-content: center;
  font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Noto Sans SC', sans-serif;
  color: #111;
}

.cashier-shell {
  position: relative;
  width: 100%;
  max-width: 430px;
  height: 100vh;
  height: 100svh;
  max-height: 100svh;
  margin: 0 auto;
  background: #f2f3f5;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.cashier-shell.is-name {
  background: #d4ecff url('/cashier/name-bg.jpg') no-repeat center top / 100% 100%;
}

.page-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: calc(6px + env(safe-area-inset-top)) 12px 8px;
}

.page-name {
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  padding: 42% 22px calc(24px + env(safe-area-inset-bottom));
  background: transparent;
}

.page-name .amount {
  color: #123a66;
}

.page-name .order-line,
.page-name .copy-link {
  color: #4d6d90;
}

.page-name .name-panel {
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 10px 28px rgba(22, 90, 180, 0.08);
}

.page-name .field-label {
  color: #1b3d66;
  font-size: 16px;
  font-weight: 700;
  text-align: center;
  line-height: 1.45;
}

.name-hint {
  margin: 10px 0 0;
  font-size: 12px;
  line-height: 1.5;
  color: #d46b08;
  text-align: center;
}

.page-pay {
  display: flex;
  flex-direction: column;
}

.page-matched {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: auto;
  background: #f3f4f6;
  padding: 0 12px 2px;
}

.page-native {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: auto;
  background: #f3f4f6;
  padding: 0 12px 4px;
}

.native-nav {
  flex-shrink: 0;
  display: grid;
  grid-template-columns: 36px 1fr 36px;
  align-items: center;
  margin: 0 -12px 4px;
  padding: max(2px, env(safe-area-inset-top, 0px)) 8px 4px;
  background: #f3f4f6;
}

.native-nav h1 {
  margin: 0;
  text-align: center;
  font-size: 16px;
  font-weight: 700;
  color: #111;
}

.native-nav-side {
  height: 32px;
  border: 0;
  background: transparent;
  color: #111;
  font-size: 26px;
  line-height: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.native-nav-cs {
  color: #333;
  cursor: default;
}

.native-hero {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 76px;
  padding: 12px 16px;
  border-radius: 16px;
  color: #fff;
  background: linear-gradient(105deg, #0e6aff 0%, #1877ff 42%, #2f8fff 100%);
}

.native-hero-label {
  margin: 0;
  font-size: 12px;
  opacity: 0.95;
}

.native-hero-amount {
  margin: 2px 0 0;
  font-size: 32px;
  font-weight: 800;
  letter-spacing: 0.02em;
  font-variant-numeric: tabular-nums;
}

.native-hero-badge {
  flex-shrink: 0;
  line-height: 0;
}

.native-hero-badge svg {
  width: 52px;
  height: 52px;
}

.native-order {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 6px 2px;
  font-size: 14px;
  color: #434343;
  font-weight: 700;
  word-break: break-all;
}

.native-copy-pill {
  flex-shrink: 0;
  height: 24px;
  padding: 0 12px;
  border: 1px solid #69b1ff;
  border-radius: 12px;
  background: #fff;
  color: #1677ff;
  font-size: 12px;
  cursor: pointer;
}

.native-rules {
  flex-shrink: 0;
  display: flex;
  align-items: flex-start;
  gap: 6px;
  background: #fff1f0;
  border-radius: 10px;
  padding: 6px 10px;
  margin-top: 6px;
  color: #e11d2e;
  font-size: 11px;
  line-height: 1.45;
  font-weight: 600;
}

.native-rules p { margin: 0; }
.native-rules em {
  font-style: normal;
  font-weight: 800;
}

.native-rules-ico {
  flex-shrink: 0;
  width: 14px;
  height: 14px;
  margin-top: 1px;
  border-radius: 50%;
  background: #ff4d4f;
  color: #fff;
  font-size: 10px;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.native-name-warn {
  margin: 8px 0 0;
  padding: 6px 8px;
  text-align: center;
  background: #fff1f0;
  color: #e11d2e;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 650;
}

.native-name-warn em {
  font-style: normal;
  font-weight: 800;
}

.page-native .match-card {
  flex-shrink: 0;
  padding: 8px 12px 10px;
  margin-bottom: 6px;
}

.page-native .upload-card {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  margin-bottom: 0;
}

.page-native .match-card-head {
  margin-bottom: 2px;
}

.page-native .remain-chip {
  height: 24px;
  padding: 0 6px 0 4px;
}

.page-native .remain-chip-label {
  font-size: 11px;
}

.page-native .remain-chip em {
  font-size: 14px;
}

.page-native .remain-clock-ico {
  width: 14px;
  height: 14px;
}

.page-native .step-title {
  margin-bottom: 0;
  font-size: 13px;
}

.page-native .pay-row {
  padding: 7px 0;
}

.page-native .amt-red {
  font-size: 16px;
  font-weight: 800;
}

.page-native .open-ali {
  height: 40px;
  margin-top: 8px;
  font-size: 15px;
}

.page-native .native-name-warn {
  margin-top: 8px;
  padding: 6px 8px;
  font-size: 12px;
}

.page-native .upload-shot,
.page-native .upload-shot.has-preview {
  flex: none;
  height: 118px;
  min-height: 118px;
  max-height: 118px;
  margin-top: 6px;
  padding: 6px;
}

.page-native .upload-preview {
  max-height: 112px;
}

.page-native .upload-shot strong {
  font-size: 16px;
}

.page-native .upload-illus-img {
  width: 58px;
  height: 52px;
  margin-bottom: 2px;
}

.page-native .copy-pill {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 10px;
  border: 1px solid #91caff;
  border-radius: 11px;
  color: #1677ff;
  font-style: normal;
  font-size: 12px;
}

.is-native .pay-dock {
  padding: 6px 12px calc(6px + env(safe-area-inset-bottom, 0px));
}

.is-native .fast-bar {
  padding: 6px 8px;
  margin-bottom: 6px;
}

.is-native .fast-copy strong {
  font-size: 11px;
}

.is-native .fast-copy span {
  font-size: 10px;
}

.is-native .fast-badge-img {
  width: 28px;
  height: 28px;
}

.is-native .foot-cancel,
.is-native .foot-ok {
  height: 42px;
  font-size: 14px;
}

.page-matched .match-card {
  flex-shrink: 0;
  padding: 4px 12px 6px;
  margin-bottom: 4px;
}

.page-matched.has-payee-qr {
  overflow: auto;
}

.page-matched.has-payee-qr .upload-card {
  flex: 0 0 auto;
  min-height: 160px;
}

.page-matched.has-payee-qr .upload-card:has(.upload-choice.is-split) {
  min-height: 0;
}

.payee-qr-frame {
  position: relative;
  width: 168px;
  height: 168px;
  margin: 10px auto 6px;
}

.payee-qr-corner {
  position: absolute;
  width: 18px;
  height: 18px;
  border: 3px solid #7ec8ff;
  pointer-events: none;
}

.payee-qr-corner.is-tl { top: -6px; left: -6px; border-right: 0; border-bottom: 0; }
.payee-qr-corner.is-tr { top: -6px; right: -6px; border-left: 0; border-bottom: 0; }
.payee-qr-corner.is-bl { bottom: -6px; left: -6px; border-right: 0; border-top: 0; }
.payee-qr-corner.is-br { bottom: -6px; right: -6px; border-left: 0; border-top: 0; }

.payee-qr-img {
  width: 168px;
  height: 168px;
  display: block;
  object-fit: contain;
}

.payee-qr-logo {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 28px;
  height: 28px;
  transform: translate(-50%, -50%);
  background: #fff;
  border-radius: 6px;
  padding: 2px;
}

.payee-qr-hint {
  margin: 0;
  text-align: center;
  color: #1677ff;
  font-size: 13px;
}

.payee-qr-expire {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  margin: 6px 0 0;
  color: #f5222d;
  font-size: 12px;
}

.payee-qr-expire em {
  font-style: normal;
  font-weight: 700;
}

.page-matched .upload-card {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.page-matched .upload-card:has(.upload-choice.is-split) {
  flex: 0 0 auto;
  overflow: visible;
  padding-bottom: 4px;
  margin-bottom: 2px;
}

.page-matched .upload-card:has(.upload-choice.is-split) .step-title {
  margin-bottom: 2px;
}

.page-matched .match-card-head {
  margin-bottom: 0;
}

.page-matched .pay-row {
  padding: 4px 0;
}

.page-matched .open-ali {
  height: 34px;
  margin-top: 4px;
  font-size: 15px;
}

.page-matched .rematch-btn {
  width: auto;
  height: 28px;
  margin: 4px auto 2px;
  padding: 0 16px;
  font-size: 12px;
}

.page-matched .upload-shot,
.page-matched .upload-shot.has-preview {
  flex: 1 1 auto;
  min-height: 88px;
  height: auto;
  max-height: none;
  margin-top: 4px;
}

.page-matched .upload-illus-img {
  width: 48px;
  height: 44px;
  margin-bottom: 0;
}

.page-matched .upload-shot strong {
  font-size: 15px;
}

.page-matched .upload-shot em {
  font-size: 12px;
}

.page-matched .native-nav {
  margin-bottom: 2px;
  padding-top: 2px;
}

.page-matched .pay-hero {
  padding: 8px 12px;
  margin-bottom: 4px;
}

.page-matched .pay-hero-amount {
  margin: 0 0 2px;
  font-size: 28px;
}

.page-matched .match-rules {
  padding: 3px 8px;
  margin-top: auto;
  margin-bottom: 0;
  font-size: 11px;
  line-height: 1.3;
}

.is-matched .pay-dock {
  padding: 4px 12px 6px;
}

.is-matched .fast-bar {
  padding: 6px 8px;
  margin-bottom: 4px;
}

.is-matched .foot-cancel,
.is-matched .foot-ok {
  height: 40px;
}

.is-matched .fast-copy {
  color: #ad4e00;
}

.is-matched .fast-bar button {
  background: #1677ff;
}

.pay-hero {
  flex-shrink: 0;
  background: linear-gradient(180deg, #0e6aff 0%, #1877ff 48%, #2f8fff 100%);
  border-radius: 14px;
  color: #fff;
  text-align: center;
  padding: 12px 12px 12px;
  margin-bottom: 6px;
}

.pay-hero-label {
  margin: 0;
  font-size: 12px;
  opacity: 0.92;
}

.pay-hero-amount {
  margin: 4px 0 6px;
  font-size: 34px;
  font-weight: 800;
  letter-spacing: 0.02em;
  font-variant-numeric: tabular-nums;
}

.pay-hero-order {
  margin: 0;
  font-size: 12px;
  opacity: 0.92;
  word-break: break-all;
}

.pay-hero-copy {
  margin-left: 4px;
  border: 0;
  background: transparent;
  color: #fff;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  vertical-align: -2px;
}

.match-rules {
  flex-shrink: 0;
  background: #fff1f0;
  border-radius: 10px;
  padding: 6px 10px;
  margin-top: 6px;
  color: #e11d2e;
  font-size: 11px;
  line-height: 1.5;
  font-weight: 600;
}

.upload-choice {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
}

.upload-choice-main {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
}

.upload-choice.is-split {
  --split-card-h: clamp(78px, calc(78px + (100svh - 700px) * 0.28), 118px);
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-top: 4px;
  flex: 0 0 auto;
}

.upload-choice.is-split .upload-choice-main {
  flex: 0 0 auto;
  min-height: var(--split-card-h);
}

.upload-choice.is-split .upload-shot,
.page-matched .upload-choice.is-split .upload-shot {
  flex: 0 0 auto;
  min-height: var(--split-card-h);
  height: var(--split-card-h);
  margin-top: 0;
  padding: 6px 4px 5px;
  gap: 2px;
}

.upload-choice.is-split .upload-illus-img,
.page-matched .upload-choice.is-split .upload-illus-img {
  width: clamp(30px, 4.4svh, 42px);
  height: clamp(26px, 3.9svh, 38px);
  margin-bottom: 0;
}

.upload-choice.is-split .upload-shot strong,
.page-matched .upload-choice.is-split .upload-shot strong {
  font-size: clamp(13px, 1.7svh, 14px);
}

.upload-choice.is-split .upload-shot em,
.page-matched .upload-choice.is-split .upload-shot em {
  font-size: clamp(10px, 1.4svh, 11px);
  font-weight: 600;
  color: #64748b;
}

.upload-choice.is-split .proof-picks {
  margin-top: 0;
  align-content: flex-start;
  min-height: var(--split-card-h);
}

.receipt-apply-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-height: var(--split-card-h, 78px);
  height: var(--split-card-h, 78px);
  padding: 8px 4px 6px;
  border: 1px solid #f3d27a;
  border-radius: 12px;
  background: #fff8e8;
  color: #1d4ed8;
  cursor: pointer;
}

.receipt-apply-badge {
  position: absolute;
  top: 0;
  right: 0;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  height: 20px;
  padding: 0 7px 0 6px;
  border-radius: 0 11px 0 10px;
  background: #ff8a1f;
  color: #fff;
  font-size: 11px;
  font-weight: 700;
}

.receipt-apply-ico {
  width: clamp(28px, 4.2svh, 40px);
  height: clamp(28px, 4.2svh, 40px);
  object-fit: contain;
}

.receipt-apply-card strong {
  font-size: clamp(12px, 1.6svh, 13px);
  font-weight: 800;
  line-height: 1.25;
  text-align: center;
}

.receipt-apply-card em {
  font-style: normal;
  font-size: clamp(10px, 1.4svh, 11px);
  line-height: 1.25;
  color: #64748b;
  font-weight: 600;
  text-align: center;
}

.overlay-receipt-apply {
  padding: 20px 22px;
  align-items: center;
}

.receipt-apply-dialog {
  position: relative;
  width: min(100%, 340px);
  max-height: calc(100vh - 40px);
  overflow: auto;
  padding: 18px 16px 16px;
  border-radius: 20px;
  background: #fff;
  box-shadow: 0 12px 32px rgba(15, 23, 42, 0.18);
}

.receipt-apply-close {
  position: absolute;
  top: 10px;
  right: 12px;
  width: 28px;
  height: 28px;
  border: 0;
  background: transparent;
  color: #94a3b8;
  font-size: 24px;
  line-height: 28px;
  cursor: pointer;
}

.receipt-apply-hero {
  display: block;
  width: 176px;
  height: auto;
  margin: 0 auto 2px;
}

.receipt-apply-dialog h3 {
  margin: 0 0 10px;
  text-align: center;
  font-size: 20px;
  font-weight: 800;
  color: #0f172a;
}

.receipt-apply-timer {
  margin-bottom: 12px;
  padding: 8px 10px;
  border-radius: 12px;
  background: #fff1f2;
  text-align: center;
}

.receipt-apply-timer p {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  margin: 0;
  color: #e11d48;
  font-size: 14px;
  font-weight: 700;
}

.receipt-apply-timer img {
  width: 14px;
  height: 14px;
}

.receipt-apply-timer em {
  font-style: normal;
  font-variant-numeric: tabular-nums;
}

.receipt-apply-timer span {
  display: block;
  margin-top: 2px;
  color: #9f1239;
  font-size: 12px;
}

.receipt-apply-steps-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin: 0 0 8px;
}

.receipt-apply-steps-title {
  margin: 0;
  padding-left: 8px;
  border-left: 3px solid #1677ff;
  color: #0f172a;
  font-size: 14px;
  font-weight: 800;
}

.receipt-apply-tutorial-btn {
  flex: 0 0 auto;
  height: 24px;
  padding: 0 8px;
  border: 1px solid #91caff;
  border-radius: 12px;
  background: #f0f7ff;
  color: #1677ff;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.overlay-receipt-apply-tutorial {
  z-index: 50;
  padding: 20px 22px;
}

.receipt-apply-tutorial-card {
  position: relative;
  width: min(100%, 340px);
  max-height: calc(100vh - 40px);
  overflow: auto;
  padding: 28px 10px 10px;
  border-radius: 16px;
  background: #fff;
}

.receipt-apply-tutorial-close {
  position: absolute;
  top: 4px;
  right: 8px;
  border: 0;
  background: transparent;
  color: #64748b;
  font-size: 24px;
  line-height: 1;
  cursor: pointer;
}

.receipt-apply-tutorial-card img {
  display: block;
  width: 100%;
  height: auto;
  border-radius: 10px;
}

.receipt-apply-steps {
  margin: 0 0 10px;
  padding: 0;
  list-style: none;
}

.receipt-apply-steps li {
  display: grid;
  grid-template-columns: 22px 1fr auto;
  gap: 8px;
  align-items: center;
  padding: 8px 0;
  border-bottom: 1px solid #f1f5f9;
}

.receipt-apply-steps span {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #1677ff;
  color: #fff;
  font-size: 12px;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.receipt-apply-steps p {
  margin: 0;
  color: #1e293b;
  font-size: 12px;
  line-height: 1.4;
  font-weight: 600;
}

.receipt-apply-steps img,
.receipt-apply-steps svg {
  width: 28px;
  height: 28px;
}

.receipt-apply-mini {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 72px;
  height: 24px;
  padding: 0 6px;
  border-radius: 6px;
  background: #1677ff;
  color: #fff;
  font-size: 10px;
  font-style: normal;
  font-weight: 700;
}

.receipt-apply-mail {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  padding: 10px 10px 10px 12px;
  border-radius: 12px;
  background: #f1f5f9;
}

.receipt-apply-mail span {
  display: block;
  color: #64748b;
  font-size: 12px;
}

.receipt-apply-mail strong {
  display: block;
  margin-top: 2px;
  color: #0f172a;
  font-size: 14px;
  word-break: break-all;
}

.receipt-apply-mail button {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 32px;
  padding: 0 10px;
  border: 1px solid #dbe4f0;
  border-radius: 8px;
  background: #fff;
  color: #1677ff;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}

.receipt-apply-note {
  margin: 0 0 12px;
  padding: 8px 10px;
  border-radius: 10px;
  background: #fff7e6;
  color: #b45309;
  font-size: 12px;
  line-height: 1.45;
}

.receipt-apply-open,
.receipt-apply-back {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  height: 42px;
  border-radius: 21px;
  font-size: 16px;
  font-weight: 700;
  cursor: pointer;
}

.receipt-apply-open {
  border: 0;
  background: #1677ff;
  color: #fff;
}

.receipt-apply-open img {
  width: 16px;
  height: 16px;
}

.receipt-apply-back {
  margin-top: 8px;
  border: 1px solid #1677ff;
  background: #fff;
  color: #1677ff;
}

.receipt-apply-back img {
  width: 16px;
  height: 16px;
}

.receipt-check-bar {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 4px;
  padding: 4px 6px 4px 8px;
  border-radius: 10px;
  background: #eef5ff;
}

.receipt-check-bar.is-abnormal {
  margin-top: 10px;
}

.receipt-check-ico {
  flex: 0 0 auto;
  width: 26px;
  height: 26px;
  border-radius: 7px;
  background: #7c6cf0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.receipt-check-ico svg {
  width: 16px;
  height: 16px;
}

.receipt-check-copy {
  flex: 1 1 auto;
  min-width: 0;
}

.receipt-check-copy strong {
  display: block;
  color: #0f172a;
  font-size: 12px;
  font-weight: 800;
  line-height: 1.25;
}

.receipt-check-copy em {
  display: block;
  margin-top: 1px;
  color: #64748b;
  font-size: 10px;
  font-style: normal;
  font-weight: 600;
  line-height: 1.25;
}

.receipt-check-btn {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
  height: 28px;
  padding: 0 7px;
  border: 1px solid #7aa7ff;
  border-radius: 14px;
  background: #fff;
  color: #1677ff;
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
}

.receipt-check-btn img {
  width: 13px;
  height: 13px;
}

.receipt-check-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.match-rules p { margin: 0; }
.match-rules em {
  font-style: normal;
  font-weight: 800;
}

.match-card {
  background: #fff;
  border-radius: 14px;
  padding: 12px;
  margin-bottom: 8px;
}

.match-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
}

.remain-chip {
  display: flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 8px 0 6px;
  border-radius: 14px;
  background: #fff1f0;
  white-space: nowrap;
}

.remain-chip-label {
  font-family: Arial, Helvetica, sans-serif;
  font-weight: 400;
  font-size: 13px;
  color: #f5222d;
}

.remain-chip em {
  font-style: normal;
  font-size: 18px;
  font-family: Arial, Helvetica, sans-serif;
  font-weight: 700;
  color: #f5222d;
  font-variant-numeric: tabular-nums;
}

.remain-clock-ico {
  width: 16px;
  height: 16px;
  display: block;
}

.pay-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px solid #f3f4f6;
  font-size: 13px;
}

.pay-row:last-of-type { border-bottom: 0; }

.pay-row-l {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #8c8c8c;
  flex-shrink: 0;
}

.pay-row-r {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  min-width: 0;
  color: #111;
  font-weight: 650;
}

.pay-method {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-weight: 700;
}

.amt-red { color: #f5222d !important; }

.row-ico {
  width: 16px;
  height: 16px;
  display: block;
  flex-shrink: 0;
}

.ali-logo {
  width: 20px;
  height: 20px;
  display: block;
  flex-shrink: 0;
  border-radius: 4px;
}

.ali-logo.on-blue {
  margin-right: 6px;
}

.refresh-ico {
  width: 16px;
  height: 16px;
  margin-right: 6px;
}

.open-ali {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 44px;
  margin-top: 12px;
  border: 0;
  border-radius: 22px;
  background: #1677ff;
  color: #fff;
  font-size: 16px;
  font-weight: 700;
  cursor: pointer;
}

.open-ali-arrow {
  margin-left: 4px;
  font-size: 20px;
  line-height: 1;
}

.rematch-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 40px;
  margin-top: 10px;
  border-radius: 22px;
  border: 1px solid #91caff;
  background: #fff;
  color: #1677ff;
  font-size: 14px;
  cursor: pointer;
}

.open-ali:disabled,
.rematch-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.upload-shot {
  width: 100%;
  min-height: 132px;
  margin-top: 8px;
  border: 1px dashed #91caff;
  border-radius: 12px;
  background: #f4f9ff;
  color: #1677ff;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  cursor: pointer;
  overflow: hidden;
}

.upload-shot.has-preview {
  min-height: 0;
  max-height: 220px;
  padding: 8px;
}

.upload-shot strong {
  font-size: 16px;
  font-weight: 800;
}

.upload-shot em {
  font-style: normal;
  font-size: 12px;
  color: #333;
  font-weight: 700;
}

.upload-illus-img {
  width: 56px;
  height: 56px;
  margin-bottom: 2px;
  display: block;
}

.page-iframe {
  flex: 1;
  min-height: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
}

.amount {
  margin: 2px 0 2px;
  text-align: center;
  font-size: 28px;
  font-weight: 720;
  font-variant-numeric: tabular-nums;
}

.order-line {
  margin: 0 0 8px;
  text-align: center;
  font-size: 12px;
  color: #8a8f99;
  word-break: break-all;
}

.cashier-shell:has(> .page-review) {
  container-type: inline-size;
  background: #ebf2fd;
}

.page-review {
  --u: calc(100cqw / 393);
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: auto;
  padding: calc(var(--u) * 6.9) calc(var(--u) * 16) calc(calc(var(--u) * 12) + env(safe-area-inset-bottom));
  background: linear-gradient(180deg, #ebf2fd 0%, #e9f3fd 6.4%, #e4effe 23.4%, #e3eefc 45%, #e0edfd 74.6%, #dfecfc 88.8%, #f1f7fe 96.2%, #fafcfe 100%);
}

.page-review .wait-hero {
  position: relative;
  flex-shrink: 0;
  box-sizing: border-box;
  height: calc(var(--u) * 75.3);
  margin: 0 0 calc(var(--u) * 8.77);
  padding: calc(var(--u) * 8) 0 0;
  border-radius: calc(var(--u) * 14);
  background: #0a6cfd url('/cashier/review-hero-bg.png') center / 100% 100% no-repeat;
  box-shadow: 0 calc(var(--u) * 4) calc(var(--u) * 10) rgba(30, 118, 248, 0.2);
  color: #fff;
  text-align: center;
}

.page-review .wait-hero-amount {
  margin: 0 0 calc(var(--u) * 3.8);
  font-size: calc(var(--u) * 26.5);
  font-weight: 700;
  line-height: calc(var(--u) * 35);
  letter-spacing: calc(var(--u) * 3.2);
  text-indent: calc(var(--u) * 3.2);
}

.page-review .wait-hero-order {
  margin: 0;
  font-size: calc(var(--u) * 9.6);
  letter-spacing: calc(var(--u) * 0.75);
  line-height: calc(var(--u) * 16);
  color: rgba(255, 255, 255, 0.94);
  opacity: 1;
}

.page-review .wait-hero-copy {
  margin-left: calc(var(--u) * 6.2);
  padding: 0;
  font-size: calc(var(--u) * 10.8);
  letter-spacing: 0;
  line-height: calc(var(--u) * 16);
  color: rgba(255, 255, 255, 0.94);
}

.review-hero-clip {
  position: absolute;
  top: calc(var(--u) * 13.24);
  right: calc(var(--u) * 15.43);
  display: flex;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
}

.review-hero-clip svg {
  width: calc(var(--u) * 15.89);
  height: calc(var(--u) * 17.96);
}

.review-banner {
  flex-shrink: 0;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  height: calc(var(--u) * 36.48);
  margin: 0 0 calc(var(--u) * 8.31);
  padding: 0 0 0 calc(var(--u) * 14.7);
  border: calc(var(--u) * 0.5) solid rgba(255, 255, 255, 0.95);
  border-radius: calc(var(--u) * 15.7);
  background: linear-gradient(90deg, #fdeaec 0, #fae6e8 30%, #f8e5e7 100%);
  box-shadow:
    inset 0 0 calc(var(--u) * 2) calc(var(--u) * 0.6) rgba(255, 255, 255, 0.95),
    inset calc(var(--u) * 3.5) 0 calc(var(--u) * 4) rgba(255, 255, 255, 0.55),
    0 calc(var(--u) * 3.5) calc(var(--u) * 4.5) calc(var(--u) * -1) rgba(60, 100, 230, 0.3);
  color: #d20c0f;
  font-size: calc(var(--u) * 13.4);
  font-weight: 700;
  line-height: 1;
}

.review-banner img {
  width: calc(var(--u) * 19);
  height: calc(var(--u) * 19);
  margin-right: calc(var(--u) * 10.4);
  flex-shrink: 0;
}

.review-card {
  flex-shrink: 0;
  box-sizing: border-box;
  margin: 0 0 calc(var(--u) * 6.23);
  padding: calc(var(--u) * 6.24) calc(var(--u) * 12) calc(var(--u) * 3.74);
  border: calc(var(--u) * 1) solid rgba(255, 255, 255, 0.92);
  border-radius: calc(var(--u) * 15.7);
  background: linear-gradient(180deg, #fdfefe 0, #fafcfe calc(var(--u) * 4.2), #f6fafd calc(var(--u) * 8.3), #f5f8fe calc(var(--u) * 11.5), #f5f8fe calc(100% - calc(var(--u) * 7)), #fafcfe calc(100% - calc(var(--u) * 3.5)), #fefefe 100%);
  box-shadow: 0 calc(var(--u) * 3) calc(var(--u) * 5) calc(var(--u) * -1) rgba(50, 110, 235, 0.4), 0 0 calc(var(--u) * 3) rgba(60, 110, 230, 0.1);
}

.review-card + .review-card {
  margin-bottom: calc(var(--u) * 15.47);
  padding-bottom: calc(var(--u) * 9.69);
}

.review-card .step-title {
  gap: calc(var(--u) * 9.5);
  height: calc(var(--u) * 20);
  margin: 0;
  padding-left: calc(var(--u) * 2.7);
  color: #000;
  font-size: calc(var(--u) * 14.3);
  font-weight: 800;
  line-height: calc(var(--u) * 20);
}

.review-card .step-no {
  width: calc(var(--u) * 18);
  height: calc(var(--u) * 18);
  background: radial-gradient(circle at 50% 35%, #4fd10c 0%, #3ec400 70%, #38b800 100%);
  box-shadow: 0 0 calc(var(--u) * 1) rgba(70, 200, 10, 0.4);
  font-size: calc(var(--u) * 11.5);
  transform: translate(calc(var(--u) * 0.5), calc(var(--u) * 0.58));
  font-weight: 800;
  line-height: 1;
}

.page-review .pay-row {
  position: relative;
  box-sizing: border-box;
  height: calc(var(--u) * 25.4);
  margin-top: calc(var(--u) * 2.9);
  padding: 0 calc(var(--u) * 7.8) 0 calc(var(--u) * 10.6);
  border-bottom: 0;
  border-radius: calc(var(--u) * 5);
  background: transparent;
  font-size: calc(var(--u) * 12.35);
  isolation: isolate;
}

.page-review .pay-row::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  border-radius: inherit;
  background: linear-gradient(90deg, rgba(236, 243, 252, 0) 0, #ecf3fc 28%, #ecf3fc 72%, rgba(236, 243, 252, 0) 100%);
  filter: blur(calc(var(--u) * 1.3));
}

.page-review .pay-row + .pay-row {
  margin-top: calc(var(--u) * 2.3);
}

.page-review .pay-row + .pay-row::after {
  display: none;
}

.page-review .pay-row::before {
  content: '';
  position: absolute;
  left: calc(var(--u) * 1.5);
  top: 50%;
  width: calc(var(--u) * 1.5);
  height: calc(var(--u) * 8.8);
  margin-top: calc(var(--u) * -4.4);
  border-radius: calc(var(--u) * 1);
  background: #d6e5dc;
}

.page-review .pay-row-l {
  color: #15182b;
  font-weight: 400;
}

.page-review .pay-row-r {
  font-size: calc(var(--u) * 12.3);
}

.page-review .pay-method {
  gap: calc(var(--u) * 5);
  color: #000;
  font-weight: 800;
}

.page-review .ali-logo {
  width: calc(var(--u) * 19);
  height: calc(var(--u) * 19);
  border-radius: calc(var(--u) * 4);
}

.page-review .copy-val {
  gap: calc(var(--u) * 11.3);
  padding: 0;
}

.page-review .copy-val em {
  color: #1235d4;
  font-size: calc(var(--u) * 13.2);
  font-weight: 700;
}

.page-review .amt-red {
  color: #e60a0e !important;
  font-size: calc(var(--u) * 14.5);
  font-weight: 700;
  letter-spacing: calc(var(--u) * 1.1);
}

.review-proof {
  display: flex;
  align-items: flex-start;
  margin-top: calc(var(--u) * 3.2);
}

.review-receipt {
  position: relative;
  flex-shrink: 0;
  box-sizing: border-box;
  width: calc(var(--u) * 88);
  height: calc(var(--u) * 82);
  margin-left: calc(var(--u) * 5.5);
  border: calc(var(--u) * 1) solid #e3e9f3;
  border-radius: calc(var(--u) * 4);
  background: #fff;
  box-shadow: 0 calc(var(--u) * 1) calc(var(--u) * 4) rgba(60, 100, 180, 0.12);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  overflow: visible;
}

.review-receipt-img {
  width: 100%;
  height: 100%;
  border-radius: calc(var(--u) * 3);
  object-fit: cover;
  object-position: top;
}

.review-receipt-ali {
  width: calc(var(--u) * 24);
  height: calc(var(--u) * 24);
  margin-bottom: calc(var(--u) * 5);
}

.review-receipt strong {
  color: #1677ff;
  font-size: calc(var(--u) * 11);
}

.review-receipt em {
  margin-top: calc(var(--u) * 3);
  color: #1677ff;
  font-size: calc(var(--u) * 11);
  font-style: normal;
  font-weight: 800;
}

.review-receipt-ok {
  position: absolute;
  z-index: 1;
  top: calc(var(--u) * 1.3);
  right: calc(var(--u) * 1);
  width: calc(var(--u) * 19.4);
  height: calc(var(--u) * 19.4);
  border: 0;
  border-radius: 50%;
  box-sizing: border-box;
  background: radial-gradient(circle at 50% 40%, #46d047 0%, #2fbf37 75%, #27b130 100%);
  box-shadow: 0 0 calc(var(--u) * 4) rgba(46, 190, 60, 0.55);
  color: #fff;
  font-size: calc(var(--u) * 12);
  font-weight: 900;
  line-height: calc(var(--u) * 19.4);
  text-align: center;
}

.review-proof-copy {
  flex: 1;
  min-width: 0;
  margin: 0 calc(var(--u) * 3.9) 0 calc(var(--u) * 7.8);
  padding: calc(var(--u) * 0.38) 0 0 calc(var(--u) * 8.2);
  border-left: calc(var(--u) * 1) solid #e3eaf3;
}

.review-proof-copy p {
  margin: 0;
  color: #000;
  font-size: calc(var(--u) * 14.3);
  font-weight: 800;
  line-height: calc(var(--u) * 19);
}

.review-progress {
  display: flex;
  align-items: center;
  margin: calc(var(--u) * 10.3) calc(var(--u) * 9.5) 0 calc(var(--u) * 13.8);
}

.review-progress span {
  flex-shrink: 0;
  width: calc(var(--u) * 12.7);
  height: calc(var(--u) * 12.7);
  border: calc(var(--u) * 2.3) solid #c9cdd2;
  border-radius: 50%;
  box-sizing: border-box;
  background: #fff;
}

.review-progress span.is-on {
  width: calc(var(--u) * 13.9);
  height: calc(var(--u) * 13.9);
  border-color: #0a4cf5;
  background: radial-gradient(circle, #0a4cf5 0 calc(var(--u) * 2.7), #fff calc(var(--u) * 3.1));
  box-shadow: none;
}

.review-progress i {
  flex: 1.108;
  height: calc(var(--u) * 3);
  background: linear-gradient(90deg, #0a4cf5 0 47.8%, #cbced2 47.8%);
}

.review-progress i:last-of-type {
  flex: 1;
  background: #cbced2;
}

.review-progress-labels {
  display: flex;
  justify-content: space-between;
  margin-top: calc(var(--u) * 1.07);
  color: #a3a5aa;
  font-size: calc(var(--u) * 11);
  line-height: calc(var(--u) * 14);
}

.review-progress-labels em {
  color: #1340dd;
  font-style: normal;
  font-weight: 800;
}

.page-review .review-tips {
  box-sizing: border-box;
  margin: 0 0 calc(var(--u) * 12.07);
  padding: calc(var(--u) * 6.91) calc(var(--u) * 14) calc(var(--u) * 9.08);
  border: calc(var(--u) * 1) solid rgba(255, 255, 255, 0.92);
  border-radius: calc(var(--u) * 12);
  background: linear-gradient(180deg, #f3f9fe 0%, #f4f7fd 60%, #f6fafd 100%);
  box-shadow: 0 calc(var(--u) * 1) calc(var(--u) * 2) rgba(66, 112, 214, 0.05);
}

.page-review .wait-tips h3 {
  gap: calc(var(--u) * 8.5);
  height: calc(var(--u) * 20);
  margin: 0 0 calc(var(--u) * 3.05);
  color: #1239e0;
  font-size: calc(var(--u) * 14.5);
  font-weight: 800;
  line-height: calc(var(--u) * 20);
}

.page-review .wait-tips h3 img {
  width: calc(var(--u) * 19.3);
  height: calc(var(--u) * 19.3);
  margin: calc(var(--u) * 0.74) calc(var(--u) * -0.4) 0 calc(var(--u) * 0.4);
}

.page-review .wait-tips li {
  padding: 0 0 0 calc(var(--u) * 21.5);
  color: #000;
  font-size: calc(var(--u) * 12.25);
  font-weight: 500;
  line-height: calc(var(--u) * 20.5);
}

.page-review .wait-tips li::before {
  left: calc(var(--u) * 4.6);
  top: calc(var(--u) * 6.25);
  width: calc(var(--u) * 8);
  height: calc(var(--u) * 8);
  border: calc(var(--u) * 2.3) solid #0e34f2;
}

.page-review .review-cs {
  box-sizing: border-box;
  gap: 0;
  height: calc(var(--u) * 39.72);
  margin: 0 calc(var(--u) * 2.5) 0 calc(var(--u) * 1.04);
  padding-left: calc(var(--u) * 5.6);
  border: calc(var(--u) * 0.92) solid #0d27c9;
  border-radius: calc(var(--u) * 999);
  background: linear-gradient(180deg, #e0f3ff 0, #dbecfd calc(var(--u) * 1.4), #e6f2fc calc(var(--u) * 2.8), #f1f7fe calc(var(--u) * 4.2), #fbfdff calc(var(--u) * 5.6), #fafbfe 100%);
  box-shadow:
    0 calc(var(--u) * 6) calc(var(--u) * 7) calc(var(--u) * -3) rgba(40, 110, 245, 0.65),
    0 0 calc(var(--u) * 10) calc(var(--u) * 3) rgba(255, 255, 255, 0.95);
  color: #0f2bd0;
  font-size: calc(var(--u) * 15);
  font-weight: 800;
}

.page-review .review-cs img {
  width: calc(var(--u) * 19.35);
  height: calc(var(--u) * 16.2);
  margin: calc(var(--u) * -1.42) calc(var(--u) * 6.14) 0 calc(var(--u) * -0.84);
}

.page-review .review-cs span {
  box-sizing: border-box;
  width: calc(var(--u) * 7.2);
  height: calc(var(--u) * 7.2);
  margin-left: calc(var(--u) * 13);
  border-top: calc(var(--u) * 2.6) solid #0f2bd0;
  border-right: calc(var(--u) * 2.6) solid #0f2bd0;
  font-size: 0;
  transform: rotate(45deg);
}

.receipt-nudge {
  position: relative;
  flex-shrink: 0;
  box-sizing: border-box;
  margin: 0 calc(var(--u) * -5.97) calc(var(--u) * 11.08) calc(var(--u) * -5.24);
  padding: calc(var(--u) * 96.84) calc(var(--u) * 6.37) calc(var(--u) * 0.7) calc(var(--u) * 5.63);
  border-radius: calc(var(--u) * 16);
  background: linear-gradient(180deg, rgba(90, 168, 252, 0) 0, rgba(90, 168, 252, 0) calc(var(--u) * 99), #5aa8fc calc(var(--u) * 100), #6bb1fb calc(var(--u) * 103.5), #85bdfc calc(var(--u) * 117.3), #a5cafd calc(var(--u) * 135.8), #b2d2fb calc(var(--u) * 154.2), #c6dffd calc(var(--u) * 172.7), #d9e7fe calc(var(--u) * 191.2), #e4effe calc(var(--u) * 205), #e7f3ff 100%);
  box-shadow:
    0 calc(var(--u) * -1) calc(var(--u) * 5) calc(var(--u) * 0.8) rgba(255, 255, 255, 0.75),
    0 calc(var(--u) * 8) calc(var(--u) * 13) calc(var(--u) * -3) rgba(20, 120, 255, 0.55);
  overflow: hidden;
}

.receipt-nudge-hero {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: calc(var(--u) * 103.44);
  background: url('/cashier/receipt-hero-bg.png') calc(var(--u) * -0.14) top / calc(var(--u) * 372.68) 100% no-repeat;
}

.receipt-nudge-title {
  position: absolute;
  inset: 0;
}

.receipt-nudge-title p {
  position: absolute;
  margin: 0;
  color: #fff;
  font-family: "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Microsoft YaHei", sans-serif;
  font-size: calc(var(--u) * 22.3);
  font-weight: 900;
  line-height: calc(var(--u) * 26);
  letter-spacing: 0;
  white-space: nowrap;
  transform: skewX(-7deg);
  text-shadow: 0 calc(var(--u) * 1.5) calc(var(--u) * 2.5) rgba(8, 44, 150, 0.45);
}

.receipt-nudge-title p:first-child {
  left: calc(var(--u) * 138.07);
  top: calc(var(--u) * 11.08);
  color: transparent;
  background: linear-gradient(180deg, #9edcff 0, #9edcff calc(var(--u) * 3.2), #d6f2ff calc(var(--u) * 5.2), #fff calc(var(--u) * 6.8), #fff 100%);
  -webkit-background-clip: text;
  background-clip: text;
  text-shadow: none;
  filter:
    drop-shadow(0 calc(var(--u) * 1.4) 0 #0a2fd6)
    drop-shadow(0 calc(var(--u) * 1.4) calc(var(--u) * 2) rgba(0, 40, 220, 0.9));
}

.receipt-nudge-title .receipt-nudge-fast {
  left: calc(var(--u) * 168);
  top: calc(var(--u) * 40.68);
  font-size: calc(var(--u) * 35.5);
  line-height: calc(var(--u) * 40);
  text-shadow: none;
}

.receipt-nudge-fast span {
  position: relative;
  display: inline-block;
  color: #fefa04;
  filter:
    drop-shadow(0 0 calc(var(--u) * 0.35) rgba(10, 40, 140, 0.7))
    drop-shadow(0 calc(var(--u) * 2.2) 0 #0426cc)
    drop-shadow(0 calc(var(--u) * 1.6) calc(var(--u) * 2.2) rgba(0, 42, 212, 0.9));
}

.receipt-swoosh {
  display: none;
}

.receipt-nudge-panel {
  position: relative;
  z-index: 1;
  box-sizing: border-box;
  height: calc(var(--u) * 135.9);
  padding: calc(var(--u) * 5.56) calc(var(--u) * 14.7) 0;
  border: calc(var(--u) * 1) solid rgba(255, 255, 255, 0.85);
  border-top: 0;
  border-radius: calc(var(--u) * 13);
  background: linear-gradient(180deg, rgba(228, 240, 253, 0) 0, rgba(228, 240, 253, 0.85) calc(var(--u) * 6), #e6f1fe calc(var(--u) * 8), #eef6ff calc(var(--u) * 14), #f3f9ff calc(var(--u) * 40), #f6fafc 100%);
}

.receipt-mail-row {
  display: flex;
  align-items: center;
  box-sizing: border-box;
  height: calc(var(--u) * 25.86);
  margin: 0 calc(var(--u) * -1.4) calc(var(--u) * 9.7);
  padding: 0 calc(var(--u) * 13.9) 0 calc(var(--u) * 10.5);
  border: calc(var(--u) * 1) solid #e1e8f8;
  border-radius: calc(var(--u) * 6);
  background: #e9f3fd;
  box-shadow: none;
}

.receipt-mail-ico {
  display: flex;
  flex-shrink: 0;
}

.receipt-mail-ico svg {
  width: calc(var(--u) * 22.6);
  height: calc(var(--u) * 22.6);
  stroke: #1438d0;
  stroke-width: 1.45;
  transform: scaleY(1.17);
}

.receipt-mail-label {
  flex-shrink: 0;
  margin-left: calc(var(--u) * 8.3);
  color: #111428;
  font-size: calc(var(--u) * 12.3);
  font-weight: 600;
}

.receipt-mail-split {
  flex-shrink: 0;
  width: calc(var(--u) * 1);
  height: calc(var(--u) * 11.5);
  margin: 0 calc(var(--u) * 14.8) 0 calc(var(--u) * 14);
  background: #c9d3e3;
}

.receipt-mail-row strong {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: #0d0f2c;
  font-size: calc(var(--u) * 11.6);
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.receipt-mail-row button {
  flex-shrink: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: #1235d4;
  font-size: calc(var(--u) * 12);
  font-weight: 700;
  cursor: pointer;
}

.receipt-nudge-actions {
  display: grid;
  grid-template-columns: 167.5fr 153.4fr;
  gap: calc(var(--u) * 11);
  margin: 0 calc(var(--u) * -1.55);
}

.receipt-open,
.receipt-sent {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  box-sizing: border-box;
  height: calc(var(--u) * 35.56);
  font-weight: 500;
  cursor: pointer;
}

.receipt-open {
  padding: 0 0 0 calc(var(--u) * 24.4);
  border: calc(var(--u) * 1.5) solid #1a2cc4;
  border-radius: calc(var(--u) * 9);
  background: linear-gradient(180deg, #fafbfe 0%, #f6f8fd 100%);
  color: #0d2fd6;
  font-size: calc(var(--u) * 13.25);
  line-height: calc(var(--u) * 14.3);
  text-align: center;
}

.receipt-open svg {
  flex-shrink: 0;
  width: calc(var(--u) * 13.9);
  height: calc(var(--u) * 21.75);
  margin: calc(var(--u) * -3.8) 0 0 calc(var(--u) * 1.19);
  stroke: #1733e0;
  stroke-width: 2.9;
}

.receipt-open span {
  margin-left: calc(var(--u) * 15.16);
}

.receipt-sent {
  padding: 0 0 0 calc(var(--u) * 21.9);
  border: 0;
  border-radius: calc(var(--u) * 10);
  background: linear-gradient(180deg, #0675ff 0%, #0462fe 22%, #004ffa 50%, #0240fa 78%, #0532fb 100%);
  box-shadow: inset 0 calc(var(--u) * 1) 0 rgba(255, 255, 255, 0.22), 0 calc(var(--u) * 3) calc(var(--u) * 7) rgba(10, 70, 230, 0.25);
  color: #fff;
  font-size: calc(var(--u) * 15.05);
  line-height: 1;
}

.receipt-sent svg {
  flex-shrink: 0;
  width: calc(var(--u) * 19.9);
  height: calc(var(--u) * 19.9);
  margin-right: calc(var(--u) * 4.8);
}

.receipt-tutorial {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: flex-start;
  box-sizing: border-box;
  width: 100%;
  height: calc(var(--u) * 36.9);
  margin: calc(var(--u) * 12.7) 0 0 calc(var(--u) * 0.2);
  padding: 0 0 0 calc(var(--u) * 93.5);
  border: 0;
  border-radius: calc(var(--u) * 999);
  background:
    linear-gradient(90deg, rgba(255, 185, 80, 0.85) 0, rgba(255, 160, 40, 0.35) calc(var(--u) * 6), rgba(255, 150, 30, 0) calc(var(--u) * 16), rgba(255, 150, 30, 0) calc(100% - calc(var(--u) * 16)), rgba(255, 160, 40, 0.35) calc(100% - calc(var(--u) * 6)), rgba(255, 185, 80, 0.85) 100%),
    radial-gradient(16% 30% at 42% 0, rgba(255, 240, 190, 0.8), rgba(255, 240, 190, 0) 100%),
    radial-gradient(14% 22% at 72% 0, rgba(255, 245, 200, 0.85), rgba(255, 245, 200, 0) 100%),
    radial-gradient(7% 30% at 95% 0, rgba(255, 245, 210, 0.8), rgba(255, 245, 210, 0) 100%),
    radial-gradient(16% 18% at 40% 100%, rgba(255, 215, 110, 1), rgba(255, 170, 40, 0) 100%),
    radial-gradient(12% 18% at 72% 100%, rgba(255, 215, 110, 1), rgba(255, 170, 40, 0) 100%),
    radial-gradient(26% 14% at 56% 100%, rgba(255, 190, 70, 0.6), rgba(255, 170, 40, 0) 100%),
    linear-gradient(180deg, #ffc576 0%, #fdb25c 6%, #fb9e3c 12.5%, #fe7c02 22%, #fe7100 48%, #fd5c00 80%, #fd5500 88%, #fe5000 100%);
  box-shadow:
    0 calc(var(--u) * -0.5) calc(var(--u) * 1.4) calc(var(--u) * 0.4) rgba(255, 228, 165, 1),
    0 calc(var(--u) * 1.2) calc(var(--u) * 1) rgba(255, 160, 100, 0.95),
    0 calc(var(--u) * 5) calc(var(--u) * 6) rgba(120, 70, 60, 0.6);
  color: #fff;
  font-size: calc(var(--u) * 18.2);
  font-weight: 600;
  letter-spacing: 0;
  text-shadow: 0 calc(var(--u) * 0.6) calc(var(--u) * 1) rgba(190, 60, 0, 0.45);
  cursor: pointer;
}

.receipt-tutorial > svg {
  flex-shrink: 0;
  width: calc(var(--u) * 27.57);
  height: calc(var(--u) * 21.2);
  margin: calc(var(--u) * -0.46) calc(var(--u) * 17.44) 0 calc(var(--u) * -0.36);
  filter: drop-shadow(0 calc(var(--u) * 0.6) calc(var(--u) * 1) rgba(190, 60, 0, 0.45));
}

.receipt-tutorial-go {
  display: flex;
  align-items: center;
  justify-content: center;
  width: calc(var(--u) * 20.8);
  height: calc(var(--u) * 20.8);
  margin-left: calc(var(--u) * 11.1);
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 calc(var(--u) * 0.6) calc(var(--u) * 1) rgba(190, 60, 0, 0.45);
}

.receipt-tutorial-go svg {
  width: calc(var(--u) * 14);
  height: calc(var(--u) * 14);
  stroke: #e8501a;
  stroke-width: 3.6;
}

.receipt-tutorial-card {
  position: relative;
  width: min(360px, 100%);
  padding: 22px 18px 16px;
  border-radius: 16px;
  background: #fff;
}

.receipt-tutorial-close {
  position: absolute;
  top: 8px;
  right: 10px;
  border: 0;
  background: transparent;
  color: #98a2b3;
  font-size: 24px;
  line-height: 1;
  cursor: pointer;
}

.receipt-tutorial-card h3 {
  margin: 0 0 12px;
  font-size: 17px;
  text-align: center;
}

.receipt-tutorial-card ol {
  margin: 0;
  padding-left: 20px;
  color: #344054;
  font-size: 14px;
  line-height: 1.65;
}

.receipt-tutorial-ok {
  width: 100%;
  height: 42px;
  margin-top: 14px;
  border: 0;
  border-radius: 21px;
  background: #1677ff;
  color: #fff;
  font-size: 15px;
  font-weight: 750;
  cursor: pointer;
}

.review-cs {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 46px;
  margin-top: 8px;
  border: 1px solid #91caff;
  border-radius: 24px;
  background: #fff;
  color: #1677ff;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
}

.review-cs img {
  width: 20px;
  height: 20px;
}

.review-cs span {
  font-size: 18px;
  font-weight: 400;
}

.copy-link,
.copy-val,
.cta,
.text-link,
.foot-cancel,
.foot-ok,
.intro-ok,
.remind-no,
.remind-yes,
.upload-box,
.fast-bar button {
  border: 0;
  cursor: pointer;
  background: transparent;
}

.copy-link {
  margin-left: 6px;
  color: #1677ff;
  font-size: 12px;
}

.rules {
  background: #fff1f0;
  border: 1px solid #ffccc7;
  border-radius: 8px;
  padding: 6px 10px;
  color: #cf1322;
  font-size: 11px;
  line-height: 1.45;
  margin-bottom: 8px;
  flex-shrink: 0;
}

.rules p { margin: 0; }

.info-card,
.name-panel {
  background: #fff;
  border-radius: 12px;
  padding: 8px 12px;
  margin-bottom: 8px;
}

.page-pay .info-card {
  flex-shrink: 0;
}

.page-pay .upload-card {
  flex: 0 0 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  margin-bottom: 0;
  overflow: hidden;
}

.name-panel {
  padding: 14px;
}

.step-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 650;
  margin-bottom: 4px;
}

.step-no {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #52c41a;
  color: #fff;
  font-size: 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.kv {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 7px 0;
  border-bottom: 1px solid #f5f5f5;
  font-size: 13px;
  color: #8a8f99;
}

.kv:last-of-type { border-bottom: 0; }

.kv strong {
  color: #111;
  text-align: right;
  word-break: break-all;
}

.card-no {
  font-size: 15px;
  letter-spacing: 0.03em;
  font-variant-numeric: tabular-nums;
}

.copy-val {
  display: flex;
  align-items: center;
  gap: 6px;
}

.copy-val em {
  font-style: normal;
  flex-shrink: 0;
  font-size: 12px;
  color: #1677ff;
}

.cta {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 46px;
  margin-top: 8px;
  border-radius: 8px;
  background: #1677ff;
  color: #fff;
  font-size: 16px;
  font-weight: 650;
  text-decoration: none;
  box-sizing: border-box;
}

.cta:disabled,
.cta.is-disabled,
.foot-ok:disabled,
.foot-cancel:disabled,
.upload-box:disabled,
.fast-bar button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
  pointer-events: none;
}

.pay-tip {
  margin: 6px 0 0;
  padding: 5px 8px;
  text-align: center;
  color: #cf1322;
  font-size: 11px;
  background: #fff1f0;
  border-radius: 6px;
}

.upload-box {
  width: 100%;
  flex: 0 0 auto;
  min-height: 72px;
  max-height: 88px;
  border: 1px dashed #91caff;
  border-radius: 10px;
  background: #f7fbff;
  color: #1677ff;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  font-size: 13px;
  overflow: hidden;
}

.upload-box.has-preview {
  max-height: 220px;
  min-height: 0;
  padding: 8px;
}

.upload-preview {
  display: block;
  width: auto;
  height: auto;
  max-width: 100%;
  max-height: 200px;
  object-fit: contain;
  object-position: center;
}

.proof-echo {
  display: block;
  width: min(100%, 280px);
  max-height: 280px;
  margin: 16px auto 0;
  object-fit: contain;
  border-radius: 8px;
  background: #fff;
}

.reupload-hint {
  margin: 6px 0 0;
  text-align: center;
  font-size: 11px;
  color: #8a8f99;
}

.proof-picks {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 8px;
}

.proof-pick {
  position: relative;
  width: 76px;
  height: 76px;
}

.proof-pick img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 10px;
  border: 1px solid #d6e8ff;
  display: block;
  background: #fff;
}

.proof-pick-x {
  position: absolute;
  top: -6px;
  right: -6px;
  width: 22px;
  height: 22px;
  border: none;
  border-radius: 50%;
  background: #ff4d4f;
  color: #fff;
  font-size: 14px;
  line-height: 20px;
  padding: 0;
  cursor: pointer;
}

.proof-pick-add {
  width: 76px;
  height: 76px;
  border: 1px dashed #91caff;
  border-radius: 10px;
  background: #f4f9ff;
  color: #1677ff;
  font-size: 28px;
  line-height: 1;
  cursor: pointer;
}

.proof-pick-add:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.proof-strip {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
  margin-bottom: 8px;
  padding: 8px;
  background: #f6ffed;
  border: 1px solid #b7eb8f;
  border-radius: 10px;
}

.proof-strip .proof-picks {
  margin-top: 0;
}

.proof-echo-sm {
  width: 48px;
  height: 48px;
  object-fit: cover;
  border-radius: 6px;
  background: #fff;
  flex-shrink: 0;
}

.proof-strip p {
  flex: 1;
  margin: 0;
  font-size: 12px;
  color: #389e0d;
  line-height: 1.4;
}

.pay-dock {
  flex-shrink: 0;
  padding: 8px 12px calc(8px + env(safe-area-inset-bottom));
  background: #fff;
  box-shadow: 0 -4px 16px rgba(0, 0, 0, 0.06);
}

.fast-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #fff7e6;
  border: 1px solid #ffd591;
  border-radius: 10px;
  padding: 8px;
  margin-bottom: 8px;
}

.fast-badge-img {
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  display: block;
}

.fast-copy {
  flex: 1;
  min-width: 0;
  color: #111;
  line-height: 1.45;
}

.fast-copy strong,
.fast-copy span {
  display: block;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: clip;
}

.fast-copy strong {
  font-size: 12px;
  font-weight: 700;
}

.fast-copy span {
  font-size: 11px;
  font-weight: 400;
}

.fast-actions {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-width: 88px;
}

.fast-count {
  font-size: 16px;
  font-weight: 800;
  color: #fa541c;
  font-variant-numeric: tabular-nums;
  line-height: 1;
  letter-spacing: 0.04em;
}

.fast-bar button {
  flex-shrink: 0;
  background: #1677ff;
  color: #fff;
  border-radius: 8px;
  padding: 7px 8px;
  font-size: 11px;
  font-weight: 650;
  white-space: nowrap;
}

.field-label {
  display: block;
  margin-bottom: 8px;
  font-size: 13px;
  color: #8a8f99;
}

.name-value {
  margin: 0 0 12px;
  font-size: 22px;
  font-weight: 700;
}

.name-input {
  width: 100%;
  height: 48px;
  border: 1px solid #d9d9d9;
  border-radius: 8px;
  padding: 0 12px;
  font-size: 16px;
  box-sizing: border-box;
}

.name-input:focus {
  outline: none;
  border-color: #1677ff;
}

.text-link {
  display: block;
  width: 100%;
  margin-top: 8px;
  color: #1677ff;
  font-size: 13px;
  text-align: center;
}

.foot-bar {
  display: flex;
  gap: 10px;
  padding: 0;
  background: transparent;
  box-shadow: none;
}

.foot-cancel {
  flex: 0 0 108px;
  height: 46px;
  border-radius: 10px;
  border: 1.5px solid #ff4d4f !important;
  color: #ff4d4f;
  background: #fff;
  font-size: 15px;
  font-weight: 650;
}

.foot-ok {
  flex: 1;
  height: 46px;
  border-radius: 10px;
  background: #1677ff;
  color: #fff;
  font-size: 15px;
  font-weight: 700;
}

.foot-wait {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 46px;
  border-radius: 10px;
  background: #f8fafc;
  color: #334155;
  font-size: 14px;
  font-weight: 650;
}

.match-wait-note {
  margin: 8px 0 0;
  color: #334155;
  font-size: 13px;
  line-height: 1.5;
}

.overlay {
  position: fixed;
  inset: 0;
  z-index: 40;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  justify-content: center;
  align-items: center;
}

.overlay-intro {
  padding: 10px 10px max(12px, env(safe-area-inset-bottom));
}

.overlay-remind {
  padding: 24px 16px;
  align-items: center;
  background: rgba(0, 0, 0, 0.62);
}

.overlay-pay-remind {
  z-index: 46;
}

.overlay-receipt-pop {
  padding: 16px 0;
  overflow: hidden;
}

.receipt-pop {
  position: relative;
  flex-shrink: 0;
  container-type: inline-size;
  width: min(calc((100vw - 48px) / 0.8), 475px);
  aspect-ratio: 1024 / 682;
}

.receipt-pop-art {
  display: block;
  width: 100%;
  height: 100%;
  pointer-events: none;
  user-select: none;
}

.receipt-pop-hit {
  position: absolute;
  padding: 0;
  border: 0;
  border-radius: 2cqw;
  background: transparent;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.receipt-pop-hit:active {
  background: rgba(255, 255, 255, 0.16);
}

.receipt-pop-close {
  left: 82%;
  top: 5%;
  width: 7.5%;
  height: 11%;
  border-radius: 50%;
}

.receipt-pop-open {
  left: 13.7%;
  top: 50.1%;
  width: 35.6%;
  height: 14.1%;
}

.receipt-pop-sent {
  left: 50.8%;
  top: 50.1%;
  width: 35.6%;
  height: 14.1%;
}

.receipt-pop-tutorial {
  left: 13.4%;
  top: 68.6%;
  width: 73.3%;
  height: 11.7%;
  border-radius: 6cqw;
}

.receipt-pop-mail {
  position: absolute;
  left: 21.7%;
  top: 37.7%;
  width: 63.5%;
  height: 7.9%;
  display: flex;
  align-items: center;
  gap: 2.3cqw;
  padding: 0 2cqw 0 1cqw;
  box-sizing: border-box;
  font-family: "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", sans-serif;
}

.receipt-pop-mail span {
  flex-shrink: 0;
  color: #1f2a44;
  font-size: 3.05cqw;
  font-weight: 500;
}

.receipt-pop-mail i {
  flex-shrink: 0;
  width: 1.5px;
  height: 3.4cqw;
  background: #2b3245;
}

.receipt-pop-mail strong {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: #111827;
  font-size: 2.95cqw;
  font-weight: 800;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.receipt-pop-mail button {
  flex-shrink: 0;
  padding: 1cqw 0 1cqw 2cqw;
  border: 0;
  background: transparent;
  color: #1b5cff;
  font-size: 3.05cqw;
  font-weight: 600;
  cursor: pointer;
}

.cancel-card {
  position: relative;
  width: min(340px, 88%);
  max-height: 100%;
}

.cancel-frame {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  pointer-events: none;
  user-select: none;
}

.cancel-frame img {
  display: block;
  width: 100%;
  height: auto;
  flex-shrink: 0;
}

.cancel-frame-mid {
  flex: 1;
  margin: -1px 0;
  background: url('/cashier/cancel-dialog-mid.png') center / 100% 100% no-repeat;
}

.cancel-close-wrap {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 2;
  aspect-ratio: 765 / 320;
  pointer-events: none;
}

.cancel-close {
  position: absolute;
  top: 28%;
  right: 4%;
  width: 11%;
  height: 24%;
  border: 0;
  background: transparent;
  cursor: pointer;
  pointer-events: auto;
}

.cancel-body {
  position: relative;
  z-index: 1;
  padding: 22% 7.5% calc(8% + 14px);
  display: flex;
  flex-direction: column;
  align-items: center;
}

.cancel-body > * {
  flex-shrink: 0;
}

.cancel-body h3 {
  margin: 0;
  font-size: 18px;
  line-height: 1.15;
  font-weight: 800;
  color: #10243f;
  letter-spacing: 1px;
}

.cancel-lead {
  margin: 1px 0 0;
  font-size: 13px;
  line-height: 1.2;
  font-weight: 700;
  color: #10243f;
}

.cancel-reasons {
  width: 100%;
  margin-top: 6px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.cancel-reason-item {
  width: 100%;
  min-height: 24px;
  padding: 2px 10px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  border: 0;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.96);
  color: #1e293b;
  font-size: 12px;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
}

.cancel-reason-item.is-on {
  background: #d7ebff;
}

.cancel-radio {
  flex-shrink: 0;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 1.5px solid #c5d4e8;
  background: #fff;
}

.cancel-reason-item.is-on .cancel-radio {
  border-color: #1677ff;
  background: #1677ff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath fill='none' stroke='%23fff' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round' d='M3.5 8.2l3 3 6-6.5'/%3E%3C/svg%3E") center / 12px 12px no-repeat;
}

.cancel-warn {
  width: 100%;
  margin-top: 6px;
  padding: 6px 8px;
  display: flex;
  align-items: center;
  gap: 6px;
  border-radius: 12px;
  background: #fff6df;
}

.cancel-warn-ico {
  flex-shrink: 0;
  width: 22px;
  height: 22px;
  margin-top: 1px;
  border-radius: 50%;
  background: #f68b1f;
  color: #fff;
  font-size: 15px;
  font-weight: 900;
  line-height: 22px;
  text-align: center;
}

.cancel-warn .cancel-warn-ico {
  width: 18px;
  height: 18px;
  margin-top: 0;
  font-size: 12px;
  line-height: 18px;
}

.cancel-warn p {
  margin: 0;
  font-size: 12px;
  font-weight: 700;
  line-height: 1.45;
  color: #10243f;
}

.cancel-actions {
  width: 100%;
  margin-top: 6px;
  display: flex;
  gap: 12px;
}

.cancel-keep,
.cancel-sure {
  flex: 1;
  height: 32px;
  border-radius: 22px;
  font-size: 14px;
  font-weight: 800;
  cursor: pointer;
}

.cancel-keep {
  border: 1.5px solid #8fbdf7;
  background: linear-gradient(180deg, #ffffff 0%, #eef5ff 100%);
  color: #1677ff;
}

.cancel-sure {
  border: 0;
  background: linear-gradient(90deg, #1677ff 0%, #1250e8 100%);
  color: #fff;
}

.cancel-sure:disabled {
  opacity: 0.7;
}

.overlay-expire {
  padding: 36px 16px 24px;
  align-items: center;
}

.expire-warn-card {
  position: relative;
  width: min(372px, 100%);
  flex: 0 0 auto;
  align-self: center;
  margin-top: 34px;
  padding: 10px;
  border-radius: 32px;
  background: linear-gradient(180deg, #8fd4ff 0%, #4aa8ff 38%, #2b86f0 100%);
  box-shadow:
    0 0 0 4px rgba(186, 226, 255, 0.7),
    0 20px 40px rgba(12, 62, 150, 0.34),
    inset 0 2px 0 rgba(255, 255, 255, 0.55),
    inset 0 -3px 0 rgba(20, 90, 190, 0.28);
}

.expire-warn-card::before {
  content: '';
  position: absolute;
  inset: 10px;
  border-radius: 24px;
  background: linear-gradient(180deg, #d7efff 0%, #f4fbff 28%, #eef7ff 100%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.95);
  pointer-events: none;
}

.expire-warn-card::after {
  content: '';
  position: absolute;
  left: 18px;
  right: 18px;
  top: 12px;
  height: 86px;
  border-radius: 22px 22px 46% 46%;
  background: linear-gradient(180deg, rgba(74, 168, 255, 0.38), rgba(74, 168, 255, 0));
  pointer-events: none;
}

.expire-warn-clock {
  position: absolute;
  top: -52px;
  left: 50%;
  z-index: 2;
  transform: translateX(-50%);
  filter: drop-shadow(0 10px 12px rgba(16, 78, 176, 0.32));
  pointer-events: none;
}

.expire-warn-close {
  position: absolute;
  top: 22px;
  right: 22px;
  z-index: 3;
  width: 28px;
  height: 28px;
  border: 0;
  padding: 0;
  display: grid;
  place-items: center;
  background: transparent;
  color: #3d5f86;
  cursor: pointer;
}

.expire-warn-body {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 50px 14px 16px;
}

.expire-warn-body h3 {
  position: relative;
  margin: 0 0 16px;
  font-size: 30px;
  font-weight: 900;
  line-height: 1.15;
  color: #1450e0;
  letter-spacing: 1px;
  text-shadow: 0 1px 0 rgba(255, 255, 255, 0.85);
}

.expire-warn-spark {
  position: absolute;
  top: 8px;
  width: 10px;
  height: 10px;
  background: #fff;
  clip-path: polygon(50% 0, 62% 38%, 100% 50%, 62% 62%, 50% 100%, 38% 62%, 0 50%, 38% 38%);
  filter: drop-shadow(0 0 4px rgba(255, 255, 255, 0.9));
}

.expire-warn-spark.is-left { left: -18px; }
.expire-warn-spark.is-right { right: -18px; top: 2px; width: 12px; height: 12px; }

.expire-warn-box {
  position: relative;
  width: 100%;
  box-sizing: border-box;
  overflow: hidden;
  padding: 16px 16px 18px;
  display: flex;
  align-items: center;
  gap: 12px;
  border-radius: 22px;
  background: linear-gradient(180deg, #fff8dc 0%, #ffe7a0 58%, #ffd56a 100%);
  border: 1.5px solid #f3c85a;
  box-shadow: 0 8px 16px rgba(214, 150, 20, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.85);
}

.expire-warn-box::after {
  content: '';
  position: absolute;
  left: 22%;
  right: 6%;
  bottom: -10px;
  height: 26px;
  border-radius: 50%;
  background: linear-gradient(180deg, rgba(255, 244, 196, 0.95), rgba(255, 214, 96, 0.35));
  pointer-events: none;
}

.expire-warn-ico {
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #ffb14a, #ff7a12 70%);
  color: #fff;
  font-size: 22px;
  font-weight: 900;
  line-height: 36px;
  text-align: center;
  box-shadow: 0 3px 6px rgba(214, 96, 8, 0.28);
}

.expire-warn-split {
  flex-shrink: 0;
  width: 1px;
  height: 34px;
  background: linear-gradient(180deg, transparent, #e0a63a, transparent);
}

.expire-warn-box p {
  margin: 0;
  flex: 1;
  min-width: 0;
  font-size: 15px;
  font-weight: 800;
  line-height: 1.45;
  color: #16325c;
  text-align: center;
}

.expire-warn-line {
  white-space: nowrap;
}

.expire-warn-box em {
  font-style: normal;
  color: #ef1d1d;
  font-size: 20px;
  font-weight: 900;
}

.expire-warn-actions {
  width: 100%;
  margin-top: 16px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.expire-warn-ghost,
.expire-warn-go {
  height: 44px;
  flex: 1 1 0;
  min-width: 0;
  border-radius: 22px;
  font-size: 15px;
  font-weight: 800;
  cursor: pointer;
  padding: 0 6px;
  white-space: nowrap;
}

.expire-warn-ghost {
  border: 1.5px solid #8cbcff;
  background: linear-gradient(180deg, #ffffff 0%, #f4f9ff 100%);
  color: #1a5fe0;
  box-shadow: 0 4px 10px rgba(47, 123, 255, 0.14), inset 0 1px 0 #fff;
}

.expire-warn-go {
  flex: 1.2 1 0;
  border: 0;
  background: linear-gradient(180deg, #4aa0ff 0%, #1d6fff 58%, #1558e6 100%);
  color: #fff;
  box-shadow: 0 8px 16px rgba(29, 111, 255, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.45);
}

.expire-warn-ghost:disabled {
  opacity: 0.7;
}

.expire-warn-actions.is-two .expire-warn-ghost {
  flex: 1 1 0;
}

.pending-order-card {
  position: relative;
  width: min(460px, 100%);
}

.pending-order-bg {
  display: block;
  width: 100%;
  height: auto;
  pointer-events: none;
  user-select: none;
}

.pending-order-body {
  position: absolute;
  top: 31%;
  left: 8%;
  right: 8%;
  bottom: 8%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.pending-order-body h3 {
  margin: 0;
  font-size: 18px;
  font-weight: 900;
  line-height: 1.25;
  text-align: center;
  color: #10243f;
  letter-spacing: 1px;
}

.pending-order-body p {
  margin: 6px 0 0;
  font-size: 13px;
  font-weight: 800;
  line-height: 1.4;
  text-align: center;
  color: #10243f;
}

.pending-order-body em {
  font-style: normal;
  color: #f07a12;
  font-weight: 900;
  font-size: 16px;
}

.pending-order-actions {
  width: 100%;
  margin-top: 8px;
  display: flex;
  gap: 10px;
}

.pending-order-go,
.pending-order-cancel {
  flex: 1;
  height: 36px;
  border-radius: 12px;
  font-size: 15px;
  font-weight: 800;
  cursor: pointer;
}

.pending-order-go {
  border: 1.5px solid #3b82f6;
  background: #fff;
  color: #1677ff;
}

.pending-order-go.is-only {
  border: 0;
  background: #1677ff;
  color: #fff;
}

.pending-order-cancel {
  border: 0;
  background: #1677ff;
  color: #fff;
}

.pending-order-cancel:disabled {
  opacity: 0.7;
}

@media (max-width: 360px) {
  .cancel-card { width: min(320px, 92%); }
  .expire-warn-card { width: min(340px, 100%); }
  .expire-warn-body { padding: 46px 10px 14px; }
  .expire-warn-body h3 { font-size: 24px; }
  .expire-warn-box p { font-size: 13px; }
  .expire-warn-box em { font-size: 18px; }
  .expire-warn-ghost,
  .expire-warn-go { height: 40px; font-size: 13px; }
  .pending-order-body h3 { font-size: 16px; }
  .pending-order-body p { font-size: 12px; }
  .pending-order-body em { font-size: 14px; }
  .pending-order-go,
  .pending-order-cancel { height: 32px; font-size: 14px; }
}

.intro-dialog {
  position: relative;
  width: min(100%, 400px);
  max-height: calc(100% - 8px);
  overflow: hidden;
  background: transparent;
  border-radius: 16px;
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.2);
}

.intro-sample {
  display: block;
  width: 100%;
  height: auto;
  max-height: calc(100svh - 24px);
  object-fit: contain;
  object-position: center top;
  background: #8a8a8a;
}

.intro-close {
  position: absolute;
  top: 4.3%;
  left: 91.7%;
  width: 44px;
  height: 44px;
  transform: translate(-50%, -50%);
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  cursor: pointer;
}

.intro-ok {
  position: absolute;
  left: 50%;
  bottom: 7.8%;
  transform: translate(-50%, 50%);
  width: auto;
  height: auto;
  margin: 0;
  padding: 8px 20px;
  border-radius: 0;
  background: transparent;
  color: #1677ff;
  font-size: 18px;
  font-weight: 700;
}

.overlay-proof-required { z-index: 48; }
.proof-required-card {
  position: relative;
  width: calc(100% - 48px);
  max-width: 320px;
  padding: 28px 20px 20px;
  border-radius: 18px;
  background: #fff;
  text-align: center;
  box-shadow: 0 16px 40px rgba(15, 23, 42, 0.18);
}
.proof-required-close {
  position: absolute;
  top: 8px;
  right: 10px;
  width: 28px;
  height: 28px;
  border: 0;
  background: transparent;
  color: #64748b;
  font-size: 22px;
  line-height: 1;
  cursor: pointer;
}
.proof-required-card h3 {
  margin: 0;
  font-size: 20px;
  font-weight: 800;
  color: #111;
  line-height: 1.4;
}
.proof-required-card p {
  margin: 8px 0 16px;
  font-size: 15px;
  color: #434343;
  line-height: 1.5;
}
.proof-required-go {
  width: 100%;
  height: 44px;
  border: 0;
  border-radius: 22px;
  background: #1677ff;
  color: #fff;
  font-size: 16px;
  font-weight: 700;
  cursor: pointer;
}

.remind-card {
  position: relative;
  width: calc(100% - 40px);
  max-width: 340px;
  margin: 0;
  overflow: hidden;
  background: #fff url('/cashier/remind-bg.jpg') no-repeat top center;
  background-size: 100% auto;
  border-radius: 22px;
  padding: 118px 16px 14px;
  text-align: center;
  box-shadow: 0 16px 40px rgba(22, 80, 180, 0.22);
}

.remind-close {
  position: absolute;
  top: 10px;
  right: 12px;
  z-index: 2;
  width: 28px;
  height: 28px;
  border: 0;
  background: transparent;
  color: #fff;
  font-size: 22px;
  line-height: 1;
  cursor: pointer;
}

.remind-card h3 {
  margin: 2px 0 0;
  font-size: 22px;
  font-weight: 800;
  color: #111;
  line-height: 1.35;
}

.remind-lead {
  margin: 6px 0 0;
  font-size: 20px;
  font-weight: 800;
  color: #0958d9;
  line-height: 1.35;
}

.remind-desc {
  margin: 6px 0 12px;
  font-size: 15px;
  color: #434343;
  line-height: 1.5;
}

.remind-actions {
  display: flex;
  gap: 10px;
}

.remind-no,
.remind-yes {
  flex: 1;
  height: 42px;
  border-radius: 10px;
  font-size: 16px;
  font-weight: 650;
}

.remind-no {
  background: #fff;
  color: #1677ff;
  border: 1.5px solid #1677ff !important;
}

.remind-yes {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  background: #1677ff;
  color: #fff;
}

.remind-yes-ico {
  width: 16px;
  height: 16px;
  display: block;
}

.page-success {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: auto;
  padding: 0 12px 12px;
  background: linear-gradient(180deg, #f4f6fb 0%, #eaf4ff 52%, #d4ebff 100%);
}

.success-hero {
  flex-shrink: 0;
  padding: 22px 12px 28px;
  border-radius: 16px;
  color: #fff;
  text-align: center;
  background: linear-gradient(180deg, #0e6aff 0%, #1877ff 48%, #2f8fff 100%);
}

.success-hero img {
  width: 72px;
  height: 72px;
  margin: 0 auto;
  display: block;
}

.success-hero h2 {
  margin: 6px 0 4px;
  font-size: 22px;
  font-weight: 800;
}

.success-hero p {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
}

.success-card {
  flex-shrink: 0;
  margin-top: -10px;
  background: #fff;
  border-radius: 16px;
  padding: 6px 14px 14px;
}

.success-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-height: 42px;
  border-bottom: 1px solid #f0f0f0;
  font-size: 13px;
  color: #8c8c8c;
}

.success-row:last-of-type {
  border-bottom: 0;
}

.success-row span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.success-row span img {
  width: 16px;
  height: 16px;
}

.success-row strong {
  color: #262626;
  font-weight: 700;
  text-align: right;
  word-break: break-all;
}

.success-row strong button {
  margin-left: 6px;
  border: 0;
  background: transparent;
  color: #1677ff;
  font-size: 13px;
  cursor: pointer;
}

.success-status {
  font-style: normal;
  color: #22c55e;
  font-weight: 800;
}

.success-detail {
  width: 100%;
  height: 44px;
  margin-top: 8px;
  border: 0;
  border-radius: 22px;
  background: #1677ff;
  color: #fff;
  font-size: 16px;
  font-weight: 800;
  cursor: pointer;
}

.success-trust {
  flex-shrink: 0;
  margin-top: 12px;
  padding: 16px 12px 8px;
  background: #fff;
  border-radius: 16px;
  text-align: center;
}

.success-trust h3 {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  margin: 0 0 14px;
  font-size: 16px;
  font-weight: 800;
  color: #1677ff;
}

.success-trust h3 img {
  width: 22px;
  height: 22px;
}

.success-trust-list {
  display: flex;
  justify-content: space-around;
}

.success-trust-list div {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #1677ff;
  font-weight: 700;
}

.success-trust-list img {
  width: 48px;
  height: 48px;
}

.page-fail {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: auto;
  padding: 0 12px 12px;
  background: linear-gradient(180deg, #f4f6fb 0%, #eaf4ff 52%, #d4ebff 100%);
}

.fail-hero {
  flex-shrink: 0;
  padding: 8px 8px 4px;
  text-align: center;
}

.fail-hero img {
  width: 150px;
  height: 112px;
  margin: 0 auto;
  display: block;
}

.fail-hero h2 {
  margin: 4px 0 6px;
  font-size: 22px;
  font-weight: 800;
  color: #e11d2e;
}

.fail-hero > p {
  margin: 0 0 10px;
  font-size: 13px;
  color: #8c8c8c;
}

.fail-reason {
  margin: 0 auto;
  padding: 10px 12px;
  background: #fff1f0;
  border-radius: 10px;
  color: #e11d2e;
  font-size: 13px;
  font-weight: 700;
  line-height: 1.55;
  text-align: left;
}

.suggest-card {
  flex-shrink: 0;
  margin-top: 8px;
  background: #fff;
  border-radius: 16px;
  padding: 16px 16px 8px;
}

.suggest-title {
  margin: 0 0 6px;
  font-size: 16px;
  font-weight: 800;
  color: #1677ff;
}

.suggest-list {
  display: flex;
  flex-direction: column;
}

.suggest-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 58px;
}

.suggest-amt {
  color: #e11d2e;
  font-size: 22px;
  font-weight: 800;
  line-height: 1;
}

.suggest-buy {
  flex-shrink: 0;
  height: 36px;
  padding: 0 18px;
  border-radius: 999px;
  background: #1677ff;
  color: #fff;
  font-size: 15px;
  font-weight: 650;
}

.fail-card {
  flex-shrink: 0;
  margin-top: 12px;
  background: #fff;
  border-radius: 16px;
  padding: 12px 14px 6px;
}

.fail-card-title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
  font-size: 15px;
  font-weight: 800;
  color: #1677ff;
}

.fail-card-title img {
  width: 18px;
  height: 18px;
}

.fail-result {
  font-style: normal;
  color: #e11d2e;
  font-weight: 800;
}

.fail-cs {
  margin-top: 14px;
}

/* iOS 上 display:none 的 file input 能打开相册，但选完返回后 change 不触发，图就丢了。 */
.file-input {
  position: fixed;
  left: -9999px;
  top: 0;
  width: 200px;
  height: 44px;
  opacity: 0;
  font-size: 16px;
}

.state-block {
  text-align: center;
  padding-top: 48px;
}

.state-retry {
  margin-top: 16px;
  border: 0;
  border-radius: 8px;
  padding: 8px 16px;
  background: #1677ff;
  color: #fff;
  font-size: 14px;
}

.state-icon {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 8px;
}

.state-icon.is-ok { background: #dcfce7; color: #16a34a; }
.state-icon.is-bad { background: #fee2e2; color: #dc2626; }
.state-icon.is-warn { background: #ffedd5; color: #ea580c; }
.state-icon.is-info { background: #dbeafe; color: #2563eb; }
.state-icon.is-muted { background: #e2e8f0; color: #64748b; }

.state-block h2 { margin: 8px 0 0; font-size: 22px; }
.state-block p { margin: 8px 0 0; color: #8a8f99; font-size: 14px; line-height: 1.6; }

.page-wait {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
  padding: 0 12px 8px;
  background:
    linear-gradient(180deg, #f4f6fb 0%, #eaf4ff 48%, #d4ebff 100%);
}

.page-wait .native-nav,
.page-success .native-nav,
.page-fail .native-nav {
  background: transparent;
}

.cashier-shell.is-expire {
  background: #f4fbff;
}

.page-expire {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: auto;
  padding: 0 18px 20px;
  background: linear-gradient(180deg, #f7fcff 0%, #eef8ff 38%, #e6f4ff 100%);
}

.page-expire .native-nav {
  margin: 0 -18px 0;
  padding: max(6px, env(safe-area-inset-top, 0px)) 10px 2px;
  background: transparent;
}

.page-expire .native-nav-cs {
  cursor: pointer;
}

.expire-waves {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  width: 100%;
  height: 168px;
  z-index: 0;
  pointer-events: none;
}

.expire-hero,
.expire-card,
.expire-actions {
  position: relative;
  z-index: 1;
}

.expire-hero {
  flex-shrink: 0;
  padding: 4px 4px 0;
  text-align: center;
}

.expire-hero img {
  width: 168px;
  height: 130px;
  margin: 0 auto;
  display: block;
}

.expire-hero h2 {
  margin: 0 0 8px;
  font-size: 26px;
  font-weight: 800;
  color: #fa8c16;
  letter-spacing: 0.02em;
}

.expire-hero > p {
  margin: 0 0 12px;
  font-size: 13px;
  color: #8c8c8c;
}

.expire-banner {
  margin: 0;
  padding: 10px 12px;
  border-radius: 10px;
  background: #fff1f0;
  color: #ff4d4f;
  font-size: 13px;
  font-weight: 700;
}

.expire-card {
  flex-shrink: 0;
  margin-top: 14px;
  background: #fff;
  border-radius: 16px;
  padding: 14px 16px 8px;
  box-shadow: 0 10px 28px rgba(22, 119, 255, 0.08);
}

.expire-card-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
  font-size: 15px;
  font-weight: 800;
  color: #1677ff;
}

.expire-card-title img {
  width: 22px;
  height: 22px;
}

.page-abnormal .expire-card-title img {
  object-fit: contain;
  mix-blend-mode: multiply;
}

.expire-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-height: 40px;
  border-bottom: 1px solid #f0f0f0;
  font-size: 13px;
  color: #8c8c8c;
}

.expire-row:last-child {
  border-bottom: 0;
}

.expire-row strong {
  color: #262626;
  font-weight: 700;
  text-align: right;
  word-break: break-all;
}

.expire-row strong button {
  margin-left: 6px;
  border: 0;
  background: transparent;
  color: #1677ff;
  font-size: 13px;
  cursor: pointer;
}

.expire-status {
  font-style: normal;
  color: #ff4d4f;
  font-weight: 800;
}

.expire-actions {
  flex-shrink: 0;
  margin-top: 18px;
}

.expire-recreate,
.expire-cs {
  width: 100%;
  height: 48px;
  border-radius: 24px;
  font-size: 16px;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  cursor: pointer;
}

.expire-recreate {
  border: 0;
  background: #1677ff;
  color: #fff;
}

.expire-recreate-ico {
  width: 18px;
  height: 18px;
  display: block;
}

.expire-cs {
  margin-top: 12px;
  border: 1.5px solid #1677ff;
  background: #fff;
  color: #1677ff;
}

.cashier-shell.is-abnormal {
  background: #eaf6ff;
}

.page-abnormal {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: auto;
  padding: 0 16px 18px;
  background:
    url('/cashier/abnormal-bg.jpg') no-repeat center / cover;
}

.page-abnormal .native-nav {
  margin: 0 -16px 0;
  padding: max(4px, env(safe-area-inset-top, 0px)) 10px 0;
  background: transparent;
}

.page-abnormal .native-nav-cs {
  cursor: pointer;
}

.page-abnormal .native-nav-cs svg {
  display: block;
}

.abnormal-hero,
.abnormal-guide,
.abnormal-steps,
.page-abnormal .expire-card,
.page-abnormal .expire-actions {
  position: relative;
  z-index: 1;
}

.abnormal-hero {
  flex-shrink: 0;
  padding: 12px 0 0;
  text-align: center;
}

.abnormal-hero h2 {
  margin: 0 0 6px;
  font-size: 22px;
  font-weight: 800;
  color: #1677ff;
}

.abnormal-hero > p {
  margin: 0;
  font-size: 12px;
  color: #8c8c8c;
}

.abnormal-guide {
  flex-shrink: 0;
  margin: 12px 0 0;
  padding: 10px;
  border-radius: 16px;
  background: #ffe14a;
  border: 2px solid #ffc400;
}

.abnormal-guide-warn {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 4px 4px 8px;
}

.abnormal-guide-label {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 6px;
  color: #ff7a00;
  font-size: 16px;
  font-weight: 800;
  white-space: nowrap;
}

.abnormal-guide-bang {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #ff3b30;
  color: #fff;
  font-size: 15px;
  font-weight: 800;
  line-height: 22px;
  text-align: center;
}

.abnormal-guide-copy {
  flex: 1;
  min-width: 0;
  color: #f08c00;
  font-size: 14px;
  font-weight: 700;
  line-height: 1.45;
}

.abnormal-guide-copy p {
  margin: 0;
  word-break: break-word;
}

.abnormal-open-ali {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  height: 40px;
  margin-top: 10px;
  border: 0;
  border-radius: 20px;
  background: #1677ff;
  color: #fff;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
}

.abnormal-open-ali img {
  width: 16px;
  height: 16px;
}

.abnormal-guide-mail {
  display: grid;
  grid-template-columns: 28px 1fr;
  gap: 8px;
  align-items: start;
  padding: 10px 10px 8px;
  border-radius: 12px;
  background: #2f80ff;
  color: #fff;
}

.abnormal-guide-clip {
  display: flex;
  margin-top: 2px;
}

.abnormal-guide-mail > p {
  margin: 0;
  font-size: 13px;
  font-weight: 700;
  line-height: 1.5;
}

.abnormal-guide-mail em {
  font-style: normal;
  font-weight: 900;
  color: #ffe14a;
  white-space: nowrap;
}

.abnormal-guide-addr {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  padding: 6px 8px 6px 10px;
  border-radius: 10px;
  background: #fff;
}

.abnormal-guide-env {
  display: flex;
  flex: 0 0 auto;
}

.abnormal-guide-addr strong {
  flex: 1;
  min-width: 0;
  color: #1677ff;
  font-size: 14px;
  font-weight: 800;
  word-break: break-all;
}

.abnormal-guide-addr button {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 32px;
  padding: 0 12px;
  border: 0;
  border-radius: 8px;
  background: #2f80ff;
  color: #fff;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
}

.resubmit-box {
  position: relative;
  z-index: 1;
  margin-top: 12px;
  padding: 14px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.94);
}

.resubmit-payee {
  margin-bottom: 12px;
  padding: 10px 12px;
  border-radius: 10px;
  background: #f8fafc;
  color: #1e293b;
  font-size: 14px;
  line-height: 1.5;
  text-align: center;
}

.resubmit-payee p {
  margin: 0 0 6px;
  font-weight: 800;
}

.resubmit-payee-no {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 8px;
}

.resubmit-payee-no strong {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  letter-spacing: 0.3px;
  word-break: break-all;
}

.resubmit-payee-no button {
  border: 0;
  background: transparent;
  color: #1677ff;
  font-weight: 700;
  cursor: pointer;
}

.resubmit-count {
  margin: 0 0 10px;
  text-align: center;
  font-size: 14px;
  color: #333;
}

.resubmit-count em {
  font-style: normal;
  color: #ff4d4f;
  font-weight: 800;
  font-size: 20px;
}

.resubmit-submit {
  margin-top: 12px;
}

.resubmit-submit:disabled {
  opacity: 0.45;
}

.abnormal-steps {
  flex-shrink: 0;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin: 18px 8px 12px;
}

.abnormal-step {
  width: 58px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.abnormal-step-dot {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 2px solid #d9d9d9;
  background: #fff;
  color: #fff;
  font-size: 11px;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
}

.abnormal-step.is-done .abnormal-step-dot,
.abnormal-step.is-on .abnormal-step-dot {
  border-color: #1677ff;
  background: #1677ff;
}

.abnormal-step.is-on .abnormal-step-dot {
  font-size: 13px;
  letter-spacing: -1px;
}

.abnormal-step em {
  font-style: normal;
  font-size: 11px;
  color: #bfbfbf;
  white-space: nowrap;
}

.abnormal-step.is-done em,
.abnormal-step.is-on em {
  color: #1677ff;
  font-weight: 700;
}

.abnormal-step-line {
  flex: 1;
  height: 2px;
  margin: 10px 4px 0;
  background: #e8e8e8;
}

.abnormal-step-line.is-on {
  background: #1677ff;
}

.page-abnormal .expire-card {
  margin-top: 0;
  padding: 12px 14px 6px;
}

.page-abnormal .expire-row {
  min-height: 32px;
}

.page-abnormal .expire-card-title {
  font-size: 14px;
}

.page-abnormal .expire-card-title img {
  width: 16px;
  height: 16px;
  object-fit: contain;
}

.abnormal-status {
  font-style: normal;
  color: #1677ff;
  font-weight: 800;
}

.abnormal-refresh-ico {
  font-size: 18px;
  font-weight: 400;
  line-height: 1;
}

.page-abnormal .expire-actions {
  margin-top: 14px;
}

.page-abnormal .expire-recreate:disabled {
  opacity: 0.7;
}

.cashier-shell.is-cancelled {
  background: #eaf6ff;
}

.page-cancelled {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: auto;
  padding: 0 16px 18px;
  background: url('/cashier/cancelled-bg.jpg') no-repeat center / cover;
}

.page-cancelled .native-nav {
  margin: 0 -16px 0;
  padding: max(4px, env(safe-area-inset-top, 0px)) 10px 0;
  background: transparent;
}

.page-cancelled .native-nav-cs {
  cursor: pointer;
}

.page-cancelled .native-nav-cs svg {
  display: block;
}

.cancelled-hero,
.page-cancelled .expire-card,
.cancelled-tips,
.page-cancelled .expire-actions {
  position: relative;
  z-index: 1;
}

.cancelled-hero {
  flex-shrink: 0;
  padding: 2px 0 0;
  text-align: center;
}

.cancelled-hero img {
  width: 148px;
  height: 96px;
  margin: 0 auto 2px;
  display: block;
  object-fit: contain;
}

.cancelled-hero h2 {
  margin: 2px 0 6px;
  font-size: 24px;
  font-weight: 800;
  color: #ff3b30;
}

.cancelled-hero > p {
  margin: 0 0 10px;
  font-size: 13px;
  color: #8c8c8c;
}

.cancelled-reason {
  margin: 0 auto;
  padding: 10px 14px;
  background: #ffe9ea;
  border-radius: 10px;
  color: #ff3b30;
  font-size: 13px;
  font-weight: 700;
  line-height: 1.55;
  text-align: center;
}

.page-cancelled .expire-card {
  margin-top: 12px;
  padding: 12px 14px 6px;
}

.page-cancelled .expire-card-title {
  font-size: 14px;
  color: #262626;
}

.page-cancelled .expire-card-title img {
  width: 16px;
  height: 16px;
  object-fit: contain;
}

.cancelled-status {
  font-style: normal;
  color: #ff3b30;
  font-weight: 800;
}

.cancelled-tips {
  position: relative;
  flex-shrink: 0;
  margin-top: 10px;
  padding: 12px 14px 10px;
  background: #fff;
  border-radius: 14px;
  overflow: hidden;
}

.cancelled-tips h3 {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0 0 6px;
  font-size: 14px;
  font-weight: 800;
  color: #1677ff;
}

.cancelled-tips h3 img {
  width: 16px;
  height: 16px;
  object-fit: contain;
}

.cancelled-tips ul {
  margin: 0;
  padding: 0 64px 0 16px;
  color: #595959;
  font-size: 12px;
  line-height: 1.7;
}

.cancelled-tips-cs {
  position: absolute;
  right: 6px;
  top: 18px;
  width: 72px;
  height: 72px;
  object-fit: contain;
  opacity: 0.22;
  pointer-events: none;
}

.page-cancelled .expire-actions {
  margin-top: 14px;
}

.wait-hero {
  flex-shrink: 0;
  padding: 16px 12px 14px;
  border-radius: 16px;
  color: #fff;
  text-align: center;
  background: linear-gradient(180deg, #0e6aff 0%, #1877ff 48%, #2f8fff 100%);
}

.wait-hero-amount {
  margin: 0 0 8px;
  font-size: 34px;
  font-weight: 800;
  letter-spacing: 0.02em;
  font-variant-numeric: tabular-nums;
}

.wait-hero-order {
  margin: 0;
  font-size: 12px;
  opacity: 0.95;
  word-break: break-all;
}

.wait-hero-copy {
  margin-left: 6px;
  border: 0;
  background: transparent;
  color: #fff;
  font-size: 12px;
  cursor: pointer;
}

.wait-status {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 10px;
  padding: 14px 14px;
  border-radius: 14px;
  background: #fff1f0;
}

.wait-ring {
  flex-shrink: 0;
  width: 22px;
  height: 22px;
  border: 2.4px solid #ffccc7;
  border-top-color: #ff4d4f;
  border-radius: 50%;
  animation: spin 0.9s linear infinite;
}

.wait-status h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 800;
  color: #e11d2e;
}

.wait-status p {
  margin: 4px 0 0;
  font-size: 12px;
  color: #8c8c8c;
}

.wait-status em {
  font-style: normal;
  font-weight: 800;
  color: #e11d2e;
  font-variant-numeric: tabular-nums;
}

.wait-steps {
  flex-shrink: 0;
  position: relative;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  margin-top: 10px;
  padding: 16px 4px 12px;
  background: #fff;
  border-radius: 16px;
}

.wait-steps::before {
  content: '';
  position: absolute;
  top: 31px;
  left: 14%;
  right: 14%;
  height: 3px;
  background: #e8edf3;
}

.wait-step {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  color: #bfbfbf;
  font-size: 12px;
}

.wait-step.is-on {
  color: #1677ff;
  font-weight: 800;
}

.wait-step img,
.wait-step-ali {
  width: 36px;
  height: 36px;
  display: block;
}

.wait-step-ali {
  border-radius: 50%;
  background: #d7dce6;
  color: #fff;
  font-size: 15px;
  font-weight: 800;
  line-height: 36px;
  text-align: center;
}

.wait-tips {
  flex-shrink: 0;
  margin-top: 10px;
  padding: 14px 14px 12px;
  background: #fff;
  border-radius: 16px;
}

.wait-tips h3 {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0 0 10px;
  font-size: 16px;
  font-weight: 800;
  color: #1677ff;
}

.wait-tips h3 img {
  width: 18px;
  height: 18px;
}

.wait-tips ul {
  margin: 0;
  padding: 0;
  list-style: none;
}

.wait-tips li {
  position: relative;
  padding: 0 0 8px 18px;
  font-size: 13px;
  line-height: 1.55;
  color: #434343;
  font-weight: 600;
}

.wait-tips li::before {
  content: '';
  position: absolute;
  left: 2px;
  top: 7px;
  width: 8px;
  height: 8px;
  border: 2.2px solid #1677ff;
  border-radius: 50%;
  box-sizing: border-box;
}

.wait-tips em {
  font-style: normal;
  font-weight: 800;
  color: #e11d2e;
  font-variant-numeric: tabular-nums;
}

.wait-trust {
  flex-shrink: 0;
  margin-top: 10px;
}

.wait-trust img {
  width: 100%;
  height: auto;
  display: block;
  border-radius: 16px;
}

.wait-cancel {
  flex-shrink: 0;
  width: 100%;
  height: 42px;
  margin-top: 10px;
  border: 1.5px solid #d9d9d9;
  border-radius: 21px;
  background: #fff;
  color: #595959;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
}

.wait-cancel:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.iframe-remain {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  height: 32px;
  padding: 0 12px;
  background: #fff1f0;
  color: #f5222d;
  font-size: 12px;
}

.iframe-remain em {
  font-style: normal;
  font-size: 16px;
  font-family: Arial, Helvetica, sans-serif;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.pay-iframe {
  flex: 1;
  width: 100%;
  min-height: 0;
  border: 0;
  background: #fff;
}

.spin { animation: spin 1s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

@media (min-width: 520px) {
  .cashier-page {
    align-items: center;
    padding: 24px 12px;
    background: #1f2937;
  }
  .cashier-shell {
    height: calc(100dvh - 48px);
    max-height: calc(100dvh - 48px);
    border-radius: 20px;
    overflow: hidden;
  }
  .overlay-intro { padding: 24px 16px; }
}
</style>
