<script setup>
import { ArrowRight, CalendarDays, Clock3, Menu, Plus, Sparkles, Users, Volleyball, X } from '@lucide/vue'
import { onBeforeUnmount, onMounted, ref } from 'vue'
import ActivitiesPage from './views/ActivitiesPage.vue'
import CreateActivityPage from './views/CreateActivityPage.vue'
import ActivityDetailPage from './views/ActivityDetailPage.vue'
import NotFoundPage from './views/NotFoundPage.vue'
import ChatPage from './views/ChatPage.vue'
import AuthPage from './views/AuthPage.vue'
import { authApi, authToken } from './api.js'
const menuOpen = ref(false)
const currentUser = ref(null)
const returnAfterAuth = ref('/activities')
const detailMatch = () => window.location.pathname.match(/^\/activities\/(\d+)$/)
const editMatch = () => window.location.pathname.match(/^\/activities\/(\d+)\/edit$/)
const messageMatch = () => window.location.pathname.match(/^\/messages\/(\d+)$/)
const knownActivity = id => Number.isInteger(Number(id)) && Number(id) > 0
const pageFromPath = () => {
  if (window.location.pathname === '/') return 'home'
  if (window.location.pathname === '/activities') return 'activities'
  if (window.location.pathname === '/activities/create') return 'create'
  if (window.location.pathname === '/login') return 'login'
  if (window.location.pathname === '/register') return 'register'
  if (messageMatch()) return knownActivity(messageMatch()[1]) ? 'chat' : 'notfound'
  if (editMatch()) return knownActivity(editMatch()[1]) ? 'edit' : 'notfound'
  if (detailMatch()) return knownActivity(detailMatch()[1]) ? 'detail' : 'notfound'
  return 'notfound'
}
const currentPage = ref(pageFromPath())
const selectedActivityId = ref(Number(messageMatch()?.[1] || editMatch()?.[1] || detailMatch()?.[1] || 1))
const activities = [
  { sport:'ฟุตบอล', place:'โดมอเนกประสงค์', day:'วันนี้', time:'16:30 – 18:00 น.', joined:4, total:5, host:'นนท์ ปวช.2', tone:'lime' },
  { sport:'บาสเกตบอล', place:'สนามบาส อาคาร 4', day:'พรุ่งนี้', time:'17:00 – 18:30 น.', joined:6, total:8, host:'มิกซ์ ปวส.1', tone:'mint' },
  { sport:'วิ่งออกกำลัง', place:'รอบสนามฟุตบอล', day:'ศุกร์นี้', time:'16:00 – 17:00 น.', joined:3, total:6, host:'เจน ปวช.3', tone:'sun' },
]
const ticker = ['ฟุตบอลเย็นนี้', 'ขาดอีก 1 คน', 'โดมอเนกประสงค์', '16:30 – 18:00', 'เพื่อนใหม่รออยู่']
const syncPath = () => { currentPage.value = pageFromPath(); selectedActivityId.value = Number(messageMatch()?.[1] || editMatch()?.[1] || detailMatch()?.[1] || 1) }
const openActivities = () => { history.pushState({}, '', '/activities'); currentPage.value = 'activities'; window.scrollTo(0, 0) }
const openAuth = (mode = 'login', returnTo = '/activities') => { returnAfterAuth.value = returnTo; history.pushState({}, '', `/${mode}`); currentPage.value = mode; menuOpen.value = false; window.scrollTo(0, 0) }
const openCreate = () => { if (!currentUser.value) return openAuth('login', '/activities/create'); history.pushState({}, '', '/activities/create'); currentPage.value = 'create'; window.scrollTo(0, 0) }
const openDetail = id => { history.pushState({}, '', `/activities/${id}`); selectedActivityId.value = id; currentPage.value = 'detail'; window.scrollTo(0, 0) }
const openEdit = id => { if (!currentUser.value) return openAuth('login', `/activities/${id}/edit`); history.pushState({}, '', `/activities/${id}/edit`); selectedActivityId.value = id; currentPage.value = 'edit'; window.scrollTo(0, 0) }
const openChat = id => { history.pushState({}, '', `/messages/${id}`); selectedActivityId.value = id; currentPage.value = 'chat'; window.scrollTo(0, 0) }
const showNotFound = () => { currentPage.value = 'notfound'; window.scrollTo(0, 0) }
const goHome = () => { history.pushState({}, '', '/'); currentPage.value = 'home'; window.scrollTo(0, 0) }
const authenticated = user => {
  currentUser.value = user
  const destination = returnAfterAuth.value
  if (destination === '/activities/create') return openCreate()
  const editDestination = destination.match(/^\/activities\/(\d+)\/edit$/)
  if (editDestination) return openEdit(Number(editDestination[1]))
  openActivities()
}
const logout = () => { authToken.clear(); currentUser.value = null; goHome() }
onMounted(async () => {
  window.addEventListener('popstate', syncPath)
  const protectedDestination = ['create', 'edit'].includes(currentPage.value) ? window.location.pathname : ''
  if (!authToken.get()) {
    if (protectedDestination) openAuth('login', protectedDestination)
    return
  }
  try { currentUser.value = (await authApi.me()).user }
  catch {
    authToken.clear()
    if (protectedDestination) openAuth('login', protectedDestination)
  }
})
onBeforeUnmount(() => window.removeEventListener('popstate', syncPath))
</script>

