<script setup>
import { ArrowLeft, Bell, CalendarDays, Check, Clock3, MapPin, Plus, Sparkles, Users, X } from '@lucide/vue'
import { computed, onMounted, ref } from 'vue'
import { activitiesApi, formatThaiDate } from '../api.js'

const emit = defineEmits(['home', 'view', 'edit', 'create', 'notifications'])
const activeTab = ref('created')
const data = ref({ created:[], joined:[] })
const requests = ref([])
const loading = ref(true)
const error = ref('')
const actionId = ref(null)
const tabs = computed(() => [
  { id:'created', label:'กิจกรรมที่สร้าง', count:data.value.created.length },
  { id:'joined', label:'กิจกรรมที่เข้าร่วม', count:data.value.joined.filter(item => item.membership_status === 'approved').length },
  { id:'requests', label:'รออนุมัติ', count:requests.value.length },
])
const visibleActivities = computed(() => activeTab.value === 'created' ? data.value.created : data.value.joined.filter(item => activeTab.value === 'joined' ? item.membership_status === 'approved' : item.membership_status === 'pending'))

async function load() {
  loading.value=true; error.value=''
  try { [data.value,requests.value] = await Promise.all([activitiesApi.myActivities(),activitiesApi.joinRequests()]) }
  catch (requestError) { error.value=requestError.message }
  finally { loading.value=false }
}
async function review(request, action) {
  actionId.value=request.id
  try { await activitiesApi.reviewRequest(request.activity_id,request.id,action); requests.value=requests.value.filter(item=>item.id!==request.id); await load() }
  catch (requestError) { error.value=requestError.message }
  finally { actionId.value=null }
}
onMounted(load)
</script>

<template>
  <div class="member-page">
    <header class="member-nav"><button @click="emit('home')"><ArrowLeft/> หน้าหลัก</button><button class="member-brand" @click="emit('home')"><span class="ap-logo"><i></i><i></i><i></i></span><b>KickMate</b></button><div><button class="member-bell" @click="emit('notifications')"><Bell/></button><button class="member-create" @click="emit('create')"><Plus/> สร้างกิจกรรม</button></div></header>
    <main class="member-main">
      <section class="member-hero"><div><span><Sparkles/> MY KICKMATE</span><h1>กิจกรรม<br><em>ของฉัน</em></h1><p>จัดการกิจกรรม สมาชิก และนัดที่คุณกำลังจะไป</p></div><div class="member-stats"><article><b>{{ data.created.length }}</b><span>กิจกรรมที่สร้าง</span></article><article><b>{{ data.joined.length }}</b><span>กิจกรรมที่เข้าร่วม</span></article><article><b>{{ requests.length }}</b><span>คำขอรออนุมัติ</span></article></div></section>
      <section class="member-content">
        <div class="member-tabs"><button v-for="tab in tabs" :key="tab.id" :class="{active:activeTab===tab.id}" @click="activeTab=tab.id">{{ tab.label }} <b>{{ tab.count }}</b></button></div>
        <div v-if="loading" class="activities-loading"><i></i><p>กำลังโหลดกิจกรรมของคุณ...</p></div>
        <div v-else-if="error" class="member-empty"><X/><h3>โหลดข้อมูลไม่สำเร็จ</h3><p>{{ error }}</p><button @click="load">ลองอีกครั้ง</button></div>
        <div v-else-if="activeTab==='requests' && requests.length" class="approval-list">
          <article v-for="request in requests" :key="request.id"><span class="request-avatar">{{ request.display_name[0] }}</span><div><small>ขอเข้าร่วม</small><h3>{{ request.display_name }}</h3><p>{{ request.activity_title }} • {{ request.sport }}</p></div><div><button class="reject" :disabled="actionId===request.id" @click="review(request,'reject')"><X/> ปฏิเสธ</button><button class="approve" :disabled="actionId===request.id" @click="review(request,'approve')"><Check/> อนุมัติ</button></div></article>
        </div>
        <div v-else-if="visibleActivities.length" class="my-activity-grid">
          <article v-for="activity in visibleActivities" :key="activity.id" @click="emit('view',activity.id)"><div class="my-card-art"><span>{{ activity.sport }}</span><strong>{{ activity.joined }}/{{ activity.total }}</strong></div><div class="my-card-body"><small v-if="activity.membership_status==='pending'">รอผู้สร้างอนุมัติ</small><h3>{{ activity.title }}</h3><p><MapPin/> {{ activity.place }}</p><div><span><CalendarDays/> {{ formatThaiDate(activity.date) }}</span><span><Clock3/> {{ activity.time }}</span></div><footer><span><Users/> {{ activity.joined }}/{{ activity.total }} คน</span><button v-if="activeTab==='created'" @click.stop="emit('edit',activity.id)">จัดการ</button></footer></div></article>
        </div>
        <div v-else class="member-empty"><Sparkles/><h3>{{ activeTab==='requests' ? 'ไม่มีคำขอรออนุมัติ' : 'ยังไม่มีกิจกรรมในรายการนี้' }}</h3><p>{{ activeTab==='created' ? 'สร้างกิจกรรมแรก แล้วชวนเพื่อนมาเล่นกัน' : 'ไปค้นหากิจกรรมที่ถูกใจได้เลย' }}</p><button v-if="activeTab==='created'" @click="emit('create')"><Plus/> สร้างกิจกรรม</button></div>
      </section>
    </main>
  </div>
</template>
