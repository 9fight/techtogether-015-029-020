<script setup>
import { ArrowLeft, CalendarDays, Check, ChevronDown, Clock3, MapPin, Plus, Search, SlidersHorizontal, Sparkles, Users, Volleyball, X } from '@lucide/vue'
import { computed, ref } from 'vue'

defineEmits(['back', 'create', 'view'])

const query = ref('')
const activeSport = ref('ทั้งหมด')
const activeDay = ref('ทุกวัน')
const joinedIds = ref([])
const filterOpen = ref(false)
const toast = ref('')

const sports = ['ทั้งหมด', 'ฟุตบอล', 'บาสเกตบอล', 'วิ่ง', 'แบดมินตัน']
const days = ['ทุกวัน', 'วันนี้', 'พรุ่งนี้', 'สัปดาห์นี้']
const activities = [
  { id: 1, sport: 'ฟุตบอล', title: 'เย็นนี้ เตะบอลกัน!', place: 'โดมอเนกประสงค์', day: 'วันนี้', date: '13 ก.ค.', time: '16:30 – 18:00 น.', joined: 4, total: 5, host: 'นนท์', level: 'เล่นสนุก', tone: 'neon' },
  { id: 2, sport: 'บาสเกตบอล', title: 'ชู้ตบาสหลังเลิกเรียน', place: 'สนามบาส อาคาร 4', day: 'วันนี้', date: '13 ก.ค.', time: '17:00 – 18:30 น.', joined: 6, total: 8, host: 'มิกซ์', level: 'ทุกระดับ', tone: 'lime' },
  { id: 3, sport: 'วิ่ง', title: 'Easy run ชิล ๆ 3K', place: 'รอบสนามฟุตบอล', day: 'พรุ่งนี้', date: '14 ก.ค.', time: '16:00 – 17:00 น.', joined: 3, total: 6, host: 'เจน', level: 'มือใหม่ได้', tone: 'white' },
  { id: 4, sport: 'แบดมินตัน', title: 'ตีแบดคู่ หาอีก 2 คน', place: 'โรงยิม อาคารกีฬา', day: 'พรุ่งนี้', date: '14 ก.ค.', time: '15:30 – 17:00 น.', joined: 2, total: 4, host: 'ปอนด์', level: 'พอเล่นได้', tone: 'mint' },
  { id: 5, sport: 'ฟุตบอล', title: 'ฟุตบอล 7 คน ทีมช่างยนต์', place: 'สนามฟุตบอลใหญ่', day: 'สัปดาห์นี้', date: '16 ก.ค.', time: '16:30 – 18:30 น.', joined: 10, total: 14, host: 'โอม', level: 'ทุกระดับ', tone: 'forest' },
  { id: 6, sport: 'วิ่ง', title: 'Morning run ก่อนเข้าเรียน', place: 'ลานหน้าเสาธง', day: 'สัปดาห์นี้', date: '17 ก.ค.', time: '06:30 – 07:15 น.', joined: 4, total: 10, host: 'ใบเฟิร์น', level: 'ชิล ๆ', tone: 'yellow' },
]

const filtered = computed(() => activities.filter(activity => {
  const keyword = query.value.trim().toLowerCase()
  const matchesQuery = !keyword || [activity.title, activity.place, activity.sport].some(value => value.toLowerCase().includes(keyword))
  const matchesSport = activeSport.value === 'ทั้งหมด' || activity.sport === activeSport.value
  const matchesDay = activeDay.value === 'ทุกวัน' || activity.day === activeDay.value || (activeDay.value === 'สัปดาห์นี้' && ['วันนี้', 'พรุ่งนี้', 'สัปดาห์นี้'].includes(activity.day))
  return matchesQuery && matchesSport && matchesDay
}))

function resetFilters() { query.value = ''; activeSport.value = 'ทั้งหมด'; activeDay.value = 'ทุกวัน' }
function join(activity) {
  if (joinedIds.value.includes(activity.id)) {
    joinedIds.value = joinedIds.value.filter(id => id !== activity.id)
    toast.value = `ยกเลิกการเข้าร่วม “${activity.title}” แล้ว`
  } else {
    joinedIds.value.push(activity.id)
    toast.value = `เข้าร่วม “${activity.title}” สำเร็จ!`
  }
  setTimeout(() => { toast.value = '' }, 2600)
}
</script>

