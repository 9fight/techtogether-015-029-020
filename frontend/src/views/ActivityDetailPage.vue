<script setup>
import { ArrowLeft, CalendarDays, Check, ChevronRight, Clock3, Flag, MapPin, MessageCircle, Pencil, Share2, ShieldCheck, Sparkles, Users, Volleyball } from '@lucide/vue'
import { computed, onMounted, ref } from 'vue'
import ConfirmModal from '../components/ConfirmModal.vue'
import ReportActivityModal from '../components/ReportActivityModal.vue'
import { activitiesApi, formatThaiDate } from '../api.js'

const props = defineProps({ activityId: { type: Number, default: 1 } })
const emit = defineEmits(['back', 'home', 'edit', 'message', 'notfound'])
const joined = ref(false)
const notice = ref('')
const showLeaveConfirm = ref(false)
const showReport = ref(false)
const serverActivity = ref(null)
const loading = ref(true)
const loadError = ref('')

const activities = {
  1: { sport:'ฟุตบอล', title:'เย็นนี้ เตะบอลกัน!', place:'โดมอเนกประสงค์', date:'วันนี้ • 13 กรกฎาคม 2569', time:'16:30 – 18:00 น.', joined:4, total:5, level:'เล่นสนุก', host:'นนท์', hostInfo:'ปวช.2 • ช่างยนต์', description:'ชวนมาเตะบอลหลังเลิกเรียนครับ เล่นกันแบบสนุก ๆ ไม่ซีเรียสเรื่องฝีมือ ใครมาคนเดียวก็มาได้เลย ทีมเราเป็นกันเองมาก ขอแค่ตรงเวลาและพร้อมวิ่งไปด้วยกัน!', note:['รองเท้าผ้าใบหรือรองเท้าสตั๊ด','น้ำดื่มส่วนตัว','เสื้อสีเข้มหรือสีขาว'], members:['นนท์','บาส','ฟิล์ม','ต้น'] },
  2: { sport:'บาสเกตบอล', title:'ชู้ตบาสหลังเลิกเรียน', place:'สนามบาส อาคาร 4', date:'วันนี้ • 13 กรกฎาคม 2569', time:'17:00 – 18:30 น.', joined:6, total:8, level:'ทุกระดับ', host:'มิกซ์', hostInfo:'ปวส.1 • ไฟฟ้า', description:'มาแบ่งทีมเล่นบาสกันหลังเลิกเรียน เน้นสนุก ได้เหงื่อ มือใหม่เข้าร่วมได้ มีลูกบาสให้แล้วครับ', note:['รองเท้ากีฬา','น้ำดื่ม','ชุดที่เคลื่อนไหวสะดวก'], members:['มิกซ์','กาย','บีม','อาร์ต','เจ','ปาล์ม'] },
  3: { sport:'วิ่ง', title:'Easy run ชิล ๆ 3K', place:'รอบสนามฟุตบอล', date:'พรุ่งนี้ • 14 กรกฎาคม 2569', time:'16:00 – 17:00 น.', joined:3, total:6, level:'มือใหม่ได้', host:'เจน', hostInfo:'ปวช.3 • คอมพิวเตอร์', description:'วิ่ง easy pace ระยะประมาณ 3 กิโลเมตร เหมาะกับคนเพิ่งเริ่ม จะวิ่งสลับเดินก็ได้ ไม่มีใครถูกทิ้งไว้ข้างหลังแน่นอน', note:['รองเท้าวิ่ง','น้ำดื่ม','ผ้าขนหนูผืนเล็ก'], members:['เจน','เมย์','ฝน'] },
  4: { sport:'แบดมินตัน', title:'ตีแบดคู่ หาอีก 2 คน', place:'โรงยิม อาคารกีฬา', date:'พรุ่งนี้ • 14 กรกฎาคม 2569', time:'15:30 – 17:00 น.', joined:2, total:4, level:'พอเล่นได้', host:'ปอนด์', hostInfo:'ปวช.2 • อิเล็กทรอนิกส์', description:'หาเพื่อนตีแบดประเภทคู่ครับ มีสนามและลูกแบดแล้ว เล่นกันแบบเป็นกันเอง สลับคู่กันได้ตลอด', note:['ไม้แบดมินตัน','รองเท้ากีฬา','น้ำดื่ม'], members:['ปอนด์','เฟิร์ส'] },
  5: { sport:'ฟุตบอล', title:'ฟุตบอล 7 คน ทีมช่างยนต์', place:'สนามฟุตบอลใหญ่', date:'16 กรกฎาคม 2569', time:'16:30 – 18:30 น.', joined:10, total:14, level:'ทุกระดับ', host:'โอม', hostInfo:'ปวส.1 • ช่างยนต์', description:'รวมทีมฟุตบอล 7 คน มาแบ่งข้างเล่นกันครับ เปิดรับทุกแผนกและทุกระดับ เน้นรู้จักเพื่อนใหม่', note:['รองเท้าสตั๊ด','เสื้อสีเข้มหรือขาว','น้ำดื่ม'], members:['โอม','อาร์ม','เต้','นัท','วิน','บอส','โจ','แม็กซ์','นนท์','ปาล์ม'] },
  6: { sport:'วิ่ง', title:'Morning run ก่อนเข้าเรียน', place:'ลานหน้าเสาธง', date:'17 กรกฎาคม 2569', time:'06:30 – 07:15 น.', joined:4, total:10, level:'ชิล ๆ', host:'ใบเฟิร์น', hostInfo:'ปวช.3 • การบัญชี', description:'ชวนวิ่งรับอากาศตอนเช้าก่อนเข้าเรียน pace สบาย ๆ ระยะประมาณ 2–3 กิโลเมตร มือใหม่มาได้ค่ะ', note:['รองเท้าวิ่ง','น้ำดื่ม','ชุดสำหรับเปลี่ยน'], members:['ใบเฟิร์น','แก้ม','พีท','ออม'] },
}
const fallback = activities[props.activityId] || activities[1]
const activity = computed(() => serverActivity.value || fallback)
const currentCount = computed(() => activity.value.joined + (joined.value ? 1 : 0))
const spotsLeft = computed(() => activity.value.total - currentCount.value)

