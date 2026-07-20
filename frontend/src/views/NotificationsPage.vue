<script setup>
import { ArrowLeft, Bell, CheckCheck, ChevronRight, Sparkles, UserPlus, UserCheck, UserX, Users } from '@lucide/vue'
import { computed, onMounted, ref } from 'vue'
import { notificationsApi } from '../api.js'

const emit = defineEmits(['back', 'home', 'view'])

const notifications = ref([])
const loading = ref(true)
const error = ref('')
const filter = ref('all')
const markingAll = ref(false)

const unread = computed(() => notifications.value.filter(item => !item.read_at).length)
const filtered = computed(() => {
  if (filter.value === 'unread') return notifications.value.filter(item => !item.read_at)
  return notifications.value
})

const typeConfig = {
  join_request: { icon: UserPlus, label: 'คำขอเข้าร่วม', tone: 'request' },
  member_joined: { icon: Users, label: 'สมาชิกใหม่', tone: 'joined' },
  request_approved: { icon: UserCheck, label: 'อนุมัติแล้ว', tone: 'approved' },
  request_rejected: { icon: UserX, label: 'ไม่ได้รับอนุมัติ', tone: 'rejected' },
}

function configFor(item) {
  return typeConfig[item.type] || { icon: Bell, label: 'แจ้งเตือน', tone: 'default' }
}

function relativeTime(value) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value)) / 60000))
  if (minutes < 1) return 'เมื่อสักครู่'
  if (minutes < 60) return `${minutes} นาทีที่แล้ว`
  if (minutes < 1440) return `${Math.floor(minutes / 60)} ชั่วโมงที่แล้ว`
  if (minutes < 10080) return `${Math.floor(minutes / 1440)} วันที่แล้ว`
  return new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short' }).format(new Date(value))
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    notifications.value = await notificationsApi.list()
  } catch (requestError) {
    error.value = requestError.message
  } finally {
    loading.value = false
  }
}

async function open(item) {
  if (!item.read_at) {
    const saved = await notificationsApi.read(item.id)
    item.read_at = saved.read_at
  }
  if (item.activity_id) emit('view', item.activity_id)
}

async function readAll() {
  markingAll.value = true
  try {
    await notificationsApi.readAll()
    const now = new Date().toISOString()
    notifications.value.forEach(item => { item.read_at ||= now })
  } catch (requestError) {
    error.value = requestError.message
  } finally {
    markingAll.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="notification-page">
    <header class="notification-nav">
      <button @click="emit('back')"><ArrowLeft /> กลับ</button>
      <button class="member-brand" @click="emit('home')">
        <span class="ap-logo"><i></i><i></i><i></i></span>
        <b>KickMate</b>
      </button>
    </header>

    <main class="notification-main">
      <div class="notification-heading">
        <span><Bell /></span>
        <div>
          <small>NOTIFICATIONS</small>
          <h1>การแจ้งเตือน</h1>
          <p>{{ unread ? `มี ${unread} รายการที่ยังไม่ได้อ่าน` : 'อ่านครบทั้งหมดแล้ว' }}</p>
        </div>
        <button v-if="unread" :disabled="markingAll" @click="readAll">
          <CheckCheck /> {{ markingAll ? 'กำลังอัปเดต...' : 'อ่านทั้งหมด' }}
        </button>
      </div>

      <div v-if="!loading && !error && notifications.length" class="notification-stats">
        <article><b>{{ notifications.length }}</b><span>ทั้งหมด</span></article>
        <article :class="{ highlight: unread }"><b>{{ unread }}</b><span>ยังไม่อ่าน</span></article>
        <article><b>{{ notifications.filter(item => item.type === 'join_request').length }}</b><span>คำขอเข้าร่วม</span></article>
      </div>

      <div v-if="!loading && !error && notifications.length" class="notification-filters">
        <button :class="{ active: filter === 'all' }" @click="filter = 'all'">ทั้งหมด <b>{{ notifications.length }}</b></button>
        <button :class="{ active: filter === 'unread' }" @click="filter = 'unread'">ยังไม่อ่าน <b>{{ unread }}</b></button>
      </div>

      <div v-if="loading" class="activities-loading">
        <i></i>
        <p>กำลังโหลดการแจ้งเตือน...</p>
      </div>

      <div v-else-if="error" class="member-empty">
        <h3>โหลดไม่สำเร็จ</h3>
        <p>{{ error }}</p>
        <button @click="load">ลองอีกครั้ง</button>
      </div>

      <div v-else-if="filtered.length" class="notification-list">
        <button
          v-for="item in filtered"
          :key="item.id"
          :class="['notification-item', configFor(item).tone, { unread: !item.read_at }]"
          @click="open(item)"
        >
          <span class="notification-icon">
            <component :is="configFor(item).icon" />
          </span>
          <span class="notification-copy">
            <small>{{ configFor(item).label }}</small>
            <b>{{ item.title }}</b>
            <p>{{ item.body }}</p>
            <span class="notification-meta">
              <small>{{ relativeTime(item.created_at) }}</small>
              <small v-if="item.activity_title">• {{ item.activity_title }}</small>
            </span>
          </span>
          <ChevronRight v-if="item.activity_id" class="notification-arrow" />
        </button>
      </div>

      <div v-else-if="notifications.length && filter === 'unread'" class="member-empty">
        <CheckCheck />
        <h3>อ่านครบทุกรายการแล้ว</h3>
        <p>ไม่มีการแจ้งเตือนที่ยังไม่ได้อ่าน</p>
        <button @click="filter = 'all'">ดูทั้งหมด</button>
      </div>

      <div v-else class="member-empty">
        <Sparkles />
        <h3>ยังไม่มีการแจ้งเตือน</h3>
        <p>เมื่อมีคำขอเข้าร่วมหรืออัปเดตกิจกรรม ระบบจะแจ้งคุณที่นี่</p>
      </div>
    </main>
  </div>
</template>
