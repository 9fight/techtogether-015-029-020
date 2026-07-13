<script setup>
import { ArrowLeft, Bell, CalendarDays, Check, ChevronDown, Clock3, LayoutDashboard, MapPin, Plus, Search, SlidersHorizontal, Sparkles, Users, Volleyball, X } from '@lucide/vue'
import { computed, onMounted, ref, watch } from 'vue'
import { activitiesApi, formatThaiDate } from '../api.js'

const props = defineProps({ currentUser: { type: Object, default: null } })
const emit = defineEmits(['back', 'create', 'view', 'login', 'logout', 'my-activities', 'notifications'])

const query = ref('')
const activeSport = ref('ทั้งหมด')
const activeDay = ref('ทุกวัน')
const joinedIds = ref([])
const filterOpen = ref(false)
const toast = ref('')
const loading = ref(true)
const loadError = ref('')

const sports = ['ทั้งหมด', 'ฟุตบอล', 'บาสเกตบอล', 'วิ่ง', 'แบดมินตัน']
const days = ['ทุกวัน', 'วันนี้', 'พรุ่งนี้', 'สัปดาห์นี้']
const activities = ref([])
const tones = { ฟุตบอล:'neon', บาสเกตบอล:'lime', วิ่ง:'white', แบดมินตัน:'mint', วอลเลย์บอล:'yellow' }
function dayLabel(date) {
  const target = new Date(`${date}T00:00:00`); const today = new Date(); today.setHours(0,0,0,0)
  const diff = Math.round((target - today) / 86400000)
  return diff === 0 ? 'วันนี้' : diff === 1 ? 'พรุ่งนี้' : 'สัปดาห์นี้'
}
function normalize(activity) { return { ...activity, day:dayLabel(activity.date), date:formatThaiDate(activity.date), tone:tones[activity.sport] || 'neon' } }
async function loadActivities() {
  loading.value = true; loadError.value = ''
  try {
    activities.value = (await activitiesApi.list()).map(normalize)
    const participantLists = await Promise.all(activities.value.map(item => activitiesApi.participants(item.id)))
    joinedIds.value = props.currentUser
      ? activities.value.filter((_,index) => participantLists[index].some(person => person.display_name === props.currentUser.name)).map(item => item.id)
      : []
  }
  catch (error) { loadError.value = error.message }
  finally { loading.value = false }
}

const filtered = computed(() => activities.value.filter(activity => {
  const keyword = query.value.trim().toLowerCase()
  const matchesQuery = !keyword || [activity.title, activity.place, activity.sport].some(value => value.toLowerCase().includes(keyword))
  const matchesSport = activeSport.value === 'ทั้งหมด' || activity.sport === activeSport.value
  const matchesDay = activeDay.value === 'ทุกวัน' || activity.day === activeDay.value || (activeDay.value === 'สัปดาห์นี้' && ['วันนี้', 'พรุ่งนี้', 'สัปดาห์นี้'].includes(activity.day))
  return matchesQuery && matchesSport && matchesDay
}))

function resetFilters() { query.value = ''; activeSport.value = 'ทั้งหมด'; activeDay.value = 'ทุกวัน' }
async function join(activity) {
  if (!props.currentUser) { emit('login'); return }
  const wasJoined = joinedIds.value.includes(activity.id)
  if (!wasJoined && activity.joined >= activity.total) return
  try {
    const result = wasJoined ? await activitiesApi.leave(activity.id) : await activitiesApi.join(activity.id)
    activity.joined = result.activity?.joined ?? result.joined
  } catch (error) { toast.value = error.message; setTimeout(() => toast.value='',2600); return }
  if (wasJoined) {
    joinedIds.value = joinedIds.value.filter(id => id !== activity.id)
    toast.value = `ยกเลิกการเข้าร่วม “${activity.title}” แล้ว`
  } else {
    joinedIds.value.push(activity.id)
    toast.value = `เข้าร่วม “${activity.title}” สำเร็จ!`
  }
  setTimeout(() => { toast.value = '' }, 2600)
}
onMounted(loadActivities)
watch(() => props.currentUser?.name, (name, previous) => { if (name && name !== previous) loadActivities() })
</script>