async function toggleJoin() {
  if (joined.value) { showLeaveConfirm.value = true; return }
  try { await activitiesApi.update(props.activityId, { joined: currentCount.value + 1 }); joined.value = true; notice.value = 'เข้าร่วมกิจกรรมสำเร็จ! เจอกันที่สนามนะ' }
  catch (error) { notice.value = error.message }
  setTimeout(() => notice.value = '', 2800)
}
async function leaveActivity() {
  showLeaveConfirm.value = false
  try { await activitiesApi.update(props.activityId, { joined: Math.max(0,currentCount.value - 1) }); joined.value = false; notice.value = 'ยกเลิกการเข้าร่วมแล้ว' }
  catch (error) { notice.value = error.message }
  setTimeout(() => notice.value = '', 2800)
}
function reportSubmitted() { showReport.value = false; notice.value = 'ส่งรายงานแล้ว ขอบคุณที่ช่วยดูแลชุมชน'; setTimeout(() => notice.value='', 2800) }
async function share() {
  try { await navigator.clipboard.writeText(window.location.href); notice.value = 'คัดลอกลิงก์กิจกรรมแล้ว' }
  catch { notice.value = 'พร้อมแชร์กิจกรรมนี้แล้ว' }
  setTimeout(() => notice.value = '', 2400)
}
async function loadActivity() {
  loading.value = true; loadError.value = ''
  try {
    const data = await activitiesApi.get(props.activityId)
    serverActivity.value = {
      ...data,
      date: formatThaiDate(data.date, 'long'),
      hostInfo: data.host_info || 'นักศึกษาวิทยาลัยเทคนิค',
      note: data.note || ['รองเท้ากีฬา','น้ำดื่มส่วนตัว','ชุดที่เคลื่อนไหวสะดวก'],
      members: Array.from({ length:data.joined }, (_,i) => i === 0 ? data.host : `สมาชิก ${i+1}`),
    }
  } catch (error) { if (error.status === 404) emit('notfound'); else loadError.value = error.message }
  finally { loading.value = false }
}
onMounted(loadActivity)
</script>