<template>
  <div v-if="currentPage === 'home'" class="page">
    <header class="nav">
      <a class="brand" href="#"><span class="logo"><i></i><i></i><i></i></span><b>KickMate</b></a>
      <nav class="links"><a href="#activities">กิจกรรม</a><a href="#how">วิธีใช้งาน</a><a href="#about">เกี่ยวกับเรา</a></nav>
      <div class="nav-actions"><button class="sign-in" @click="currentUser ? logout() : openAuth('login')">{{ currentUser ? `${currentUser.name} · ออกจากระบบ` : 'เข้าสู่ระบบ' }}</button><button class="dark-btn" @click="openCreate"><Plus :size="17"/> สร้างกิจกรรม</button></div>
      <button class="menu" aria-label="เปิดเมนู" @click="menuOpen=!menuOpen"><X v-if="menuOpen"/><Menu v-else/></button>
      <Transition name="pop"><nav v-if="menuOpen" class="mobile-nav"><a href="#activities" @click="menuOpen=false">กิจกรรม</a><a href="#how" @click="menuOpen=false">วิธีใช้งาน</a><a href="#about" @click="menuOpen=false">เกี่ยวกับเรา</a><button class="sign-in" @click="currentUser ? logout() : openAuth('login')">{{ currentUser ? 'ออกจากระบบ' : 'เข้าสู่ระบบ' }}</button><button class="dark-btn" @click="openCreate"><Plus :size="17"/> สร้างกิจกรรม</button></nav></Transition>
    </header>

    <main>
      <section class="hero">
        <div class="grid-pattern"></div>
        <div class="glow glow-left"></div><div class="glow glow-right"></div>
        <span class="float-shape shape-one"></span><span class="float-shape shape-two"></span><span class="float-shape shape-three"></span>
        <div class="copy">
          <span class="eyebrow"><Sparkles :size="15"/> KICKMATE CAMPUS CLUB <i>•</i> PRESENTS</span>
          <div class="hero-label">กิจกรรมของชาวเทคนิค <span>2026</span></div>
          <h1><span>นัดเพื่อน</span><br><em>ไปเล่นกัน!</em></h1>
          <p>คนไม่ครบไม่เป็นไร — สร้างนัด ชวนเพื่อนใหม่<br>แล้วเปลี่ยนเวลาว่างให้เป็นช่วงเวลาดี ๆ ด้วยกัน</p>
          <div class="hero-actions"><button class="primary" @click="openActivities">ดูกิจกรรมใกล้ฉัน <ArrowRight :size="19"/></button><button class="secondary" @click="openCreate"><Plus :size="19"/> สร้างนัดใหม่</button></div>
          <div class="proof"><div><i>น</i><i>ม</i><i>จ</i><i>+</i></div><span><b>120+ นักศึกษา</b><br>พร้อมออกไปทำกิจกรรมด้วยกัน</span></div>
        </div>
        <div class="hero-sticker sticker-one"><span>วันนี้</span><b>16:30</b><small>โดมอเนกประสงค์</small></div>
        <div class="hero-sticker sticker-two"><Volleyball/><span><b>4/5</b> คน</span><small>ขาดอีก 1 คน</small></div>
        <div class="hero-ball"><Volleyball/></div>
      </section>

      <div class="ticker" aria-label="ประกาศกิจกรรม">
        <div class="ticker-track">
          <template v-for="round in 2" :key="round"><span v-for="item in ticker" :key="`${round}-${item}`"><Sparkles :size="17"/> {{item}}</span></template>
        </div>
      </div>

      <section id="activities" class="activities">
        <div class="section-head"><div><span>กิจกรรมที่กำลังเปิดรับ</span><h2>วันนี้ ไปทำอะไรดี?</h2></div><button @click="openActivities">ดูกิจกรรมทั้งหมด <ArrowRight :size="18"/></button></div>
        <div class="card-grid"><article v-for="activity in activities" :key="activity.place" class="card"><div class="card-art" :class="activity.tone"><span><Volleyball :size="24"/></span><b>{{activity.sport}}</b><small>เหลือ {{activity.total-activity.joined}} ที่</small></div><div class="card-body"><h3>{{activity.place}}</h3><div class="details"><span><CalendarDays :size="15"/> {{activity.day}}</span><span><Clock3 :size="15"/> {{activity.time}}</span></div><div class="progress"><i :style="{width:`${activity.joined/activity.total*100}%`}"></i></div><footer><span><i>{{activity.host[0]}}</i>{{activity.host}}</span><b>{{activity.joined}}/{{activity.total}} คน</b></footer></div></article></div>
      </section>

      <section id="how" class="how"><div class="how-copy"><span>เริ่มต้นง่ายมาก</span><h2>แค่ 3 ขั้นตอน<br>ก็ได้เพื่อนร่วมทีม</h2><p>ไม่ว่าจะมีทีมอยู่แล้วหรือมาคนเดียว<br>ทุกคนก็เริ่มกิจกรรมดี ๆ ได้</p></div><div class="steps"><article><small>01</small><i><CalendarDays/></i><h3>เลือกกิจกรรม</h3><p>ค้นหานัดที่ตรงกับเวลาว่างและสิ่งที่คุณชอบ</p></article><article><small>02</small><i><Users/></i><h3>กดเข้าร่วม</h3><p>ดูจำนวนคน สถานที่ แล้วกดเข้าร่วมได้ทันที</p></article><article><small>03</small><i><Sparkles/></i><h3>ออกไปสนุก</h3><p>เจอเพื่อนใหม่ แล้วใช้เวลาว่างให้สนุกกว่าเดิม</p></article></div></section>
    </main>

    <footer id="about" class="footer"><div class="footer-cta"><div><span>พร้อมออกไปเล่นหรือยัง?</span><h2>กิจกรรมดี ๆ เริ่มที่คำว่า “ไปกัน”</h2></div><button @click="openCreate">สร้างกิจกรรมแรกของคุณ <ArrowRight :size="19"/></button></div><div class="footer-bottom"><a class="brand" href="#"><span class="logo"><i></i><i></i><i></i></span><b>KickMate</b></a><p>โปรเจกต์สำหรับนักศึกษาวิทยาลัยเทคนิค • 2026</p><p>Make friends, make a move.</p></div></footer>
  </div>
  <AuthPage v-else-if="currentPage === 'login' || currentPage === 'register'" :key="currentPage" :initial-mode="currentPage" @back="goHome" @authenticated="authenticated" />
  <ActivitiesPage v-else-if="currentPage === 'activities'" :current-user="currentUser" @back="goHome" @login="openAuth('login')" @logout="logout" @create="openCreate" @view="openDetail" />
  <CreateActivityPage v-else-if="currentPage === 'create'" mode="create" @back="openActivities" @home="goHome" />
  <CreateActivityPage v-else-if="currentPage === 'edit'" :key="`edit-${selectedActivityId}`" mode="edit" :activity-id="selectedActivityId" @back="openDetail(selectedActivityId)" @deleted="openActivities" @home="goHome" />
  <ActivityDetailPage v-else-if="currentPage === 'detail'" :activity-id="selectedActivityId" @back="openActivities" @home="goHome" @edit="openEdit" @message="openChat" @notfound="showNotFound" />
  <ChatPage v-else-if="currentPage === 'chat'" :key="`chat-${selectedActivityId}`" :conversation-id="selectedActivityId" @back="openDetail(selectedActivityId)" @home="goHome" @select="openChat" />
  <NotFoundPage v-else @home="goHome" @activities="openActivities" />
</template>
