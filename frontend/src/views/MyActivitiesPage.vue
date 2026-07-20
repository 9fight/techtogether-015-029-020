<script setup>
import { ArrowLeft, Bell, CalendarDays, Check, Clock3, MapPin, Plus, Sparkles, Users, X } from '@lucide/vue'
import { computed, onMounted, ref } from 'vue'
import { activitiesApi, formatThaiDate } from '../api.js'

const emit = defineEmits(['home', 'view', 'edit', 'create', 'notifications'])

const activeTab = ref('created')
const data = ref({ created: [], joined: [] })
const requests = ref([])
const loading = ref(true)
const error = ref('')
const actionId = ref(null)

const sportTones = { ฟุตบอล: 'neon', บาสเกตบอล: 'lime', วิ่ง: 'white', แบดมินตัน: 'mint', วอลเลย์บอล: 'yellow' }

const tabs = computed(() => [
  { id: 'created', label: 'กิจกรรมที่สร้าง', count: data.value.created.length },
  { id: 'joined', label: 'กิจกรรมที่เข้าร่วม', count: data.value.joined.length },
  { id: 'requests', label: 'รออนุมัติ', count: requests.value.length },
])

const visibleActivities = computed(() => {
  if (activeTab.value === 'created') return data.value.created
  if (activeTab.value === 'joined') {
    return [...data.value.joined].sort((a, b) => {
      if (a.membership_status === 'pending' && b.membership_status !== 'pending') return -1
      if (b.membership_status === 'pending' && a.membership_status !== 'pending') return 1
      return 0
    })
  }
  return []
})

const pendingJoined = computed(() => data.value.joined.filter(item => item.membership_status === 'pending'))

function relativeTime(value) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value)) / 60000))
  if (minutes < 1) return 'เมื่อสักครู่'
  if (minutes < 60) return `${minutes} นาทีที่แล้ว`
  if (minutes < 1440) return `${Math.floor(minutes / 60)} ชั่วโมงที่แล้ว`
  return `${Math.floor(minutes / 1440)} วันที่แล้ว`
}

function spotsLeft(activity) {
  return Math.max(0, Number(activity.total || 0) - Number(activity.joined || 0))
}

function cardTone(activity) {
  return sportTones[activity.sport] || 'neon'
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const [activities, joinRequests] = await Promise.all([
      activitiesApi.myActivities(),
      activitiesApi.joinRequests(),
    ])
    data.value = activities
    requests.value = joinRequests
  } catch (requestError) {
    error.value = requestError.message
  } finally {
    loading.value = false
  }
}

async function review(request, action) {
  actionId.value = request.id
  try {
    await activitiesApi.reviewRequest(request.activity_id, request.id, action)
    requests.value = requests.value.filter(item => item.id !== request.id)
    await load()
  } catch (requestError) {
    error.value = requestError.message
  } finally {
    actionId.value = null
  }
}

onMounted(load)
</script>