<template>
  <div class="detail-page">
    <header class="detail-nav">
      <button class="detail-back" @click="emit('back')"><ArrowLeft :size="19" /> กิจกรรมทั้งหมด</button>
      <button class="detail-brand" @click="emit('home')"><span class="dp-logo"><i></i><i></i><i></i></span><b>KickMate</b></button>
      <div><button aria-label="แชร์กิจกรรม" @click="share"><Share2 :size="18" /></button><button aria-label="แก้ไขกิจกรรม" title="แก้ไขกิจกรรม" @click="emit('edit', activityId)"><Pencil :size="18" /></button></div>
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

          <section class="detail-section"><div class="detail-section-title"><span>02</span><h2>สถานที่นัดพบ</h2></div><div class="location-card"><div class="map-visual"><i></i><i></i><i></i><span><MapPin /></span><small>COLLEGE<br>CAMPUS</small></div><div><span>จุดนัดพบ</span><h3>{{ activity.place }}</h3><p>เจอกันบริเวณทางเข้าด้านหน้า ก่อนเวลาเริ่มประมาณ 10 นาที</p><button><MapPin :size="16" /> ดูเส้นทาง</button></div></div></section>

          <section class="detail-section"><div class="detail-section-title"><span>03</span><h2>สิ่งที่ควรเตรียม</h2></div><div class="prepare-list"><span v-for="(item,index) in activity.note" :key="item"><i><Check /></i><b>{{ item }}</b><small>0{{ index+1 }}</small></span></div></section>

          <section class="detail-section members-section"><div class="detail-section-title"><span>04</span><h2>เพื่อนที่เข้าร่วม</h2></div><div class="members-head"><div class="member-avatars"><i v-for="(member,index) in activity.members" :key="member" :style="{ '--i': index }">{{ member[0] }}</i><i v-if="joined">ค</i></div><p><b>{{ currentCount }} คนเข้าร่วมแล้ว</b><br>เหลืออีก {{ spotsLeft }} ที่ แล้วมาเจอกัน!</p></div><div class="member-names"><span v-for="member in activity.members" :key="member"><i>{{ member[0] }}</i><b>{{ member }}</b><small>เข้าร่วมแล้ว</small></span><span v-if="joined"><i>ค</i><b>คุณ</b><small>เข้าร่วมเมื่อสักครู่</small></span></div></section>
        </div>

        <aside class="detail-aside">
          <article class="host-card"><span>ผู้สร้างกิจกรรม</span><div><i>{{ activity.host[0] }}</i><div><h3>{{ activity.host }}</h3><p>{{ activity.hostInfo }}</p></div><b><ShieldCheck :size="15" /> ยืนยันแล้ว</b></div><p>“อยากให้ทุกคนได้ออกมาเล่นและรู้จักเพื่อนใหม่ครับ”</p><button @click="emit('message', activityId)"><MessageCircle :size="17" /> ส่งข้อความ</button></article>
          <article class="join-card"><div><span><Users :size="18" /> สถานะกิจกรรม</span><b v-if="spotsLeft > 0"><i></i> เปิดรับอีก {{ spotsLeft }} คน</b><b v-else class="full">สมาชิกครบแล้ว</b></div><h3>พร้อมไปเล่นด้วยกันไหม?</h3><p>กดเข้าร่วมแล้วอย่าลืมมาตรงเวลานะ</p><button :class="{joined}" :disabled="spotsLeft===0 && !joined" @click="toggleJoin"><Check v-if="joined" :size="19" /><template v-if="joined">เข้าร่วมแล้ว</template><template v-else>ขอเข้าร่วม <ChevronRight :size="18" /></template></button><small v-if="joined"><Check :size="12" /> เพิ่มกิจกรรมไว้ในรายการของคุณแล้ว</small><small v-else>ยกเลิกได้ตลอดก่อนกิจกรรมเริ่ม</small></article>
          <button class="report-button" @click="showReport=true"><Flag :size="14" /> รายงานกิจกรรมนี้</button>
        </aside>
      </div>
    </main>

    <div class="mobile-join"><div><span>เหลือ {{ spotsLeft }} ที่</span><b>{{ currentCount }}/{{ activity.total }} คน</b></div><button :class="{joined}" @click="toggleJoin"><Check v-if="joined" :size="18" /> {{ joined ? 'เข้าร่วมแล้ว' : 'ขอเข้าร่วม' }}</button></div>
    <Transition name="toast"><div v-if="notice" class="detail-toast"><span><Check :size="17" /></span>{{ notice }}</div></Transition>
    <ConfirmModal v-if="showLeaveConfirm" title="ยกเลิกการเข้าร่วม?" description="ที่ว่างของคุณจะถูกเปิดให้เพื่อนคนอื่นทันที คุณสามารถกลับมาเข้าร่วมใหม่ได้หากยังมีที่ว่าง" confirm-text="ยืนยันการยกเลิก" @close="showLeaveConfirm=false" @confirm="leaveActivity" />
    <ReportActivityModal v-if="showReport" :activity-title="activity.title" @close="showReport=false" @submitted="reportSubmitted" />
  </div>
</template>
