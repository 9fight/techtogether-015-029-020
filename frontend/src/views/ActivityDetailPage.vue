<script setup>
import { ArrowLeft, CalendarDays, Check, ChevronRight, Clock3, Flag, Info, MapPin, MessageCircle, Pencil, Share2, ShieldCheck, Sparkles, UserPlus, Users, Volleyball, X } from '@lucide/vue'
import { computed, onMounted, ref } from 'vue'
import ConfirmModal from '../components/ConfirmModal.vue'
import ReportActivityModal from '../components/ReportActivityModal.vue'
import { activitiesApi, formatThaiDate } from '../api.js'

const props = defineProps({ activityId: { type: Number, default: 1 }, currentUser: { type: Object, default: null } })
const emit = defineEmits(['back', 'home', 'edit', 'message', 'notfound', 'login'])
const joined = ref(false)
const membershipStatus = ref(null)
const notice = ref('')
const showLeaveConfirm = ref(false)
const showReport = ref(false)
const serverActivity = ref(null)
const loading = ref(true)
const loadError = ref('')
const pendingRequests = ref([])
const reviewActionId = ref(null)
const requestsLoading = ref(false)

const emptyActivity = { title:'', sport:'', place:'', date:'', time:'', joined:0, total:0, level:'', host:'', hostInfo:'', description:'', note:[], members:[] }
const activity = computed(() => serverActivity.value || emptyActivity)
const currentCount = computed(() => Number(activity.value.joined || 0))
const spotsLeft = computed(() => activity.value.total - currentCount.value)
const canEdit = computed(() => Boolean(props.currentUser && (!activity.value.owner_id || Number(activity.value.owner_id) === Number(props.currentUser.id))))

async function toggleJoin() {
  if (!props.currentUser) { emit('login'); return }
  if (joined.value) { showLeaveConfirm.value = true; return }
  try {
    const result = await activitiesApi.join(props.activityId)
    membershipStatus.value = result.status
    if (result.status === 'pending') {
      notice.value = 'ส่งคำขอแล้ว กรุณารอผู้สร้างกิจกรรมอนุมัติ'
    } else {
      serverActivity.value.joined = result.activity.joined
      serverActivity.value.members.push(props.currentUser.name)
      joined.value = true; notice.value = 'เข้าร่วมกิจกรรมสำเร็จ! เจอกันที่สนามนะ'
    }
  }
  catch (error) { notice.value = error.message }
  setTimeout(() => notice.value = '', 2800)
}
async function leaveActivity() {
  showLeaveConfirm.value = false
  try {
    const result = await activitiesApi.leave(props.activityId)
    serverActivity.value.joined = result.joined
    serverActivity.value.members = serverActivity.value.members.filter(name => name !== props.currentUser.name)
    joined.value = false; notice.value = 'ยกเลิกการเข้าร่วมแล้ว'
    membershipStatus.value = null
  }
  catch (error) { notice.value = error.message }
  setTimeout(() => notice.value = '', 2800)
}
function reportSubmitted() { showReport.value = false; notice.value = 'ส่งรายงานแล้ว ขอบคุณที่ช่วยดูแลชุมชน'; setTimeout(() => notice.value='', 2800) }
function openReport() { if (!props.currentUser) { emit('login'); return }; showReport.value = true }
function openDirections() {
  const query = encodeURIComponent(`${activity.value.place} วิทยาลัยเทคนิคเลย`)
  window.open(`https://www.google.com/maps/search/?api=1&query=${query}`, '_blank', 'noopener,noreferrer')
}
async function share() {
  try { await navigator.clipboard.writeText(window.location.href); notice.value = 'คัดลอกลิงก์กิจกรรมแล้ว' }
  catch { notice.value = 'พร้อมแชร์กิจกรรมนี้แล้ว' }
  setTimeout(() => notice.value = '', 2400)
}
function requestTime(value) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value)) / 60000))
  if (minutes < 1) return 'เมื่อสักครู่'
  if (minutes < 60) return `${minutes} นาทีที่แล้ว`
  if (minutes < 1440) return `${Math.floor(minutes / 60)} ชั่วโมงที่แล้ว`
  return `${Math.floor(minutes / 1440)} วันที่แล้ว`
}