<template>
  <div class="activities-page">
    <header class="activities-nav">
      <button class="back-button" aria-label="กลับหน้าหลัก" @click="$emit('back')"><ArrowLeft :size="20" /></button>
      <button class="activities-brand" @click="$emit('back')"><span class="ap-logo"><i></i><i></i><i></i></span><b>KickMate</b></button>
      <div class="activities-nav-actions"><button v-if="currentUser" class="ap-login ap-shortcut" @click="$emit('my-activities')"><LayoutDashboard/> กิจกรรมของฉัน</button><button v-if="currentUser" class="ap-icon" title="การแจ้งเตือน" @click="$emit('notifications')"><Bell/></button><button class="ap-login" @click="currentUser ? $emit('logout') : $emit('login')">{{ currentUser ? `${currentUser.name} · ออกจากระบบ` : 'เข้าสู่ระบบ' }}</button><button class="ap-create" @click="$emit('create')"><Plus :size="17" /> สร้างกิจกรรม</button></div>
    </header>

    <main class="activities-main">
      <section class="activities-intro">
        <div class="intro-copy"><span><Sparkles :size="15" /> FIND YOUR ACTIVITY</span><h1>ไปเล่น<br><em>อะไรดี?</em></h1><p>ค้นหากิจกรรมที่ใช่ ในเวลาที่ว่าง<br>แล้วออกไปเจอเพื่อนใหม่ในวิทยาลัย</p></div>
        <div class="intro-stats"><article><strong>{{ activities.length }}</strong><span>กิจกรรม<br>กำลังเปิดรับ</span></article><article><strong>{{ activities.reduce((sum, item) => sum + Number(item.joined || 0), 0) }}</strong><span>เพื่อน<br>พร้อมเข้าร่วม</span></article><i><Volleyball /></i></div>
      </section>

      <section class="finder" aria-label="ค้นหาและกรองกิจกรรม">
        <label class="search-box"><Search :size="20" /><input v-model="query" type="search" placeholder="ค้นหากีฬา หรือสถานที่..." /><button v-if="query" aria-label="ล้างคำค้นหา" @click="query='' "><X :size="17" /></button></label>
        <button class="filter-toggle" @click="filterOpen=!filterOpen"><SlidersHorizontal :size="18" /> ตัวกรอง <span v-if="activeSport !== 'ทั้งหมด' || activeDay !== 'ทุกวัน'">•</span><ChevronDown :size="16" /></button>
        <div class="quick-sports"><button v-for="sport in sports" :key="sport" :class="{active:activeSport===sport}" @click="activeSport=sport">{{ sport }}</button></div>
        <Transition name="filter-slide"><div v-if="filterOpen" class="filter-panel"><div><span>เลือกวัน</span><button v-for="day in days" :key="day" :class="{active:activeDay===day}" @click="activeDay=day">{{ day }}</button></div><button class="clear-filter" @click="resetFilters">ล้างตัวกรอง</button></div></Transition>
      </section>

      <section class="results">
        <div class="results-heading"><div><span>กิจกรรมที่พบ</span><h2>{{ filtered.length }} กิจกรรมรอคุณอยู่</h2></div><p><i></i> อัปเดตล่าสุดเมื่อสักครู่</p></div>

        <div v-if="loading" class="activities-loading"><i></i><p>กำลังค้นหากิจกรรมดี ๆ ให้คุณ...</p></div>
        <div v-else-if="loadError" class="empty-state"><span><X /></span><h3>เชื่อมต่อระบบกิจกรรมไม่ได้</h3><p>{{ loadError }}</p><button @click="loadActivities">ลองอีกครั้ง</button></div>
        <div v-else-if="filtered.length" class="activity-list">
          <article v-for="activity in filtered" :key="activity.id" class="activity-item" @click="$emit('view', activity.id)">
            <div class="activity-poster" :class="activity.tone"><span>{{ activity.sport }}</span><Volleyball /><strong>{{ activity.joined }}/{{ activity.total }}</strong><small>PLAY / CAMPUS</small></div>
            <div class="activity-info">
              <div class="activity-title-row"><div><span class="status"><i></i> เปิดรับอีก {{ activity.total - activity.joined }} คน</span><h3>{{ activity.title }}</h3></div><span class="level">{{ activity.level }}</span></div>
              <div class="activity-meta"><span><MapPin :size="17" /> {{ activity.place }}</span><span><CalendarDays :size="17" /> {{ activity.date }}</span><span><Clock3 :size="17" /> {{ activity.time }}</span></div>
              <div class="activity-bottom"><div class="host"><i>{{ activity.host[0] }}</i><span>สร้างโดย<br><b>{{ activity.host }}</b></span></div><div class="capacity"><span><Users :size="16" /> {{ activity.joined }}/{{ activity.total }} คน</span><i><b :style="{width:`${activity.joined/activity.total*100}%`}"></b></i></div><button :class="{joined:joinedIds.includes(activity.id)}" @click.stop="join(activity)"><Check v-if="joinedIds.includes(activity.id)" :size="18" /><Plus v-else :size="18" /> {{ joinedIds.includes(activity.id) ? 'เข้าร่วมแล้ว' : 'เข้าร่วม' }}</button></div>
            </div>
          </article>
        </div>

        <div v-else class="empty-state"><span><Search /></span><h3>ยังไม่เจอกิจกรรมที่ตรงกัน</h3><p>ลองเปลี่ยนคำค้นหา หรือเลือกตัวกรองอื่นดูนะ</p><button @click="resetFilters">ล้างตัวกรองทั้งหมด</button></div>
      </section>
    </main>

    <Transition name="toast"><div v-if="toast" class="join-toast"><span><Check :size="17" /></span>{{ toast }}</div></Transition>
  </div>
</template>
