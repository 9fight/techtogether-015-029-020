<script setup>
import { ArrowLeft, Bell, CheckCheck, ChevronRight, Sparkles } from '@lucide/vue'
import { computed, onMounted, ref } from 'vue'
import { notificationsApi } from '../api.js'

const emit = defineEmits(['back', 'home', 'view'])
const notifications = ref([])
const loading = ref(true)
const error = ref('')
const unread = computed(() => notifications.value.filter(item => !item.read_at).length)
function relativeTime(value) {
  const minutes = Math.max(0,Math.floor((Date.now()-new Date(value))/60000))
  if (minutes < 1) return 'เมื่อสักครู่'
  if (minutes < 60) return `${minutes} นาทีที่แล้ว`
  if (minutes < 1440) return `${Math.floor(minutes/60)} ชั่วโมงที่แล้ว`
  return new Intl.DateTimeFormat('th-TH',{day:'numeric',month:'short'}).format(new Date(value))
}
async function load() { loading.value=true; try { notifications.value=await notificationsApi.list() } catch(e){ error.value=e.message } finally { loading.value=false } }
async function open(item) { if (!item.read_at) { const saved=await notificationsApi.read(item.id); item.read_at=saved.read_at }; if(item.activity_id) emit('view',item.activity_id) }
async function readAll() { await notificationsApi.readAll(); const now=new Date().toISOString(); notifications.value.forEach(item=>item.read_at ||= now) }
onMounted(load)
</script>

<template>
  <div class="notification-page"><header class="notification-nav"><button @click="emit('back')"><ArrowLeft/> กลับ</button><button class="member-brand" @click="emit('home')"><span class="ap-logo"><i></i><i></i><i></i></span><b>KickMate</b></button></header><main class="notification-main"><div class="notification-heading"><span><Bell/></span><div><small>NOTIFICATIONS</small><h1>การแจ้งเตือน</h1><p>{{ unread ? `มี ${unread} รายการที่ยังไม่ได้อ่าน` : 'อ่านครบทั้งหมดแล้ว' }}</p></div><button v-if="unread" @click="readAll"><CheckCheck/> อ่านทั้งหมด</button></div><div v-if="loading" class="activities-loading"><i></i><p>กำลังโหลดการแจ้งเตือน...</p></div><div v-else-if="error" class="member-empty"><h3>โหลดไม่สำเร็จ</h3><p>{{ error }}</p><button @click="load">ลองอีกครั้ง</button></div><div v-else-if="notifications.length" class="notification-list"><button v-for="item in notifications" :key="item.id" :class="{unread:!item.read_at}" @click="open(item)"><i></i><span><b>{{ item.title }}</b><p>{{ item.body }}</p><small>{{ relativeTime(item.created_at) }}</small></span><ChevronRight v-if="item.activity_id"/></button></div><div v-else class="member-empty"><Sparkles/><h3>ยังไม่มีการแจ้งเตือน</h3><p>เมื่อมีกิจกรรมใหม่ ระบบจะแจ้งคุณที่นี่</p></div></main></div>
</template>