const approvalSection = ref(null)

function scrollToRequests() {
  approvalSection.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

async function loadPendingRequests() {
  if (!canEdit.value || !props.currentUser) {
    pendingRequests.value = []
    return
  }
  requestsLoading.value = true
  try {
    const all = await activitiesApi.joinRequests()
    pendingRequests.value = all.filter(item => item.activity_id === props.activityId)
  } catch {
    pendingRequests.value = []
  } finally {
    requestsLoading.value = false
  }
}

async function reviewRequest(request, action) {
  reviewActionId.value = request.id
  try {
    const result = await activitiesApi.reviewRequest(props.activityId, request.id, action)
    pendingRequests.value = pendingRequests.value.filter(item => item.id !== request.id)
    if (serverActivity.value && result.activity) {
      serverActivity.value.joined = result.activity.joined
    }
    if (action === 'approve') {
      await loadActivity()
    }
    notice.value = action === 'approve' ? `อนุมัติ ${request.display_name} เข้าร่วมแล้ว` : `ปฏิเสธคำขอของ ${request.display_name} แล้ว`
  } catch (error) {
    notice.value = error.message
  } finally {
    reviewActionId.value = null
  }
  setTimeout(() => notice.value = '', 2800)
}

async function loadActivity() {
  loading.value = true; loadError.value = ''
  try {
    const [data, participants, membership] = await Promise.all([
      activitiesApi.get(props.activityId),
      activitiesApi.participants(props.activityId),
      props.currentUser ? activitiesApi.membership(props.activityId) : Promise.resolve({ membership:null }),
    ])
    serverActivity.value = {
      ...data,
      date: formatThaiDate(data.date, 'long'),
      hostInfo: data.host_info || 'นักศึกษาวิทยาลัยเทคนิค',
      note: data.note ? data.note.split(',').map(item => item.trim()).filter(Boolean) : [],
      members: participants.map(person => person.display_name),
    }
    joined.value = Boolean(props.currentUser && participants.some(person => person.display_name === props.currentUser.name))
    membershipStatus.value = membership.membership?.status || null
  } catch (error) { if (error.status === 404) emit('notfound'); else loadError.value = error.message }
  finally { loading.value = false; await loadPendingRequests() }
}
onMounted(loadActivity)
</script>

<template>
  <div class="detail-page">
    <header class="detail-nav">
      <button class="detail-back" @click="emit('back')"><ArrowLeft :size="19" /> กิจกรรมทั้งหมด</button>
      <button class="detail-brand" @click="emit('home')"><span class="dp-logo"><i></i><i></i><i></i></span><b>KickMate</b></button>
      <div><button aria-label="แชร์กิจกรรม" @click="share"><Share2 :size="18" /></button><button v-if="canEdit" aria-label="แก้ไขกิจกรรม" title="แก้ไขกิจกรรม" @click="emit('edit', activityId)"><Pencil :size="18" /></button></div>
    </header>

    <div v-if="loading" class="detail-page-state"><i></i><p>กำลังโหลดรายละเอียดกิจกรรม...</p></div>
    <div v-else-if="loadError" class="detail-page-state error"><Info /><h2>โหลดข้อมูลไม่สำเร็จ</h2><p>{{ loadError }}</p><button @click="loadActivity">ลองอีกครั้ง</button></div>
    <main v-else class="detail-main">
      <section class="detail-hero">
        <div class="detail-pattern"></div>
        <div class="detail-breadcrumb"><button @click="emit('back')">กิจกรรม</button><ChevronRight :size="13" /><span>{{ activity.sport }}</span></div>
        <div class="detail-hero-content">
          <div class="detail-title"><span><i></i> กำลังเปิดรับ • {{ activity.level }}</span><h1>{{ activity.title }}</h1><p>กิจกรรมโดย <b>{{ activity.host }}</b> • อัปเดตเมื่อ 5 นาทีที่แล้ว</p></div>
          <div class="detail-poster"><span>{{ activity.sport }}</span><Volleyball /><strong>{{ currentCount }}/{{ activity.total }}</strong><small>KICKMATE<br>OPEN PLAY</small></div>
        </div>
      </section>

      <section class="detail-summary">
        <article><span><CalendarDays /></span><div><small>วันที่</small><b>{{ activity.date }}</b></div></article>
        <article><span><Clock3 /></span><div><small>เวลา</small><b>{{ activity.time }}</b></div></article>
        <article><span><MapPin /></span><div><small>สถานที่</small><b>{{ activity.place }}</b></div></article>
        <article class="summary-capacity"><div><small>สมาชิกตอนนี้</small><b>{{ currentCount }}/{{ activity.total }} คน</b><i><span :style="{width:`${currentCount/activity.total*100}%`}"></span></i></div><strong>{{ spotsLeft }}<small>ที่ว่าง</small></strong></article>
      </section>

      <div class="detail-layout">
        <div class="detail-content">
          <section class="detail-section"><div class="detail-section-title"><span>01</span><h2>รายละเอียดกิจกรรม</h2></div><p class="description">{{ activity.description }}</p><div class="friendly-note"><Sparkles /><p><b>บรรยากาศเป็นกันเอง</b><br>มาคนเดียวได้ ไม่ต้องมีทีม และไม่จำเป็นต้องเก่ง</p></div></section>

          <section class="detail-section"><div class="detail-section-title"><span>02</span><h2>สถานที่นัดพบ</h2></div><div class="location-card"><div class="map-visual"><i></i><i></i><i></i><span><MapPin /></span><small>COLLEGE<br>CAMPUS</small></div><div><span>จุดนัดพบ</span><h3>{{ activity.place }}</h3><p>เจอกันบริเวณทางเข้าด้านหน้า ก่อนเวลาเริ่มประมาณ 10 นาที</p><button @click="openDirections"><MapPin :size="16" /> ดูเส้นทางใน Google Maps</button></div></div></section>

          <section class="detail-section"><div class="detail-section-title"><span>03</span><h2>สิ่งที่ควรเตรียม</h2></div><div class="prepare-list"><span v-for="(item,index) in activity.note" :key="item"><i><Check /></i><b>{{ item }}</b><small>0{{ index+1 }}</small></span></div></section>

          <section class="detail-section members-section"><div class="detail-section-title"><span>04</span><h2>เพื่อนที่เข้าร่วม</h2></div><div class="members-head"><div class="member-avatars"><i v-for="(member,index) in activity.members" :key="member" :style="{ '--i': index }">{{ member[0] }}</i></div><p><b>{{ currentCount }} คนเข้าร่วมแล้ว</b><br>เหลืออีก {{ spotsLeft }} ที่ แล้วมาเจอกัน!</p></div><div class="member-names"><span v-for="member in activity.members" :key="member"><i>{{ member[0] }}</i><b>{{ member }}</b><small>เข้าร่วมแล้ว</small></span></div></section>

          <section v-if="canEdit" ref="approvalSection" class="detail-section approval-section">
            <div class="detail-section-title">
              <span>05</span>
              <h2>คำขอเข้าร่วม</h2>
              <b v-if="pendingRequests.length" class="request-count">{{ pendingRequests.length }}</b>
            </div>
            <div v-if="requestsLoading" class="detail-requests-loading"><i></i><p>กำลังโหลดคำขอ...</p></div>
            <div v-else-if="pendingRequests.length" class="detail-approval-list">
              <article v-for="request in pendingRequests" :key="request.id">
                <span class="request-avatar">{{ request.display_name[0] }}</span>
                <div>
                  <small>ขอเข้าร่วม • {{ requestTime(request.created_at) }}</small>
                  <h3>{{ request.display_name }}</h3>
                  <p>รอการอนุมัติจากคุณ</p>
                </div>
                <div>
                  <button class="reject" :disabled="reviewActionId === request.id" @click="reviewRequest(request, 'reject')">
                    <X :size="14" /> ปฏิเสธ
                  </button>
                  <button class="approve" :disabled="reviewActionId === request.id || spotsLeft <= 0" @click="reviewRequest(request, 'approve')">
                    <Check :size="14" /> อนุมัติ
                  </button>
                </div>
              </article>
            </div>
            <div v-else class="detail-requests-empty">
              <UserPlus :size="22" />
              <p>ยังไม่มีคำขอเข้าร่วม</p>
              <small>เมื่อมีคนขอเข้าร่วมกิจกรรมนี้ จะแสดงที่นี่</small>
            </div>
          </section>
        </div>

        <aside class="detail-aside">
          <article class="host-card"><span>ผู้สร้างกิจกรรม</span><div><i>{{ activity.host[0] }}</i><div><h3>{{ activity.host }}</h3><p>{{ activity.hostInfo }}</p></div><b><ShieldCheck :size="15" /> ยืนยันแล้ว</b></div><p>“อยากให้ทุกคนได้ออกมาเล่นและรู้จักเพื่อนใหม่ครับ”</p><button @click="emit('message', activityId)"><MessageCircle :size="17" /> ส่งข้อความ</button></article>
          <article class="join-card"><div><span><Users :size="18" /> สถานะกิจกรรม</span><b v-if="spotsLeft > 0"><i></i> เปิดรับอีก {{ spotsLeft }} คน</b><b v-else class="full">สมาชิกครบแล้ว</b></div><h3>พร้อมไปเล่นด้วยกันไหม?</h3><p>{{ activity.approval ? 'กิจกรรมนี้ต้องรอผู้สร้างอนุมัติก่อนเข้าร่วม' : 'กดเข้าร่วมแล้วอย่าลืมมาตรงเวลานะ' }}</p><button :class="{joined}" :disabled="(spotsLeft===0 && !joined) || membershipStatus==='pending'" @click="toggleJoin"><Check v-if="joined" :size="19" /><template v-if="membershipStatus==='pending'">รอการอนุมัติ</template><template v-else-if="joined">เข้าร่วมแล้ว</template><template v-else>ขอเข้าร่วม <ChevronRight :size="18" /></template></button><small v-if="joined"><Check :size="12" /> เพิ่มกิจกรรมไว้ในรายการของคุณแล้ว</small><small v-else-if="membershipStatus==='pending'">ผู้สร้างกิจกรรมได้รับคำขอแล้ว</small><small v-else>ยกเลิกได้ตลอดก่อนกิจกรรมเริ่ม</small></article>
          <article v-if="canEdit && pendingRequests.length" class="host-requests-card">
            <span><UserPlus :size="16" /> คำขอรออนุมัติ</span>
            <p>มี {{ pendingRequests.length }} คนรอการตัดสินใจ</p>
            <button @click="scrollToRequests">จัดการคำขอ</button>
          </article>
          <button class="report-button" @click="openReport"><Flag :size="14" /> รายงานกิจกรรมนี้</button>
        </aside>
      </div>
    </main>

    <div class="mobile-join"><div><span>เหลือ {{ spotsLeft }} ที่</span><b>{{ currentCount }}/{{ activity.total }} คน</b></div><button :class="{joined}" :disabled="membershipStatus==='pending'" @click="toggleJoin"><Check v-if="joined" :size="18" /> {{ membershipStatus==='pending' ? 'รออนุมัติ' : joined ? 'เข้าร่วมแล้ว' : 'ขอเข้าร่วม' }}</button></div>
    <Transition name="toast"><div v-if="notice" class="detail-toast"><span><Check :size="17" /></span>{{ notice }}</div></Transition>
    <ConfirmModal v-if="showLeaveConfirm" title="ยกเลิกการเข้าร่วม?" description="ที่ว่างของคุณจะถูกเปิดให้เพื่อนคนอื่นทันที คุณสามารถกลับมาเข้าร่วมใหม่ได้หากยังมีที่ว่าง" confirm-text="ยืนยันการยกเลิก" @close="showLeaveConfirm=false" @confirm="leaveActivity" />
    <ReportActivityModal v-if="showReport" :activity-id="activityId" :activity-title="activity.title" @close="showReport=false" @submitted="reportSubmitted" />
  </div>
</template>