<template>
  <div class="member-page">
    <header class="member-nav">
      <button @click="emit('home')"><ArrowLeft /> หน้าหลัก</button>
      <button class="member-brand" @click="emit('home')">
        <span class="ap-logo"><i></i><i></i><i></i></span>
        <b>KickMate</b>
      </button>
      <div>
        <button class="member-bell" @click="emit('notifications')"><Bell /></button>
        <button class="member-create" @click="emit('create')"><Plus /> สร้างกิจกรรม</button>
      </div>
    </header>

    <main class="member-main">
      <section class="member-hero">
        <div>
          <span><Sparkles /> MY KICKMATE</span>
          <h1>กิจกรรม<br><em>ของฉัน</em></h1>
          <p>จัดการกิจกรรม สมาชิก และนัดที่คุณกำลังจะไป</p>
        </div>
        <div class="member-stats">
          <article><b>{{ data.created.length }}</b><span>กิจกรรมที่สร้าง</span></article>
          <article><b>{{ data.joined.filter(item => item.membership_status === 'approved').length }}</b><span>กิจกรรมที่เข้าร่วม</span></article>
          <article><b>{{ requests.length }}</b><span>คำขอรออนุมัติ</span></article>
        </div>
      </section>

      <section class="member-content">
        <div class="member-tabs">
          <button
            v-for="tab in tabs"
            :key="tab.id"
            :class="{ active: activeTab === tab.id }"
            @click="activeTab = tab.id"
          >
            {{ tab.label }} <b>{{ tab.count }}</b>
          </button>
        </div>

        <div v-if="loading" class="activities-loading">
          <i></i>
          <p>กำลังโหลดกิจกรรมของคุณ...</p>
        </div>

        <div v-else-if="error" class="member-empty">
          <X />
          <h3>โหลดข้อมูลไม่สำเร็จ</h3>
          <p>{{ error }}</p>
          <button @click="load">ลองอีกครั้ง</button>
        </div>

        <template v-else>
          <div v-if="activeTab === 'requests' && requests.length" class="approval-list">
            <p class="section-hint">มี {{ requests.length }} คำขอรอการตัดสินใจจากคุณ</p>
            <article v-for="request in requests" :key="request.id">
              <span class="request-avatar">{{ request.display_name[0] }}</span>
              <div>
                <small>ขอเข้าร่วม • {{ relativeTime(request.created_at) }}</small>
                <h3>{{ request.display_name }}</h3>
                <p>{{ request.activity_title }} • {{ request.sport }}</p>
              </div>
              <div>
                <button class="reject" :disabled="actionId === request.id" @click="review(request, 'reject')">
                  <X /> ปฏิเสธ
                </button>
                <button class="approve" :disabled="actionId === request.id" @click="review(request, 'approve')">
                  <Check /> อนุมัติ
                </button>
              </div>
            </article>
          </div>

          <template v-else-if="activeTab !== 'requests' && visibleActivities.length">
            <div v-if="activeTab === 'joined' && pendingJoined.length" class="pending-banner">
              <p>คุณมี {{ pendingJoined.length }} กิจกรรมที่รอผู้สร้างอนุมัติ</p>
            </div>

            <div class="my-activity-grid">
              <article v-for="activity in visibleActivities" :key="activity.id" @click="emit('view', activity.id)">
                <div class="my-card-art" :class="cardTone(activity)">
                  <span>{{ activity.sport }}</span>
                  <strong>{{ activity.joined }}/{{ activity.total }}</strong>
                </div>
                <div class="my-card-body">
                  <small v-if="activity.membership_status === 'pending'" class="status-pending">รอผู้สร้างอนุมัติ</small>
                  <small v-else-if="activeTab === 'created'" class="status-owner">กิจกรรมของคุณ</small>
                  <small v-else-if="spotsLeft(activity) === 0" class="status-full">สมาชิกครบแล้ว</small>
                  <small v-else class="status-open">เหลือ {{ spotsLeft(activity) }} ที่</small>
                  <h3>{{ activity.title }}</h3>
                  <p><MapPin /> {{ activity.place }}</p>
                  <div>
                    <span><CalendarDays /> {{ formatThaiDate(activity.date) }}</span>
                    <span><Clock3 /> {{ activity.time }}</span>
                  </div>
                  <footer>
                    <span><Users /> {{ activity.joined }}/{{ activity.total }} คน</span>
                    <button v-if="activeTab === 'created'" @click.stop="emit('edit', activity.id)">จัดการ</button>
                    <button v-else @click.stop="emit('view', activity.id)">ดูรายละเอียด</button>
                  </footer>
                </div>
              </article>
            </div>
          </template>

          <div v-else class="member-empty">
          <Sparkles />
          <h3>
            {{ activeTab === 'requests' ? 'ไม่มีคำขอรออนุมัติ' : activeTab === 'joined' ? 'ยังไม่ได้เข้าร่วมกิจกรรม' : 'ยังไม่มีกิจกรรมในรายการนี้' }}
          </h3>
          <p>
            {{ activeTab === 'created' ? 'สร้างกิจกรรมแรก แล้วชวนเพื่อนมาเล่นกัน' : activeTab === 'requests' ? 'เมื่อมีคนขอเข้าร่วม จะแสดงที่นี่' : 'ไปค้นหากิจกรรมที่ถูกใจได้เลย' }}
          </p>
          <button v-if="activeTab === 'created'" @click="emit('create')"><Plus /> สร้างกิจกรรม</button>
          <button v-else-if="activeTab !== 'requests'" @click="emit('home')">ค้นหากิจกรรม</button>
          </div>
        </template>
      </section>
    </main>
  </div>
</template>