<template>
  <div class="activities-page">
    <header class="activities-nav">
      <button class="back-button" aria-label="กลับหน้าหลัก" @click="$emit('back')"><ArrowLeft :size="20" /></button>
      <button class="activities-brand" @click="$emit('back')"><span class="ap-logo"><i></i><i></i><i></i></span><b>KickMate</b></button>
      <div class="activities-nav-actions"><button class="ap-login">เข้าสู่ระบบ</button><button class="ap-create" @click="$emit('create')"><Plus :size="17" /> สร้างกิจกรรม</button></div>
    </header>

    <main class="activities-main">
      <section class="activities-intro">
        <div class="intro-copy"><span><Sparkles :size="15" /> FIND YOUR ACTIVITY</span><h1>ไปเล่น<br><em>อะไรดี?</em></h1><p>ค้นหากิจกรรมที่ใช่ ในเวลาที่ว่าง<br>แล้วออกไปเจอเพื่อนใหม่ในวิทยาลัย</p></div>
        <div class="intro-stats"><article><strong>12</strong><span>กิจกรรม<br>กำลังเปิดรับ</span></article><article><strong>38</strong><span>เพื่อน<br>พร้อมเข้าร่วม</span></article><i><Volleyball /></i></div>
      </section>

      <section class="finder" aria-label="ค้นหาและกรองกิจกรรม">
        <label class="search-box"><Search :size="20" /><input v-model="query" type="search" placeholder="ค้นหากีฬา หรือสถานที่..." /><button v-if="query" aria-label="ล้างคำค้นหา" @click="query='' "><X :size="17" /></button></label>
        <button class="filter-toggle" @click="filterOpen=!filterOpen"><SlidersHorizontal :size="18" /> ตัวกรอง <span v-if="activeSport !== 'ทั้งหมด' || activeDay !== 'ทุกวัน'">•</span><ChevronDown :size="16" /></button>
        <div class="quick-sports"><button v-for="sport in sports" :key="sport" :class="{active:activeSport===sport}" @click="activeSport=sport">{{ sport }}</button></div>
        <Transition name="filter-slide"><div v-if="filterOpen" class="filter-panel"><div><span>เลือกวัน</span><button v-for="day in days" :key="day" :class="{active:activeDay===day}" @click="activeDay=day">{{ day }}</button></div><button class="clear-filter" @click="resetFilters">ล้างตัวกรอง</button></div></Transition>
      </section>

      <section class="results">
        <div class="results-heading"><div><span>กิจกรรมที่พบ</span><h2>{{ filtered.length }} กิจกรรมรอคุณอยู่</h2></div><p><i></i> อัปเดตล่าสุดเมื่อสักครู่</p></div>

        <div v-if="filtered.length" class="activity-list">
          <article v-for="activity in filtered" :key="activity.id" class="activity-item" @click="$emit('view', activity.id)">
            <div class="activity-poster" :class="activity.tone"><span>{{ activity.sport }}</span><Volleyball /><strong>{{ activity.joined + (joinedIds.includes(activity.id) ? 1 : 0) }}/{{ activity.total }}</strong><small>PLAY / CAMPUS</small></div>
            <div class="activity-info">
              <div class="activity-title-row"><div><span class="status"><i></i> เปิดรับอีก {{ activity.total - activity.joined - (joinedIds.includes(activity.id) ? 1 : 0) }} คน</span><h3>{{ activity.title }}</h3></div><span class="level">{{ activity.level }}</span></div>
              <div class="activity-meta"><span><MapPin :size="17" /> {{ activity.place }}</span><span><CalendarDays :size="17" /> {{ activity.date }}</span><span><Clock3 :size="17" /> {{ activity.time }}</span></div>
              <div class="activity-bottom"><div class="host"><i>{{ activity.host[0] }}</i><span>สร้างโดย<br><b>{{ activity.host }}</b></span></div><div class="capacity"><span><Users :size="16" /> {{ activity.joined + (joinedIds.includes(activity.id) ? 1 : 0) }}/{{ activity.total }} คน</span><i><b :style="{width:`${(activity.joined+(joinedIds.includes(activity.id)?1:0))/activity.total*100}%`}"></b></i></div><button :class="{joined:joinedIds.includes(activity.id)}" @click.stop="join(activity)"><Check v-if="joinedIds.includes(activity.id)" :size="18" /><Plus v-else :size="18" /> {{ joinedIds.includes(activity.id) ? 'เข้าร่วมแล้ว' : 'เข้าร่วม' }}</button></div>
            </div>
          </article>
        </div>

        <div v-else class="empty-state"><span><Search /></span><h3>ยังไม่เจอกิจกรรมที่ตรงกัน</h3><p>ลองเปลี่ยนคำค้นหา หรือเลือกตัวกรองอื่นดูนะ</p><button @click="resetFilters">ล้างตัวกรองทั้งหมด</button></div>
      </section>
    </main>

    <Transition name="toast"><div v-if="toast" class="join-toast"><span><Check :size="17" /></span>{{ toast }}</div></Transition>
  </div>
</template>
